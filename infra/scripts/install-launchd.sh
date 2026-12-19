#!/usr/bin/env bash
# Render the launchd templates (ai.less.ollama, ai.less.ml) and load them as LaunchAgents.
#
#   infra/scripts/install-launchd.sh                 # render into ~/Library/LaunchAgents and load
#   infra/scripts/install-launchd.sh --render-only DIR   # only render into DIR (no launchctl)
#   SERVICES="ml" infra/scripts/install-launchd.sh   # only one service
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TEMPLATES="$REPO/infra/launchd"
SERVICES="${SERVICES:-ollama ml}"
OLLAMA_BIN="${OLLAMA_BIN:-$(command -v ollama || echo /opt/homebrew/bin/ollama)}"
LOG_DIR="$HOME/Library/Logs/less"

RENDER_ONLY=0
OUT_DIR="$HOME/Library/LaunchAgents"
if [[ "${1:-}" == "--render-only" ]]; then
  RENDER_ONLY=1
  OUT_DIR="${2:?usage: $0 --render-only DIR}"
fi

escape_sed() { printf '%s' "$1" | sed -e 's/[\/&|]/\\&/g'; }

render() {
  local name="$1" src="$TEMPLATES/ai.less.$1.plist.template" dst="$OUT_DIR/ai.less.$1.plist"
  [[ -f "$src" ]] || { echo "missing template: $src" >&2; exit 1; }
  sed -e "s|__HOME__|$(escape_sed "$HOME")|g" \
      -e "s|__REPO__|$(escape_sed "$REPO")|g" \
      -e "s|__OLLAMA_BIN__|$(escape_sed "$OLLAMA_BIN")|g" \
      "$src" > "$dst"
  plutil -lint "$dst" >/dev/null
  echo "rendered $dst"
}

mkdir -p "$OUT_DIR"
for svc in $SERVICES; do render "$svc"; done
[[ $RENDER_ONLY -eq 1 ]] && exit 0

mkdir -p "$LOG_DIR"
if [[ " $SERVICES " == *" ml "* && ! -x "$REPO/services/ml/.venv/bin/uvicorn" ]]; then
  echo "WARN: $REPO/services/ml/.venv not found — run 'cd services/ml && uv sync' first." >&2
fi
if [[ " $SERVICES " == *" ollama "* ]] && pgrep -qx ollama && ! launchctl print "gui/$(id -u)/ai.less.ollama" >/dev/null 2>&1; then
  echo "WARN: an ollama process is already running (Ollama.app or 'brew services'); stop it to avoid a port clash on 11434." >&2
fi

DOMAIN_TARGET="gui/$(id -u)"
for svc in $SERVICES; do
  label="ai.less.$svc"
  plist="$OUT_DIR/$label.plist"
  launchctl bootout "$DOMAIN_TARGET/$label" 2>/dev/null || true
  launchctl bootstrap "$DOMAIN_TARGET" "$plist"
  launchctl enable "$DOMAIN_TARGET/$label"
  echo "loaded $label (logs: $LOG_DIR/$svc.*.log)"
done
