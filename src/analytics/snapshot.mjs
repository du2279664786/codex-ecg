import { contextHealth } from './context.mjs';
import { estimateCostUsd } from '../config.mjs';

const HORIZONS = ['30m', 'today', '7d'];

function buildQuotaWindow(quotaHistory, kind, now) {
  const forecasts = {};
  for (const h of HORIZONS) {
    forecasts[h] = quotaHistory.forecast(kind, h, now);
  }
  const base = forecasts['30m'];
  if (!base.available) return { available: false, forecasts };
  return {
    available: true,
    kind,
    plan: base.plan,
    windowMinutes: base.windowMinutes,
    usedPct: base.usedPct,
    remainingPct: base.remainingPct,
    resetsAt: base.resetsAt,
    resetInMs: base.resetInMs,
    sampledAt: base.sampledAt,
    forecasts,
    series: quotaHistory.windowSeries(kind, 48),
  };
}

function buildSessionTotals(model, pricing) {
  if (!model) return null;
  const t = model.totals;
  const input = t ? Number(t.input_tokens || 0) : model.turns.reduce((a, x) => a + x.usage.input, 0);
  const cached = t ? Number(t.cached_input_tokens || 0) : model.turns.reduce((a, x) => a + x.usage.cached, 0);
  const output = t ? Number(t.output_tokens || 0) : model.turns.reduce((a, x) => a + x.usage.output, 0);
  const reasoning = t ? Number(t.reasoning_output_tokens || 0) : model.turns.reduce((a, x) => a + x.usage.reasoning, 0);
  const totalTokens = t ? Number(t.total_tokens || input + output) : input + output;
  const costUsd = model.turns.length
    ? model.turns.reduce((a, x) => a + x.costUsd, 0)
    : estimateCostUsd({ input_tokens: input, cached_input_tokens: cached, output_tokens: output }, model.model, pricing);
  return {
    model: model.model,
    effort: model.effort,
    turns: model.turns.length,
    responses: model.responses.length,
    totalTokens,
    inputTokens: input,
    cachedTokens: cached,
    outputTokens: output,
    reasoningTokens: reasoning,
    cacheHit: input > 0 ? cached / input : null,
    costUsd,
  };
}

/**
 * Assemble the compact JSON payload sent to the injected overlay (and used by
 * the standalone offline demo).
 */
export function buildSnapshot({ hub, threadId, allowFallback = true, config, now = Date.now(), connected = true }) {
  let entry = threadId ? hub.thread(threadId) : null;
  let effectiveId = entry?.id || threadId || null;
  // Handle brand-new client placeholder IDs (e.g. `local:client-new-thread:<uuid>`)
  // by falling back to desktop-last-route-v1 when a thread is selected on screen.
  if (!entry && (allowFallback || (typeof threadId === 'string' && threadId.includes('client-new-thread')))) {
    const fb = hub.fallbackThreadId();
    if (fb) {
      effectiveId = fb;
      entry = hub.thread(fb);
    }
  }
  const model = entry?.model || null;

  const liveRaw = model ? model.liveState(now) : { state: 'idle', since: null };
  const focusRaw = model ? model.focusTurn() : null;
  const focus = focusRaw ? model.summarizeTurn(focusRaw, now) : null;
  const recentTurns = model ? model.recentTurns(6, now) : [];
  const speed = model ? model.speedStats(28) : { last: null, avg: null, peak: null, series: [] };
  const context = model ? contextHealth(model, { now, seriesSize: 36 }) : { available: false };

  const primary = buildQuotaWindow(hub.quota, 'primary', now);
  const secondary = buildQuotaWindow(hub.quota, 'secondary', now);

  return {
    ts: now,
    connected,
    threadId: entry?.id || effectiveId || null,
    prefs: {
      language: config.language,
      reduceMotion: Boolean(config.reduceMotion),
      forecastHorizon: config.forecastHorizon || '30m',
      barAlign: config.barAlign || 'center',
      showCost: config.showCost !== false,
    },
    live: {
      state: liveRaw.state,
      since: liveRaw.since,
      elapsedMs: liveRaw.since && liveRaw.state !== 'idle' ? Math.max(0, now - liveRaw.since) : 0,
    },
    context,
    speed,
    turn: focus,
    recentTurns,
    session: buildSessionTotals(model, config.pricing),
    quota: {
      plan: primary.plan || secondary.plan || null,
      primary,
      secondary,
    },
  };
}
