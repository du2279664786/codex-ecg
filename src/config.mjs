import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const APP_NAME = 'codex-ecg';
export const APP_VERSION = '0.1.0';
export const LAUNCH_AGENT_LABEL = 'io.github.codex-ecg';

/** Port used when Codex ECG launches the desktop app itself. */
export const DEFAULT_CDP_PORT = 19222;

/**
 * Reference API rates (USD per 1M tokens) used for the "API reference cost" figure.
 * This is NOT what a ChatGPT/Codex subscription charges. Rates change over time, so
 * they are configurable via `pricing` in config.json (keys are model-name prefixes).
 */
export const DEFAULT_PRICING = Object.freeze({
  default: { input: 1.25, cachedInput: 0.125, output: 10 },
});

export const DEFAULT_CONFIG = Object.freeze({
  cdpPort: DEFAULT_CDP_PORT,
  /** Extra ports probed when looking for an already-running debuggable Codex app. */
  discoveryPorts: [19222, 9229, 9222],
  codexDir: path.join(os.homedir(), '.codex'),
  /** Null means auto-detect Electron-based ChatGPT.app / Codex.app across /Applications & ~/Applications. */
  appPath: null,
  /** 'auto' follows the system language; 'zh' or 'en' forces one. */
  language: 'auto',
  reduceMotion: false,
  /** Default quota forecast horizon: '30m' | 'today' | '7d'. */
  forecastHorizon: '30m',
  /** Position inside the composer toolbar gap: 'left' | 'center' | 'right'. */
  barAlign: 'center',
  /** How often (ms) the daemon checks for new log lines and pushes UI updates. */
  tickMs: 700,
  /** How much quota history (days) to backfill from local logs on startup. */
  quotaHistoryDays: 7,
  showCost: true,
  pricing: DEFAULT_PRICING,
});

export function getConfigDir() {
  return process.env.CODEX_ECG_CONFIG_DIR || path.join(os.homedir(), '.config', APP_NAME);
}

export function getDataDir() {
  return process.env.CODEX_ECG_DATA_DIR || path.join(os.homedir(), '.local', 'share', APP_NAME);
}

export const paths = {
  config: () => path.join(getConfigDir(), 'config.json'),
  pid: () => path.join(getDataDir(), 'daemon.pid'),
  log: () => path.join(getDataDir(), 'daemon.log'),
  runtimeDir: () => path.join(getDataDir(), 'runtime'),
  launchAgent: () => path.join(os.homedir(), 'Library', 'LaunchAgents', `${LAUNCH_AGENT_LABEL}.plist`),
  launcherApp: () => path.join(os.homedir(), 'Applications', 'ChatGPT with Codex ECG.app'),
};

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return {};
  }
}

function validPort(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 1024 && n < 65536 ? n : null;
}

export function loadConfig(overrides = {}) {
  const fileCfg = readJson(paths.config());
  const envCfg = {};
  const envPort = validPort(process.env.CODEX_ECG_CDP_PORT);
  if (envPort) envCfg.cdpPort = envPort;
  if (process.env.CODEX_ECG_CODEX_DIR) envCfg.codexDir = process.env.CODEX_ECG_CODEX_DIR;
  else if (process.env.CODEX_HOME) envCfg.codexDir = process.env.CODEX_HOME;
  if (process.env.CODEX_ECG_LANG) envCfg.language = process.env.CODEX_ECG_LANG;
  if (process.env.CODEX_ECG_APP_PATH) envCfg.appPath = process.env.CODEX_ECG_APP_PATH;

  const merged = { ...DEFAULT_CONFIG, ...fileCfg, ...envCfg, ...overrides };
  merged.cdpPort = validPort(merged.cdpPort) || DEFAULT_CDP_PORT;
  merged.discoveryPorts = [...new Set([merged.cdpPort, ...(merged.discoveryPorts || [])])]
    .map(validPort)
    .filter(Boolean);
  merged.pricing = { ...DEFAULT_PRICING, ...(fileCfg.pricing || {}), ...(overrides.pricing || {}) };
  if (!['30m', 'today', '7d'].includes(merged.forecastHorizon)) merged.forecastHorizon = '30m';
  if (!['left', 'center', 'right'].includes(merged.barAlign)) merged.barAlign = 'center';
  if (!['auto', 'zh', 'en'].includes(merged.language)) merged.language = 'auto';
  merged.tickMs = Math.min(5000, Math.max(250, Number(merged.tickMs) || DEFAULT_CONFIG.tickMs));
  return merged;
}

export function saveConfigPatch(patch) {
  const file = paths.config();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const next = { ...readJson(file), ...patch };
  fs.writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  return loadConfig();
}

export function resolvePricing(pricing, model) {
  const table = pricing || DEFAULT_PRICING;
  const name = String(model || '').toLowerCase();
  let best = null;
  for (const key of Object.keys(table)) {
    if (key === 'default') continue;
    if (name.startsWith(key.toLowerCase()) && (!best || key.length > best.length)) best = key;
  }
  return table[best] || table.default || DEFAULT_PRICING.default;
}

/** API-equivalent reference cost for one usage record, in USD. */
export function estimateCostUsd(usage, model, pricing) {
  if (!usage) return 0;
  const rates = resolvePricing(pricing, model);
  const input = Math.max(0, Number(usage.input_tokens) || 0);
  const cached = Math.min(input, Math.max(0, Number(usage.cached_input_tokens) || 0));
  const output = Math.max(0, Number(usage.output_tokens) || 0);
  return ((input - cached) * rates.input + cached * rates.cachedInput + output * rates.output) / 1e6;
}
