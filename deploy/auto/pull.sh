#!/usr/bin/env bash
# Runs on the server every minute (hookline-pull.timer). Fetches the newest checked build of
# hookline, switches to it, and goes back by itself if it is not healthy.
# Touches only $BASE and the hookline service.
set -euo pipefail
BASE="${HOOKLINE_BASE:-/opt/hookline}"
PORT="${HOOKLINE_PORT:-8420}"
SOURCE="${HOOKLINE_SOURCE:-https://github.com/exijn/hookline/releases/download/live}"
RESTART="${HOOKLINE_RESTART:-sudo systemctl restart hookline}"
STATE="$BASE/auto"
mkdir -p "$STATE" "$BASE/releases"
exec 9>"$STATE/lock"; flock -n 9 || exit 0
log() { echo "hookline-pull: $*"; }
field() { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const v=JSON.parse(s)[process.argv[1]];if(v===undefined)process.exit(1);console.log(v)})' "$1"; }

info="$(curl -fsSL --max-time 20 --max-filesize 4096 "$SOURCE/live.json")" || exit 0   # GitHub away: try next minute
run="$(field run <<<"$info")"; commit="$(field commit <<<"$info")"; file="$(field file <<<"$info")"; sum="$(field sha256 <<<"$info")"
[[ "$run" =~ ^[0-9]+$ && "$commit" =~ ^[0-9a-f]{40}$ && "$sum" =~ ^[0-9a-f]{64}$ && "$file" == "hookline-$run.tar.gz" ]] || { log "live.json is not valid"; exit 1; }
last="$(cat "$STATE/run" 2>/dev/null || echo 0)"
[ "$run" -gt "$last" ] || exit 0

healthy() { curl -fsS --max-time 5 "http://127.0.0.1:$PORT/healthz"; }
rooms="$(healthy 2>/dev/null | field rooms 2>/dev/null || echo 0)"
if [ "$rooms" != 0 ]; then log "run $run waits: $rooms online room(s) open"; exit 0; fi
[ "$(df -Pk "$BASE" | awk 'NR==2{print $4}')" -gt 1048576 ] || { log "less than 1 GB free, not deploying"; exit 1; }

tmp="$(mktemp -d "$STATE/tmp.XXXXXX")"; trap 'rm -rf "$tmp"' EXIT
curl -fsSL --max-time 180 --max-filesize 104857600 -o "$tmp/r.tar.gz" "$SOURCE/$file"
echo "$sum  $tmp/r.tar.gz" | sha256sum -c --quiet
new="$BASE/releases/$(date +%Y%m%d%H%M%S)"
mkdir "$new"; tar -xzf "$tmp/r.tar.gz" -C "$new" --strip-components=1 --no-same-owner
# Music, sound effects and ball pictures are private: they live only here, never on GitHub.
[ -s "$BASE/private/audio/music/01-title.opus" ] || { log "private/audio is missing"; rm -rf "$new"; exit 1; }
cp -a "$BASE/private/." "$new/dist/"
if ! (cd "$new" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund >"$STATE/npm.log" 2>&1); then
  log "npm ci failed, see $STATE/npm.log"; rm -rf "$new"; exit 1
fi

prev="$(readlink -f "$BASE/current" 2>/dev/null || true)"
point() { ln -sfn "$1" "$BASE/current.new" && mv -Tf "$BASE/current.new" "$BASE/current"; }
up() { for _ in $(seq 1 15); do sleep 1; healthy >/dev/null 2>&1 && curl -fsS --max-time 5 "http://127.0.0.1:$PORT/" >/dev/null 2>&1 && return 0; done; return 1; }
echo "$run" > "$STATE/run"       # tried once, whatever happens: a bad version is never retried in a loop
point "$new"; $RESTART || true
if up; then
  log "live: run $run, commit ${commit:0:7}, $(basename "$new")"
else
  log "run $run is not healthy, going back to $(basename "${prev:-none}")"
  if [ -n "$prev" ]; then point "$prev"; $RESTART || true; up && log "previous version is back" || log "PREVIOUS VERSION IS NOT HEALTHY EITHER"; fi
  rm -rf "$new"; exit 1
fi
# keep the newest 5 plus the running and the previous one
ls -1d "$BASE"/releases/[0-9]* | sort -r | tail -n +6 | while read -r d; do [ "$d" = "$new" ] || [ "$d" = "$prev" ] || rm -rf -- "$d"; done
