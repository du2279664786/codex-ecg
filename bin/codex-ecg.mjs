#!/usr/bin/env node
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { APP_VERSION, loadConfig, paths, getConfigDir, getDataDir } from '../src/config.mjs';
import { CodexEcgDaemon } from '../src/daemon.mjs';
import { runDoctor, formatDoctorReport } from '../src/doctor.mjs';
import {
  createLauncherApp,
  installLaunchAgent,
  isDaemonRunning,
  launchChatGptWithDebug,
  removeLauncherApp,
  stopDaemon,
  uninstallLaunchAgent,
} from '../src/macos.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const cmd = argv[0] && !argv[0].startsWith('-') ? argv[0] : 'help';
  const flags = {};
  for (let i = cmd === 'help' && argv[0]?.startsWith('-') ? 0 : 1; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--help' || a === '-h') flags.help = true;
    else if (a === '--version' || a === '-v') flags.version = true;
    else if (a === '--json') flags.json = true;
    else if (a === '--restart') flags.restart = true;
    else if (a === '--launcher') flags.launcher = true;
    else if (a === '--no-motion') flags.reduceMotion = true;
    else if (a === '--keep-config') flags.keepConfig = true;
    else if (a === '--no-open') flags.noOpen = true;
    else if (a === '--port' && argv[i + 1]) flags.port = Number(argv[++i]);
    else if (a === '--lang' && argv[i + 1]) flags.lang = argv[++i];
  }
  return { cmd, flags };
}

function helpText() {
  return `codex-ecg v${APP_VERSION} — Inline live ECG, turn timeline, context health & quota forecast for Codex Desktop

Usage:
  codex-ecg start [--port N] [--lang zh|en|auto] [--no-motion]
                            Attach daemon to Codex Desktop and stream live telemetry
  codex-ecg launch [--port N] [--restart]
                            Open ChatGPT with loopback CDP enabled (127.0.0.1 only)
  codex-ecg stop            Stop running daemon and detach overlay cleanly
  codex-ecg status          Show daemon status and active telemetry summary
  codex-ecg doctor [--json] Verify Node, ChatGPT.app, CDP target, and ~/.codex logs
  codex-ecg demo [--port N] Open the standalone interactive offline playground
  codex-ecg install [--launcher]
                            Install macOS LaunchAgent (+ optional direct .app launcher)
  codex-ecg uninstall [--keep-config]
                            Remove LaunchAgent, launcher app, and stop daemon
`;
}

function startDemoServer(port = 4173, shouldOpen = true) {
  const mime = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.css': 'text/css; charset=utf-8',
  };
  const server = http.createServer((req, res) => {
    const reqPath = (req.url || '/').split('?')[0];
    let target;
    if (reqPath === '/' || reqPath === '/index.html') {
      target = path.join(REPO_ROOT, 'demo', 'index.html');
    } else if (reqPath === '/overlay.js') {
      target = path.join(REPO_ROOT, 'src', 'ui', 'overlay.js');
    } else if (reqPath === '/mock-data.mjs') {
      target = path.join(REPO_ROOT, 'src', 'ui', 'mock-data.mjs');
    } else if (reqPath.startsWith('/assets/')) {
      const safe = path.basename(reqPath);
      target = path.join(REPO_ROOT, 'assets', safe);
    } else {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    try {
      const body = fs.readFileSync(target);
      res.writeHead(200, { 'Content-Type': mime[path.extname(target)] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  });

  server.listen(port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${port}/`;
    console.log(`Codex ECG offline demo running at ${url}`);
    console.log('Press Ctrl+C to stop.');
    if (shouldOpen && process.platform === 'darwin') {
      execFile('open', [url], () => {});
    }
  });
}

async function main() {
  const { cmd, flags } = parseArgs(process.argv.slice(2));
  if (flags.version) {
    console.log(APP_VERSION);
    return;
  }
  if (flags.help || cmd === 'help') {
    console.log(helpText());
    return;
  }

  const overrides = {};
  if (flags.port) overrides.cdpPort = flags.port;
  if (flags.lang) overrides.language = flags.lang;
  if (flags.reduceMotion) overrides.reduceMotion = true;

  if (cmd === 'doctor') {
    const report = await runDoctor(overrides);
    if (flags.json) console.log(JSON.stringify(report, null, 2));
    else console.log(formatDoctorReport(report));
    process.exitCode = report.healthy ? 0 : 1;
    return;
  }

  if (cmd === 'status') {
    const daemon = isDaemonRunning();
    const report = await runDoctor(overrides);
    console.log(`Daemon: ${daemon.running ? `running (PID ${daemon.pid})` : 'stopped'}`);
    for (const c of report.checks) {
      if (['Loopback CDP target', 'Local Codex telemetry'].includes(c.name)) {
        console.log(`${c.name}: ${c.detail}`);
      }
    }
    return;
  }

  if (cmd === 'stop') {
    const res = stopDaemon();
    console.log(res.stopped ? `Stopped codex-ecg daemon (PID ${res.pid}).` : 'No running daemon found.');
    return;
  }

  if (cmd === 'launch') {
    const cfg = loadConfig(overrides);
    const res = await launchChatGptWithDebug(cfg, { restart: Boolean(flags.restart) });
    console.log(
      res.action === 'reused'
        ? `ChatGPT already has loopback CDP enabled on 127.0.0.1:${res.port} (PID ${res.pid}).`
        : `Launched ChatGPT with loopback CDP on 127.0.0.1:${res.port} (PID ${res.pid}).`,
    );
    return;
  }

  if (cmd === 'demo') {
    startDemoServer(flags.port || 4173, !flags.noOpen);
    return;
  }

  if (cmd === 'install') {
    const cfg = loadConfig(overrides);
    const agent = installLaunchAgent(cfg, REPO_ROOT);
    console.log(`Staged runtime: ${agent.runtimeDir}`);
    console.log(`Installed LaunchAgent: ${agent.plistPath}`);
    console.log(`Logs: ${agent.logPath}`);
    if (flags.launcher) {
      const app = createLauncherApp(cfg, REPO_ROOT);
      console.log(`Created macOS launcher: ${app.appDir} -> ${app.targetApp}`);
    }
    return;
  }

  if (cmd === 'launcher') {
    const cfg = loadConfig(overrides);
    const app = createLauncherApp(cfg, REPO_ROOT);
    console.log(`Created macOS launcher: ${app.appDir} -> ${app.targetApp}`);
    return;
  }

  if (cmd === 'uninstall') {
    // Boot out LaunchAgent BEFORE stopping daemon so KeepAlive does not respawn it.
    const a = uninstallLaunchAgent();
    stopDaemon();
    const l = removeLauncherApp();
    if (!flags.keepConfig) {
      fs.rmSync(getConfigDir(), { recursive: true, force: true });
    }
    fs.rmSync(getDataDir(), { recursive: true, force: true });
    console.log(`Uninstalled codex-ecg (LaunchAgent=${a.removed ? 'removed' : 'none'}, LauncherApp=${l.removed ? 'removed' : 'none'}).`);
    console.log('Your ~/.codex logs and desktop app were not modified.');
    return;
  }

  if (cmd === 'start') {
    const existing = isDaemonRunning();
    if (existing.running && existing.pid !== process.pid) {
      console.log(`codex-ecg daemon is already running (PID ${existing.pid}). Run \`codex-ecg stop\` first.`);
      return;
    }
    const daemon = new CodexEcgDaemon(overrides);
    let stopping = false;
    const shutdown = async () => {
      if (stopping) return;
      stopping = true;
      await daemon.stop();
      process.exit(0);
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
    await daemon.start();
    return;
  }

  console.error(`Unknown command: ${cmd}\n`);
  console.log(helpText());
  process.exitCode = 1;
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
