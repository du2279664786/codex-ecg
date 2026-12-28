<div align="center">
  <img src="assets/logo.svg" width="76" height="76" alt="Codex ECG Logo" />
  <h1>Codex ECG</h1>
  <p><strong>Codex 桌面端输入框内嵌状态栏 &amp; HUD —— 看见 AI 的每一次思考、执行与消耗。</strong></p>
  <p>
    <a href="https://github.com/du2279664786/codex-ecg/actions/workflows/ci.yml"><img src="https://github.com/du2279664786/codex-ecg/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
    <a href="https://github.com/du2279664786/codex-ecg/releases"><img src="https://img.shields.io/badge/release-v0.1.0-38bdf8" alt="Release v0.1.0" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-34d399" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/macOS-Apple%20Silicon%20%26%20Intel-111827" alt="macOS Apple Silicon and Intel" />
    <img src="https://img.shields.io/badge/node-%3E%3D22.13-22c55e" alt="Node >= 22.13" />
    <img src="https://img.shields.io/badge/dependencies-zero-a78bfa" alt="Zero npm dependencies" />
  </p>
  <p>
    <a href="README.md">English</a> ·
    <strong>简体中文</strong> ·
    <a href="#界面预览">真实截图</a> ·
    <a href="#对比其他工具">方案对比</a> ·
    <a href="#快速开始macos">快速开始</a> ·
    <a href="#配置说明">配置说明</a> ·
    <a href="#常见问题">常见问题</a>
  </p>
</div>

<p align="center">
  <img src="assets/demo-preview.gif" width="100%" alt="Codex ECG 实时动态心电波形、回合时间轴、上下文健康度与额度预测演示" />
</p>

> **纯本地只读、无侵入：** Codex ECG 是一款面向 macOS 版 OpenAI Codex / ChatGPT 桌面端的轻量**状态栏、用量统计与剩余额度监控插件（HUD）**。它按字节偏移增量读取本地 `~/.codex` 日志，并通过仅限本机的调试接口（`127.0.0.1`）以 Shadow DOM 挂载状态条。**不修改 `/Applications/ChatGPT.app` 或 `Codex.app` 安装包**、不破坏 Apple 代码签名与公证、不需要额外 API Key、不向外部发送任何数据。

---

## 为什么做 Codex ECG？

Codex 桌面端输入框右下角已经原生展示了模型名称与审批按钮，所以我们不重复显示模型名，也不堆叠笨重的侧边栏或悬浮大面板。**Codex ECG** 只把最关键的 **3 组原生字号（`13px`）遥测指标** 轻巧地放进输入框底栏的空白区：

1. **实时工作心电图 & 回合时间轴（`∿∿ 118.4 tok/s`）**：一眼看清 AI 此刻是在思考、调工具还是生成回答；悬停拆解本轮时间究竟花在**模型响应、工具执行还是等待**，附带原生首字延迟（TTFT）与可展开的最近回合小票。
2. **上下文健康度（`◔ 64.2%`）**：展示当前占用、每轮平均增长、历史**上下文压缩节点标记**，并估算距离窗口满载大约还能聊几轮。
3. **跨会话 5 小时 & 每周额度续航预测（`5h 82% · 7d 68%`）**：启动时自动回填近 7 天本地所有会话的额度记录，按每次重置周期分段计算 **30 分钟 / 今日 / 近 7 天** 消耗速度，直接判断当前节奏能否撑到下一次重置。

### 对比其他工具

| 特性 | **Codex ECG** | 菜单栏额度工具（如 CodexBar） | 重型客户端改装工具 | 终端 CLI HUD |
| --- | :---: | :---: | :---: | :---: |
| 直接嵌入 Codex 桌面端聊天输入框 | ✅ | ❌（仅在右上角菜单栏） | 部分支持 | ❌（仅终端） |
| 真实日志事件驱动的 AI 工作心电图 | ✅ | ❌ | ❌ | ❌ |
| 每轮「模型 vs 工具 vs 等待」耗时拆分与原生 TTFT | ✅ | ❌ | ❌ | 部分 |
| 上下文曲线 + 压缩节点标记 + 剩余轮数估算 | ✅ | ❌ | 部分 | 部分 |
| 跨会话 5h / 7d 多尺度续航预测（`30分`/`今日`/`7天`） | ✅ | 仅剩余百分比 | 仅剩余百分比 | 仅剩余百分比 |
| 不修改 `ChatGPT.app` 安装包 / 保持 Apple 签名 | ✅ | ✅ | 往往较笨重 | ✅ |
| 零第三方 npm / Electron 依赖 | ✅ | 原生应用 | ❌ | 视项目而定 |

---

## 界面预览

<table>
  <tr>
    <th width="50%">本轮工作脉搏、耗时拆分与回合小票</th>
    <th width="50%">上下文健康度与压缩节点历史</th>
  </tr>
  <tr>
    <td>
      <img src="assets/screenshot-pulse.png" width="100%" alt="本轮工作脉搏与回合时间轴卡片" />
      <p>堆叠展示模型 / 工具 / 等待三段耗时占比、原生 TTFT、近期速度与缓存命中双折线图，以及点击可展开详情的最近回合小票（API 参考费与订阅扣费明确区分）。</p>
    </td>
    <td>
      <img src="assets/screenshot-context.png" width="100%" alt="上下文健康度与压缩节点卡片" />
      <p>实时展示上下文占比与按步绘制的变化曲线，以橙色虚线精准标出历史 <strong>Compaction（上下文压缩）</strong> 位置，并估算剩余可聊轮数。</p>
    </td>
  </tr>
  <tr>
    <th>多尺度额度续航预测与快捷设置</th>
    <th>浅色模式、中文界面与工具脉冲波形</th>
  </tr>
  <tr>
    <td>
      <img src="assets/screenshot-quota.png" width="100%" alt="额度续航预测卡片" />
      <p>集中展示 5 小时与每周剩余额度、重置倒计时、消耗走势微图和续航判断，支持一键切换 <code>30分 / 今日 / 7天</code> 口径，底部内置 <code>靠左 / 居中 / 靠右</code> 位置切换、波形开关与中英切换。</p>
    </td>
    <td>
      <img src="assets/screenshot-light.png" width="100%" alt="浅色模式与中文界面效果" />
      <p>自动跟随客户端 <code>data-theme</code> 切换深浅色主题，原生支持简体中文与英文，工具密集执行时心电波形自动切换为橙色离散脉冲。</p>
    </td>
  </tr>
</table>

### 实时心电波形图例

所有状态均严格由 `~/.codex/sessions/**/*.jsonl` 中的真实本地事件驱动，绝不虚构动画：

| 状态 | 颜色 | 波形表现 | 对应本地日志事件 |
| --- | --- | --- | --- |
| **思考中** | 紫色 | 平缓波动 | `task_started` / 工具返回后继续推理 |
| **生成中** | 蓝色 | 高频心电峰（振幅随 `tok/s` 变化） | `item_completed`（`Reasoning` / `AgentMessage`） |
| **执行工具** | 橙色 | 清晰离散脉冲 | `custom_tool_call` / `function_call` / `local_shell_call` |
| **已完成** | 绿色 | 柔和回落（持续 4 秒后归平静） | `task_complete` |
| **空闲** | 静谧灰 | 静态基线（零动画 CPU 占用） | 空闲 / `turn_aborted` / 开启静态模式 |

---

## 先用离线演示页体验（零配置、无需客户端）

使用内置模拟数据（不含任何个人隐私信息）在浏览器里直接体验真实 `overlay.js` 交互：

```bash
git clone https://github.com/du2279664786/codex-ecg.git
cd codex-ecg
npm run demo
```

打开 `http://127.0.0.1:4173`，可自由切换工作状态（生成中 / 思考中 / 工具密集 / 高上下文与额度预警 / 空闲）、切换深浅色与中英文，并拖动**输入框宽度滑块**查看 `完整 → 紧凑 → 极简 → 顶部悬浮` 自动折叠效果。

---

## 快速开始（macOS）

### 方式一：一键安装后台守护 + 直启图标（推荐）

自动把运行时托管到 `~/.local/share/codex-ecg/runtime/`（即使仓库解压在「下载 / 桌面 / 文稿」目录也不会被 macOS TCC 拦截），注册 `LaunchAgent` 开机自启，并创建 `~/Applications/ChatGPT with Codex ECG.app`：

```bash
sh ./scripts/install.sh --launcher
```

之后从聚焦搜索（Spotlight）或 `~/Applications` 打开 **ChatGPT with Codex ECG**，状态条会自动挂载到所有打开的 Codex 窗口。

### 方式二：前台手动运行（先试用再决定是否常驻）

```bash
# 1. 运行环境自检
node ./bin/codex-ecg.mjs doctor

# 2. 带仅限本机的调试端口启动 ChatGPT / Codex（默认 19222；若已打开可加 --restart）
node ./bin/codex-ecg.mjs launch

# 3. 前台挂载守护进程（按 Ctrl+C 立即停止并干净移除状态栏）
node ./bin/codex-ecg.mjs start
```

> 如果你的客户端已经开了本机调试端口（例如 `9229` 或 `9222`），`codex-ecg start` 会优先自动发现并复用，无需重启客户端。

### 彻底卸载

```bash
sh ./scripts/uninstall.sh
```

如需保留个人配置可加 `--keep-config`。卸载不会改动 `~/.codex` 聊天记录或桌面端安装包。

---

## 兼容范围

| 项目 | 支持状态 | 说明 |
| --- | --- | --- |
| **macOS 15 + Apple Silicon + ChatGPT `26.1218.51550`** | ✅ 真机完整实测 | 注入布局、实时数据、多轮与三张卡片均已实测通过 |
| **Apple Silicon（M1–M4）与 Intel（x86_64）Mac** | ✅ 支持 | 纯 ESM JavaScript，无任何原生二进制依赖 |
| **macOS 13+（Ventura / Sonoma / Sequoia 及以上）** | ✅ 支持 | 基于 `launchctl bootstrap gui/<uid>` 与内置 `node:sqlite` |
| **`ChatGPT.app` 与独立 `Codex.app`** | ✅ 支持 | 自动扫描 `/Applications` 与 `~/Applications`，并核验 `app.asar` |
| **Node.js >= 22.13** | 必需 | 安装脚本自动查找 Homebrew、`nvm`、`fnm`、`volta`、`mise`、`asdf`、`~/.local/node` |
| **旧版原生 SwiftUI `ChatGPT.app`** | ❌ 不支持 | 非 Electron 架构（不含 `app.asar`），无 CDP 渲染页 |
| **纯终端 `codex` CLI** | ❌ 不支持界面内嵌 | 但 CLI 写入 `~/.codex/sessions` 的额度样本仍会自动计入跨会话续航预测 |
| **Windows / Linux** | 规划中 | 核心分析引擎跨平台，当前启动器与守护脚本面向 macOS |

---

## 命令行参考

| 命令 | 说明 |
| --- | --- |
| `codex-ecg start [--port N] [--lang zh\|en\|auto] [--no-motion]` | 启动守护进程并自动挂载到所有 Codex 窗口 |
| `codex-ecg launch [--port N] [--restart]` | 带仅限本机 `127.0.0.1` 的调试参数启动客户端 |
| `codex-ecg stop` | 停止守护进程并清理页面注入的状态条 |
| `codex-ecg status` | 查看守护进程 PID、连接窗口数与当前额度摘要 |
| `codex-ecg doctor [--json]` | 一键检测 Node、SQLite、Electron 客户端、CDP 与 `~/.codex` |
| `codex-ecg demo [--port N] [--no-open]` | 启动本地离线交互演示页 |
| `codex-ecg install [--launcher]` | 托管运行时、安装 `LaunchAgent`（加 `--launcher` 同步创建直启 `.app`） |
| `codex-ecg launcher` | 单独创建/更新 `~/Applications/ChatGPT with Codex ECG.app` |
| `codex-ecg uninstall [--keep-config]` | 卸载 `LaunchAgent`、停止进程、删除启动器与托管运行时 |

---

## 配置说明

在卡片中切换语言、位置对齐、波形动效或预测周期时会自动持久化到 `~/.config/codex-ecg/config.json`，也可手动编辑：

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

### 环境变量与本机路径

| 名称 / 路径 | 说明 |
| --- | --- |
| `CODEX_HOME` / `CODEX_ECG_CODEX_DIR` | 自定义 `~/.codex` 日志目录 |
| `CODEX_ECG_CDP_PORT` | 覆盖默认调试端口（`19222`） |
| `CODEX_ECG_APP_PATH` | 手动指定桌面端 `.app` 路径 |
| `CODEX_ECG_LANG` | 强制界面语言：`zh` / `en` / `auto` |
| `~/.config/codex-ecg/config.json` | 个人偏好配置文件 |
| `~/.local/share/codex-ecg/runtime/` | 防 macOS TCC 拦截的后台托管运行目录 |
| `~/.local/share/codex-ecg/daemon.log` | 后台服务运行日志 |

---

## 工作原理

```text
~/.codex/state_*.sqlite + sessions/**/*.jsonl（纯只读，按字节偏移增量解析）
                        │
                        ▼
        codex-ecg 本地 Node.js 守护进程（零第三方依赖，不额外开 HTTP 端口）
                        │  仅限本机回环 CDP (127.0.0.1)
                        │  • Runtime.evaluate   -> 推送精简遥测快照
                        │  • Runtime.addBinding -> 回传会话切换与偏好设置
                        ▼
   ChatGPT / Codex 桌面端（app://-/index.html，支持多窗口）
                        └─ 挂在 document.body 上的 Shadow DOM
                           动态对齐输入框底栏左右按钮之间的空白区域
```

- **为什么用 Shadow DOM 挂在 `document.body`？** ChatGPT 桌面端由 React 驱动，输入框外层带有 `overflow: hidden` 裁切容器（`ClippedBody`）。挂载在 React 渲染树之外既不会引发 React 冲突或节点闪烁，也能让悬停卡片完整弹出不被裁切。
- **为什么直接走 CDP 推送而不是另起本地 HTTP 服务？** Electron 的 `app://` 页面往往有严格 CSP 限制；复用同一条 CDP 通道可彻底避开 CSP 拦截，同时减少本机监听端口。
- **为什么安装时托管到 `~/.local/share/codex-ecg/runtime/`？** 避免其他用户将仓库解压在「下载 / 桌面 / 文稿」后被 macOS TCC 拦截 `LaunchAgent`。

---

## 安全、隐私与指标口径

详见 [SECURITY.md](SECURITY.md)：

- **零外部联网**：仅在本地只读解析 `~/.codex` 中的数值与时间戳字段，不采集、不上传对话正文。
- **严格回环校验**：代码层拒绝连接任何非 `127.0.0.1` / `localhost` 的 CDP 地址。
- **指标诚实透明**：生成速度（`tok/s`）基于落盘响应区间估算并标明；额度预测按重置周期分段计算、样本不足时不瞎猜；API 参考费用明确标注与订阅实际扣费分开。
- **调试端口提示**：开启 `--remote-debugging-port` 期间，本机同用户的其他进程理论上也可访问该回环端口。不需要时运行 `codex-ecg stop` 并正常重启客户端即可彻底关闭。

---

## 常见问题

<details>
<summary><strong>为什么状态栏只显示 5h / 7d 额度，上下文和速度显示 <code>—</code>？</strong></summary>

当前停留在空白「新聊天」页面或刚发完极短回复（如只回了十几个字）时，上下文尚无记录或有效输出 token 不足（需 ≥ 16 tokens 且耗时 ≥ 300ms 才计算速度）。发出正常一轮对话后会自动出现。
</details>

<details>
<summary><strong>从 Dock 直接点原版 ChatGPT 图标打开，为什么没有出现状态栏？</strong></summary>

macOS 从 Dock 直接启动原版应用不会附带 `--remote-debugging-port`。建议通过 `sh ./scripts/install.sh --launcher` 生成的 `~/Applications/ChatGPT with Codex ECG.app` 启动，或命令行运行 `codex-ecg launch --restart`。
</details>

<details>
<summary><strong>状态栏默认居中，怎么改成靠左或靠右？</strong></summary>

点击状态栏右侧的 `5h / 7d` 额度展开「额度续航预测」卡片，点击左下角按钮即可在 `居中 → 靠右 → 靠左` 之间实时切换并自动保存。
</details>

<details>
<summary><strong>19222 端口被其他程序占用了怎么办？</strong></summary>

启动时加 `--port 19333`（例如 `codex-ecg launch --port 19333` 与 `codex-ecg start --port 19333`），或在 `~/.config/codex-ecg/config.json` 中修改 `cdpPort`。
</details>

---

## 本地开发与测试

```bash
# 运行全部 17 项零依赖单元测试与兼容性回归测试
npm test

# 运行环境一键自检
npm run doctor
```

如果 Codex ECG 对你的日常开发有帮助，欢迎点一颗 ⭐ 支持！也欢迎提交 Issue 与 PR，详见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 开源协议

[MIT](LICENSE)
