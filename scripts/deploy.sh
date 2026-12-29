#!/usr/bin/env bash
# Deploy hookline to the server: build, test, upload to a new release folder, switch a symlink,
# restart only the hookline service, check /healthz, roll back automatically on failure.
#
# Does NOT touch any other service, site, or system config on the server (see CLAUDE.md "Server safety").
# Usage: scripts/deploy.sh
set -euo pipefail

HOST="${HOOKLINE_SSH_HOST:-inryeok-old}"
REMOTE_BASE="/opt/hookline"
PORT="${HOOKLINE_PORT:-8420}"
RELEASE="$(date +%Y%m%d%H%M%S)"
REMOTE_RELEASE="$REMOTE_BASE/releases/$RELEASE"
HEALTH_PATH="/healthz"

cd "$(dirname "$0")/.."

echo "==> build"
npm ci
npm run build

echo "==> test"
npm test
npm run test:golden

echo "==> package release $RELEASE"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/release"
cp -r dist server shared package.json package-lock.json "$TMP/release/"
mkdir -p "$TMP/release/scripts"
cp scripts/account.mjs "$TMP/release/scripts/"
tar -C "$TMP" -czf "$TMP/release.tar.gz" release

echo "==> upload"
ssh "$HOST" "mkdir -p $REMOTE_BASE/releases"
scp "$TMP/release.tar.gz" "$HOST:/tmp/hookline-release.tar.gz"

PREV="$(ssh "$HOST" "readlink -f $REMOTE_BASE/current 2>/dev/null || true")"
echo "==> previous release: ${PREV:-none}"

echo "==> extract + install production deps on the server"
ssh "$HOST" "set -e; mkdir -p $REMOTE_RELEASE; tar -xzf /tmp/hookline-release.tar.gz -C $REMOTE_RELEASE --strip-components=1; rm -f /tmp/hookline-release.tar.gz; cd $REMOTE_RELEASE; npm ci --omit=dev"

echo "==> switch symlink and restart the hookline service only"
ssh "$HOST" "ln -sfn $REMOTE_RELEASE $REMOTE_BASE/current && sudo systemctl restart hookline"

sleep 2
echo "==> health check"
if ssh "$HOST" "curl -sf http://127.0.0.1:$PORT$HEALTH_PATH"; then
  echo ""
  echo "deploy OK: $RELEASE is now live on 127.0.0.1:$PORT"
else
  echo ""
  echo "HEALTH CHECK FAILED - rolling back to ${PREV:-<none available>}"
  if [ -n "$PREV" ]; then
    ssh "$HOST" "ln -sfn $PREV $REMOTE_BASE/current && sudo systemctl restart hookline"
    sleep 2
    ssh "$HOST" "curl -sf http://127.0.0.1:$PORT$HEALTH_PATH" && echo "rollback OK" || echo "rollback ALSO failing healthz - needs manual attention"
  else
    echo "no previous release to roll back to - needs manual attention"
  fi
  exit 1
fi
