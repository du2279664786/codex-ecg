(() => {
  if (globalThis.__codexEcg && typeof globalThis.__codexEcg.destroy === 'function') {
    globalThis.__codexEcg.destroy();
  }

  const HOST_ID = 'codex-ecg-host';
  const I18N = {
    zh: {
      states: {
        idle: '空闲',
        thinking: '思考中',
        generating: '生成中',
        tool: '执行工具',
        done: '已完成',
      },
      ctxTitle: '上下文健康度',
      ctxLevels: { ok: '健康', watch: '注意', high: '偏高' },
      ctxRemain: '剩余空间',
      ctxGrowth: '每轮均增',
      ctxTurnsLeft: '预计还能聊',
      ctxCompactions: '历史压缩',
      ctxTrend: '最近上下文变化',
      ctxCompactionMark: '压缩节点',
      ctxTurnsUnit: '轮',
      ctxNoData: '暂无上下文数据',
      ctxTipWatch: '上下文已过半，长任务前可考虑新开对话或整理上下文',
      ctxTipHigh: '接近窗口上限，下轮可能触发上下文压缩',
      pulseTitle: '本轮工作脉搏',
      pulseRunning: '进行中',
      pulseModel: '模型响应',
      pulseTools: '工具执行',
      pulseOther: '其他等待',
      pulseTtft: '首字延迟',
      pulseToolCalls: '调用工具',
      pulseOutTok: '输出 Token',
      pulseCache: '缓存命中',
      pulseSpeedChart: '近期速度与缓存命中',
      pulseAvg: '均速',
      pulsePeak: '峰值',
      pulseLast: '最近',
      pulseEst: '估算',
      pulseDiagTools: '本轮主要耗时来自工具执行',
      pulseDiagModel: '本轮主要耗时来自模型推理与生成',
      pulseDiagTtft: '首字等待偏长，建议关注排队或思考深度',
      pulseDiagBalanced: '模型与工具耗时较为均衡',
      pulseRecent: '最近回合小票',
      pulseNoTurn: '等待本会话第一条响应…',
      pulseSession: '本会话累计',
      pulseInput: '输入',
      pulseCached: '缓存',
      pulseOutput: '输出',
      pulseReason: '思考',
      pulseRefCost: 'API 参考费',
      pulseCostNote: '按公开 API 费率估算，非订阅实际扣费',
      quotaTitle: '额度续航预测',
      quota5h: '5 小时额度',
      quota7d: '每周额度',
      quotaRemain: '剩余',
      quotaReset: '距离重置',
      quotaBurn: '消耗速度',
      quotaRunway: '预计可用',
      quotaH30m: '30分',
      quotaHToday: '今日',
      quotaH7d: '7天',
      verdicts: {
        ok: '按当前速度可撑到重置',
        risk: '按当前速度可能提前耗尽',
        insufficient: '样本不足，暂不做预测',
        idle: '当前窗口暂无新增消耗',
        reset: '窗口已重置，等待新采样',
      },
      quotaNote: '基于本地日志跨会话采样估算',
      quotaNoData: '未检测到额度记录',
      motionOn: '波形开',
      motionOff: '静态',
      alignLabels: { left: '靠左', center: '居中', right: '靠右' },
      langSwitch: 'EN',
      disconnected: '已断开',
    },
    en: {
      states: {
        idle: 'Idle',
        thinking: 'Thinking',
        generating: 'Generating',
        tool: 'Running tool',
        done: 'Done',
      },
      ctxTitle: 'Context Health',
      ctxLevels: { ok: 'Healthy', watch: 'Watch', high: 'High' },
      ctxRemain: 'Remaining',
      ctxGrowth: 'Avg / turn',
      ctxTurnsLeft: 'Est. turns left',
      ctxCompactions: 'Compactions',
      ctxTrend: 'Recent context trend',
      ctxCompactionMark: 'Compaction',
      ctxTurnsUnit: 'turns',
      ctxNoData: 'No context telemetry yet',
      ctxTipWatch: 'Context is past 60%; consider compacting before a new phase',
      ctxTipHigh: 'Near window limit — automatic compaction may trigger soon',
      pulseTitle: 'Turn Pulse & Timeline',
      pulseRunning: 'Live',
      pulseModel: 'Model',
      pulseTools: 'Tools',
      pulseOther: 'Wait / other',
      pulseTtft: 'TTFT',
      pulseToolCalls: 'Tool calls',
      pulseOutTok: 'Output',
      pulseCache: 'Cache hit',
      pulseSpeedChart: 'Recent Speed & Cache Hit',
      pulseAvg: 'Avg',
      pulsePeak: 'Peak',
      pulseLast: 'Last',
      pulseEst: 'est.',
      pulseDiagTools: 'Tool execution dominated this turn',
      pulseDiagModel: 'Model reasoning & generation dominated this turn',
      pulseDiagTtft: 'High time-to-first-token wait on this turn',
      pulseDiagBalanced: 'Balanced time split between model and tools',
      pulseRecent: 'Recent Turn Receipts',
      pulseNoTurn: 'Waiting for first turn in this thread…',
      pulseSession: 'Session total',
      pulseInput: 'Input',
      pulseCached: 'Cached',
      pulseOutput: 'Output',
      pulseReason: 'Reasoning',
      pulseRefCost: 'API ref cost',
      pulseCostNote: 'Estimated at API list rates; separate from subscription billing',
      quotaTitle: 'Quota Forecast',
      quota5h: '5-Hour Limit',
      quota7d: 'Weekly Limit',
      quotaRemain: 'left',
      quotaReset: 'Resets in',
      quotaBurn: 'Burn rate',
      quotaRunway: 'Est. runway',
      quotaH30m: '30m',
      quotaHToday: 'Today',
      quotaH7d: '7d',
      verdicts: {
        ok: 'On track to reach reset',
        risk: 'May exhaust before reset',
        insufficient: 'Not enough samples yet',
        idle: 'No burn in this horizon',
        reset: 'Window reset, awaiting sample',
      },
      quotaNote: 'Estimated from cross-session local rate-limit samples',
      quotaNoData: 'No quota samples yet',
      motionOn: 'ECG On',
      motionOff: 'Static',
      alignLabels: { left: 'Left', center: 'Center', right: 'Right' },
      langSwitch: '中文',
      disconnected: 'Offline',
    },
  };

  const STATE_COLORS = {
    idle: { stroke: '#8b95a5', glow: 'rgba(139,149,165,0.22)' },
    thinking: { stroke: '#a78bfa', glow: 'rgba(167,139,250,0.34)' },
    generating: { stroke: '#38bdf8', glow: 'rgba(56,189,248,0.38)' },
    tool: { stroke: '#f59e0b', glow: 'rgba(245,158,11,0.36)' },
    done: { stroke: '#34d399', glow: 'rgba(52,211,153,0.32)' },
  };

  const CSS = `
    :host {
      all: initial;
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 2147483000;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", system-ui, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .root {
      --bg: rgba(24, 24, 27, 0.92);
      --bg-card: rgba(28, 28, 32, 0.96);
      --bg-soft: rgba(255, 255, 255, 0.055);
      --bg-hover: rgba(255, 255, 255, 0.09);
      --border: rgba(255, 255, 255, 0.11);
      --border-soft: rgba(255, 255, 255, 0.07);
      --fg: rgba(244, 244, 246, 0.93);
      --fg-dim: rgba(196, 198, 208, 0.72);
      --fg-mute: rgba(154, 158, 172, 0.56);
      --shadow: 0 12px 34px rgba(0, 0, 0, 0.42), 0 2px 8px rgba(0, 0, 0, 0.28);
      --green: #34d399;
      --amber: #f59e0b;
      --red: #f87171;
      --blue: #38bdf8;
      --violet: #a78bfa;
      --slate: #64748b;
    }
    .root[data-theme="light"] {
      --bg: rgba(255, 255, 255, 0.92);
      --bg-card: rgba(255, 255, 255, 0.97);
      --bg-soft: rgba(15, 23, 42, 0.045);
      --bg-hover: rgba(15, 23, 42, 0.08);
      --border: rgba(15, 23, 42, 0.12);
      --border-soft: rgba(15, 23, 42, 0.07);
      --fg: rgba(17, 24, 39, 0.92);
      --fg-dim: rgba(71, 85, 105, 0.85);
      --fg-mute: rgba(100, 116, 139, 0.72);
      --shadow: 0 12px 32px rgba(15, 23, 42, 0.14), 0 2px 8px rgba(15, 23, 42, 0.08);
      --green: #059669;
      --amber: #d97706;
      --red: #dc2626;
      --blue: #0284c7;
      --violet: #7c3aed;
      --slate: #94a3b8;
    }
    * { box-sizing: border-box; }

    .strip {
      position: fixed;
      display: none;
      align-items: center;
      gap: 2px;
      height: 30px;
      padding: 0 4px;
      border-radius: 999px;
      color: var(--fg);
      font-family: -apple-system, "system-ui", "Segoe UI", sans-serif;
      font-size: 13px;
      font-weight: 430;
      line-height: 18px;
      font-variant-numeric: tabular-nums;
      pointer-events: auto;
      user-select: none;
      transition: opacity 140ms ease;
    }
    .strip.dock-top {
      background: var(--bg);
      border: 1px solid var(--border);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow: 0 4px 14px rgba(0,0,0,0.18);
      padding: 0 6px;
    }
    .strip.visible { display: inline-flex; }

    .seg {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 28px;
      padding: 0 8px;
      border-radius: 999px;
      cursor: pointer;
      color: var(--fg-dim);
      transition: background 120ms ease, color 120ms ease;
      white-space: nowrap;
    }
    .seg:hover, .seg.active {
      background: var(--bg-hover);
      color: var(--fg);
    }
    .sep {
      width: 1px;
      height: 12px;
      background: var(--border-soft);
      margin: 0 1px;
      flex-shrink: 0;
    }
    .ring {
      width: 14px;
      height: 14px;
      flex-shrink: 0;
      transform: rotate(-90deg);
    }
    .ring-track { fill: none; stroke: var(--border); stroke-width: 2.2; }
    .ring-fill { fill: none; stroke-width: 2.2; stroke-linecap: round; transition: stroke-dashoffset 260ms ease, stroke 200ms ease; }
    .ecg-svg {
      width: 36px;
      height: 17px;
      display: block;
      flex-shrink: 0;
      overflow: visible;
    }
    .ecg-path {
      fill: none;
      stroke-width: 1.55;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .val { font-weight: 460; color: var(--fg-dim); }
    .seg:hover .val, .seg.active .val { color: var(--fg); }
    .unit { font-size: 12px; color: var(--fg-mute); }
    .dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .q-pair { display: inline-flex; align-items: center; gap: 8px; }
    .q-item { display: inline-flex; align-items: center; gap: 4px; }
    .q-lbl { font-size: 12px; color: var(--fg-mute); }

    /* Compact & minimal responsive rules */
    .strip[data-mode="compact"] .ecg-svg { width: 24px; }
    .strip[data-mode="compact"] .unit-full { display: none; }
    .strip[data-mode="compact"] .q-lbl { display: none; }
    .strip[data-mode="minimal"] .seg-quota,
    .strip[data-mode="minimal"] .sep-2,
    .strip[data-mode="minimal"] .unit-full,
    .strip[data-mode="minimal"] .speed-txt { display: none; }

    /* Popover card */
    .popover {
      position: fixed;
      width: 326px;
      max-width: calc(100vw - 24px);
      max-height: min(500px, calc(100vh - 96px));
      overflow-y: auto;
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 14px;
      box-shadow: var(--shadow);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      color: var(--fg);
      font-size: 12px;
      line-height: 1.45;
      font-variant-numeric: tabular-nums;
      padding: 13px 14px 12px;
      pointer-events: auto;
      opacity: 0;
      transform: translateY(5px);
      transition: opacity 130ms ease, transform 130ms ease;
      display: none;
    }
    .popover.open {
      display: block;
      opacity: 1;
      transform: translateY(0);
    }
    .pop-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 10px;
    }
    .pop-title {
      font-size: 12.5px;
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .badge {
      font-size: 10.5px;
      font-weight: 500;
      padding: 2px 7px;
      border-radius: 999px;
      background: var(--bg-soft);
      color: var(--fg-dim);
      border: 1px solid var(--border-soft);
    }
    .badge.ok { color: var(--green); border-color: color-mix(in srgb, var(--green) 35%, transparent); background: color-mix(in srgb, var(--green) 11%, transparent); }
    .badge.watch, .badge.risk { color: var(--amber); border-color: color-mix(in srgb, var(--amber) 35%, transparent); background: color-mix(in srgb, var(--amber) 11%, transparent); }
    .badge.high { color: var(--red); border-color: color-mix(in srgb, var(--red) 35%, transparent); background: color-mix(in srgb, var(--red) 11%, transparent); }
    .badge.live { color: var(--blue); border-color: color-mix(in srgb, var(--blue) 35%, transparent); background: color-mix(in srgb, var(--blue) 12%, transparent); }

    .bar-track {
      height: 6px;
      border-radius: 999px;
      background: var(--bg-soft);
      overflow: hidden;
      display: flex;
      margin: 6px 0 8px;
    }
    .bar-fill { height: 100%; transition: width 240ms ease; }
    .bar-seg { height: 100%; }

    .kv-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px 12px;
      margin: 8px 0;
    }
    .kv {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 6px;
    }
    .kv-k { color: var(--fg-mute); font-size: 11px; }
    .kv-v { color: var(--fg); font-weight: 500; font-size: 11.5px; }

    .row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin: 4px 0;
    }
    .legend {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin: 6px 0 8px;
    }
    .leg-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 11.5px;
    }
    .leg-left { display: inline-flex; align-items: center; gap: 6px; color: var(--fg-dim); }
    .leg-right { display: inline-flex; align-items: center; gap: 8px; }
    .leg-pct { color: var(--fg-mute); font-size: 11px; min-width: 30px; text-align: right; }

    .chart-box {
      background: var(--bg-soft);
      border: 1px solid var(--border-soft);
      border-radius: 9px;
      padding: 7px 8px 5px;
      margin: 8px 0;
    }
    .chart-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 10.5px;
      color: var(--fg-mute);
      margin-bottom: 4px;
    }
    .chart-svg { width: 100%; height: 48px; display: block; overflow: visible; }

    .tip {
      font-size: 11px;
      color: var(--fg-dim);
      background: var(--bg-soft);
      border-radius: 8px;
      padding: 6px 8px;
      margin-top: 8px;
    }
    .section-lbl {
      font-size: 10.5px;
      font-weight: 600;
      letter-spacing: 0.02em;
      color: var(--fg-mute);
      margin: 10px 0 5px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .receipt-list {
      display: flex;
      flex-direction: column;
      gap: 3px;
      max-height: 112px;
      overflow-y: auto;
    }
    .receipt {
      flex-shrink: 0;
      border: 1px solid var(--border-soft);
      border-radius: 8px;
      background: var(--bg-soft);
      overflow: hidden;
    }
    .receipt-sum {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 5px 8px;
      cursor: pointer;
      font-size: 11px;
      color: var(--fg-dim);
    }
    .receipt-sum:hover { background: var(--bg-hover); color: var(--fg); }
    .receipt-body {
      display: none;
      padding: 5px 8px 7px;
      border-top: 1px solid var(--border-soft);
      font-size: 11px;
    }
    .receipt.expanded .receipt-body { display: block; }

    .tabs {
      display: inline-flex;
      background: var(--bg-soft);
      border: 1px solid var(--border-soft);
      border-radius: 8px;
      padding: 2px;
      gap: 2px;
    }
    .tab-btn {
      border: 0;
      background: transparent;
      color: var(--fg-mute);
      font: inherit;
      font-size: 10.5px;
      padding: 2px 7px;
      border-radius: 6px;
      cursor: pointer;
    }
    .tab-btn:hover { color: var(--fg); }
    .tab-btn.active {
      background: var(--bg-hover);
      color: var(--fg);
      font-weight: 600;
    }

    .q-metrics {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
      margin: 6px 0 4px;
    }
    .q-stat {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .q-stat-k { color: var(--fg-mute); font-size: 10px; }
    .q-stat-v { color: var(--fg); font-weight: 600; font-size: 11.5px; }
    .q-block {
      background: var(--bg-soft);
      border: 1px solid var(--border-soft);
      border-radius: 10px;
      padding: 9px 10px;
      margin-bottom: 8px;
    }
    .verdict {
      font-size: 11px;
      margin-top: 5px;
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .verdict.ok { color: var(--green); }
    .verdict.risk { color: var(--amber); }
    .verdict.neutral { color: var(--fg-mute); }

    .pop-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-top: 9px;
      padding-top: 8px;
      border-top: 1px solid var(--border-soft);
      font-size: 10.5px;
      color: var(--fg-mute);
    }
    .mini-btn {
      border: 1px solid var(--border-soft);
      background: var(--bg-soft);
      color: var(--fg-dim);
      font: inherit;
      font-size: 10.5px;
      padding: 2px 7px;
      border-radius: 6px;
      cursor: pointer;
    }
    .mini-btn:hover { background: var(--bg-hover); color: var(--fg); }
    .btn-group { display: inline-flex; gap: 5px; }
    .empty { padding: 14px 4px; text-align: center; color: var(--fg-mute); font-size: 11.5px; }
  `;

  function fmtTokens(n) {
    if (!Number.isFinite(n)) return '—';
    if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(1)}k`;
    return String(Math.round(n));
  }

  function fmtDuration(ms) {
    if (!Number.isFinite(ms) || ms < 0) return '—';
    if (ms < 1000) return `${Math.round(ms)}ms`;
    const s = ms / 1000;
    if (s < 60) return `${s.toFixed(1)}s`;
    const m = Math.floor(s / 60);
    const remS = Math.round(s % 60);
    if (m < 60) return remS > 0 ? `${m}m ${remS}s` : `${m}m`;
    const h = Math.floor(m / 60);
    const remM = m % 60;
    if (h < 48) return remM > 0 ? `${h}h ${remM}m` : `${h}h`;
    const d = Math.floor(h / 24);
    const remH = h % 24;
    return remH > 0 ? `${d}d ${remH}h` : `${d}d`;
  }

  function fmtCost(usd) {
    if (!Number.isFinite(usd) || usd <= 0) return '$0.00';
    if (usd < 0.01) return `$${usd.toFixed(3)}`;
    return `$${usd.toFixed(2)}`;
  }

  function fmtPct(ratio, digits = 1) {
    if (!Number.isFinite(ratio)) return '—';
    return `${(ratio * 100).toFixed(digits)}%`;
  }

  function esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function detectLang(pref) {
    if (pref === 'zh' || pref === 'en') return pref;
    const nav = (navigator.language || '').toLowerCase();
    return nav.startsWith('zh') ? 'zh' : 'en';
  }

  function detectTheme() {
    const dt = document.documentElement.getAttribute('data-theme');
    if (dt === 'light' || dt === 'dark') return dt;
    if (document.documentElement.classList.contains('dark')) return 'dark';
    if (document.documentElement.classList.contains('light')) return 'light';
    const bg = getComputedStyle(document.body).backgroundColor || '';
    const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
    if (m && (m[4] === undefined || Number(m[4]) > 0.2)) {
      const lum = (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) / 255;
      return lum < 0.5 ? 'dark' : 'light';
    }
    return matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }

  function quotaColor(remainingPct) {
    if (!Number.isFinite(remainingPct)) return 'var(--fg-mute)';
    if (remainingPct <= 15) return 'var(--red)';
    if (remainingPct <= 35) return 'var(--amber)';
    return 'var(--green)';
  }

  function contextColor(level) {
    if (level === 'high') return 'var(--red)';
    if (level === 'watch') return 'var(--amber)';
    return 'var(--blue)';
  }

  function buildEcgPath(state, phase, speedTps, reduced) {
    const w = 36;
    const mid = 8.5;
    if (reduced || state === 'idle') {
      return `M 0 ${mid} L 12 ${mid} L 14.5 ${mid - 2} L 17 ${mid + 1.5} L 19.5 ${mid} L ${w} ${mid}`;
    }
    const pts = [];
    const steps = 28;
    for (let i = 0; i <= steps; i += 1) {
      const x = (i / steps) * w;
      const u = (i / steps) * 2 + phase;
      let y = mid;
      if (state === 'thinking') {
        y = mid - Math.sin(u * Math.PI * 1.4) * 3.1 - Math.sin(u * Math.PI * 0.7) * 1.2;
      } else if (state === 'generating') {
        const beat = ((u * 1.35) % 1 + 1) % 1;
        const amp = Math.min(6.4, Math.max(3.6, ((speedTps || 45) / 65) * 5.6));
        if (beat > 0.18 && beat < 0.28) y = mid - amp * 0.28;
        else if (beat >= 0.34 && beat < 0.4) y = mid + amp * 0.35;
        else if (beat >= 0.4 && beat < 0.48) y = mid - amp;
        else if (beat >= 0.48 && beat < 0.55) y = mid + amp * 0.55;
        else if (beat >= 0.62 && beat < 0.76) y = mid - amp * 0.32;
      } else if (state === 'tool') {
        const pulse = ((u * 1.15) % 1 + 1) % 1;
        if (pulse > 0.15 && pulse < 0.32) y = mid - 4.8;
        else if (pulse >= 0.55 && pulse < 0.68) y = mid - 3.2;
      } else if (state === 'done') {
        y = mid - Math.sin(u * Math.PI) * 1.6;
      }
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }

  function svgContextChart(ctx) {
    const pts = ctx.series || [];
    if (pts.length < 2) return '';
    const W = 278;
    const H = 48;
    const maxY = Math.max(ctx.window || 1, ...pts.map((p) => p.used));
    const coords = pts.map((p, idx) => {
      const x = (idx / (pts.length - 1)) * W;
      const y = H - 3 - Math.min(1, p.used / maxY) * (H - 8);
      return [x, y];
    });
    const line = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    const area = `${line} L ${coords[coords.length - 1][0].toFixed(1)} ${H} L ${coords[0][0].toFixed(1)} ${H} Z`;
    const color = contextColor(ctx.level);
    const markers = (ctx.compactions || [])
      .map((ct) => {
        let bestIdx = pts.findIndex((p) => p.t >= ct);
        if (bestIdx === -1) bestIdx = pts.length - 1;
        const x = Math.max(2, Math.min(W - 2, (bestIdx / (pts.length - 1)) * W));
        return `<line x1="${x.toFixed(1)}" y1="2" x2="${x.toFixed(1)}" y2="${H}" stroke="var(--amber)" stroke-width="1.2" stroke-dasharray="3 2"/>` +
          `<circle cx="${x.toFixed(1)}" cy="4" r="2.2" fill="var(--amber)"/>`;
      })
      .join('');
    return `
      <svg class="chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
        <defs>
          <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${color}" stop-opacity="0.32"/>
            <stop offset="100%" stop-color="${color}" stop-opacity="0.02"/>
          </linearGradient>
        </defs>
        <path d="${area}" fill="url(#cg)"/>
        <path d="${line}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round"/>
        ${markers}
      </svg>`;
  }

  function svgSpeedCacheChart(series) {
    const valid = (series || []).filter((p) => p.tps !== null || p.cache !== null);
    if (valid.length < 2) return '';
    const W = 278;
    const H = 48;
    const tpsVals = valid.map((p) => p.tps).filter((v) => v !== null);
    const maxTps = Math.max(20, ...(tpsVals.length ? tpsVals : [50])) * 1.15;

    const toX = (i) => (i / (valid.length - 1)) * W;
    const cachePath = valid
      .map((p, i) => (p.cache === null ? null : [toX(i), H - 3 - Math.min(1, p.cache) * (H - 8)]))
      .filter(Boolean)
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`)
      .join(' ');
    const tpsPath = valid
      .map((p, i) => (p.tps === null ? null : [toX(i), H - 3 - Math.min(1, p.tps / maxTps) * (H - 8)]))
      .filter(Boolean)
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`)
      .join(' ');

    return `
      <svg class="chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
        ${cachePath ? `<path d="${cachePath}" fill="none" stroke="var(--green)" stroke-width="1.35" stroke-opacity="0.85" stroke-linejoin="round"/>` : ''}
        ${tpsPath ? `<path d="${tpsPath}" fill="none" stroke="var(--blue)" stroke-width="1.75" stroke-linejoin="round"/>` : ''}
      </svg>`;
  }

  function svgQuotaSpark(series, color) {
    if (!series || series.length < 2) return '';
    const W = 264;
    const H = 22;
    const minT = series[0].t;
    const spanT = Math.max(1, series[series.length - 1].t - minT);
    const d = series
      .map((p, i) => {
        const x = ((p.t - minT) / spanT) * W;
        const y = H - 2 - (Math.min(100, Math.max(0, 100 - p.used)) / 100) * (H - 4);
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
    return `<svg style="width:100%;height:22px;display:block;margin-top:4px;" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      <path d="${d}" fill="none" stroke="${color}" stroke-width="1.4" stroke-linejoin="round" stroke-opacity="0.8"/>
    </svg>`;
  }

  function findVisibleEditor() {
    const candidates = Array.from(
      document.querySelectorAll('.ProseMirror[contenteditable="true"], [role="textbox"][contenteditable="true"]'),
    );
    let best = null;
    let bestBottom = -1;
    for (const el of candidates) {
      const r = el.getBoundingClientRect();
      if (r.width < 120 || r.height < 10 || r.bottom <= 0 || r.top >= window.innerHeight) continue;
      if (r.bottom > bestBottom) {
        best = el;
        bestBottom = r.bottom;
      }
    }
    return best;
  }

  /**
   * Locate the visible Codex composer (ignoring hidden background tabs) and find
   * the widest horizontal whitespace inside its bottom toolbar row.
   */
  function measureComposerAnchor() {
    const custom = globalThis.__CODEX_ECG_ANCHOR__;
    if (typeof custom === 'function') return custom();

    const editor = findVisibleEditor();
    if (!editor) return null;

    const edRect = editor.getBoundingClientRect();

    let footer = editor.closest('[class*="ComposerLayoutFooter"]');
    let root = editor.closest('[class*="ComposerLayoutRoot"]');

    if (!root) {
      let cur = editor.parentElement;
      for (let i = 0; i < 9 && cur; i += 1) {
        const r = cur.getBoundingClientRect();
        if (r.width >= edRect.width && r.height >= 72 && r.height <= 260) root = cur;
        cur = cur.parentElement;
      }
    }
    if (!footer && root) {
      footer = root.querySelector('[class*="ComposerLayoutFooter"]') || root;
    }
    if (!root || !footer) return null;

    const rootRect = root.getBoundingClientRect();
    if (rootRect.width < 200 || rootRect.bottom <= 0 || rootRect.top >= window.innerHeight) return null;

    // Bottom toolbar is the row below the editor inside ComposerLayoutFooter.
    let toolbar = null;
    for (const child of Array.from(footer.children)) {
      const r = child.getBoundingClientRect();
      if (r.width > 200 && r.height >= 22 && r.height <= 56 && r.top >= edRect.bottom - 14) {
        toolbar = child;
        break;
      }
    }
    if (!toolbar) {
      return { mode: 'dock-top', rootRect };
    }

    const tbRect = toolbar.getBoundingClientRect();
    const controls = Array.from(toolbar.querySelectorAll('button, [role="button"], a'))
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width >= 8 && r.height >= 12 && r.bottom >= tbRect.top - 4 && r.top <= tbRect.bottom + 4)
      .sort((a, b) => a.left - b.left);

    if (controls.length < 2) {
      return { mode: 'dock-top', rootRect };
    }

    // Merge overlapping rects first, then pick the widest gap between adjacent controls.
    const merged = [];
    for (const r of controls) {
      const last = merged[merged.length - 1];
      if (!last || r.left > last.right + 2) merged.push({ left: r.left, right: r.right });
      else last.right = Math.max(last.right, r.right);
    }

    let bestGap = { left: tbRect.left, right: tbRect.left, width: 0 };
    for (let i = 0; i < merged.length - 1; i += 1) {
      const left = merged[i].right;
      const right = merged[i + 1].left;
      const width = right - left;
      if (width > bestGap.width) bestGap = { left, right, width };
    }

    return {
      rootRect,
      tbRect,
      gapLeft: bestGap.left + 8,
      gapRight: bestGap.right - 8,
      gapWidth: Math.max(0, bestGap.width - 16),
      centerY: tbRect.top + tbRect.height / 2,
    };
  }

  function readActiveThreadId() {
    const active =
      document.querySelector('[data-sidebar-archive-thread-id][aria-current="page"]') ||
      document.querySelector('[data-app-action-sidebar-thread-id][aria-current="page"]');
    if (active) {
      const archiveId = active.getAttribute('data-sidebar-archive-thread-id');
      if (archiveId && !archiveId.includes(':')) return `local:${archiveId}`;
      const actionId = active.getAttribute('data-app-action-sidebar-thread-id');
      if (actionId) return actionId;
    }
    const m = location.pathname.match(/\/local\/([0-9a-zA-Z_-]+)/);
    return m ? `local:${m[1]}` : null;
  }

  function emitHost(payload) {
    if (typeof globalThis.__codexEcgReport === 'function') {
      try {
        globalThis.__codexEcgReport(JSON.stringify(payload));
      } catch {
        /* ignore */
      }
    }
  }

  // Mount Shadow DOM on document.body (completely outside React's tree and overflow clipping).
  const existingHost = document.getElementById(HOST_ID);
  if (existingHost) existingHost.remove();

  const host = document.createElement('div');
  host.id = HOST_ID;
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<style>${CSS}</style>
    <div class="root" data-theme="dark">
      <div class="strip" role="status" aria-label="Codex ECG">
        <div class="seg seg-ctx" data-panel="context">
          <svg class="ring" viewBox="0 0 16 16">
            <circle class="ring-track" cx="8" cy="8" r="5.6"/>
            <circle class="ring-fill" cx="8" cy="8" r="5.6" stroke-dasharray="35.19" stroke-dashoffset="35.19"/>
          </svg>
          <span class="val ctx-val">—</span>
        </div>
        <div class="sep sep-1"></div>
        <div class="seg seg-pulse" data-panel="pulse">
          <svg class="ecg-svg" viewBox="0 0 36 17">
            <path class="ecg-path" d="M 0 8.5 L 36 8.5"/>
          </svg>
          <span class="speed-txt"><span class="val spd-val">—</span><span class="unit unit-full"> tok/s</span></span>
        </div>
        <div class="sep sep-2"></div>
        <div class="seg seg-quota" data-panel="quota">
          <span class="q-pair">
            <span class="q-item"><span class="dot q5-dot"></span><span class="q-lbl">5h</span><span class="val q5-val">—</span></span>
            <span class="q-item"><span class="dot q7-dot"></span><span class="q-lbl">7d</span><span class="val q7-val">—</span></span>
          </span>
        </div>
      </div>
      <div class="popover" role="dialog"></div>
    </div>`;

  (document.body || document.documentElement).appendChild(host);

  const rootEl = shadow.querySelector('.root');
  const stripEl = shadow.querySelector('.strip');
  const popEl = shadow.querySelector('.popover');
  const ringFill = shadow.querySelector('.ring-fill');
  const ctxVal = shadow.querySelector('.ctx-val');
  const ecgPath = shadow.querySelector('.ecg-path');
  const spdVal = shadow.querySelector('.spd-val');
  const q5Dot = shadow.querySelector('.q5-dot');
  const q5Val = shadow.querySelector('.q5-val');
  const q7Dot = shadow.querySelector('.q7-dot');
  const q7Val = shadow.querySelector('.q7-val');

  let state = null;
  let activePanel = null;
  let pinnedPanel = null;
  let closeTimer = null;
  let expandedReceipts = new Set();
  let lastThreadId = null;
  let phase = 0;
  let rafId = null;
  let layoutTimer = null;
  let lastAnimTs = 0;
  let destroyed = false;

  function lang() {
    return detectLang(state?.prefs?.language || 'auto');
  }

  function t() {
    return I18N[lang()];
  }

  function renderStrip() {
    if (!state) return;
    rootEl.setAttribute('data-theme', detectTheme());

    // Context ring
    const ctx = state.context;
    const circ = 35.19;
    if (ctx && ctx.available) {
      const pctNum = Math.round(ctx.pct * 1000) / 10;
      ctxVal.textContent = stripEl.getAttribute('data-mode') === 'compact' ? `${Math.round(pctNum)}%` : `${pctNum.toFixed(1)}%`;
      ringFill.style.strokeDashoffset = String(circ * (1 - Math.min(1, ctx.pct)));
      ringFill.style.stroke = contextColor(ctx.level);
    } else {
      ctxVal.textContent = '—';
      ringFill.style.strokeDashoffset = String(circ);
      ringFill.style.stroke = 'var(--fg-mute)';
    }

    // Pulse & speed
    const liveState = state.live?.state || 'idle';
    const col = STATE_COLORS[liveState] || STATE_COLORS.idle;
    ecgPath.style.stroke = col.stroke;
    ecgPath.style.filter = liveState === 'idle' ? 'none' : `drop-shadow(0 0 3px ${col.glow})`;

    const spd = state.speed?.last ?? state.speed?.avg;
    const speedTxtEl = stripEl.querySelector('.speed-txt');
    const unitEl = stripEl.querySelector('.unit-full');
    if (Number.isFinite(spd)) {
      if (speedTxtEl) speedTxtEl.style.display = '';
      spdVal.textContent = stripEl.getAttribute('data-mode') === 'compact' ? `${Math.round(spd)}/s` : spd.toFixed(1);
      if (unitEl) unitEl.style.display = '';
    } else if (liveState !== 'idle') {
      if (speedTxtEl) speedTxtEl.style.display = '';
      spdVal.textContent = t().states[liveState] || '…';
      if (unitEl) unitEl.style.display = 'none';
    } else {
      spdVal.textContent = '';
      if (unitEl) unitEl.style.display = 'none';
      if (speedTxtEl) speedTxtEl.style.display = 'none';
    }

    // Quota 5h & 7d
    const q5 = state.quota?.primary;
    const q7 = state.quota?.secondary;
    if (q5 && q5.available) {
      q5Val.textContent = `${Math.round(q5.remainingPct)}%`;
      q5Dot.style.background = quotaColor(q5.remainingPct);
    } else {
      q5Val.textContent = '—';
      q5Dot.style.background = 'var(--fg-mute)';
    }
    if (q7 && q7.available) {
      q7Val.textContent = `${Math.round(q7.remainingPct)}%`;
      q7Dot.style.background = quotaColor(q7.remainingPct);
    } else {
      q7Val.textContent = '—';
      q7Dot.style.background = 'var(--fg-mute)';
    }

    if (activePanel) renderPopover();
  }

  function renderContextCard() {
    const tr = t();
    const ctx = state?.context;
    if (!ctx || !ctx.available) {
      return `<div class="pop-head"><div class="pop-title">${esc(tr.ctxTitle)}</div></div><div class="empty">${esc(tr.ctxNoData)}</div>`;
    }
    const pctText = `${(ctx.pct * 100).toFixed(1)}%`;
    const levelLbl = tr.ctxLevels[ctx.level] || tr.ctxLevels.ok;
    const tip = ctx.level === 'high' ? tr.ctxTipHigh : ctx.level === 'watch' ? tr.ctxTipWatch : '';
    return `
      <div class="pop-head">
        <div class="pop-title">${esc(tr.ctxTitle)}</div>
        <span class="badge ${esc(ctx.level)}">${esc(levelLbl)}</span>
      </div>
      <div class="row">
        <span style="font-weight:600;">${fmtTokens(ctx.used)} <span style="color:var(--fg-mute);font-weight:400;">/ ${fmtTokens(ctx.window)}</span></span>
        <span style="font-weight:600;color:${contextColor(ctx.level)}">${pctText}</span>
      </div>
      <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, ctx.pct * 100).toFixed(1)}%;background:${contextColor(ctx.level)};"></div></div>
      ${
        ctx.series?.length >= 2
          ? `<div class="chart-box">
              <div class="chart-head">
                <span>${esc(tr.ctxTrend)}</span>
                ${ctx.compactions?.length ? `<span style="color:var(--amber);">┆ ${esc(tr.ctxCompactionMark)} (${ctx.compactions.length})</span>` : ''}
              </div>
              ${svgContextChart(ctx)}
            </div>`
          : ''
      }
      <div class="kv-grid">
        <div class="kv"><span class="kv-k">${esc(tr.ctxRemain)}</span><span class="kv-v">${fmtTokens(ctx.remaining)}</span></div>
        <div class="kv"><span class="kv-k">${esc(tr.ctxGrowth)}</span><span class="kv-v">${ctx.avgGrowthPerTurn ? `+${fmtTokens(ctx.avgGrowthPerTurn)}` : '—'}</span></div>
        <div class="kv"><span class="kv-k">${esc(tr.ctxTurnsLeft)}</span><span class="kv-v">${ctx.turnsLeft !== null ? `≈${ctx.turnsLeft} ${esc(tr.ctxTurnsUnit)}` : '—'}</span></div>
        <div class="kv"><span class="kv-k">${esc(tr.ctxCompactions)}</span><span class="kv-v">${ctx.compactionCount || 0}</span></div>
      </div>
      ${tip ? `<div class="tip">${esc(tip)}</div>` : ''}`;
  }

  function diagnoseTurn(turn, tr) {
    if (!turn || turn.durationMs <= 0) return '';
    const { model, tools } = turn.segments;
    if (tools / turn.durationMs >= 0.45) return tr.pulseDiagTools;
    if (turn.ttftMs && turn.ttftMs / turn.durationMs >= 0.4 && turn.ttftMs >= 4000) return tr.pulseDiagTtft;
    if (model / turn.durationMs >= 0.65) return tr.pulseDiagModel;
    return tr.pulseDiagBalanced;
  }

  function renderPulseCard() {
    const tr = t();
    const turn = state?.turn;
    const speed = state?.speed;
    const liveState = state?.live?.state || 'idle';
    const col = STATE_COLORS[liveState] || STATE_COLORS.idle;
    const showCost = state?.prefs?.showCost !== false;

    if (!turn) {
      return `<div class="pop-head"><div class="pop-title">${esc(tr.pulseTitle)}</div></div><div class="empty">${esc(tr.pulseNoTurn)}</div>`;
    }

    const total = Math.max(1, turn.durationMs);
    const mPct = (turn.segments.model / total) * 100;
    const tPct = (turn.segments.tools / total) * 100;
    const oPct = Math.max(0, 100 - mPct - tPct);
    const diag = diagnoseTurn(turn, tr);
    const recent = state?.recentTurns || [];
    const sess = state?.session;

    return `
      <div class="pop-head">
        <div class="pop-title">
          <span class="dot" style="background:${col.stroke};"></span>
          ${esc(tr.pulseTitle)}
        </div>
        <span class="badge ${turn.running ? 'live' : ''}">${turn.running ? `${esc(tr.states[liveState])} · ${fmtDuration(turn.durationMs)}` : fmtDuration(turn.durationMs)}</span>
      </div>

      <div class="bar-track">
        <div class="bar-seg" style="width:${mPct.toFixed(1)}%;background:var(--blue);"></div>
        <div class="bar-seg" style="width:${tPct.toFixed(1)}%;background:var(--amber);"></div>
        <div class="bar-seg" style="width:${oPct.toFixed(1)}%;background:var(--slate);opacity:0.55;"></div>
      </div>

      <div class="legend">
        <div class="leg-item"><span class="leg-left"><span class="dot" style="background:var(--blue);"></span>${esc(tr.pulseModel)}</span><span class="leg-right"><span>${fmtDuration(turn.segments.model)}</span><span class="leg-pct">${Math.round(mPct)}%</span></span></div>
        <div class="leg-item"><span class="leg-left"><span class="dot" style="background:var(--amber);"></span>${esc(tr.pulseTools)}</span><span class="leg-right"><span>${fmtDuration(turn.segments.tools)}</span><span class="leg-pct">${Math.round(tPct)}%</span></span></div>
        <div class="leg-item"><span class="leg-left"><span class="dot" style="background:var(--slate);"></span>${esc(tr.pulseOther)}</span><span class="leg-right"><span>${fmtDuration(turn.segments.other)}</span><span class="leg-pct">${Math.round(oPct)}%</span></span></div>
      </div>

      <div class="kv-grid">
        <div class="kv"><span class="kv-k">${esc(tr.pulseTtft)}</span><span class="kv-v">${turn.ttftMs !== null ? fmtDuration(turn.ttftMs) : '—'}</span></div>
        <div class="kv"><span class="kv-k">${esc(tr.pulseToolCalls)}</span><span class="kv-v">${turn.toolCount}</span></div>
        <div class="kv"><span class="kv-k">${esc(tr.pulseOutTok)}</span><span class="kv-v">${fmtTokens(turn.outputTokens)}</span></div>
        <div class="kv"><span class="kv-k">${esc(tr.pulseCache)}</span><span class="kv-v">${fmtPct(turn.cacheHit)}</span></div>
      </div>

      ${diag ? `<div class="tip">${esc(diag)}</div>` : ''}

      ${
        speed?.series?.length >= 2
          ? `<div class="chart-box">
              <div class="chart-head">
                <span>${esc(tr.pulseSpeedChart)} <span style="opacity:.75;">(${esc(tr.pulseEst)})</span></span>
                <span>
                  <span style="color:var(--blue);">${speed.avg ? `${speed.avg.toFixed(0)}` : '—'}</span> /
                  <span style="color:var(--fg);">${speed.peak ? `${speed.peak.toFixed(0)}` : '—'}</span> tok/s
                </span>
              </div>
              ${svgSpeedCacheChart(speed.series)}
            </div>`
          : ''
      }

      ${
        recent.length
          ? `<div class="section-lbl"><span>${esc(tr.pulseRecent)}</span><span>${esc(tr.pulseRefCost)}</span></div>
            <div class="receipt-list">
              ${recent
                .map((r, idx) => {
                  const isOpen = expandedReceipts.has(r.id);
                  return `<div class="receipt ${isOpen ? 'expanded' : ''}" data-rid="${esc(r.id)}">
                    <div class="receipt-sum">
                      <span>#${recent.length - idx} · ${fmtDuration(r.durationMs)} · ${fmtTokens(r.outputTokens)} out · ${fmtPct(r.cacheHit, 0)}</span>
                      <span>${showCost ? `~${fmtCost(r.costUsd)}` : ''} ${isOpen ? '▾' : '▸'}</span>
                    </div>
                    <div class="receipt-body">
                      <div class="kv-grid" style="margin:2px 0;">
                        <div class="kv"><span class="kv-k">${esc(tr.pulseInput)}</span><span class="kv-v">${fmtTokens(r.inputTokens)}</span></div>
                        <div class="kv"><span class="kv-k">${esc(tr.pulseCached)}</span><span class="kv-v">${fmtTokens(r.cachedTokens)}</span></div>
                        <div class="kv"><span class="kv-k">${esc(tr.pulseOutput)}</span><span class="kv-v">${fmtTokens(r.outputTokens)}</span></div>
                        <div class="kv"><span class="kv-k">${esc(tr.pulseReason)}</span><span class="kv-v">${fmtTokens(r.reasoningTokens)}</span></div>
                        <div class="kv"><span class="kv-k">${esc(tr.pulseTtft)}</span><span class="kv-v">${r.ttftMs !== null ? fmtDuration(r.ttftMs) : '—'}</span></div>
                        <div class="kv"><span class="kv-k">${esc(tr.pulseAvg)}</span><span class="kv-v">${r.avgTps ? `${r.avgTps.toFixed(1)}/s` : '—'}</span></div>
                      </div>
                    </div>
                  </div>`;
                })
                .join('')}
            </div>`
          : ''
      }

      ${
        sess
          ? `<div class="pop-foot">
              <span>${esc(tr.pulseSession)}: ${sess.turns}T · ${fmtTokens(sess.totalTokens)} · ${fmtPct(sess.cacheHit, 0)}</span>
              ${showCost ? `<span title="${esc(tr.pulseCostNote)}">~${fmtCost(sess.costUsd)}</span>` : ''}
            </div>`
          : ''
      }`;
  }

  function renderQuotaWindow(win, label, horizon, tr) {
    if (!win || !win.available) {
      return `<div class="q-block"><div class="row"><strong>${esc(label)}</strong><span style="color:var(--fg-mute);">${esc(tr.quotaNoData)}</span></div></div>`;
    }
    const fc = win.forecasts?.[horizon] || win.forecasts?.['30m'] || {};
    const rem = Math.round(win.remainingPct);
    const col = quotaColor(win.remainingPct);
    const vCls = fc.verdict === 'ok' ? 'ok' : fc.verdict === 'risk' ? 'risk' : 'neutral';
    const vIcon = fc.verdict === 'ok' ? '✓' : fc.verdict === 'risk' ? '⚠' : '·';
    return `
      <div class="q-block">
        <div class="row" style="margin-top:0;">
          <strong style="font-size:12px;">${esc(label)}</strong>
          <span style="font-weight:600;color:${col};">${rem}% <span style="font-weight:400;color:var(--fg-mute);">${esc(tr.quotaRemain)}</span></span>
        </div>
        <div class="bar-track" style="margin:5px 0 6px;">
          <div class="bar-fill" style="width:${rem}%;background:${col};"></div>
        </div>
        <div class="q-metrics">
          <div class="q-stat"><span class="q-stat-k">${esc(tr.quotaReset)}</span><span class="q-stat-v">${win.resetInMs ? fmtDuration(win.resetInMs) : '—'}</span></div>
          <div class="q-stat"><span class="q-stat-k">${esc(tr.quotaBurn)}</span><span class="q-stat-v">${Number.isFinite(fc.ratePctPerHour) ? `${fc.ratePctPerHour.toFixed(1)}%/h` : '—'}</span></div>
          <div class="q-stat"><span class="q-stat-k">${esc(tr.quotaRunway)}</span><span class="q-stat-v">${fc.etaMs ? `≈${fmtDuration(fc.etaMs)}` : '—'}</span></div>
        </div>
        ${svgQuotaSpark(win.series, col)}
        <div class="verdict ${vCls}"><span>${vIcon}</span><span>${esc(tr.verdicts[fc.verdict] || tr.verdicts.insufficient)}</span></div>
      </div>`;
  }

  function renderQuotaCard() {
    const tr = t();
    const horizon = state?.prefs?.forecastHorizon || '30m';
    const plan = state?.quota?.plan ? String(state.quota.plan).toUpperCase() : null;
    const reduced = Boolean(state?.prefs?.reduceMotion);
    const align = state?.prefs?.barAlign || 'center';
    return `
      <div class="pop-head">
        <div class="pop-title">${esc(tr.quotaTitle)} ${plan ? `<span class="badge">${esc(plan)}</span>` : ''}</div>
        <div class="tabs">
          <button class="tab-btn ${horizon === '30m' ? 'active' : ''}" data-horizon="30m">${esc(tr.quotaH30m)}</button>
          <button class="tab-btn ${horizon === 'today' ? 'active' : ''}" data-horizon="today">${esc(tr.quotaHToday)}</button>
          <button class="tab-btn ${horizon === '7d' ? 'active' : ''}" data-horizon="7d">${esc(tr.quotaH7d)}</button>
        </div>
      </div>
      ${renderQuotaWindow(state?.quota?.primary, tr.quota5h, horizon, tr)}
      ${renderQuotaWindow(state?.quota?.secondary, tr.quota7d, horizon, tr)}
      <div class="pop-foot">
        <button class="mini-btn" data-action="cycle-align">${esc(tr.alignLabels[align] || tr.alignLabels.center)}</button>
        <div class="btn-group">
          <button class="mini-btn" data-action="toggle-motion">${esc(reduced ? tr.motionOff : tr.motionOn)}</button>
          <button class="mini-btn" data-action="toggle-lang">${esc(tr.langSwitch)}</button>
        </div>
      </div>`;
  }

  function positionPopover() {
    if (!activePanel || !stripEl.classList.contains('visible')) return;
    const seg = stripEl.querySelector(`.seg[data-panel="${activePanel}"]`) || stripEl;
    const sr = seg.getBoundingClientRect();
    const pr = popEl.getBoundingClientRect();
    const pw = pr.width || 324;
    const ph = pr.height || 260;

    let left = sr.left + sr.width / 2 - pw / 2;
    left = Math.max(12, Math.min(window.innerWidth - pw - 12, left));
    let top = sr.top - ph - 10;
    if (top < 12) top = sr.bottom + 10;

    popEl.style.left = `${Math.round(left)}px`;
    popEl.style.top = `${Math.round(top)}px`;
  }

  function renderPopover() {
    if (!activePanel || !state) return;
    if (activePanel === 'context') popEl.innerHTML = renderContextCard();
    else if (activePanel === 'pulse') popEl.innerHTML = renderPulseCard();
    else if (activePanel === 'quota') popEl.innerHTML = renderQuotaCard();
    popEl.classList.add('open');
    positionPopover();
  }

  function openPanel(panel, pin = false) {
    clearTimeout(closeTimer);
    activePanel = panel;
    if (pin) pinnedPanel = pinnedPanel === panel ? null : panel;
    for (const s of stripEl.querySelectorAll('.seg')) {
      s.classList.toggle('active', s.getAttribute('data-panel') === activePanel);
    }
    renderPopover();
  }

  function scheduleClose() {
    if (pinnedPanel) return;
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      activePanel = null;
      popEl.classList.remove('open');
      for (const s of stripEl.querySelectorAll('.seg')) s.classList.remove('active');
    }, 180);
  }

  function closeAll() {
    clearTimeout(closeTimer);
    activePanel = null;
    pinnedPanel = null;
    popEl.classList.remove('open');
    for (const s of stripEl.querySelectorAll('.seg')) s.classList.remove('active');
  }

  // Event wiring inside Shadow DOM
  for (const seg of stripEl.querySelectorAll('.seg')) {
    const panel = seg.getAttribute('data-panel');
    seg.addEventListener('mouseenter', () => {
      if (!pinnedPanel || pinnedPanel === panel) openPanel(panel, false);
    });
    seg.addEventListener('mouseleave', scheduleClose);
    seg.addEventListener('click', (e) => {
      e.stopPropagation();
      if (pinnedPanel === panel) closeAll();
      else openPanel(panel, true);
    });
  }

  popEl.addEventListener('mouseenter', () => clearTimeout(closeTimer));
  popEl.addEventListener('mouseleave', scheduleClose);
  popEl.addEventListener('click', (e) => {
    const hBtn = e.target.closest('[data-horizon]');
    if (hBtn && state) {
      const h = hBtn.getAttribute('data-horizon');
      state.prefs.forecastHorizon = h;
      emitHost({ type: 'pref', patch: { forecastHorizon: h } });
      renderPopover();
      return;
    }
    const act = e.target.closest('[data-action]');
    if (act && state) {
      const kind = act.getAttribute('data-action');
      if (kind === 'toggle-lang') {
        const next = lang() === 'zh' ? 'en' : 'zh';
        state.prefs.language = next;
        emitHost({ type: 'pref', patch: { language: next } });
        renderStrip();
      } else if (kind === 'cycle-align') {
        const order = ['left', 'center', 'right'];
        const cur = state.prefs.barAlign || 'center';
        const next = order[(order.indexOf(cur) + 1) % order.length];
        state.prefs.barAlign = next;
        emitHost({ type: 'pref', patch: { barAlign: next } });
        updateLayout();
        renderPopover();
      } else if (kind === 'toggle-motion') {
        const next = !state.prefs.reduceMotion;
        state.prefs.reduceMotion = next;
        emitHost({ type: 'pref', patch: { reduceMotion: next } });
        renderStrip();
      }
      return;
    }
    const rec = e.target.closest('.receipt-sum');
    if (rec) {
      const box = rec.parentElement;
      const rid = box.getAttribute('data-rid');
      if (expandedReceipts.has(rid)) expandedReceipts.delete(rid);
      else expandedReceipts.add(rid);
      box.classList.toggle('expanded');
      positionPopover();
    }
  });

  const onDocClick = (e) => {
    if (!pinnedPanel) return;
    if (e.composedPath && e.composedPath().includes(host)) return;
    closeAll();
  };
  const onKeyDown = (e) => {
    if (e.key === 'Escape' && activePanel) closeAll();
  };
  document.addEventListener('click', onDocClick, true);
  document.addEventListener('keydown', onKeyDown, true);

  function updateLayout() {
    if (destroyed) return;
    const anchor = measureComposerAnchor();
    if (!anchor) {
      stripEl.classList.remove('visible');
      closeAll();
      return;
    }

    let mode = 'dock-top';
    if (anchor.gapWidth >= 320) mode = 'full';
    else if (anchor.gapWidth >= 200) mode = 'compact';
    else if (anchor.gapWidth >= 112) mode = 'minimal';

    const prevMode = stripEl.getAttribute('data-mode');
    stripEl.setAttribute('data-mode', mode);
    stripEl.classList.toggle('dock-top', mode === 'dock-top');
    stripEl.classList.add('visible');

    const stripW = stripEl.offsetWidth || 280;
    const stripH = stripEl.offsetHeight || 30;

    if (mode === 'dock-top') {
      const left = Math.max(12, anchor.rootRect.right - stripW - 14);
      const top = Math.max(8, anchor.rootRect.top - stripH - 6);
      stripEl.style.left = `${Math.round(left)}px`;
      stripEl.style.top = `${Math.round(top)}px`;
    } else {
      const align = state?.prefs?.barAlign || 'center';
      const slack = Math.max(0, anchor.gapWidth - stripW);
      const offset = align === 'left' ? 4 : align === 'right' ? Math.max(0, slack - 4) : slack / 2;
      const left = anchor.gapLeft + offset;
      const top = anchor.centerY - stripH / 2;
      stripEl.style.left = `${Math.round(left)}px`;
      stripEl.style.top = `${Math.round(top)}px`;
    }

    if (prevMode !== mode && state) renderStrip();
    if (activePanel) positionPopover();

    const tid = readActiveThreadId();
    if (tid !== lastThreadId) {
      lastThreadId = tid;
      emitHost({ type: 'thread', threadId: tid });
    }
  }

  function animate(ts) {
    if (destroyed) return;
    rafId = requestAnimationFrame(animate);
    const liveState = state?.live?.state || 'idle';
    const reduced = Boolean(state?.prefs?.reduceMotion);
    if (ts - lastAnimTs < 34) return; // ~30 fps cap
    lastAnimTs = ts;
    if (reduced || liveState === 'idle') {
      ecgPath.setAttribute('d', buildEcgPath('idle', 0, null, true));
      return;
    }
    const rate = liveState === 'generating' ? 0.055 : liveState === 'tool' ? 0.042 : 0.028;
    phase = (phase + rate) % 1000;
    ecgPath.setAttribute('d', buildEcgPath(liveState, phase, state?.speed?.last, false));
  }

  const mo = new MutationObserver(() => {
    const tid = readActiveThreadId();
    if (tid !== lastThreadId) {
      lastThreadId = tid;
      emitHost({ type: 'thread', threadId: tid });
    }
  });
  mo.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['aria-current', 'data-theme', 'data-sidebar-archive-thread-id'],
  });

  const onResize = () => updateLayout();
  window.addEventListener('resize', onResize, { passive: true });
  layoutTimer = setInterval(updateLayout, 450);
  rafId = requestAnimationFrame(animate);
  updateLayout();

  globalThis.__codexEcg = {
    version: '0.1.0',
    update(snapshot) {
      state = snapshot;
      renderStrip();
      updateLayout();
    },
    getThreadId: readActiveThreadId,
    openPanel,
    closeAll,
    destroy() {
      destroyed = true;
      clearInterval(layoutTimer);
      clearTimeout(closeTimer);
      if (rafId) cancelAnimationFrame(rafId);
      mo.disconnect();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('click', onDocClick, true);
      document.removeEventListener('keydown', onKeyDown, true);
      host.remove();
      delete globalThis.__codexEcg;
    },
  };

  emitHost({ type: 'ready', threadId: readActiveThreadId() });
})();
