import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { loadConfig, paths } from './config.mjs';
import { CodexStore } from './codex/store.mjs';
import { SessionHub } from './codex/hub.mjs';
import { CdpClient, discoverTargets } from './cdp/client.mjs';
import { detectDesktopApp, findRunningDesktopApp, isDaemonRunning } from './macos.mjs';

function checkNodeVersion() {
  const [major, minor] = process.versions.node.split('.').map(Number);
  const ok = major > 22 || (major === 22 && minor >= 13);
  return {
    name: 'Node.js runtime',
    ok,
    detail: `v${process.versions.node} (${process.arch}, requires >= 22.13)`,
  };
}

async function checkSqlite() {
  let native = false;
  try {
    const mod = await import('node:sqlite');
    native = Boolean(mod.DatabaseSync);
  } catch {
    native = false;
  }
  let cli = false;
  try {
    execFileSync('sqlite3', ['--version'], { stdio: 'ignore' });
    cli = true;
  } catch {
    cli = false;
  }
  return {
    name: 'SQLite engine',
    ok: native || cli,
    detail: native ? 'node:sqlite built-in' : cli ? 'sqlite3 CLI fallback' : 'neither node:sqlite nor sqlite3 found',
  };
}

export async function runDoctor(overrides = {}) {
  const config = loadConfig(overrides);
  const checks = [];

  checks.push(checkNodeVersion());
  checks.push(await checkSqlite());

  // Electron Desktop App detection
  const app = detectDesktopApp(config.appPath);
  checks.push({
    name: 'ChatGPT / Codex app',
    ok: Boolean(app && app.isElectron),
    detail: !app
      ? 'Not found in /Applications or ~/Applications (pass CODEX_ECG_APP_PATH to specify)'
      : app.isElectron
        ? `${app.appPath}${app.version ? ` (v${app.version})` : ''} · Electron verified`
        : `${app.appPath} found, but missing app.asar (native SwiftUI ChatGPT app does not support CDP)`,
  });

  // Running process
  const proc = findRunningDesktopApp();
  checks.push({
    name: 'Desktop process',
    ok: Boolean(proc && proc.debugPort),
    warn: Boolean(proc && !proc.debugPort),
    detail: !proc
      ? 'Not running'
      : proc.debugPort
        ? `Running (PID ${proc.pid}) with --remote-debugging-port=${proc.debugPort}`
        : `Running (PID ${proc.pid}) without remote debugging port — run \`codex-ecg launch --restart\``,
  });

  // CDP probe + read-only DOM selector check
  const targetInfo = await discoverTargets(config.discoveryPorts);
  if (targetInfo) {
    let composerFound = false;
    let threadAttr = null;
    const primary = targetInfo.targets[0];
    const client = new CdpClient(primary.webSocketDebuggerUrl);
    try {
      await client.connect(3000);
      const res = await client.evaluate(`(() => {
        const eds = Array.from(document.querySelectorAll('.ProseMirror[contenteditable="true"], [role="textbox"][contenteditable="true"]'));
        const visibleEd = eds.find((el) => { const r = el.getBoundingClientRect(); return r.width >= 120 && r.height >= 10; });
        const th = document.querySelector('[data-sidebar-archive-thread-id][aria-current="page"]') || document.querySelector('[data-app-action-sidebar-thread-id][aria-current="page"]');
        const archiveId = th?.getAttribute('data-sidebar-archive-thread-id');
        const actionId = th?.getAttribute('data-app-action-sidebar-thread-id');
        return { composer: Boolean(visibleEd), thread: archiveId ? 'local:' + archiveId : (actionId || null) };
      })()`);
      composerFound = Boolean(res?.composer);
      threadAttr = res?.thread || null;
    } catch {
      /* ignore */
    } finally {
      client.close();
    }
    checks.push({
      name: 'Loopback CDP target',
      ok: true,
      detail: `127.0.0.1:${targetInfo.port} (${targetInfo.targets.length} window${targetInfo.targets.length > 1 ? 's' : ''}) · composer=${composerFound ? 'found' : 'not visible'} · thread=${threadAttr || 'none'}`,
    });
  } else {
    checks.push({
      name: 'Loopback CDP target',
      ok: false,
      detail: `No debuggable Codex page on ports [${config.discoveryPorts.join(', ')}]`,
    });
  }

  // ~/.codex (or CODEX_HOME) store check
  const codexExists = fs.existsSync(config.codexDir);
  let storeOk = false;
  let storeDetail = `Directory not found: ${config.codexDir}`;
  if (codexExists) {
    try {
      const store = new CodexStore(config.codexDir);
      const stateDb = store.stateDbName() || 'filesystem-fallback';
      const lastThread = store.lastRouteThreadId();
      const hub = new SessionHub(config);
      const bf = hub.backfill();
      const q5 = hub.quota.forecast('primary', '30m');
      const q7 = hub.quota.forecast('secondary', '7d');
      storeOk = true;
      storeDetail = `${stateDb} · ${bf.files} recent logs · ${bf.samples} quota samples · lastThread=${lastThread || 'none'}` +
        (q5.available ? ` · 5h=${Math.round(q5.remainingPct)}%` : '') +
        (q7.available ? ` · 7d=${Math.round(q7.remainingPct)}%` : '');
    } catch (err) {
      storeDetail = `Read error: ${err.message}`;
    }
  }
  checks.push({
    name: 'Local Codex telemetry',
    ok: storeOk,
    detail: storeDetail,
  });

  // Daemon / LaunchAgent / Launcher status
  const daemon = isDaemonRunning();
  const agentInstalled = fs.existsSync(paths.launchAgent());
  const launcherInstalled = fs.existsSync(paths.launcherApp());
  const staged = fs.existsSync(paths.runtimeDir());
  checks.push({
    name: 'Background service',
    ok: true,
    detail: `daemon=${daemon.running ? `running (PID ${daemon.pid})` : 'stopped'} · LaunchAgent=${agentInstalled ? 'installed' : 'no'} · LauncherApp=${launcherInstalled ? 'installed' : 'no'} · staged=${staged ? 'yes' : 'no'}`,
  });

  const healthy = checks.every((c) => c.ok);
  return { healthy, config: { cdpPort: config.cdpPort, discoveryPorts: config.discoveryPorts, codexDir: config.codexDir }, checks };
}

export function formatDoctorReport(report) {
  const lines = ['Codex ECG Doctor', '────────────────'];
  for (const c of report.checks) {
    const icon = c.ok ? '✓' : c.warn ? '!' : '✗';
    lines.push(`  ${icon} ${c.name}: ${c.detail}`);
  }
  lines.push('');
  lines.push(report.healthy ? 'All checks passed. Run `codex-ecg start` to attach.' : 'Some checks need attention (see above).');
  return lines.join('\n');
}
