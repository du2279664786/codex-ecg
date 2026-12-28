import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

let DatabaseSync = null;
try {
  ({ DatabaseSync } = await import('node:sqlite'));
} catch {
  DatabaseSync = null;
}

const THREAD_ID = /^[0-9a-zA-Z][0-9a-zA-Z_-]{7,80}$/;
const STATE_DB_RE = /^state(?:_(\d+))?\.sqlite$/;

export function isValidThreadId(id) {
  return typeof id === 'string' && THREAD_ID.test(id);
}

/** Strip prefixes the desktop app uses in the DOM / routes (e.g. `local:<id>`). */
export function normalizeThreadId(raw) {
  if (typeof raw !== 'string') return null;
  const id = raw.replace(/^local:/, '').replace(/^\/?local\//, '').trim();
  return isValidThreadId(id) ? id : null;
}

/** Find the newest `state_<N>.sqlite` (or `state.sqlite`) inside `codexDir`. */
export function findLatestStateDb(codexDir) {
  let entries;
  try {
    entries = fs.readdirSync(codexDir);
  } catch {
    return null;
  }
  let best = null;
  let bestNum = -1;
  for (const name of entries) {
    const m = name.match(STATE_DB_RE);
    if (!m) continue;
    const ver = m[1] ? Number(m[1]) : 0;
    if (ver > bestNum) {
      bestNum = ver;
      best = name;
    }
  }
  return best;
}

function walkJsonlFiles(dir, out = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walkJsonlFiles(full, out);
    else if (e.isFile() && e.name.endsWith('.jsonl')) out.push(full);
  }
  return out;
}

/**
 * Read-only access to the Codex desktop SQLite state in `~/.codex` (or `CODEX_HOME`).
 * Automatically picks the latest `state_*.sqlite` schema version and falls back to
 * scanning `sessions/` directly if SQLite is missing or migrated.
 */
export class CodexStore {
  constructor(codexDir) {
    this.codexDir = codexDir;
    this.allowedRoots = ['sessions', 'archived_sessions'].map((d) => path.resolve(codexDir, d) + path.sep);
  }

  dbPath(name) {
    return path.join(this.codexDir, name);
  }

  stateDbName() {
    return findLatestStateDb(this.codexDir);
  }

  #query(dbName, sql, params = []) {
    if (!dbName) throw new Error(`No state SQLite database found in ${this.codexDir}`);
    const file = this.dbPath(dbName);
    if (!fs.existsSync(file)) throw new Error(`${dbName} not found in ${this.codexDir}`);
    if (DatabaseSync) {
      let db;
      try {
        db = new DatabaseSync(file, { readOnly: true });
        return db.prepare(sql).all(...params);
      } catch (err) {
        if (!/locked|busy|wal|readonly|unable to open/i.test(String(err?.message))) throw err;
      } finally {
        try {
          db?.close();
        } catch {
          /* ignore */
        }
      }
    }
    return this.#queryCli(file, sql, params);
  }

  /** Fallback through the system sqlite3 binary (handles older macOS without -json gracefully). */
  #queryCli(file, sql, params) {
    let i = 0;
    const inlined = sql.replace(/\?/g, () => {
      const v = params[i++];
      return typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
    });
    const out = execFileSync('sqlite3', ['-readonly', '-json', file, inlined], { encoding: 'utf8', timeout: 5000 });
    return out.trim() ? JSON.parse(out) : [];
  }

  #safeRollout(p) {
    if (!p) return null;
    const resolved = path.resolve(p);
    const inside = this.allowedRoots.some((root) => resolved.startsWith(root));
    return inside && resolved.endsWith('.jsonl') ? resolved : null;
  }

  /** Filesystem fallback when SQLite is absent or uses an unrecognized schema. */
  #scanRollouts(sinceMs = 0) {
    const files = [];
    for (const root of this.allowedRoots) {
      walkJsonlFiles(root.slice(0, -1), files);
    }
    const items = [];
    for (const file of files) {
      try {
        const st = fs.statSync(file);
        if (st.mtimeMs < sinceMs) continue;
        const base = path.basename(file, '.jsonl');
        const uuidMatch = base.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
        items.push({ id: uuidMatch ? uuidMatch[1] : base, rolloutPath: file, updatedMs: st.mtimeMs });
      } catch {
        /* ignore */
      }
    }
    items.sort((a, b) => b.updatedMs - a.updatedMs);
    return items;
  }

  rolloutPathForThread(threadId) {
    const id = normalizeThreadId(threadId);
    if (!id) return null;
    const stateDb = this.stateDbName();
    if (stateDb) {
      try {
        const rows = this.#query(stateDb, 'select rollout_path from threads where id = ? limit 1', [id]);
        const safe = this.#safeRollout(rows[0]?.rollout_path);
        if (safe) return safe;
      } catch {
        /* fall through to filesystem lookup */
      }
    }
    const suffix = `${id}.jsonl`;
    for (const item of this.#scanRollouts(0)) {
      if (item.id === id || item.rolloutPath.endsWith(suffix)) return this.#safeRollout(item.rolloutPath);
    }
    return null;
  }

  threadInfo(threadId) {
    const id = normalizeThreadId(threadId);
    if (!id) return null;
    const stateDb = this.stateDbName();
    if (!stateDb) return null;
    const rows = this.#query(
      stateDb,
      'select id, title, model, reasoning_effort, cwd, rollout_path from threads where id = ? limit 1',
      [id],
    );
    const row = rows[0];
    return row ? { ...row, rollout_path: this.#safeRollout(row.rollout_path) } : null;
  }

  /** Thread the desktop app last navigated to (fallback when the DOM can't tell us). */
  lastRouteThreadId() {
    try {
      const rows = this.#query(
        '.codex-global-state.sqlite',
        "select value from settings where key = 'desktop-last-route-v1' limit 1",
      );
      const route = JSON.parse(rows[0]?.value || '{}').route || '';
      const id = normalizeThreadId(route.split('/').filter(Boolean).pop() || '');
      if (id) return id;
    } catch {
      /* ignore */
    }
    return null;
  }

  /** Threads updated since `sinceMs`, newest first, with validated rollout paths. */
  recentThreads(sinceMs, limit = 200) {
    const stateDb = this.stateDbName();
    if (stateDb) {
      try {
        const rows = this.#query(
          stateDb,
          'select id, rollout_path, coalesce(updated_at_ms, updated_at * 1000) as updated_ms from threads where coalesce(updated_at_ms, updated_at * 1000) >= ? order by updated_ms desc limit ?',
          [Math.floor(sinceMs), limit],
        );
        return rows
          .map((r) => ({ id: r.id, rolloutPath: this.#safeRollout(r.rollout_path), updatedMs: Number(r.updated_ms) }))
          .filter((r) => r.rolloutPath);
      } catch {
        /* fall back to filesystem scan */
      }
    }
    return this.#scanRollouts(sinceMs).slice(0, limit);
  }
}
