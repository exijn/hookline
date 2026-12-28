# Progress checklist

## Phase 0: setup
- [x] Copy `handoff/CLAUDE.md` to repo root
- [x] `npm install && npm test` inside `handoff/` → `OK: 100 throws and 4 score cards match`
- [x] Create `docs/PROGRESS.md`, `docs/DECISIONS.md`, `docs/BLOCKED.md`

## Phase 1: move the prototype in, unchanged
- [x] Vite + npm project structure: `client/`, `server/`, `shared/`, `tests/`, pinned versions, no CDN
- [x] Scripts: `dev`, `build`, `test`, `test:golden`, `capture`
- [x] Capture 18 screens, compare to `handoff/reference/*.jpg` by eye, fix differences (all matched, no fixes needed)
- [x] Report `docs/reports/01-이전-결과.md`
- [x] Accept: golden test passes, build succeeds, 18 screens match by eye

## Phase 2: the base game
- [x] Remove timing bar, hold-to-fill power, timing grades, momentum gauge, focus, 간편/프로 split, full predicted path
- [x] New input scheme: stance position, aim spot, speed (discrete), revs (discrete), ball; Space throws
- [x] Aim display: pre-throw line to aim spot only + board numbers; post-throw full path/breakpoint/entry angle/board/speed/revs; faint previous path
- [x] Beginner help text ("두껍게 맞았습니다" style) + practice tutorial
- [x] Oil grid 39x60 wired into lane physics; default pattern reproduces current friction exactly; all 100 golden throws still match
- [x] Modes: CPU match (3 levels), practice, 2P local; 5 or 10 frames
- [x] CPU: seeded, replayable; simulate 30+ games/level to tune avg scores 110-130/150-170/190-215
- [x] Unit tests: scoring (300,150,90,0,10th frame spare/strike), determinism, oil grid equivalence
- [x] Browser tests: full CPU match, full 2P match, pause, restart, ball change, left-hander, no console errors
- [x] Report `docs/reports/02-기반-결과.md`
- [x] Accept: all tests pass, full match playable via keyboard, no timing input remains

## Phase 3: online 1:1
- [x] Node server in `server/`: static client + WebSocket same port, rooms by link `/r/ABCD`, in-memory
- [x] Server-authoritative turn/frame/score/oil; thrower simulates & sends inputs+result; opponent replays then snaps
- [x] Reconnect within 60s resumes; after that forfeit; 40s/throw auto-throw; rematch button; same character allowed
- [x] Limits: message size/rate, rooms per IP, idle cleanup, validate every message
- [x] Tests: 2 headless browsers, 10 full matches, score/oil hash match every throw; refresh during own/opponent turn
- [x] Report `docs/reports/03-온라인-결과.md`
- [x] Accept: 10 matches zero mismatches, reconnect works

## Phase 4: deployment to hookline.exijn.com
- [x] Read-only server inventory → `docs/SERVER.md` (no IP/keys/secrets)
- [x] `scripts/deploy.sh` (build/test/upload/symlink switch/restart own service/healthz check/auto rollback), `scripts/rollback.sh`
- [x] Fit into existing web server config; no second server on 80/443 (service runs on 127.0.0.1:8420; nginx site prepared, not yet enabled - see below)
- [x] DNS check for hookline.exijn.com; no record found → recorded in `docs/BLOCKED.md` #1 with exact commands for once DNS is added
- [x] Before/after service check lists saved (`docs/deploy-checks/before.txt`, `after.txt`)
- [x] GitHub Actions: tests only, no secrets (`.github/workflows/test.yml`; manual deploy-automation step described in `docs/BLOCKED.md` #2)
- [x] Report `docs/reports/04-배포-결과.md`

## Phase 5: oil system (branch feature/oil-system only, not merged/deployed)
Done on `feature/oil-system` (pushed, not merged into main - this file on main predates that branch's commits, see that branch's docs/PROGRESS.md for the checked-off version):
- [x] 4 patterns: house 40ft, short 35ft, long 45ft, flat 41ft; wear & carry-down from oil-experiment.mjs
- [x] Lane view (Tab): oil by board/distance, before+during match, informational only
- [x] CPU adapts to pattern/wear by level
- [x] Simulate & report: same-aim failure within 3-6 throws; each pattern has >=1 strike line per character with 3 balls
- [x] Report `docs/reports/05-오일-결과.md` with chart images + tunable values list (on feature/oil-system)

## Final
- [x] `docs/reports/00-최종-보고.md` in Korean, opened with `code`
- [x] main pushed, `git status` clean
