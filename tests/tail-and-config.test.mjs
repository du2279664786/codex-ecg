import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { JsonlTail } from '../src/codex/tail.mjs';
import { estimateCostUsd, loadConfig, saveConfigPatch } from '../src/config.mjs';
import { CdpClient } from '../src/cdp/client.mjs';
import { buildLaunchAgentPlist } from '../src/macos.mjs';
import { buildDemoScenarios } from '../src/ui/mock-data.mjs';

describe('JsonlTail', () => {
  it('reads incrementally, handles split lines, malformed JSON, and truncation', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-ecg-tail-'));
    const file = path.join(tmp, 'log.jsonl');
    const seen = [];
    const tail = new JsonlTail(file, {
      onRecord: (r) => seen.push(r.n),
    });

    // Write 1 complete line + 1 partial line
    fs.writeFileSync(file, '{"n":1}\n{"n":2');
    assert.equal(tail.readNew(), 1);
    assert.deepEqual(seen, [1]);

    // Finish partial line + malformed line + line 3
    fs.appendFileSync(file, '}\nnot-json\n{"n":3}\n');
    assert.equal(tail.readNew(), 2);
    assert.deepEqual(seen, [1, 2, 3]);
    assert.equal(tail.errors, 1);

    // Truncate and write new content
    fs.writeFileSync(file, '{"n":9}\n');
    assert.equal(tail.readNew(), 1);
    assert.deepEqual(seen, [1, 2, 3, 9]);

    fs.rmSync(tmp, { recursive: true, force: true });
  });
});

describe('Config, security guards, and artifacts', () => {
  it('loads and saves config patches in isolated CODEX_ECG_CONFIG_DIR', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-ecg-cfg-'));
    const prev = process.env.CODEX_ECG_CONFIG_DIR;
    process.env.CODEX_ECG_CONFIG_DIR = tmp;
    try {
      const saved = saveConfigPatch({ language: 'en', reduceMotion: true, forecastHorizon: '7d' });
      assert.equal(saved.language, 'en');
      assert.equal(saved.reduceMotion, true);
      assert.equal(saved.forecastHorizon, '7d');
      const reloaded = loadConfig();
      assert.equal(reloaded.language, 'en');
    } finally {
      if (prev === undefined) delete process.env.CODEX_ECG_CONFIG_DIR;
      else process.env.CODEX_ECG_CONFIG_DIR = prev;
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('calculates cached vs uncached reference cost accurately', () => {
    const cost = estimateCostUsd(
      { input_tokens: 1_000_000, cached_input_tokens: 900_000, output_tokens: 100_000 },
      'gpt-6.3-astra',
      { default: { input: 2.0, cachedInput: 0.2, output: 10.0 } },
    );
    // 0.1M * 2 + 0.9M * 0.2 + 0.1M * 10 = 0.2 + 0.18 + 1.0 = 1.38
    assert.ok(Math.abs(cost - 1.38) < 1e-9);
  });

  it('rejects non-loopback CDP URLs', () => {
    assert.throws(() => new CdpClient('ws://192.168.1.25:19222/devtools/page/1'), /non-loopback/i);
    assert.doesNotThrow(() => new CdpClient('ws://127.0.0.1:19222/devtools/page/1'));
  });

  it('generates valid LaunchAgent XML and demo scenarios', () => {
    const xml = buildLaunchAgentPlist({
      nodeBin: '/opt/homebrew/bin/node',
      cliPath: '/Users/dev/codex-ecg/bin/codex-ecg.mjs',
      logPath: '/Users/dev/.local/share/codex-ecg/daemon.log',
      port: 19222,
    });
    assert.match(xml, /io\.github\.codex-ecg/);
    assert.match(xml, /19222/);

    const scenarios = buildDemoScenarios(Date.now());
    assert.ok(scenarios.generating.context.available);
    assert.ok(scenarios.warning.quota.primary.forecasts['30m'].verdict === 'risk');
  });

  it('passes node --check syntax validation on overlay.js', () => {
    const overlayPath = path.resolve(import.meta.dirname, '..', 'src', 'ui', 'overlay.js');
    execFileSync(process.execPath, ['--check', overlayPath]);
  });
});
