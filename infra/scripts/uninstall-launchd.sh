#!/usr/bin/env bash
# Unload and remove the LESS. LaunchAgents. Logs in ~/Library/Logs/less are kept.
set -euo pipefail

SERVICES="${SERVICES:-ollama ml}"
OUT_DIR="$HOME/Library/LaunchAgents"
DOMAIN_TARGET="gui/$(id -u)"

for svc in $SERVICES; do
  label="ai.less.$svc"
  if launchctl print "$DOMAIN_TARGET/$label" >/dev/null 2>&1; then
    launchctl bootout "$DOMAIN_TARGET/$label" && echo "unloaded $label"
  fi
  if [[ -f "$OUT_DIR/$label.plist" ]]; then
    rm -f "$OUT_DIR/$label.plist" && echo "removed $OUT_DIR/$label.plist"
  fi
done
