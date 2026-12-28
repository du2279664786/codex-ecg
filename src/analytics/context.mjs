/**
 * Context-window health: current fill, recent trend, compaction markers, and a
 * rough "turns left" estimate from how much each recent turn added.
 */
export function contextHealth(model, { now = Date.now(), seriesSize = 40 } = {}) {
  const window = model.contextWindow || null;
  const last = model.contextSeries[model.contextSeries.length - 1] || null;
  if (!window || !last) {
    return { available: false };
  }
  const used = last.used;
  const pct = Math.min(1, used / window);
  const remaining = Math.max(0, window - used);

  // Context at the end of each completed turn, oldest -> newest.
  const ends = model.turns.filter((t) => t.contextEnd !== null && t.endedAt !== null).map((t) => t.contextEnd);
  const growth = [];
  for (let i = 1; i < ends.length; i += 1) {
    const d = ends[i] - ends[i - 1];
    if (d > 0) growth.push(d); // negative deltas are compactions, not growth
  }
  const recentGrowth = growth.slice(-8);
  const avgGrowthPerTurn = recentGrowth.length
    ? Math.round(recentGrowth.reduce((a, b) => a + b, 0) / recentGrowth.length)
    : null;
  const turnsLeft = avgGrowthPerTurn && avgGrowthPerTurn >= 500 ? Math.floor(remaining / avgGrowthPerTurn) : null;

  let level = 'ok';
  if (pct >= 0.85) level = 'high';
  else if (pct >= 0.6) level = 'watch';

  const series = model.contextSeries.slice(-seriesSize).map((p) => ({ t: p.t, used: p.used }));
  const since = series.length ? series[0].t : now;
  const compactions = model.compactions.filter((t) => t >= since);

  return {
    available: true,
    used,
    window,
    pct,
    remaining,
    avgGrowthPerTurn,
    turnsLeft,
    level,
    series,
    compactions,
    compactionCount: model.compactions.length,
  };
}
