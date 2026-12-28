#!/usr/bin/env bash
# Roll back hookline to a previous release folder on the server.
# Usage: scripts/rollback.sh [release-timestamp]   (omit to list available releases)
set -euo pipefail

HOST="${HOOKLINE_SSH_HOST:-inryeok-old}"
REMOTE_BASE="/opt/hookline"
PORT="${HOOKLINE_PORT:-8420}"
TARGET="${1:-}"

if [ -z "$TARGET" ]; then
  echo "Usage: scripts/rollback.sh <release-timestamp>"
  echo "Available releases:"
  ssh "$HOST" "ls -1 $REMOTE_BASE/releases 2>/dev/null || echo '(none found)'"
  exit 1
fi

echo "==> rolling back to $TARGET"
ssh "$HOST" "test -d $REMOTE_BASE/releases/$TARGET"
ssh "$HOST" "ln -sfn $REMOTE_BASE/releases/$TARGET $REMOTE_BASE/current && sudo systemctl restart hookline"

sleep 2
if ssh "$HOST" "curl -sf http://127.0.0.1:$PORT/healthz"; then
  echo ""
  echo "rollback OK: $TARGET is now live"
else
  echo ""
  echo "rollback finished but healthz is still failing - needs manual attention"
  exit 1
fi
