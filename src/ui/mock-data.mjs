/**
 * Synthetic demo telemetry snapshots (zero personal or local session data).
 * Matches the exact schema produced by `buildSnapshot()` in `src/analytics/snapshot.mjs`.
 */
export function buildDemoScenarios(now = Date.now()) {
  const min = 60_000;
  const hour = 60 * min;

  const baseSpeedSeries = Array.from({ length: 24 }, (_, i) => ({
    t: now - (24 - i) * 35_000,
    tps: Math.round((84 + Math.sin(i * 0.55) * 28 + (i % 4 === 0 ? 18 : 0)) * 10) / 10,
    cache: Math.round((0.88 + Math.sin(i * 0.3) * 0.09) * 1000) / 1000,
  }));

  const baseCtxSeries = [
    22000, 31500, 44200, 58100, 74800, 91200, 114500, 138000, 169000, 198400,
    78200, 89500, 102400, 116800, 129100, 141300, 152400, 165900,
  ].map((used, i, arr) => ({ t: now - (arr.length - i) * 90_000, used }));
  const compactionAt = baseCtxSeries[10].t;

  const q5Series = Array.from({ length: 18 }, (_, i) => ({
    t: now - (18 - i) * 10 * min,
    used: Math.min(95, Math.round(4 + i * 1.1)),
  }));
  const q7Series = Array.from({ length: 20 }, (_, i) => ({
    t: now - (20 - i) * 4 * hour,
    used: Math.min(95, Math.round(8 + i * 1.4)),
  }));

  const recentTurns = [
    {
      id: 'demo-t6',
      running: false,
      aborted: false,
      startedAt: now - 52_000,
      endedAt: now - 10_000,
      durationMs: 42_100,
      ttftMs: 2_380,
      segments: { model: 19_400, tools: 18_900, other: 3_800 },
      toolCount: 6,
      inputTokens: 165_900,
      cachedTokens: 158_400,
      outputTokens: 3_840,
      reasoningTokens: 620,
      cacheHit: 0.9548,
      costUsd: 0.067,
      avgTps: 118.4,
      peakTps: 146.2,
    },
    {
      id: 'demo-t5',
      running: false,
      aborted: false,
      startedAt: now - 210_000,
      endedAt: now - 70_000,
      durationMs: 140_200,
      ttftMs: 3_120,
      segments: { model: 34_600, tools: 91_400, other: 14_200 },
      toolCount: 14,
      inputTokens: 421_000,
      cachedTokens: 407_200,
      outputTokens: 4_120,
      reasoningTokens: 890,
      cacheHit: 0.9672,
      costUsd: 0.11,
      avgTps: 98.2,
      peakTps: 132.5,
    },
    {
      id: 'demo-t4',
      running: false,
      aborted: false,
      startedAt: now - 330_000,
      endedAt: now - 308_000,
      durationMs: 21_800,
      ttftMs: 1_850,
      segments: { model: 19_900, tools: 1_100, other: 800 },
      toolCount: 1,
      inputTokens: 129_100,
      cachedTokens: 122_300,
      outputTokens: 1_960,
      reasoningTokens: 310,
      cacheHit: 0.9473,
      costUsd: 0.043,
      avgTps: 111.7,
      peakTps: 129.0,
    },
  ];

  const makeQuota = ({ q5Rem, q7Rem, risk5h, risk7d }) => ({
    plan: 'plus',
    primary: {
      available: true,
      kind: 'primary',
      plan: 'plus',
      windowMinutes: 300,
      usedPct: 100 - q5Rem,
      remainingPct: q5Rem,
      resetsAt: now + 2.4 * hour,
      resetInMs: 2.4 * hour,
      sampledAt: now - 5000,
      series: q5Series,
      forecasts: {
        '30m': {
          available: true,
          verdict: risk5h ? 'risk' : 'ok',
          ratePctPerHour: risk5h ? 24.5 : 9.2,
          etaMs: risk5h ? 1.5 * hour : 4.6 * hour,
        },
        today: {
          available: true,
          verdict: 'ok',
          ratePctPerHour: 11.4,
          etaMs: 3.8 * hour,
        },
        '7d': {
          available: true,
          verdict: 'ok',
          ratePctPerHour: 7.8,
          etaMs: 5.2 * hour,
        },
      },
    },
    secondary: {
      available: true,
      kind: 'secondary',
      plan: 'plus',
      windowMinutes: 10080,
      usedPct: 100 - q7Rem,
      remainingPct: q7Rem,
      resetsAt: now + 3.6 * 24 * hour,
      resetInMs: 3.6 * 24 * hour,
      sampledAt: now - 5000,
      series: q7Series,
      forecasts: {
        '30m': {
          available: true,
          verdict: risk7d ? 'risk' : 'ok',
          ratePctPerHour: risk7d ? 1.4 : 0.45,
          etaMs: risk7d ? 2.1 * 24 * hour : 5.4 * 24 * hour,
        },
        today: {
          available: true,
          verdict: risk7d ? 'risk' : 'ok',
          ratePctPerHour: risk7d ? 1.1 : 0.52,
          etaMs: risk7d ? 2.6 * 24 * hour : 4.9 * 24 * hour,
        },
        '7d': {
          available: true,
          verdict: risk7d ? 'risk' : 'ok',
          ratePctPerHour: risk7d ? 0.95 : 0.48,
          etaMs: risk7d ? 2.9 * 24 * hour : 5.1 * 24 * hour,
        },
      },
    },
  });

  const shared = {
    ts: now,
    connected: true,
    threadId: 'demo-session',
    prefs: { language: 'zh', reduceMotion: false, forecastHorizon: '30m', showCost: true },
    speed: { last: 118.4, avg: 106.2, peak: 146.2, series: baseSpeedSeries },
    recentTurns,
    session: {
      model: 'gpt-6.3-astra',
      effort: 'high',
      turns: 18,
      responses: 64,
      totalTokens: 3_420_000,
      inputTokens: 3_340_000,
      cachedTokens: 3_198_000,
      outputTokens: 80_000,
      reasoningTokens: 12_400,
      cacheHit: 0.9575,
      costUsd: 1.38,
    },
  };

  return {
    generating: {
      ...shared,
      live: { state: 'generating', since: now - 9_400, elapsedMs: 9_400 },
      context: {
        available: true,
        used: 165_900,
        window: 258_400,
        pct: 165_900 / 258_400,
        remaining: 92_500,
        avgGrowthPerTurn: 8_400,
        turnsLeft: 11,
        level: 'watch',
        series: baseCtxSeries,
        compactions: [compactionAt],
        compactionCount: 1,
      },
      turn: { ...recentTurns[0], running: true },
      quota: makeQuota({ q5Rem: 82, q7Rem: 68, risk5h: false, risk7d: false }),
    },
    thinking: {
      ...shared,
      live: { state: 'thinking', since: now - 5_200, elapsedMs: 5_200 },
      context: {
        available: true,
        used: 92_400,
        window: 258_400,
        pct: 92_400 / 258_400,
        remaining: 166_000,
        avgGrowthPerTurn: 6_200,
        turnsLeft: 26,
        level: 'ok',
        series: baseCtxSeries.slice(0, 8),
        compactions: [],
        compactionCount: 0,
      },
      turn: {
        ...recentTurns[2],
        running: true,
        ttftMs: 4_820,
        segments: { model: 18_200, tools: 400, other: 1_200 },
      },
      quota: makeQuota({ q5Rem: 89, q7Rem: 74, risk5h: false, risk7d: false }),
    },
    tool: {
      ...shared,
      live: { state: 'tool', since: now - 14_300, elapsedMs: 14_300 },
      context: {
        available: true,
        used: 165_900,
        window: 258_400,
        pct: 165_900 / 258_400,
        remaining: 92_500,
        avgGrowthPerTurn: 8_400,
        turnsLeft: 11,
        level: 'watch',
        series: baseCtxSeries,
        compactions: [compactionAt],
        compactionCount: 1,
      },
      turn: { ...recentTurns[1], running: true },
      quota: makeQuota({ q5Rem: 71, q7Rem: 63, risk5h: false, risk7d: false }),
    },
    warning: {
      ...shared,
      live: { state: 'done', since: now - 1_200, elapsedMs: 1_200 },
      context: {
        available: true,
        used: 229_800,
        window: 258_400,
        pct: 229_800 / 258_400,
        remaining: 28_600,
        avgGrowthPerTurn: 9_100,
        turnsLeft: 3,
        level: 'high',
        series: [...baseCtxSeries, { t: now - 30_000, used: 204_000 }, { t: now, used: 229_800 }],
        compactions: [compactionAt],
        compactionCount: 1,
      },
      turn: recentTurns[0],
      quota: makeQuota({ q5Rem: 21, q7Rem: 32, risk5h: true, risk7d: true }),
    },
    idle: {
      ...shared,
      live: { state: 'idle', since: now - 60_000, elapsedMs: 0 },
      context: {
        available: true,
        used: 88_200,
        window: 258_400,
        pct: 88_200 / 258_400,
        remaining: 170_200,
        avgGrowthPerTurn: 5_800,
        turnsLeft: 29,
        level: 'ok',
        series: baseCtxSeries.slice(0, 7),
        compactions: [],
        compactionCount: 0,
      },
      turn: recentTurns[2],
      quota: makeQuota({ q5Rem: 94, q7Rem: 88, risk5h: false, risk7d: false }),
    },
  };
}
