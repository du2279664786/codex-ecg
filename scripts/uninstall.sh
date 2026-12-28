#!/bin/sh
set -eu

ROOT=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)

find_node() {
  for cand in \
    "$(command -v node 2>/dev/null || true)" \
    "$HOME/.local/node/bin/node" \
    "/opt/homebrew/bin/node" \
    "/usr/local/bin/node" \
    "$HOME/.volta/bin/node" \
    "$HOME/.local/share/mise/shims/node" \
    "$HOME/.asdf/shims/node"
  do
    [ -n "$cand" ] && [ -x "$cand" ] && { printf '%s\n' "$cand"; return 0; }
  done
  for glob in \
    "$HOME/.nvm/versions/node"/*/bin/node \
    "$HOME/Library/Application Support/fnm/node-versions"/*/installation/bin/node \
    "$HOME/.fnm/node-versions"/*/installation/bin/node
  do
    [ -x "$glob" ] && { printf '%s\n' "$glob"; return 0; }
  done
  return 1
}

NODE_BIN=$(find_node || true)
if [ -z "$NODE_BIN" ]; then
  printf 'Node.js not found.\n' >&2
  exit 1
fi

exec "$NODE_BIN" "$ROOT/bin/codex-ecg.mjs" uninstall "$@"
