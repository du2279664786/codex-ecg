<div align="center">
  <img src="assets/logo.svg" width="76" height="76" alt="Codex ECG Logo" />
  <h1>Codex ECG</h1>
  <p><strong>Inline status bar &amp; HUD for OpenAI Codex Desktop (macOS) — see your AI think, work, and spend.</strong></p>
  <p>
    <a href="https://github.com/du2279664786/codex-ecg/actions/workflows/ci.yml"><img src="https://github.com/du2279664786/codex-ecg/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
    <a href="https://github.com/du2279664786/codex-ecg/releases"><img src="https://img.shields.io/badge/release-v0.1.0-38bdf8" alt="Release v0.1.0" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-34d399" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/macOS-Apple%20Silicon%20%26%20Intel-111827" alt="macOS Apple Silicon and Intel" />
    <img src="https://img.shields.io/badge/node-%3E%3D22.13-22c55e" alt="Node >= 22.13" />
    <img src="https://img.shields.io/badge/dependencies-zero-a78bfa" alt="Zero npm dependencies" />
  </p>
  <p>
    <strong>English</strong> ·
    <a href="README.zh-CN.md">简体中文</a> ·
    <a href="#visual-tour">Screenshots</a> ·
    <a href="#why-codex-ecg">Compare</a> ·
    <a href="#quick-start-macos">Quick Start</a> ·
    <a href="#configuration">Config</a> ·
    <a href="#faq--troubleshooting">FAQ</a>
  </p>
</div>

<p align="center">
  <img src="assets/demo-preview.gif" width="100%" alt="Codex ECG live animated ECG waveform, turn timeline, context health, and quota forecast demo" />
</p>

> **Local-only & non-invasive:** Codex ECG is a lightweight OpenAI **Codex Desktop status bar, usage monitor, and quota HUD** for macOS. It reads your local `~/.codex` logs incrementally and attaches an isolated Shadow DOM strip via loopback CDP (`127.0.0.1`). It **never modifies `/Applications/ChatGPT.app` or `Codex.app`**, preserves Apple code signing & notarization, requires **zero API keys**, and sends **zero network traffic**.
>
> **简体中文简介：** 专为 macOS 版 Codex / ChatGPT 桌面端打造的**输入框内嵌状态栏与用量监控插件（HUD）**——实时心电图工作状态、上下文占用与压缩记录、Token 生成速度（`tok/s`）、回合耗时拆分（模型/工具/首字延迟）以及 5 小时/每周剩余额度续航预测。零第三方依赖，纯本地只读，不修改官方安装包。[查看完整中文文档 →](README.zh-CN.md)

---

## Why Codex ECG?

Codex Desktop already displays the active model name and approval controls in its composer footer — so **Codex ECG** never duplicates them or crowds your workspace with heavy sidebars. Instead, it embeds **three native-sized (`13px`) indicators** inside the empty space of the composer bar itself:

1. **Live ECG Heartbeat & Turn Timeline (`∿∿ 118.4 tok/s`)** — know at a glance whether Codex is thinking, running tools, or generating, and see *where every turn's time actually went* (Model vs. Tools vs. Wait + native TTFT).
2. **Context Window Health (`◔ 64.2%`)** — track token growth per turn, see exact **compaction markers**, and estimate how many turns remain before the context window fills.
3. **Cross-Session 5h & Weekly Quota Forecast (`5h 82% · 7d 68%`)** — backfills the last 7 days of local rate-limit samples on startup and projects whether your 5-hour and weekly Codex quotas will reach reset at your **30m / Today / 7d** burn pace.

### How It Compares

| Feature | **Codex ECG** | Menu-Bar Quota Apps (e.g. CodexBar) | Heavy Client Wrappers | Terminal CLI HUDs |
| --- | :---: | :---: | :---: | :---: |
| Directly inside Codex Desktop composer | ✅ | ❌ (macOS menu bar only) | Varies | ❌ (CLI only) |
| Live event-driven AI activity ECG | ✅ | ❌ | ❌ | ❌ |
| Per-turn Model vs. Tool timeline & native TTFT | ✅ | ❌ | ❌ | Partial |
| Context trend + compaction markers + turns left | ✅ | ❌ | Partial | Partial |
| Cross-session 5h / 7d quota runway forecast (`30m`/`Today`/`7d`) | ✅ | Quota % only | Quota % only | Quota % only |
| Never patches `ChatGPT.app` / preserves Apple signature | ✅ | ✅ | Often heavyweight | ✅ |
| Zero npm / Electron dependencies | ✅ | Native app | ❌ | Varies |

---

## Visual Tour

<table>
  <tr>
    <th width="50%">Turn Pulse, Time Breakdown &amp; Receipts</th>
    <th width="50%">Context Health &amp; Compaction History</th>
  </tr>
  <tr>
    <td>
      <img src="assets/screenshot-pulse.png" width="100%" alt="Turn Pulse and Timeline hover card" />
      <p>Stacked Model / Tools / Wait breakdown, native TTFT, speed &amp; cache-hit dual-line chart, and expandable per-turn receipts with API-equivalent reference costs.</p>
    </td>
    <td>
      <img src="assets/screenshot-context.png" width="100%" alt="Context Health hover card with compaction marker" />
      <p>Current context fill, step-by-step usage curve with vertical amber <strong>Compaction</strong> markers, average growth per turn, and estimated turns remaining.</p>
    </td>
  </tr>
  <tr>
    <th>Multi-Horizon Quota Runway Forecast</th>
    <th>Light Mode, Chinese UI &amp; Tool-Active ECG</th>
  </tr>
  <tr>
    <td>
      <img src="assets/screenshot-quota.png" width="100%" alt="Quota Forecast hover card" />
      <p>5-hour and weekly remaining quota, reset countdowns, burn-rate sparklines, and reset-aware runway verdicts across <code>30m</code>, <code>Today</code>, and <code>7d</code>, plus inline bar alignment (<code>Left / Center / Right</code>), motion, and language toggles.</p>
    </td>
    <td>
      <img src="assets/screenshot-light.png" width="100%" alt="Light mode and Chinese UI preview" />
      <p>Automatically follows desktop <code>data-theme</code> (Dark / Light), switches seamlessly between English and Simplified Chinese, and renders amber discrete pulses when tools dominate a turn.</p>
    </td>
  </tr>
</table>

### Live ECG Activity Signatures

Every state transition is driven strictly by real events recorded in `~/.codex/sessions/**/*.jsonl` — no fabricated activity animations:

| State | Color | Waveform | Triggering Local Event |
| --- | --- | --- | --- |
| **Thinking** | Violet | Smooth slow wave | `task_started` / waiting after tool output |
| **Generating** | Sky Blue | Energetic QRS pulse (amplitude tracks `tok/s`) | `item_completed` (`Reasoning` / `AgentMessage`) |
| **Running Tool** | Amber | Crisp discrete radar pulses | `custom_tool_call` / `function_call` / `local_shell_call` |
| **Done** | Emerald | Gentle calming wave (4s linger) | `task_complete` |
| **Idle** | Muted Slate | Static flatline (0 animation CPU) | Idle / `turn_aborted` / `Reduce Motion` enabled |

---

## Try the Offline Playground First (Zero Setup)

Preview the exact production `overlay.js` UI in any browser using synthetic data (no ChatGPT app or local logs required):

```bash
git clone https://github.com/du2279664786/codex-ecg.git
cd codex-ecg
npm run demo
```

Open `http://127.0.0.1:4173` to toggle states (`Generating`, `Thinking`, `Tool-Heavy`, `High Context & Quota Risk`, `Idle`), switch Dark/Light & EN/中文, and drag the **Composer width** slider to see automatic 3-tier responsive collapsing (`full` → `compact` → `minimal` → `dock-top`).

---

## Quick Start (macOS)

### Option A: One-Command Install (Background Service + Direct Launcher App)

Stages a clean copy of the runtime into `~/.local/share/codex-ecg/runtime/` (safe even if you unzipped the repo in `~/Downloads` or `~/Desktop`), installs a macOS `LaunchAgent`, and creates `~/Applications/ChatGPT with Codex ECG.app`:

```bash
sh ./scripts/install.sh --launcher
```

Then open **ChatGPT with Codex ECG** from Spotlight or `~/Applications`. The inline ECG bar attaches automatically to every open Codex Desktop window.

### Option B: Run Manually in Foreground (Try Before Installing)

```bash
# 1. Verify your environment
node ./bin/codex-ecg.mjs doctor

# 2. Launch ChatGPT / Codex Desktop with loopback-only CDP (defaults to port 19222)
#    Pass --restart if the app is already open without a debug port
node ./bin/codex-ecg.mjs launch

# 3. Attach the daemon (Ctrl+C detaches cleanly and removes the overlay)
node ./bin/codex-ecg.mjs start
```

> Already running ChatGPT / Codex with a debug port (such as `9229` or `9222`)? `codex-ecg start` auto-discovers existing loopback debug ports first.

### Uninstall Cleanly

```bash
sh ./scripts/uninstall.sh
```

Pass `--keep-config` if you want to preserve `~/.config/codex-ecg/config.json`. Uninstall never modifies `~/.codex` or `/Applications/ChatGPT.app`.

---

## Compatibility

| Item | Status | Notes |
| --- | --- | --- |
| **macOS 15 + Apple Silicon + ChatGPT `26.1218.51550`** | ✅ Verified on hardware | Full end-to-end live injection & visual verification |
| **Apple Silicon (M1–M4) & Intel (x86_64) Macs** | ✅ Supported | Pure ESM JavaScript, zero native binaries |
| **macOS 13+ (Ventura / Sonoma / Sequoia+)** | ✅ Supported | Uses `launchctl bootstrap gui/<uid>` and built-in `node:sqlite` |
| **`ChatGPT.app` & standalone `Codex.app`** | ✅ Supported | Auto-detected across `/Applications` & `~/Applications` via `app.asar` check |
| **Node.js >= 22.13** | Required | Auto-discovered across Homebrew, `nvm`, `fnm`, `volta`, `mise`, `asdf`, `~/.local/node` |
| **Older native SwiftUI `ChatGPT.app`** | ❌ Not supported | No Electron / Chromium renderer (`app.asar` absent) |
| **Pure terminal `codex` CLI** | ❌ Not supported for UI | CLI session quota samples in `~/.codex/sessions` are still included in quota forecasts |
| **Windows / Linux** | Planned | Core telemetry engine is cross-platform; launcher & service scripts are currently macOS-only |

---

## CLI Reference

| Command | Description |
| --- | --- |
| `codex-ecg start [--port N] [--lang zh\|en\|auto] [--no-motion]` | Attach daemon to all open Codex Desktop windows |
| `codex-ecg launch [--port N] [--restart]` | Open detected Electron `ChatGPT.app` / `Codex.app` with loopback CDP |
| `codex-ecg stop` | Stop running daemon and remove injected overlays cleanly |
| `codex-ecg status` | Print daemon PID, attached port/windows, and live quota summary |
| `codex-ecg doctor [--json]` | Run full diagnostics (Node, SQLite, Electron app, CDP, `~/.codex`) |
| `codex-ecg demo [--port N] [--no-open]` | Serve the standalone interactive offline playground |
| `codex-ecg install [--launcher]` | Stage runtime, install `LaunchAgent`, optionally build `.app` launcher |
| `codex-ecg launcher` | Create/refresh `~/Applications/ChatGPT with Codex ECG.app` only |
| `codex-ecg uninstall [--keep-config]` | Boot out `LaunchAgent`, stop daemon, remove launcher & runtime files |

---

## Configuration

User preferences are saved automatically when you click toggles inside the popover, or you can edit `~/.config/codex-ecg/config.json` directly:

```json
{
  "cdpPort": 19222,
  "discoveryPorts": [19222, 9229, 9222],
  "language": "auto",
  "barAlign": "center",
  "forecastHorizon": "30m",
  "reduceMotion": false,
  "showCost": true,
  "tickMs": 700,
  "quotaHistoryDays": 7,
  "pricing": {
    "default": { "input": 1.25, "cachedInput": 0.125, "output": 10 }
  }
}
```

### Environment Variables & Local Paths

| Variable / Path | Purpose |
| --- | --- |
| `CODEX_HOME` / `CODEX_ECG_CODEX_DIR` | Override `~/.codex` data directory |
| `CODEX_ECG_CDP_PORT` | Override default CDP port (`19222`) |
| `CODEX_ECG_APP_PATH` | Explicitly point to a custom `.app` bundle path |
| `CODEX_ECG_LANG` | Force `zh`, `en`, or `auto` |
| `~/.config/codex-ecg/config.json` | Persistent user configuration |
| `~/.local/share/codex-ecg/runtime/` | TCC-safe staged runtime used by `LaunchAgent` & `.app` launcher |
| `~/.local/share/codex-ecg/daemon.log` | Background service log output |

---

## How It Works

```text
~/.codex/state_*.sqlite + sessions/**/*.jsonl  (read-only, incremental byte-offset tail)
                        │
                        ▼
        codex-ecg local Node.js daemon  (zero npm deps, no extra HTTP server)
                        │  Loopback-only CDP (127.0.0.1)
                        │  • Runtime.evaluate   -> pushes compact JSON snapshots
                        │  • Runtime.addBinding -> receives thread switches & prefs
                        ▼
   ChatGPT / Codex Desktop (app://-/index.html — multi-window aware)
                        └─ Shadow DOM overlay on document.body
                           dynamically positioned inside the composer toolbar gap
```

- **Why Shadow DOM on `document.body`?** ChatGPT Desktop is a React application whose composer wraps its body in an overflow-clipping container (`ClippedBody`). Mounting outside React's subtree prevents reconciliation errors, prevents disappearing widgets, and lets hover cards float cleanly without clipping.
- **Why push over CDP instead of a localhost HTTP server?** Electron's `app://` CSP can block `fetch`/`WebSocket` to arbitrary localhost ports. Reusing the single CDP channel avoids CSP issues and eliminates extra open ports.
- **Why stage runtime to `~/.local/share/codex-ecg/runtime/`?** macOS TCC blocks `LaunchAgent` background jobs from reading scripts inside `~/Downloads`, `~/Desktop`, or `~/Documents`. Staging on install eliminates `Operation not permitted` failures.

---

## Security, Privacy & Honest Metrics

See [SECURITY.md](SECURITY.md) for the full policy:

- **Zero network egress:** Only reads local `~/.codex` files for numeric telemetry and timestamps; never reads or transmits your prompts externally.
- **Strict loopback guard:** Refuses any CDP HTTP or WebSocket URL outside `127.0.0.1` / `localhost`.
- **Transparent estimates:** Throughput (`tok/s`) is calculated from completed response spans (`est.`), quota runway uses reset-bucketed burn rates and displays `"Not enough samples yet"` rather than guessing, and API-equivalent costs are explicitly separated from ChatGPT subscription billing.
- **Debugging port trade-off:** Any process running under your macOS user can access `127.0.0.1:<port>` while remote debugging is enabled. Run `codex-ecg stop` and reopen ChatGPT normally whenever you want debugging turned off.

---

## FAQ & Troubleshooting

<details>
<summary><strong>The bar shows quota (5h / 7d), but Context and Speed show <code>—</code></strong></summary>

You are likely on a brand-new empty chat before the first reply completes. Send one message — Context % appears on turn 1, and `tok/s` appears once a response produces enough decode tokens (≥ 16 tokens over ≥ 300ms) for a reliable measurement.
</details>

<details>
<summary><strong>I opened ChatGPT from the Dock, why didn't the bar appear?</strong></summary>

macOS Dock shortcuts launch the original app without `--remote-debugging-port`. Launch using `~/Applications/ChatGPT with Codex ECG.app` (created via `sh ./scripts/install.sh --launcher`) or run `codex-ecg launch --restart`.
</details>

<details>
<summary><strong>How do I move the bar to the left or right side of the toolbar?</strong></summary>

Click the **5h / 7d** quota segment in the composer bar to open the Quota Forecast card, then click the bottom-left alignment button (`Center` → `Right` → `Left`). Your choice is persisted automatically.
</details>

<details>
<summary><strong>Port 19222 conflicts with something else — how do I change it?</strong></summary>

Run `codex-ecg launch --port 19333` and `codex-ecg start --port 19333`, or set `"cdpPort": 19333` in `~/.config/codex-ecg/config.json`.
</details>

---

## Development & Testing

```bash
# Run all 17 zero-dependency unit & portability tests
npm test

# Run environment diagnostics
npm run doctor
```

If Codex ECG helps your daily Codex workflow, consider giving it a ⭐ on GitHub! Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
