import { CodexStore, normalizeThreadId } from './store.mjs';
import { JsonlTail } from './tail.mjs';
import { ThreadModel } from './thread-model.mjs';
import { QuotaHistory } from '../analytics/quota.mjs';

const MAX_THREAD_MODELS = 6;
const DISCOVERY_INTERVAL_MS = 5000;

const hasRateLimits = (line) => line.includes('"rate_limits"');

/**
 * Owns all local data access: the account-wide quota history (fed from every
 * recently active rollout) and full ThreadModels for the threads on screen.
 */
export class SessionHub {
  constructor(config, { log = () => {} } = {}) {
    this.config = config;
    this.log = log;
    this.store = new CodexStore(config.codexDir);
    this.quota = new QuotaHistory();
    this.quotaTails = new Map(); // rolloutPath -> JsonlTail
    this.threads = new Map(); // threadId -> { model, tail, rolloutPath, usedAt }
    this.lastDiscovery = 0;
    this.lastDiscoverySince = 0;
    this.version = 0; // bumps whenever any data changed
  }

  /** Load the last N days of rate-limit samples from local logs. */
  backfill() {
    const since = Date.now() - this.config.quotaHistoryDays * 24 * 60 * 60 * 1000;
    let files = 0;
    try {
      for (const row of this.store.recentThreads(since, 500)) {
        this.#trackQuota(row.rolloutPath);
        files += 1;
      }
    } catch (err) {
      this.log(`quota backfill failed: ${err.message}`);
    }
    this.lastDiscovery = Date.now();
    this.lastDiscoverySince = Date.now();
    return { files, samples: this.quota.samples.length };
  }

  #trackQuota(rolloutPath) {
    if (this.quotaTails.has(rolloutPath)) return;
    const tail = new JsonlTail(rolloutPath, {
      prefilter: hasRateLimits,
      onRecord: (r) => {
        const rl = r?.payload?.rate_limits;
        if (rl && this.quota.add(Date.parse(r.timestamp), rl)) this.version += 1;
      },
    });
    this.quotaTails.set(rolloutPath, tail);
    tail.readNew();
  }

  /** Read any new log lines. Cheap enough to call several times per second. */
  tick(now = Date.now()) {
    if (now - this.lastDiscovery >= DISCOVERY_INTERVAL_MS) {
      this.lastDiscovery = now;
      try {
        // Pick up threads that became active since the last scan (other windows, new chats).
        for (const row of this.store.recentThreads(this.lastDiscoverySince - 60_000, 50)) {
          this.#trackQuota(row.rolloutPath);
        }
        this.lastDiscoverySince = now;
      } catch (err) {
        this.log(`thread discovery failed: ${err.message}`);
      }
    }
    for (const tail of this.quotaTails.values()) tail.readNew();
    for (const entry of this.threads.values()) {
      if (entry.tail.readNew() > 0) this.version += 1;
    }
  }

  /** Get (loading on first use) the ThreadModel for a thread id. */
  thread(rawId) {
    const id = normalizeThreadId(rawId);
    if (!id) return null;
    const cached = this.threads.get(id);
    if (cached) {
      cached.usedAt = Date.now();
      return cached;
    }
    let rolloutPath;
    try {
      rolloutPath = this.store.rolloutPathForThread(id);
    } catch (err) {
      this.log(`thread lookup failed: ${err.message}`);
      return null;
    }
    if (!rolloutPath) return null;

    const model = new ThreadModel({ pricing: this.config.pricing });
    model.threadId = id;
    const tail = new JsonlTail(rolloutPath, { onRecord: (r) => model.ingest(r) });
    tail.readNew();
    this.#trackQuota(rolloutPath);
    const entry = { id, model, tail, rolloutPath, usedAt: Date.now() };
    this.threads.set(id, entry);
    this.version += 1;

    if (this.threads.size > MAX_THREAD_MODELS) {
      const oldest = [...this.threads.values()].sort((a, b) => a.usedAt - b.usedAt)[0];
      this.threads.delete(oldest.id);
    }
    return entry;
  }

  fallbackThreadId() {
    try {
      return this.store.lastRouteThreadId();
    } catch {
      return null;
    }
  }
}
