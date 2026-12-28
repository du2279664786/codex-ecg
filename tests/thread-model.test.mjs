import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ThreadModel, unionLength } from '../src/codex/thread-model.mjs';
import { contextHealth } from '../src/analytics/context.mjs';

describe('unionLength', () => {
  it('merges overlapping intervals and clips to bounds', () => {
    const merged = unionLength(
      [
        [100, 300],
        [250, 500],
        [600, 700],
        [50, 120],
      ],
      100,
      650,
    );
    // [100, 500] (400) + [600, 650] (50)
    assert.equal(merged, 450);
  });
});

describe('ThreadModel & contextHealth', () => {
  it('tracks live phases, turn timeline breakdown, TTFT, speed, and compaction markers', () => {
    const m = new ThreadModel();
    const t0 = Date.parse('2026-12-28T01:00:00.000Z');
    const iso = (offsetMs) => new Date(t0 + offsetMs).toISOString();

    m.ingest({ timestamp: iso(0), type: 'turn_context', payload: { model: 'gpt-6.3-astra', effort: 'high' } });
    m.ingest({ timestamp: iso(0), type: 'event_msg', payload: { type: 'task_started', turn_id: 'turn-1', model_context_window: 200_000 } });
    assert.equal(m.liveState(t0 + 100).state, 'thinking');

    // Reasoning completes
    m.ingest({
      timestamp: iso(2000),
      type: 'event_msg',
      payload: {
        type: 'item_completed',
        turn_id: 'turn-1',
        started_at_ms: t0 + 1200,
        completed_at_ms: t0 + 2000,
        item: JSON.stringify({ type: 'Reasoning' }),
      },
    });
    assert.equal(m.liveState(t0 + 2050).state, 'generating');

    // Tool call starts (function_call) -> enters tool phase
    m.ingest({
      timestamp: iso(3000),
      type: 'response_item',
      payload: { type: 'custom_tool_call', call_id: 'c1', name: 'exec' },
    });
    assert.equal(m.liveState(t0 + 3500).state, 'tool');

    // Step 1 token usage
    m.ingest({
      timestamp: iso(3020),
      type: 'token_usage_record',
      payload: {
        turn_id: 'turn-1',
        model: 'gpt-6.3-astra',
        usage: { input_tokens: 50_000, cached_input_tokens: 40_000, output_tokens: 182, reasoning_output_tokens: 50, total_tokens: 50_182 },
      },
    });

    // Tool finishes after 4000ms
    m.ingest({
      timestamp: iso(7000),
      type: 'response_item',
      payload: { type: 'custom_tool_call_output', call_id: 'c1' },
    });
    assert.equal(m.liveState(t0 + 7050).state, 'thinking');

    // Final assistant message & usage
    m.ingest({
      timestamp: iso(9000),
      type: 'event_msg',
      payload: {
        type: 'item_completed',
        turn_id: 'turn-1',
        started_at_ms: t0 + 7500,
        completed_at_ms: t0 + 9000,
        item: JSON.stringify({ type: 'AgentMessage' }),
      },
    });
    m.ingest({
      timestamp: iso(9010),
      type: 'token_usage_record',
      payload: {
        turn_id: 'turn-1',
        model: 'gpt-6.3-astra',
        usage: { input_tokens: 60_000, cached_input_tokens: 54_000, output_tokens: 302, reasoning_output_tokens: 20, total_tokens: 60_302 },
      },
    });
    m.ingest({
      timestamp: iso(9012),
      type: 'event_msg',
      payload: {
        type: 'token_count',
        info: {
          model_context_window: 200_000,
          last_token_usage: { input_tokens: 60_000, cached_input_tokens: 54_000, output_tokens: 302, total_tokens: 60_302 },
          total_token_usage: { input_tokens: 110_000, cached_input_tokens: 94_000, output_tokens: 484, reasoning_output_tokens: 70, total_tokens: 110_484 },
        },
      },
    });
    m.ingest({
      timestamp: iso(9020),
      type: 'event_msg',
      payload: { type: 'task_complete', turn_id: 'turn-1', duration_ms: 9020, time_to_first_token_ms: 1200 },
    });

    assert.equal(m.liveState(t0 + 10_000).state, 'done');
    assert.equal(m.liveState(t0 + 15_000).state, 'idle');

    const summary = m.summarizeTurn(m.focusTurn(), t0 + 10_000);
    assert.equal(summary.durationMs, 9020);
    assert.equal(summary.ttftMs, 1200);
    assert.ok(summary.segments.tools >= 3980 && summary.segments.tools <= 4000);
    assert.ok(summary.segments.model > 4000);
    assert.ok(Math.abs(summary.segments.model + summary.segments.tools + summary.segments.other - summary.durationMs) <= 2);
    assert.equal(summary.outputTokens, 484);
    assert.ok(summary.avgTps > 100 && summary.avgTps < 200);
    assert.ok(summary.costUsd > 0);

    // Compaction + second turn to verify compaction marker and positive growth calculation
    m.ingest({ timestamp: iso(12_000), type: 'compacted', payload: {} });
    m.ingest({ timestamp: iso(13_000), type: 'event_msg', payload: { type: 'task_started', turn_id: 'turn-2' } });
    m.ingest({
      timestamp: iso(15_000),
      type: 'event_msg',
      payload: {
        type: 'token_count',
        info: { model_context_window: 200_000, last_token_usage: { total_tokens: 30_000 } },
      },
    });
    m.ingest({ timestamp: iso(15_100), type: 'event_msg', payload: { type: 'task_complete', turn_id: 'turn-2', duration_ms: 2100 } });

    m.ingest({ timestamp: iso(20_000), type: 'event_msg', payload: { type: 'task_started', turn_id: 'turn-3' } });
    m.ingest({
      timestamp: iso(22_000),
      type: 'event_msg',
      payload: {
        type: 'token_count',
        info: { model_context_window: 200_000, last_token_usage: { total_tokens: 40_000 } },
      },
    });
    m.ingest({ timestamp: iso(22_100), type: 'event_msg', payload: { type: 'task_complete', turn_id: 'turn-3', duration_ms: 2100 } });

    const ctx = contextHealth(m, { now: t0 + 23_000 });
    assert.equal(ctx.available, true);
    assert.equal(ctx.used, 40_000);
    assert.equal(ctx.compactionCount, 1);
    assert.equal(ctx.compactions.length, 1);
    assert.equal(ctx.avgGrowthPerTurn, 10_000);
    assert.equal(ctx.turnsLeft, 16);
    assert.equal(ctx.level, 'ok');
  });
});
