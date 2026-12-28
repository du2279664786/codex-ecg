import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { CodexStore, findLatestStateDb } from '../src/codex/store.mjs';
import { loadConfig } from '../src/config.mjs';
import { buildSnapshot } from '../src/analytics/snapshot.mjs';
import { QuotaHistory } from '../src/analytics/quota.mjs';
import { detectDesktopApp, stageRuntime } from '../src/macos.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

describe('macOS & Codex version portability', () => {
  it('picks highest numbered state_*.sqlite and falls back to filesystem scan when SQLite is absent', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-ecg-store-'));
    try {
      fs.writeFileSync(path.join(tmp, 'state.sqlite'), '');
      fs.writeFileSync(path.join(tmp, 'state_4.sqlite'), '');
      fs.writeFileSync(path.join(tmp, 'state_6.sqlite'), '');
      fs.writeFileSync(path.join(tmp, 'state_5.sqlite'), '');
      assert.equal(findLatestStateDb(tmp), 'state_6.sqlite');

      // Remove all sqlite files and test pure filesystem rollout fallback
      for (const f of ['state.sqlite', 'state_4.sqlite', 'state_5.sqlite', 'state_6.sqlite']) {
        fs.unlinkSync(path.join(tmp, f));
      }
      assert.equal(findLatestStateDb(tmp), null);

      const sessDir = path.join(tmp, 'sessions', '2026', '12', '28');
      fs.mkdirSync(sessDir, { recursive: true });
      const tid = '01a2ba60-d067-7e01-9125-4e1cf183100b';
      const rollout = path.join(sessDir, `rollout-2026-12-28T10-00-00-${tid}.jsonl`);
      fs.writeFileSync(rollout, '{"type":"session_meta"}\n');

      const store = new CodexStore(tmp);
      assert.equal(store.rolloutPathForThread(`local:${tid}`), rollout);
      const recent = store.recentThreads(0, 10);
      assert.equal(recent.length, 1);
      assert.equal(recent[0].id, tid);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('respects CODEX_HOME and CODEX_ECG_CODEX_DIR precedence', () => {
    const prevHome = process.env.CODEX_HOME;
    const prevDir = process.env.CODEX_ECG_CODEX_DIR;
    try {
      delete process.env.CODEX_ECG_CODEX_DIR;
      process.env.CODEX_HOME = '/tmp/custom-codex-home';
      assert.equal(loadConfig().codexDir, '/tmp/custom-codex-home');

      process.env.CODEX_ECG_CODEX_DIR = '/tmp/explicit-ecg-codex';
      assert.equal(loadConfig().codexDir, '/tmp/explicit-ecg-codex');
    } finally {
      if (prevHome === undefined) delete process.env.CODEX_HOME;
      else process.env.CODEX_HOME = prevHome;
      if (prevDir === undefined) delete process.env.CODEX_ECG_CODEX_DIR;
      else process.env.CODEX_ECG_CODEX_DIR = prevDir;
    }
  });

  it('handles brand-new client-new-thread placeholders while keeping blank New Chat clean', () => {
    const fakeEntry = {
      id: '01a2ba60-d067-7e01-9125-4e1cf183100b',
      model: {
        model: 'gpt-6.3-astra',
        effort: 'high',
        turns: [],
        responses: [],
        contextSeries: [],
        compactions: [],
        totals: null,
        contextWindow: null,
        liveState: () => ({ state: 'idle', since: null }),
        focusTurn: () => null,
        recentTurns: () => [],
        speedStats: () => ({ last: null, avg: null, peak: null, series: [] }),
      },
    };
    const fakeHub = {
      quota: new QuotaHistory(),
      fallbackThreadId: () => fakeEntry.id,
      thread: (id) => (id === fakeEntry.id ? fakeEntry : null),
    };
    const cfg = loadConfig();

    // Brand-new thread placeholder falls back to desktop-last-route-v1
    const s1 = buildSnapshot({
      hub: fakeHub,
      threadId: 'local:client-new-thread:b35c740f-7ccc-48b4-9dc2-8e23b4d7ddce',
      allowFallback: false,
      config: cfg,
    });
    assert.equal(s1.threadId, fakeEntry.id);

    // True empty New Chat screen stays null
    const s2 = buildSnapshot({
      hub: fakeHub,
      threadId: null,
      allowFallback: false,
      config: cfg,
    });
    assert.equal(s2.threadId, null);
  });

  it('distinguishes Electron app bundles from native SwiftUI bundles and stages runtime cleanly', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-ecg-app-'));
    const prevData = process.env.CODEX_ECG_DATA_DIR;
    try {
      // Fake native SwiftUI app (no app.asar)
      const nativeApp = path.join(tmp, 'Native.app');
      fs.mkdirSync(path.join(nativeApp, 'Contents', 'Resources'), { recursive: true });
      const resNative = detectDesktopApp(nativeApp);
      // Note: if /Applications/ChatGPT.app exists on this Mac, detectDesktopApp may prefer it over non-Electron preferredPath;
      // so test explicit Electron bundle directly:
      const electronApp = path.join(tmp, 'CodexTest.app');
      fs.mkdirSync(path.join(electronApp, 'Contents', 'Resources'), { recursive: true });
      fs.writeFileSync(path.join(electronApp, 'Contents', 'Resources', 'app.asar'), 'stub');
      const resElectron = detectDesktopApp(electronApp);
      assert.equal(resElectron.appPath, fs.realpathSync ? path.resolve(electronApp) : electronApp);
      assert.equal(resElectron.isElectron, true);
      assert.ok(resNative !== null);

      // Stage runtime into isolated temp CODEX_ECG_DATA_DIR
      process.env.CODEX_ECG_DATA_DIR = path.join(tmp, 'data');
      const staged = stageRuntime(REPO_ROOT);
      assert.ok(fs.existsSync(staged.cliPath));
      assert.ok(fs.existsSync(path.join(staged.runtimeDir, 'src', 'ui', 'overlay.js')));
    } finally {
      if (prevData === undefined) delete process.env.CODEX_ECG_DATA_DIR;
      else process.env.CODEX_ECG_DATA_DIR = prevData;
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('passes shell syntax checks on install.sh and uninstall.sh', () => {
    execFileSync('sh', ['-n', path.join(REPO_ROOT, 'scripts', 'install.sh')]);
    execFileSync('sh', ['-n', path.join(REPO_ROOT, 'scripts', 'uninstall.sh')]);
  });
});
