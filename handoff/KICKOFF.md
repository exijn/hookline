# Kickoff: build Hookline from the approved prototype

You are building the real game in this repo. The owner is away for about five hours.
Read `CLAUDE.md` first. It holds the rules. This file holds the work.

## What is in handoff/
| Path | What |
| --- | --- |
| `prototype/` | The full approved prototype. Plain ES modules, loads three and Rapier from a CDN. Runs from any static server. |
| `prototype/physics.js` | Lane ODE, pin deck, scoring, aim solver, lane wear |
| `prototype/scene.js` | Alley, lights, reflections, balls, pins, effects |
| `prototype/people.js`, `motion.js`, `char/` | Characters, IK throwing motion, meshes and skins |
| `prototype/data.js` | 10 characters, 10 balls, default aim for all 100 pairs |
| `prototype/game.js` | Game loop, menus, HUD, CPU, sound, input |
| `reference/*.jpg` | 18 screens of the approved look |
| `tools/golden.mjs`, `golden.json` | 100 throws with exact expected results |
| `tools/capture.mjs` | Renders the reference screens headlessly (env `PROTO`, `CHROME`) |
| `tools/oil-experiment.mjs` | Working sketch of the oil grid: patterns, wear, carry-down |
| `tools/compute-aim-lines.mjs` | How the default aim table was computed |
| `character-pipeline/` | Python that generated the characters from MakeHuman CC0 data. Reference only, do not run. |
| `PLAN.ko.md` | Full plan in Korean. The sections 확정된 방향 and 작업 계획 at the top win over everything below them. |

Known facts: `#test` in the URL stops the render loop and exposes `window.__g`. `prototype/char/*.json` are base64 meshes; keep the format. In `physics.js` the `oil` array stores dryness (0 = oiled, 1 = dry) for the first 40 ft only; the oil experiment uses oil amount over 60 ft.

## Phase 0: set up
1. Move `handoff/CLAUDE.md` to the repo root. Keep `handoff/` in the repo as the reference; never edit it.
2. `npm install && npm test` inside `handoff/`. It must print `OK: 100 throws and 4 score cards match`.
3. Create `docs/PROGRESS.md` (checklist of every item below), `docs/DECISIONS.md`, `docs/BLOCKED.md`. Update PROGRESS after every item.

## Phase 1: move the prototype in, unchanged
1. Vite + npm, plain JavaScript modules, exact pinned versions, no CDN at runtime. Structure: `client/`, `server/`, `shared/` (physics, scoring, data, used by both), `tests/`.
2. Scripts: `dev`, `build`, `test`, `test:golden`, `capture`. `test:golden` runs the handoff golden data against `shared/`.
3. Capture the same 18 screens from the new build and look at each one next to its reference. Fix every visible difference before changing any gameplay. Lighting, colours, materials, framing and characters must match.
4. Report `01-이전-결과.md` with side-by-side images.

Accept: golden test passes, build succeeds, all 18 screens match by eye.

## Phase 2: the base game
1. Remove timing completely: bar, hold-to-fill power, timing grades, momentum gauge, focus. Remove the 간편/프로 split and the full predicted path.
2. New throw input, one scheme for everyone: stance position, aim spot, speed (discrete steps), revs (discrete steps), ball. Space throws. No input after that changes the ball. Keep the throwing animation.
3. Aim display: line from the foul line to the aim spot only, with board numbers that bowlers use. After the throw: full travelled path, plus breakpoint, entry angle, board at the pins, speed and revs. Keep the previous path visible faintly while aiming the next ball, because that is what the player calculates from.
4. Help for beginners must teach reading, not give answers: plain-language feedback after the throw, such as "두껍게 맞았습니다", and a short tutorial in practice mode.
5. Put the oil grid (39 x 60) into the lane physics now. With the default pattern, all 100 golden throws must still match. The default pattern must therefore reproduce the current friction exactly. Hint: today friction is muO up to 40 ft, then rises linearly to muD at 44 ft, so store values at whole-foot nodes and interpolate linearly along the distance as well as across boards. Keep the prototype's wear as the only change over time in this phase.
6. Modes: CPU match (3 levels), practice, two players on one laptop. 5 or 10 frames.
7. CPU: same physics and inputs as a player. Level is how well it reads the lane, using a seeded generator so a match can be replayed. Tune by simulation: average score about 110 to 130 / 150 to 170 / 190 to 215 for 쉬움 / 보통 / 어려움 over at least 30 simulated games each. Print the numbers.
8. Unit tests: scoring (300, 150, 90, 0, a 10th-frame spare and strike), determinism (same throw 100 times), oil grid equivalence. Browser tests: full CPU match, full two-player match, pause, restart, ball change, left-hander, no console errors.
9. Report `02-기반-결과.md`.

Accept: all tests pass, a full match can be played start to finish with the keyboard, no timing input remains.

## Phase 3: online 1:1
1. Node server in `server/`: serves the built client and a WebSocket on the same port. Rooms by link, e.g. `/r/ABCD`. In memory, no database, no accounts.
2. The server owns turn order, frame, score and oil state. The thrower's client simulates and sends inputs, pins down and the new oil grid; the server checks order, ranges, pin counts and score. The opponent sees the same throw replayed from the inputs, then snaps to the reported result.
3. Reconnect within 60 s resumes the match. After that the opponent wins by forfeit. 40 s per throw, then an automatic throw with the current aim. Rematch button. Same character allowed.
4. Limits: message size, message rate, rooms per IP, idle room cleanup. Validate every message.
5. Tests: two headless browsers play 10 full matches; both ends agree on score and oil hash after every throw. Test refresh during own turn and during the opponent's turn.
6. Report `03-온라인-결과.md`.

Accept: 10 matches, zero mismatches, reconnect works.

## Phase 4: deployment to hookline.exijn.com
Follow "Server safety" in CLAUDE.md strictly.
1. Inventory the server read-only. Write `docs/SERVER.md` without IP, keys or secrets.
2. `scripts/deploy.sh`: build, test, upload to a new release folder, switch a symlink, restart only the hookline service, check `/healthz`, roll back automatically on failure. `scripts/rollback.sh`.
3. Fit into whatever already runs there (nginx, Caddy, docker, pm2, systemd). Do not install a second web server on ports 80/443.
4. Check DNS for hookline.exijn.com. If it points to the server, add the site and HTTPS. If not, finish everything else and record the DNS step in `docs/BLOCKED.md`.
5. Before and after: confirm every service from the inventory still answers. Save both lists.
6. GitHub Actions: tests only. Do not create deploy keys or repo secrets; describe that step for the owner.
7. If any step is denied, do not retry it. Leave the script ready and the exact command in `docs/BLOCKED.md`.
8. Report `04-배포-결과.md`.

## Phase 5: oil system, on branch `feature/oil-system` only
The owner wants to play the base first, so do not merge this and do not deploy it.
1. 4 patterns: house 40 ft, short 35 ft, long 45 ft, flat 41 ft. Wear and carry-down from `tools/oil-experiment.mjs`.
2. Lane view (Tab): shows oil by board and distance. Show it before the match and during it. It informs; it never shows a predicted path.
3. CPU adapts to pattern and wear according to its level.
4. Simulate and report: does repeating the same aim fail within 3 to 6 throws; does each pattern have at least one strike line for every character with 3 different balls.
5. Report `05-오일-결과.md` with charts as images and a list of values the owner may want to tune.

## Final report
`docs/reports/00-최종-보고.md`, in Korean, one page: what works, how to run it, the URL if live, what is not done and why, decisions made, blocked items with commands, and the three things to try first. Open it with `code`.
