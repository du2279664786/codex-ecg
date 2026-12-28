const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Two samples' resets_at values within this tolerance belong to the same window. */
const SAME_WINDOW_TOLERANCE_S = 120;
/** Need at least this much observed time before projecting a burn rate. */
const MIN_OBSERVED_MS = 5 * MINUTE;
const MAX_SAMPLES = 50000;

function normalizeWindow(w) {
  if (!w || !Number.isFinite(Number(w.used_percent))) return null;
  const resetsAt = Number(w.resets_at);
  const windowMinutes = Number(w.window_minutes);
  return {
    used: Math.max(0, Math.min(100, Number(w.used_percent))),
    windowMinutes: Number.isFinite(windowMinutes) ? windowMinutes : null,
    resetsAt: Number.isFinite(resetsAt) ? resetsAt : null, // unix seconds
  };
}

function sameWindow(a, b) {
  return a && b && a.resetsAt !== null && b.resetsAt !== null && Math.abs(a.resetsAt - b.resetsAt) <= SAME_WINDOW_TOLERANCE_S;
}

function startOfLocalDay(now) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * Account-wide rate-limit samples collected from every local rollout, with
 * reset-aware burn-rate forecasting for the 5-hour (primary) and weekly
 * (secondary) windows.
 */
export class QuotaHistory {
  constructor() {
    this.samples = [];
  }

  /** Add the `rate_limits` object from a `token_count` event observed at time `t` (ms). */
  add(t, rateLimits) {
    if (!rateLimits || !Number.isFinite(t)) return false;
    if (rateLimits.limit_id && rateLimits.limit_id !== 'codex') return false;
    const sample = {
      t,
      plan: rateLimits.plan_type || null,
      reached: rateLimits.rate_limit_reached_type || null,
      primary: normalizeWindow(rateLimits.primary),
      secondary: normalizeWindow(rateLimits.secondary),
    };
    if (!sample.primary && !sample.secondary) return false;

    // Insert in time order (almost always an append) and skip exact duplicates.
    let i = this.samples.length;
    while (i > 0 && this.samples[i - 1].t > t) i -= 1;
    const prev = this.samples[i - 1];
    if (prev && prev.t === t) return false;
    this.samples.splice(i, 0, sample);
    if (this.samples.length > MAX_SAMPLES) this.samples.splice(0, this.samples.length - MAX_SAMPLES);
    return true;
  }

  latest() {
    return this.samples[this.samples.length - 1] || null;
  }

  /** Used-% history of the current window for one limit kind (for sparklines). */
  windowSeries(kind, maxPoints = 60) {
    const latest = this.#latestFor(kind);
    if (!latest) return [];
    const points = this.samples
      .filter((s) => sameWindow(s[kind], latest[kind]))
      .map((s) => ({ t: s.t, used: s[kind].used }));
    if (points.length <= maxPoints) return points;
    const step = points.length / maxPoints;
    const out = [];
    for (let k = 0; k < maxPoints; k += 1) out.push(points[Math.floor(k * step)]);
    out[out.length - 1] = points[points.length - 1];
    return out;
  }

  #latestFor(kind) {
    for (let i = this.samples.length - 1; i >= 0; i -= 1) {
      if (this.samples[i][kind]) return this.samples[i];
    }
    return null;
  }

  /**
   * Forecast one window.
   * @param {'primary'|'secondary'} kind
   * @param {'30m'|'today'|'7d'} horizon which recent pace to project forward
   */
  forecast(kind, horizon = '30m', now = Date.now()) {
    const latest = this.#latestFor(kind);
    if (!latest) return { available: false };
    const w = latest[kind];
    const resetsAtMs = w.resetsAt !== null ? w.resetsAt * 1000 : null;
    const windowMs = w.windowMinutes !== null ? w.windowMinutes * MINUTE : null;
    const base = {
      available: true,
      kind,
      horizon,
      plan: latest.plan,
      windowMinutes: w.windowMinutes,
      sampledAt: latest.t,
      resetsAt: resetsAtMs,
    };

    if (resetsAtMs !== null && resetsAtMs <= now) {
      // The window rolled over after our last sample: nothing used yet as far as we know.
      return { ...base, usedPct: 0, remainingPct: 100, resetInMs: null, verdict: 'reset', ratePctPerHour: null, etaMs: null };
    }

    const usedPct = w.used;
    const remainingPct = 100 - usedPct;
    const resetInMs = resetsAtMs !== null ? resetsAtMs - now : null;
    const rate = horizon === '7d' ? this.#averagePace(kind, now) : this.#recentPace(kind, latest, horizon, now, windowMs);

    const out = { ...base, usedPct, remainingPct, resetInMs };
    if (!rate) return { ...out, verdict: 'insufficient', ratePctPerHour: null, etaMs: null };
    if (rate.perMs <= 0) return { ...out, verdict: 'idle', ratePctPerHour: 0, etaMs: null, observedMs: rate.observedMs };

    const etaMs = remainingPct / rate.perMs;
    const verdict = resetInMs === null || etaMs >= resetInMs ? 'ok' : 'risk';
    return {
      ...out,
      verdict,
      ratePctPerHour: rate.perMs * HOUR,
      etaMs,
      depletesAt: now + etaMs,
      observedMs: rate.observedMs,
    };
  }

  /** Wall-clock pace inside the current window since the horizon start. */
  #recentPace(kind, latest, horizon, now, windowMs) {
    const w = latest[kind];
    const horizonStart = horizon === 'today' ? startOfLocalDay(now) : now - 30 * MINUTE;
    const windowStart = w.resetsAt !== null && windowMs !== null ? w.resetsAt * 1000 - windowMs : null;

    let fromT;
    let fromUsed;
    if (windowStart !== null && windowStart >= horizonStart) {
      // The whole window lies inside the horizon: it started at 0%.
      fromT = windowStart;
      fromUsed = 0;
    } else {
      const inWindow = this.samples.filter((s) => sameWindow(s[kind], w));
      const before = inWindow.filter((s) => s.t <= horizonStart).pop();
      const anchor = before || inWindow[0];
      if (!anchor) return null;
      fromT = before ? horizonStart : anchor.t;
      fromUsed = anchor[kind].used;
    }
    const observedMs = now - fromT;
    if (observedMs < MIN_OBSERVED_MS) return null;
    return { perMs: Math.max(0, w.used - fromUsed) / observedMs, observedMs };
  }

  /** Average consumption over the last 7 days across window resets. */
  #averagePace(kind, now) {
    const from = now - 7 * DAY;
    const points = this.samples.filter((s) => s.t >= from && s[kind]);
    if (points.length < 2) return null;
    let consumed = 0;
    for (let i = 1; i < points.length; i += 1) {
      const a = points[i - 1][kind];
      const b = points[i][kind];
      consumed += sameWindow(a, b) ? Math.max(0, b.used - a.used) : b.used; // new window starts from 0
    }
    const observedMs = now - points[0].t;
    if (observedMs < MIN_OBSERVED_MS) return null;
    return { perMs: consumed / observedMs, observedMs };
  }
}
