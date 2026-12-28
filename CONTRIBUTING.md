# Contributing to Codex ECG

Thank you for considering contributing to **Codex ECG**!

## Design Principles

1. **Zero external runtime dependencies.** Keep `package.json` free of third-party packages; rely on Node.js >= 22.13 built-ins (`fetch`, `WebSocket`, `node:sqlite`, `node:test`).
2. **Non-invasive & local-only.** Never modify `/Applications/ChatGPT.app` files and never add outbound network calls.
3. **Honest telemetry.** Never fabricate activity states or metrics. Explicitly label estimates (`est.`) and separate API-equivalent reference costs from subscription billing.
4. **React-safe overlay.** Keep all injected UI inside the Shadow DOM host attached to `document.body`; never mutate React-managed DOM subtrees.

## Local Development

```bash
# Run all unit tests
npm test

# Launch the standalone offline demo with mock data
npm run demo

# Check your local ChatGPT / Codex setup
npm run doctor
```

## Pull Request Checklist

- All existing and new tests pass via `npm test`.
- Any changes to `src/ui/overlay.js` work in both dark and light themes and across narrow composer widths in `npm run demo`.
- Do not commit personal session logs, thread IDs, or private screenshots.
- Keep `README.md` and `README.zh-CN.md` in sync when adding CLI flags or features.
