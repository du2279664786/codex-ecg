import { estimateCostUsd } from '../config.mjs';

/** Item types (from `item_completed`) that represent the model itself producing output. */
const MODEL_ITEMS = new Set(['Reasoning', 'AgentMessage']);
/** Item types that are neither model output nor tool work. */
const NON_TOOL_ITEMS = new Set(['UserMessage', 'FunctionCallOutput', 'HookPrompt']);
/** Response items that mean "the model just asked for a tool". */
const TOOL_REQUEST_ITEMS = new Set([
  'custom_tool_call',
  'function_call',
  'local_shell_call',
  'web_search_call',
  'tool_search_call',
]);

const MAX_TURNS = 200;
const MAX_RESPONSES = 400;
const MAX_CONTEXT_POINTS = 400;
/** A response must stream for at least this long, with this many tokens, to yield a speed sample. */
const MIN_DECODE_MS = 300;
const MIN_SPEED_TOKENS = 16;
/** How long the "done" state lingers before going back to idle. */
const DONE_LINGER_MS = 4000;
/** Running states older than this (without new log lines) are treated as stale. */
const STALE_MODEL_MS = 15 * 60 * 1000;
const STALE_TOOL_MS = 6 * 60 * 60 * 1000;

function toMs(value) {
  const t = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(t) ? t : null;
}

function parseMaybeJson(value) {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function pushCapped(list, value, cap) {
  list.push(value);
  if (list.length > cap) list.splice(0, list.length - cap);
}

/** Total length of the union of [start, end] intervals, clipped to [lo, hi]. */
export function unionLength(intervals, lo = -Infinity, hi = Infinity) {
  const clipped = intervals
    .map(([s, e]) => [Math.max(s, lo), Math.min(e, hi)])
    .filter(([s, e]) => e > s)
    .sort((a, b) => a[0] - b[0]);
  let total = 0;
  let curS = null;
  let curE = null;
  for (const [s, e] of clipped) {
    if (curE === null || s > curE) {
      if (curE !== null) total += curE - curS;
      curS = s;
      curE = e;
    } else if (e > curE) {
      curE = e;
    }
  }
  if (curE !== null) total += curE - curS;
  return total;
}

function newTurn(id, startedAt) {
  return {
    id,
    startedAt,
    endedAt: null,
    durationMs: null,
    ttftMs: null,
    aborted: false,
    responses: [],
    toolIntervals: [],
    openCalls: new Map(),
    toolCount: 0,
    requestStart: startedAt,
    firstTokenAt: null,
    usage: { input: 0, cached: 0, output: 0, reasoning: 0 },
    costUsd: 0,
    contextEnd: null,
    lastEventAt: startedAt,
  };
}

/**
 * Incrementally folds one Codex rollout (`~/.codex/sessions/**.jsonl`) into
 * turn timelines, speed samples, context history and a live activity state.
 * It is a pure state machine: feed it parsed JSONL records in file order.
 */
export class ThreadModel {
  constructor({ pricing } = {}) {
    this.pricing = pricing;
    this.threadId = null;
    this.model = null;
    this.effort = null;
    this.contextWindow = null;
    this.turns = [];
    this.turnById = new Map();
    this.current = null;
    this.responses = [];
    this.contextSeries = [];
    this.compactions = [];
    this.totals = null;
    this.live = { state: 'idle', since: null };
    this.lastEventAt = null;
  }

  ingest(record) {
    if (!record || typeof record !== 'object') return;
    const t = toMs(record.timestamp);
    if (t === null) return;
    this.lastEventAt = t;
    const p = record.payload || {};

    switch (record.type) {
      case 'turn_context':
        if (p.model) this.model = p.model;
        if (p.effort) this.effort = p.effort;
        return;
      case 'compacted':
        pushCapped(this.compactions, t, 100);
        return;
      case 'token_usage_record':
        this.#onResponseEnd(t, p);
        return;
      case 'response_item':
        this.#onResponseItem(t, p);
        return;
      case 'event_msg':
        this.#onEvent(t, p);
        return;
      default:
    }
  }

  #setLive(state, t) {
    if (this.live.state !== state) this.live = { state, since: t };
  }

  #turnFor(turnId) {
    return (turnId && this.turnById.get(turnId)) || this.current;
  }

  #onEvent(t, p) {
    switch (p.type) {
      case 'task_started': {
        const turn = newTurn(p.turn_id || `turn-${t}`, t);
        this.turns.push(turn);
        this.turnById.set(turn.id, turn);
        if (this.turns.length > MAX_TURNS) {
          const removed = this.turns.splice(0, this.turns.length - MAX_TURNS);
          for (const r of removed) this.turnById.delete(r.id);
        }
        this.current = turn;
        if (p.model_context_window) this.contextWindow = num(p.model_context_window);
        this.#setLive('thinking', t);
        return;
      }
      case 'item_completed': {
        const turn = this.#turnFor(p.turn_id);
        const item = parseMaybeJson(p.item) || {};
        const s = toMs(p.started_at_ms);
        const e = toMs(p.completed_at_ms) ?? t;
        if (p.thread_id && !this.threadId) this.threadId = p.thread_id;
        if (!turn) return;
        turn.lastEventAt = t;
        if (MODEL_ITEMS.has(item.type)) {
          if (s !== null && s >= turn.requestStart - 50) {
            turn.firstTokenAt = turn.firstTokenAt === null ? s : Math.min(turn.firstTokenAt, s);
          }
          if (turn === this.current && this.live.state !== 'tool') this.#setLive('generating', e);
        } else if (item.type === 'UserMessage') {
          turn.requestStart = Math.max(turn.requestStart, e);
        } else if (item.type && !NON_TOOL_ITEMS.has(item.type)) {
          if (s !== null && e >= s) turn.toolIntervals.push([s, e]);
          turn.toolCount += 1;
          turn.requestStart = Math.max(turn.requestStart, e);
          if (turn === this.current) this.#setLive('thinking', e);
        }
        return;
      }
      case 'token_count': {
        const info = p.info;
        if (info && info.last_token_usage) {
          if (info.model_context_window) this.contextWindow = num(info.model_context_window);
          const used = num(info.last_token_usage.total_tokens);
          pushCapped(this.contextSeries, { t, used }, MAX_CONTEXT_POINTS);
          if (info.total_token_usage) this.totals = info.total_token_usage;
          if (this.current) this.current.contextEnd = used;
        }
        return;
      }
      case 'task_complete':
      case 'turn_aborted': {
        const turn = this.#turnFor(p.turn_id);
        if (turn) {
          turn.endedAt = t;
          turn.durationMs = Number.isFinite(p.duration_ms) ? p.duration_ms : t - turn.startedAt;
          if (Number.isFinite(p.time_to_first_token_ms)) turn.ttftMs = p.time_to_first_token_ms;
          turn.aborted = p.type === 'turn_aborted';
          turn.lastEventAt = t;
        }
        if (!turn || turn === this.current) {
          this.current = null;
          this.#setLive(p.type === 'turn_aborted' ? 'idle' : 'done', t);
        }
        return;
      }
      default:
    }
  }

  #onResponseItem(t, p) {
    if (p.type === 'compaction') {
      pushCapped(this.compactions, t, 100);
      return;
    }
    const turn = this.current;
    if (!turn) return;
    turn.lastEventAt = t;
    if (TOOL_REQUEST_ITEMS.has(p.type)) {
      if (p.call_id) turn.openCalls.set(p.call_id, t);
      this.#setLive('tool', t);
    } else if (
      (p.type === 'custom_tool_call_output' || p.type === 'function_call_output') &&
      p.call_id &&
      turn.openCalls.has(p.call_id)
    ) {
      const start = turn.openCalls.get(p.call_id);
      turn.openCalls.delete(p.call_id);
      if (t >= start) turn.toolIntervals.push([start, t]);
      turn.requestStart = Math.max(turn.requestStart, t);
      if (turn.openCalls.size === 0 && this.live.state === 'tool') this.#setLive('thinking', t);
    }
  }

  #onResponseEnd(t, p) {
    if (p.thread_id && !this.threadId) this.threadId = p.thread_id;
    if (p.model) this.model = p.model;
    const turn = this.#turnFor(p.turn_id);
    const usage = p.usage || p.turn_token_usage;
    if (!turn || !usage) return;
    const response = {
      t,
      turnId: turn.id,
      model: p.model || this.model,
      input: num(usage.input_tokens),
      cached: num(usage.cached_input_tokens),
      output: num(usage.output_tokens),
      reasoning: num(usage.reasoning_output_tokens),
      ttftMs: null,
      decodeMs: null,
      tps: null,
    };
    if (turn.firstTokenAt !== null) {
      response.ttftMs = Math.max(0, turn.firstTokenAt - turn.requestStart);
      response.decodeMs = Math.max(0, t - turn.firstTokenAt);
      if (response.decodeMs >= MIN_DECODE_MS && response.output >= MIN_SPEED_TOKENS) {
        response.tps = (response.output * 1000) / response.decodeMs;
      }
    } else {
      response.ttftMs = null;
      response.decodeMs = null;
    }
    response.spanMs = Math.max(0, t - turn.requestStart);
    turn.responses.push(response);
    pushCapped(this.responses, response, MAX_RESPONSES);
    turn.usage.input += response.input;
    turn.usage.cached += response.cached;
    turn.usage.output += response.output;
    turn.usage.reasoning += response.reasoning;
    turn.costUsd += estimateCostUsd(usage, response.model, this.pricing);
    turn.requestStart = t;
    turn.firstTokenAt = null;
    turn.lastEventAt = t;
    if (turn === this.current && this.live.state === 'generating') this.#setLive('thinking', t);
  }

  /** Effective live state at `now`, with the "done" linger and staleness guard applied. */
  liveState(now = Date.now()) {
    const { state, since } = this.live;
    if (state === 'done') {
      return now - since > DONE_LINGER_MS ? { state: 'idle', since: since + DONE_LINGER_MS } : { state, since };
    }
    if (state === 'idle') return { state, since };
    const last = this.current?.lastEventAt ?? this.lastEventAt ?? since;
    const limit = state === 'tool' ? STALE_TOOL_MS : STALE_MODEL_MS;
    if (now - last > limit) return { state: 'idle', since: last };
    return { state, since };
  }

  /** Time breakdown and token stats for one turn. */
  summarizeTurn(turn, now = Date.now()) {
    const running = turn.endedAt === null && turn === this.current;
    const end = turn.endedAt ?? (running ? now : turn.lastEventAt);
    const duration = turn.durationMs ?? Math.max(0, end - turn.startedAt);

    let modelMs = 0;
    let firstTokenWaitMs = 0;
    let decodeMs = 0;
    let speedTokens = 0;
    for (const r of turn.responses) {
      modelMs += r.spanMs;
      if (r.ttftMs !== null) firstTokenWaitMs += r.ttftMs;
      if (r.tps !== null) {
        decodeMs += r.decodeMs;
        speedTokens += r.output;
      }
    }
    // A response still in flight counts as model time.
    if (running && this.live.state !== 'tool') {
      const lastToolEnd = turn.toolIntervals.reduce((m, [, e]) => Math.max(m, e), -Infinity);
      const pendingStart = Math.max(turn.requestStart, lastToolEnd);
      if (now > pendingStart) modelMs += now - pendingStart;
    }
    const openTool = running && this.live.state === 'tool' ? [[this.live.since, now]] : [];
    let toolsMs = unionLength([...turn.toolIntervals, ...openTool], turn.startedAt, turn.startedAt + duration);
    const busy = modelMs + toolsMs;
    if (busy > duration && busy > 0) {
      const scale = duration / busy;
      modelMs *= scale;
      toolsMs *= scale;
    }
    const otherMs = Math.max(0, duration - modelMs - toolsMs);
    const speeds = turn.responses.map((r) => r.tps).filter((v) => v !== null);

    return {
      id: turn.id,
      running,
      aborted: turn.aborted,
      startedAt: turn.startedAt,
      endedAt: turn.endedAt,
      durationMs: Math.round(duration),
      ttftMs: turn.ttftMs ?? turn.responses.find((r) => r.ttftMs !== null)?.ttftMs ?? null,
      segments: {
        model: Math.round(modelMs),
        tools: Math.round(toolsMs),
        other: Math.round(otherMs),
      },
      firstTokenWaitMs: Math.round(firstTokenWaitMs),
      responses: turn.responses.length,
      toolCount: turn.toolCount,
      inputTokens: turn.usage.input,
      cachedTokens: turn.usage.cached,
      outputTokens: turn.usage.output,
      reasoningTokens: turn.usage.reasoning,
      cacheHit: turn.usage.input > 0 ? turn.usage.cached / turn.usage.input : null,
      costUsd: turn.costUsd,
      avgTps: decodeMs > 0 ? (speedTokens * 1000) / decodeMs : null,
      peakTps: speeds.length ? Math.max(...speeds) : null,
    };
  }

  /** The turn to show in the "current turn" panel: running turn, else the latest one. */
  focusTurn() {
    return this.current || this.turns[this.turns.length - 1] || null;
  }

  recentTurns(limit = 6, now = Date.now()) {
    return this.turns
      .filter((t) => t.endedAt !== null)
      .slice(-limit)
      .reverse()
      .map((t) => this.summarizeTurn(t, now));
  }

  speedStats(windowSize = 30) {
    const samples = this.responses.filter((r) => r.tps !== null).slice(-windowSize);
    const series = this.responses.slice(-windowSize).map((r) => ({
      t: r.t,
      tps: r.tps === null ? null : Math.round(r.tps * 10) / 10,
      cache: r.input > 0 ? Math.round((r.cached / r.input) * 1000) / 1000 : null,
    }));
    let tokens = 0;
    let ms = 0;
    for (const r of samples) {
      tokens += r.output;
      ms += r.decodeMs;
    }
    return {
      last: samples.length ? samples[samples.length - 1].tps : null,
      avg: ms > 0 ? (tokens * 1000) / ms : null,
      peak: samples.length ? Math.max(...samples.map((r) => r.tps)) : null,
      series,
    };
  }
}
