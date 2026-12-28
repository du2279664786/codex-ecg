#!/bin/sh
set -eu

ROOT=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)

node_version_key() {
  [ -n "${1-}" ] && [ -x "$1" ] || return 1
  "$1" -p "const [a,b,c]=process.versions.node.split('.').map(Number); if(a>22||(a===22&&b>=13)) console.log(a*1000000+b*1000+c); else process.exit(1);" 2>/dev/null
}

find_node() {
  best_bin=''
  best_ver=0

  for cand in \
    "$(command -v node 2>/dev/null || true)" \
    "$HOME/.local/node/bin/node" \
    "/opt/homebrew/bin/node" \
    "/usr/local/bin/node" \
    "$HOME/.volta/bin/node" \
    "$HOME/.local/share/mise/shims/node" \
    "$HOME/.asdf/shims/node"
  do
    ver=$(node_version_key "$cand" || true)
    if [ -n "$ver" ]; then
      printf '%s\n' "$cand"
      return 0
    fi
  done

  # Probe version managers (nvm, fnm) using POSIX integer comparison (no GNU sort -V)
  for cand in \
    "$HOME/.nvm/versions/node"/*/bin/node \
    "$HOME/Library/Application Support/fnm/node-versions"/*/installation/bin/node \
    "$HOME/.fnm/node-versions"/*/installation/bin/node
  do
    [ -x "$cand" ] || continue
    ver=$(node_version_key "$cand" || true)
    if [ -n "$ver" ] && [ "$ver" -gt "$best_ver" ]; then
      best_ver=$ver
      best_bin=$cand
    fi
  done

  if [ -n "$best_bin" ]; then
    printf '%s\n' "$best_bin"
    return 0
  fi
  return 1
}

NODE_BIN=$(find_node || true)
if [ -z "$NODE_BIN" ]; then
  printf 'codex-ecg requires Node.js >= 22.13.\n' >&2
  printf 'Install via Homebrew (`brew install node`) or nvm (`nvm install 22`).\n' >&2
  exit 1
fi

exec "$NODE_BIN" "$ROOT/bin/codex-ecg.mjs" install "$@"
