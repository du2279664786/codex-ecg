import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, saveConfigPatch, paths } from './config.mjs';
import { SessionHub } from './codex/hub.mjs';
import { buildSnapshot } from './analytics/snapshot.mjs';
import { CdpClient, discoverTargets } from './cdp/client.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OVERLAY_PATH = path.join(__dirname, 'ui', 'overlay.js');

export class CodexEcgDaemon {
  constructor(overrides = {}, { log = console.log } = {}) {
    this.overrides = overrides;
    this.config = loadConfig(overrides);
    this.log = log;
    this.hub = new SessionHub(this.config, { log: (m) => this.log(`[hub] ${m}`) });
    this.overlayCode = fs.readFileSync(OVERLAY_PATH, 'utf8');
    this.windows = new Map(); // targetId -> WindowSession
    this.connectedPort = null;
    this.running = false;
    this.tickTimer = null;
    this.scanTimer = null;
    this.scanning = false;
  }

  /** Convenience getter returning the first attached CDP client. */
  get client() {
    for (const win of this.windows.values()) {
      if (win.client && !win.client.closed) return win.client;
    }
    return null;
  }

  async start() {
    this.running = true;
    this.#writePid();
    const bf = this.hub.backfill();
    this.log(`Backfilled ${bf.samples} quota samples from ${bf.files} local rollout files.`);
    await this.#scanTargets();
    this.scanTimer = setInterval(() => this.#scanTargets(), 2500);
    this.tickTimer = setInterval(() => this.#tick(), this.config.tickMs);
  }

  async stop() {
    this.running = false;
    clearInterval(this.tickTimer);
    clearInterval(this.scanTimer);
    const closing = [...this.windows.values()];
    this.windows.clear();
    await Promise.all(
      closing.map(async (win) => {
        if (win.client && !win.client.closed) {
          try {
            await win.client.evaluate('window.__codexEcg?.destroy?.()');
          } catch {
            /* ignore */
          }
          win.client.close();
        }
      }),
    );
    this.#removePid();
  }

  #writePid() {
    try {
      const pidFile = paths.pid();
      fs.mkdirSync(path.dirname(pidFile), { recursive: true });
      fs.writeFileSync(pidFile, `${process.pid}\n`, 'utf8');
    } catch {
      /* ignore */
    }
  }

  #removePid() {
    try {
      const pidFile = paths.pid();
      if (fs.existsSync(pidFile) && fs.readFileSync(pidFile, 'utf8').trim() === String(process.pid)) {
        fs.unlinkSync(pidFile);
      }
    } catch {
      /* ignore */
    }
  }

  async #scanTargets() {
    if (!this.running || this.scanning) return;
    this.scanning = true;
    try {
      const found = await discoverTargets(this.config.discoveryPorts);
      if (!found) return;
      this.connectedPort = found.port;

      for (const target of found.targets) {
        const key = target.id || target.webSocketDebuggerUrl;
        if (this.windows.has(key)) continue;
        await this.#attachWindow(key, found.port, target);
      }
    } catch {
      /* ignore transient discovery errors */
    } finally {
      this.scanning = false;
    }
  }

  async #attachWindow(key, port, target) {
    const client = new CdpClient(target.webSocketDebuggerUrl);
    const win = {
      id: key,
      url: target.url,
      client,
      activeThreadId: null,
      pageReportedThread: false,
      lastPushedSig: '',
      lastLivePushAt: 0,
    };
    this.windows.set(key, win);

    try {
      await client.connect();
      this.log(`Attached to Codex Desktop window on 127.0.0.1:${port} (${target.url})`);

      await client.send('Runtime.enable');
      await client.send('Page.enable');
      await client.send('Runtime.addBinding', { name: '__codexEcgReport' });
      await client.send('Page.addScriptToEvaluateOnNewDocument', { source: this.overlayCode });

      client.on('Runtime.bindingCalled', (params) => {
        if (params.name !== '__codexEcgReport') return;
        this.#handlePageMessage(win, params.payload);
      });

      client.on('Page.loadEventFired', async () => {
        try {
          await this.#injectAndPush(win);
        } catch {
          /* ignore */
        }
      });

      client.on('close', () => {
        this.windows.delete(key);
        this.log(`Detached window (${this.windows.size} active).`);
      });

      await this.#injectAndPush(win);
    } catch (err) {
      this.log(`Attach failed on port ${port}: ${err.message}`);
      this.windows.delete(key);
      client.close();
    }
  }

  async #injectAndPush(win) {
    if (!win.client || win.client.closed) return;
    await win.client.evaluate(this.overlayCode);
    const tid = await win.client.evaluate('window.__codexEcg?.getThreadId?.() || null');
    win.pageReportedThread = true;
    win.activeThreadId = tid || null;
    win.lastPushedSig = '';
    await this.#pushWindow(win, true);
  }

  #handlePageMessage(win, raw) {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (msg.type === 'ready' || msg.type === 'thread') {
      const next = msg.threadId || null;
      win.pageReportedThread = true;
      if (next !== win.activeThreadId) {
        win.activeThreadId = next;
        this.#pushWindow(win, true);
      }
    } else if (msg.type === 'pref' && msg.patch && typeof msg.patch === 'object') {
      const allowed = {};
      if (['auto', 'zh', 'en'].includes(msg.patch.language)) allowed.language = msg.patch.language;
      if (typeof msg.patch.reduceMotion === 'boolean') allowed.reduceMotion = msg.patch.reduceMotion;
      if (['30m', 'today', '7d'].includes(msg.patch.forecastHorizon)) allowed.forecastHorizon = msg.patch.forecastHorizon;
      if (['left', 'center', 'right'].includes(msg.patch.barAlign)) allowed.barAlign = msg.patch.barAlign;
      if (Object.keys(allowed).length) {
        this.config = saveConfigPatch(allowed);
        for (const w of this.windows.values()) {
          this.#pushWindow(w, true);
        }
      }
    }
  }

  async #tick() {
    if (!this.running || this.windows.size === 0) return;
    this.hub.tick();
    await Promise.all([...this.windows.values()].map((win) => this.#pushWindow(win, false)));
  }

  async #pushWindow(win, force) {
    if (!win.client || win.client.closed) return;
    const now = Date.now();
    const snapshot = buildSnapshot({
      hub: this.hub,
      threadId: win.activeThreadId,
      allowFallback: !win.pageReportedThread,
      config: this.config,
      now,
      connected: true,
    });
    const isLive = snapshot.live.state !== 'idle';
    const sig = `${this.hub.version}:${snapshot.threadId}:${snapshot.live.state}:${snapshot.prefs.language}:${snapshot.prefs.reduceMotion}:${snapshot.prefs.forecastHorizon}:${snapshot.prefs.barAlign}:${Math.floor(now / 15000)}`;
    if (!force && sig === win.lastPushedSig && (!isLive || now - win.lastLivePushAt < 1000)) {
      return;
    }
    win.lastPushedSig = sig;
    win.lastLivePushAt = now;
    try {
      await win.client.evaluate(`window.__codexEcg?.update?.(${JSON.stringify(snapshot)})`);
    } catch (err) {
      if (/not connected|closed/i.test(String(err.message))) return;
      try {
        await win.client.evaluate(this.overlayCode);
        await win.client.evaluate(`window.__codexEcg?.update?.(${JSON.stringify(snapshot)})`);
      } catch {
        /* ignore */
      }
    }
  }
}
