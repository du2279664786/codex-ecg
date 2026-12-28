import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { LAUNCH_AGENT_LABEL, paths } from './config.mjs';

function readPlistKey(appPath, key) {
  try {
    return execFileSync('plutil', ['-extract', key, 'raw', path.join(appPath, 'Contents', 'Info.plist')], {
      encoding: 'utf8',
    }).trim();
  } catch {
    return null;
  }
}

export function getAppVersion(appPath) {
  return readPlistKey(appPath, 'CFBundleShortVersionString');
}

export function isElectronApp(appPath) {
  return (
    fs.existsSync(path.join(appPath, 'Contents', 'Resources', 'app.asar')) ||
    fs.existsSync(path.join(appPath, 'Contents', 'Resources', 'app.asar.unpacked'))
  );
}

/**
 * Locate the Electron-based ChatGPT / Codex Desktop app across `/Applications`
 * and `~/Applications`. Distinguishes the Electron build (CDP-capable) from
 * older native SwiftUI ChatGPT builds (no `app.asar`).
 */
export function detectDesktopApp(preferredPath = null) {
  const homeApps = path.join(os.homedir(), 'Applications');
  const candidates = [
    preferredPath,
    '/Applications/ChatGPT.app',
    '/Applications/Codex.app',
    path.join(homeApps, 'ChatGPT.app'),
    path.join(homeApps, 'Codex.app'),
  ].filter(Boolean);

  const seen = new Set();
  let nonElectronMatch = null;

  for (const appPath of candidates) {
    const resolved = path.resolve(appPath);
    if (seen.has(resolved) || !fs.existsSync(resolved)) continue;
    seen.add(resolved);

    const info = {
      appPath: resolved,
      version: getAppVersion(resolved),
      bundleId: readPlistKey(resolved, 'CFBundleIdentifier'),
      executable: readPlistKey(resolved, 'CFBundleExecutable') || path.basename(resolved, '.app'),
      appName: readPlistKey(resolved, 'CFBundleDisplayName') || readPlistKey(resolved, 'CFBundleName') || path.basename(resolved, '.app'),
      isElectron: isElectronApp(resolved),
    };
    if (info.isElectron) return info;
    if (!nonElectronMatch) nonElectronMatch = info;
  }
  return nonElectronMatch;
}

export function findRunningDesktopApp() {
  try {
    const out = execFileSync('ps', ['-Ao', 'pid,command'], { encoding: 'utf8' });
    for (const line of out.split('\n')) {
      const m = line.match(/^\s*(\d+)\s+((?:\/[^\s]*?\/(?:ChatGPT|Codex)\.app)\/Contents\/MacOS\/([^\s]+).*)$/);
      if (!m) continue;
      if (line.includes('Helper') || line.includes('Crashpad')) continue;
      const pid = Number(m[1]);
      const cmd = m[2];
      const appPathMatch = cmd.match(/^(\/.*?\/(?:ChatGPT|Codex)\.app)\/Contents\/MacOS\//);
      const portMatch = cmd.match(/--remote-debugging-port=(\d+)/);
      return {
        pid,
        cmd,
        appPath: appPathMatch ? appPathMatch[1] : null,
        debugPort: portMatch ? Number(portMatch[1]) : null,
      };
    }
  } catch {
    /* ignore */
  }
  return null;
}

export const findRunningChatGpt = findRunningDesktopApp;

export function isDaemonRunning() {
  try {
    const pidFile = paths.pid();
    if (!fs.existsSync(pidFile)) return { running: false, pid: null };
    const pid = Number(fs.readFileSync(pidFile, 'utf8').trim());
    if (!Number.isInteger(pid) || pid <= 0) return { running: false, pid: null };
    process.kill(pid, 0);
    return { running: true, pid };
  } catch {
    return { running: false, pid: null };
  }
}

export function stopDaemon() {
  const status = isDaemonRunning();
  if (!status.running) return { stopped: false, pid: null };
  try {
    process.kill(status.pid, 'SIGTERM');
    return { stopped: true, pid: status.pid };
  } catch {
    return { stopped: false, pid: status.pid };
  }
}

/**
 * Copy the minimal runtime (`package.json`, `bin/`, `src/`) into
 * `~/.local/share/codex-ecg/runtime/` so LaunchAgent and `.app` launchers never
 * fail macOS TCC checks when the repo was downloaded to ~/Downloads or ~/Desktop.
 */
export function stageRuntime(repoRoot) {
  const runtimeDir = paths.runtimeDir();
  fs.rmSync(runtimeDir, { recursive: true, force: true });
  fs.mkdirSync(runtimeDir, { recursive: true });

  fs.copyFileSync(path.join(repoRoot, 'package.json'), path.join(runtimeDir, 'package.json'));
  fs.cpSync(path.join(repoRoot, 'bin'), path.join(runtimeDir, 'bin'), { recursive: true });
  fs.cpSync(path.join(repoRoot, 'src'), path.join(runtimeDir, 'src'), { recursive: true });

  const cliPath = path.join(runtimeDir, 'bin', 'codex-ecg.mjs');
  fs.chmodSync(cliPath, 0o755);
  return { runtimeDir, cliPath };
}

/**
 * Launch the detected Electron ChatGPT / Codex Desktop app with loopback-only CDP.
 * Refuses to kill a running instance unless `restart` is explicitly true.
 */
export async function launchChatGptWithDebug(config, { restart = false } = {}) {
  const app = detectDesktopApp(config.appPath);
  if (!app) {
    throw new Error('Could not find ChatGPT.app or Codex.app in /Applications or ~/Applications.');
  }
  if (!app.isElectron) {
    throw new Error(
      `Found ${app.appPath}, which appears to be the native SwiftUI build (missing app.asar). Codex ECG requires the Electron-based Codex / ChatGPT Desktop app.`,
    );
  }
  const bin = path.join(app.appPath, 'Contents', 'MacOS', app.executable);
  if (!fs.existsSync(bin)) {
    throw new Error(`Desktop executable not found: ${bin}`);
  }

  const existing = findRunningDesktopApp();
  if (existing) {
    if (existing.debugPort && !restart) {
      return { action: 'reused', port: existing.debugPort, pid: existing.pid, appPath: app.appPath };
    }
    if (!restart) {
      throw new Error(
        `${app.appName} is already running (PID ${existing.pid}) without a debug port. Quit it first or pass --restart.`,
      );
    }
    try {
      execFileSync('osascript', ['-e', `tell application id "${app.bundleId || 'com.openai.codex'}" to quit`], { timeout: 5000 });
    } catch {
      try { process.kill(existing.pid, 'SIGTERM'); } catch { /* ignore */ }
    }
    for (let i = 0; i < 20; i += 1) {
      await new Promise((r) => setTimeout(r, 250));
      if (!findRunningDesktopApp()) break;
    }
  }

  const port = config.cdpPort;
  const child = spawn(
    bin,
    [`--remote-debugging-port=${port}`, `--remote-allow-origins=http://127.0.0.1:${port}`],
    { detached: true, stdio: 'ignore' },
  );
  child.unref();
  return { action: 'launched', port, pid: child.pid, appPath: app.appPath };
}

function xmlEscape(str) {
  return String(str).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
}

export function buildLaunchAgentPlist({ nodeBin, cliPath, logPath, port }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${xmlEscape(LAUNCH_AGENT_LABEL)}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${xmlEscape(nodeBin)}</string>
    <string>${xmlEscape(cliPath)}</string>
    <string>start</string>
    <string>--port</string>
    <string>${xmlEscape(String(port))}</string>
  </array>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>ThrottleInterval</key>
  <integer>5</integer>
  <key>StandardOutPath</key>
  <string>${xmlEscape(logPath)}</string>
  <key>StandardErrorPath</key>
  <string>${xmlEscape(logPath)}</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    <string>${xmlEscape(path.dirname(nodeBin))}:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin</string>
  </dict>
</dict>
</plist>
`;
}

export function installLaunchAgent(config, repoRoot) {
  if (process.platform !== 'darwin') {
    throw new Error('LaunchAgent installation is only supported on macOS.');
  }
  const { runtimeDir, cliPath } = stageRuntime(repoRoot);
  const plistPath = paths.launchAgent();
  const logPath = paths.log();
  fs.mkdirSync(path.dirname(plistPath), { recursive: true });
  fs.mkdirSync(path.dirname(logPath), { recursive: true });

  const xml = buildLaunchAgentPlist({
    nodeBin: process.execPath,
    cliPath,
    logPath,
    port: config.cdpPort,
  });
  fs.writeFileSync(plistPath, xml, 'utf8');

  const uid = process.getuid();
  try {
    execFileSync('launchctl', ['bootout', `gui/${uid}`, plistPath], { stdio: 'ignore' });
  } catch {
    /* not previously loaded */
  }
  execFileSync('launchctl', ['bootstrap', `gui/${uid}`, plistPath], { stdio: 'inherit' });
  return { plistPath, logPath, runtimeDir };
}

export function uninstallLaunchAgent() {
  const plistPath = paths.launchAgent();
  if (!fs.existsSync(plistPath)) return { removed: false, plistPath };
  if (process.platform === 'darwin') {
    const uid = process.getuid();
    try {
      execFileSync('launchctl', ['bootout', `gui/${uid}`, plistPath], { stdio: 'ignore' });
    } catch {
      /* ignore */
    }
  }
  fs.unlinkSync(plistPath);
  return { removed: true, plistPath };
}

function copyAppIcon(sourceAppPath, resourcesDir) {
  const iconCandidates = ['electron.icns', 'AppIcon.icns', 'icon.icns'];
  for (const name of iconCandidates) {
    const src = path.join(sourceAppPath, 'Contents', 'Resources', name);
    if (fs.existsSync(src)) {
      fs.mkdirSync(resourcesDir, { recursive: true });
      fs.copyFileSync(src, path.join(resourcesDir, 'icon.icns'));
      return 'icon.icns';
    }
  }
  return null;
}

/**
 * Create a lightweight macOS .app launcher in ~/Applications that opens
 * ChatGPT / Codex Desktop with loopback CDP enabled and starts the staged daemon.
 */
export function createLauncherApp(config, repoRoot) {
  if (process.platform !== 'darwin') {
    throw new Error('macOS .app launcher is only supported on macOS.');
  }
  const app = detectDesktopApp(config.appPath);
  if (!app || !app.isElectron) {
    throw new Error('Could not find an Electron-based ChatGPT.app or Codex.app to wrap.');
  }
  const { cliPath } = stageRuntime(repoRoot);
  const appDir = paths.launcherApp();
  const contentsDir = path.join(appDir, 'Contents');
  const macosDir = path.join(contentsDir, 'MacOS');
  const resourcesDir = path.join(contentsDir, 'Resources');
  fs.mkdirSync(macosDir, { recursive: true });

  const iconFile = copyAppIcon(app.appPath, resourcesDir);
  const infoPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key>
  <string>ChatGPT with Codex ECG</string>
  <key>CFBundleDisplayName</key>
  <string>ChatGPT with Codex ECG</string>
  <key>CFBundleIdentifier</key>
  <string>io.github.codex-ecg.launcher</string>
  <key>CFBundleVersion</key>
  <string>0.1.0</string>
  <key>CFBundleExecutable</key>
  <string>launch</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>${iconFile ? `\n  <key>CFBundleIconFile</key>\n  <string>${iconFile}</string>` : ''}
  <key>LSUIElement</key>
  <true/>
</dict>
</plist>
`;
  fs.writeFileSync(path.join(contentsDir, 'Info.plist'), infoPlist, 'utf8');

  const bin = path.join(app.appPath, 'Contents', 'MacOS', app.executable);
  const script = `#!/bin/sh
set -eu
PORT="${config.cdpPort}"
if ! pgrep -f "${bin}" >/dev/null 2>&1; then
  "${bin}" --remote-debugging-port="$PORT" --remote-allow-origins="http://127.0.0.1:$PORT" >/dev/null 2>&1 &
else
  open -a "${app.appPath}"
fi
mkdir -p "$(dirname "${paths.log()}")"
if [ ! -f "${paths.pid()}" ] || ! kill -0 "$(cat "${paths.pid()}" 2>/dev/null)" 2>/dev/null; then
  nohup "${process.execPath}" "${cliPath}" start --port "$PORT" >> "${paths.log()}" 2>&1 &
fi
`;
  const launchFile = path.join(macosDir, 'launch');
  fs.writeFileSync(launchFile, script, { mode: 0o755 });
  return { appDir, targetApp: app.appPath };
}

export function removeLauncherApp() {
  const appDir = paths.launcherApp();
  if (!fs.existsSync(appDir)) return { removed: false, appDir };
  fs.rmSync(appDir, { recursive: true, force: true });
  return { removed: true, appDir };
}
