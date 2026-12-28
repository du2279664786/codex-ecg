import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QuotaHistory } from '../src/analytics/quota.mjs';

const MIN = 60_000;
const HOUR = 60 * MIN;

describe('QuotaHistory', () => {
  it('detects ok vs risk runway and ignores non-codex limits', () => {
    const q = new QuotaHistory();
    const now = Date.parse('2026-12-28T06:00:00.000Z');
    const reset5h = Math.floor((now + 2 * HOUR) / 1000);

    // Ignored limit_id
    assert.equal(q.add(now - 30 * MIN, { limit_id: 'other', primary: { used_percent: 50, window_minutes: 300, resets_at: reset5h } }), false);

    // 30m burn: 20% -> 50% (60%/h). Remaining 50% -> ETA ~50m < 2h reset -> risk!
    q.add(now - 30 * MIN, { limit_id: 'codex', plan_type: 'plus', primary: { used_percent: 20, window_minutes: 300, resets_at: reset5h } });
    q.add(now, { limit_id: 'codex', plan_type: 'plus', primary: { used_percent: 50, window_minutes: 300, resets_at: reset5h } });

    const fc = q.forecast('primary', '30m', now);
    assert.equal(fc.available, true);
    assert.equal(fc.remainingPct, 50);
    assert.equal(fc.verdict, 'risk');
    assert.ok(Math.abs(fc.ratePctPerHour - 60) < 0.1);
  });

  it('handles reset boundaries cleanly over a 7-day horizon without negative burn', () => {
    const q = new QuotaHistory();
    const now = Date.parse('2026-12-28T12:00:00.000Z');
    const w1Reset = Math.floor((now - 24 * HOUR) / 1000);
    const w2Reset = Math.floor((now + 6 * 24 * HOUR) / 1000);

    // Window 1: 40% -> 80% (+40%)
    q.add(now - 72 * HOUR, { limit_id: 'codex', secondary: { used_percent: 40, window_minutes: 10080, resets_at: w1Reset } });
    q.add(now - 36 * HOUR, { limit_id: 'codex', secondary: { used_percent: 80, window_minutes: 10080, resets_at: w1Reset } });
    // Window 2 after reset: 5% -> 10% (+10% total in window 2; total consumed across both = 40 + 5 + 5 = 50% over 72h)
    q.add(now - 12 * HOUR, { limit_id: 'codex', secondary: { used_percent: 5, window_minutes: 10080, resets_at: w2Reset } });
    q.add(now, { limit_id: 'codex', secondary: { used_percent: 10, window_minutes: 10080, resets_at: w2Reset } });

    const fc = q.forecast('secondary', '7d', now);
    assert.equal(fc.available, true);
    assert.equal(fc.remainingPct, 90);
    assert.ok(fc.ratePctPerHour > 0.6 && fc.ratePctPerHour < 0.8);
    assert.equal(fc.verdict, 'risk'); // 90 / 0.694 = ~129.6h < 144h reset
  });

  it('returns reset when latest sample is from an expired window', () => {
    const q = new QuotaHistory();
    const now = Date.parse('2026-12-28T12:00:00.000Z');
    q.add(now - 2 * HOUR, {
      limit_id: 'codex',
      primary: { used_percent: 90, window_minutes: 300, resets_at: Math.floor((now - 10 * MIN) / 1000) },
    });
    const fc = q.forecast('primary', '30m', now);
    assert.equal(fc.verdict, 'reset');
    assert.equal(fc.remainingPct, 100);
  });

  it('returns insufficient when observed window is shorter than 5 minutes', () => {
    const q = new QuotaHistory();
    const now = Date.parse('2026-12-28T12:00:00.000Z');
    const reset = Math.floor((now + 4 * HOUR + 58 * MIN) / 1000);
    q.add(now - 60_000, { limit_id: 'codex', primary: { used_percent: 2, window_minutes: 300, resets_at: reset } });
    const fc = q.forecast('primary', '30m', now);
    assert.equal(fc.verdict, 'insufficient');
  });
});
