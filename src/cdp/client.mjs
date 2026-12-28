import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

function assertLoopbackUrl(rawUrl) {
  const u = new URL(rawUrl);
  if (!LOOPBACK_HOSTS.has(u.hostname)) {
    throw new Error(`Refusing non-loopback CDP endpoint: ${u.hostname}`);
  }
  return u;
}

async function fetchJson(url, timeoutMs = 1500) {
  assertLoopbackUrl(url);
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ac.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Read any DevToolsActivePort written by Electron/ChatGPT/Codex on macOS. */
export function readDevToolsActivePort() {
  const candidates = [
    path.join(os.homedir(), 'Library', 'Application Support', 'Codex', 'DevToolsActivePort'),
    path.join(os.homedir(), 'Library', 'Application Support', 'com.openai.codex', 'DevToolsActivePort'),
    path.join(os.homedir(), 'Library', 'Application Support', 'ChatGPT', 'DevToolsActivePort'),
  ];
  for (const file of candidates) {
    try {
      const firstLine = fs.readFileSync(file, 'utf8').split(/\r?\n/)[0]?.trim();
      const port = Number(firstLine);
      if (Number.isInteger(port) && port > 1024 && port < 65536) return port;
    } catch {
      /* ignore */
    }
  }
  return null;
}

function isCodexDesktopTarget(item) {
  if (!item || item.type !== 'page' || !item.webSocketDebuggerUrl) return false;
  const url = String(item.url || '');
  return url.startsWith('app://') || url.includes('chatgpt.com') || url.includes('codex');
}

/**
 * Probe candidate loopback ports and return ALL active Codex Desktop page targets
 * on the first responding debug port (supports multi-window Codex Desktop).
 */
export async function discoverTargets(ports = [19222, 9229, 9222]) {
  const activePort = readDevToolsActivePort();
  const ordered = [...new Set([activePort, ...ports].filter((p) => Number.isInteger(p) && p > 1024 && p < 65536))];

  for (const port of ordered) {
    try {
      const list = await fetchJson(`http://127.0.0.1:${port}/json/list`, 1200);
      if (!Array.isArray(list)) continue;
      const appPages = list.filter((item) => item.type === 'page' && String(item.url || '').startsWith('app://') && item.webSocketDebuggerUrl);
      const targets = appPages.length ? appPages : list.filter(isCodexDesktopTarget);
      if (targets.length) {
        for (const t of targets) assertLoopbackUrl(t.webSocketDebuggerUrl);
        return { port, targets, pages: list.length };
      }
    } catch {
      /* port not listening or not CDP */
    }
  }
  return null;
}

/** Convenience wrapper returning the primary target on the active debug port. */
export async function discoverTarget(ports = [19222, 9229, 9222]) {
  const found = await discoverTargets(ports);
  if (!found) return null;
  return { port: found.port, target: found.targets[0], targets: found.targets, pages: found.pages };
}

/**
 * Minimal zero-dependency Chrome DevTools Protocol client built on Node's
 * native WebSocket. Strictly restricted to loopback addresses.
 */
export class CdpClient {
  constructor(wsUrl) {
    assertLoopbackUrl(wsUrl);
    this.wsUrl = wsUrl;
    this.ws = null;
    this.seq = 0;
    this.pending = new Map();
    this.listeners = new Map();
    this.closed = false;
  }

  async connect(timeoutMs = 5000) {
    if (typeof WebSocket !== 'function') {
      throw new Error('Global WebSocket not available (requires Node.js >= 22)');
    }
    const ws = new WebSocket(this.wsUrl);
    this.ws = ws;

    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        try { ws.close(); } catch { /* ignore */ }
        reject(new Error('CDP WebSocket connect timeout'));
      }, timeoutMs);
      ws.addEventListener('open', () => {
        clearTimeout(timer);
        resolve();
      }, { once: true });
      ws.addEventListener('error', () => {
        clearTimeout(timer);
        reject(new Error('CDP WebSocket connection error'));
      }, { once: true });
    });

    ws.addEventListener('message', (evt) => {
      let msg;
      try {
        msg = JSON.parse(typeof evt.data === 'string' ? evt.data : String(evt.data));
      } catch {
        return;
      }
      if (msg.id && this.pending.has(msg.id)) {
        const entry = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        clearTimeout(entry.timer);
        if (msg.error) entry.reject(new Error(msg.error.message || 'CDP error'));
        else entry.resolve(msg.result);
      } else if (msg.method) {
        const handlers = this.listeners.get(msg.method);
        if (handlers) {
          for (const fn of handlers) {
            try { fn(msg.params || {}); } catch { /* ignore */ }
          }
        }
      }
    });

    ws.addEventListener('close', () => {
      this.closed = true;
      for (const entry of this.pending.values()) {
        clearTimeout(entry.timer);
        entry.reject(new Error('CDP socket closed'));
      }
      this.pending.clear();
      const handlers = this.listeners.get('close');
      if (handlers) {
        for (const fn of handlers) {
          try { fn(); } catch { /* ignore */ }
        }
      }
    });
  }

  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set());
    this.listeners.get(method).add(fn);
    return () => this.listeners.get(method)?.delete(fn);
  }

  send(method, params = {}, timeoutMs = 6000) {
    if (!this.ws || this.closed || this.ws.readyState !== 1) {
      return Promise.reject(new Error('CDP client is not connected'));
    }
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout on ${method}`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression, { returnByValue = true, awaitPromise = false } = {}) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue,
      awaitPromise,
    });
    if (res?.exceptionDetails) {
      const text = res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'Evaluation failed';
      throw new Error(text);
    }
    return res?.result?.value;
  }

  close() {
    this.closed = true;
    try {
      this.ws?.close();
    } catch {
      /* ignore */
    }
  }
}
