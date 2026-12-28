# Security & Privacy Policy

## Local-Only Architecture

- **Read-only access to `~/.codex`:** Codex ECG only opens local SQLite databases in read-only mode and tails local `.jsonl` session logs for numeric telemetry (`token_count`, `token_usage_record`, `rate_limits`, and item timestamps).
- **Zero network egress:** Codex ECG makes no outbound internet requests and collects no analytics.
- **No binary patching:** `/Applications/ChatGPT.app` is never modified; Apple code signing and notarization remain intact.

## Loopback CDP Risk & Mitigations

To render the inline status strip inside Codex Desktop without patching `app.asar`, ChatGPT must be launched with Chromium's remote debugging flag (`--remote-debugging-port=<port>`).

- Codex ECG enforces loopback-only connections (`127.0.0.1` / `localhost`) and rejects any non-loopback CDP URLs.
- When launching ChatGPT, Codex ECG passes `--remote-allow-origins=http://127.0.0.1:<port>` and defaults to port `19222` (avoiding Node.js's default inspector port `9229`).
- **Trade-off to understand:** While a local debugging port is open, any other process running under your macOS user account can connect to `127.0.0.1:<port>` and interact with the ChatGPT renderer. If you do not want a debugging port open, run `codex-ecg stop` and restart ChatGPT normally.

## Reporting Vulnerabilities

Please report security issues privately via GitHub Security Advisories on the repository rather than opening a public issue.
