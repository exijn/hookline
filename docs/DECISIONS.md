# Decisions log

Format: what was decided, why, how to change it later.

## 2026-12-28 — Handoff zip location
- What: Used `~/Downloads/hookline-handoff.zip` (found at Phase 0 search time, newest/only match) as the handoff source.
- Why: It was the only `hookline-handoff*.zip` found in Downloads, Desktop, or the repo.
- How to change: Replace `handoff/` contents and rerun Phase 0 if a newer handoff package appears later.

## 2026-12-28 — New input scheme key layout
- What: ← → moves stance; Shift+← → moves the aim spot; ↑ ↓ cycles 5 discrete speed steps; Shift+↑ ↓ cycles the existing 3-step revs; Space throws. KeyQ (ball), KeyC (default aim), Tab (lane state), Escape (pause) unchanged.
- Why: KICKOFF asks for one scheme with stance, aim spot, speed and revs, all with no timing input. Reusing Shift as a modifier on the same four arrow keys keeps the "키보드만" promise without adding more keys, and mirrors how Shift already modified ←→ for the aim spot in the old "pro" scheme.
- How to change: key handling is in the `keydown` listener near the bottom of `client/src/game.js`; speed step count/labels are `SPEED_STEPS`/`SPEED_DEFAULT` near the top.

## 2026-12-28 — Old "간편(easy)/프로(pro)" split removed, "pro" behavior kept
- What: Removed the per-player 간편/프로 control-scheme choice entirely. The single remaining scheme is behaviorally the old "pro" input (manual stance/aim-spot, aim line truncated to the arrows pre-throw, full stats shown post-throw).
- Why: KICKOFF explicitly asks for "one scheme for everyone" and for the aim line to never reveal more than the aim spot before the throw - that was already the "pro" behavior, so generalizing it (instead of inventing a third scheme) reuses proven, already-tuned code.
- How to change: see `guide()`, `move()`, and `keysHTML()` in `client/src/game.js` - there is now only one branch where there used to be `p.easy ? ... : ...`.

## 2026-12-28 — CPU difficulty = aim-reading error, not timing noise
- What: With no timing input, CPU skill is expressed as a per-level Gaussian-ish aim error (degrees) applied on top of the same full physics lookahead every level uses (`shared/rules.js` `CPU_AIM_ERROR_DEG = [1.5, 1.0, 0.34]` for 쉬움/보통/어려움), drawn from a per-match seeded RNG (`shared/rng.js`, seeded in `game.seed` at match start) so a match can be replayed exactly.
- Why: KICKOFF says "level is how well it reads the lane" and requires a seeded/replayable generator. A small aim-angle error after an otherwise-perfect physics search is the simplest honest model of "reads the lane less precisely," and is exactly the thing `scripts/simulate.mjs` can tune against the target score bands.
- How to change: tune the three numbers in `CPU_AIM_ERROR_DEG` (and `CPU_SPARE_BREADTH`) and rerun `npm run simulate -- 30`; current numbers hit 쉬움 128.4 / 보통 159.5 / 어려움 201.3 avg over 30 games (target 110-130 / 150-170 / 190-215). CPU always throws at the default speed step (index 2 of 5) and revs 0, matching what `scripts/simulate.mjs` assumes - if that ever changes in `toAim()`, the tuning in `shared/rules.js` needs rechecking.

## 2026-12-28 — p.first removed, frame-advance de-duplicated into shared/rules.js
- What: The prototype tracked both `p.fresh` and `p.first` per player; tracing through `finish()` shows they are always equal outside the 10th frame, and the 10th-frame branch doesn't read `p.first` at all. Replaced both with a single `shared/rules.js#frameAdvance(rolls, down, left, fresh, N)` used by both `client/src/game.js` and `scripts/simulate.mjs`.
- Why: One less piece of duplicated, easy-to-desync state; and the client and the CPU-tuning simulator now run the literal same frame-bookkeeping code, so `scripts/simulate.mjs`'s tuned numbers are guaranteed to match real play.
- How to change: `shared/rules.js` is also what Phase 3's server will want for authoritative frame/score tracking - extend it there rather than re-deriving frame logic a third time.

## 2026-12-28 — Online server is authoritative by re-simulation, not by trusting client results
- What: The thrower's client runs the full local physics immediately (for zero-latency visual feedback) and sends only its raw inputs (board, ang, speed step, revs, ball slot) to the server. The server independently re-runs the exact same `shared/physics.js`/`shared/rules.js` simulation from those inputs and the room's own authoritative oil/pin state, and that is the only result ever broadcast as truth. The opponent's client receives the same inputs and replays them locally too.
- Why: KICKOFF says the server "checks order, ranges, pin counts and score" - re-deriving the result from inputs alone is strictly stronger than validating a client-reported result, and costs almost nothing extra since the physics is deterministic and cheap (confirmed by `scripts/golden.mjs`/`scripts/simulate.mjs` already running the same code in Node). It also means a malicious client can never report a fake outcome, only a fake *input*, which is still bounded by range validation.
- How to change: all of this lives in `server/rooms.js#resolveThrow`. If the physics ever becomes non-deterministic across Node vs. browser V8 (it shouldn't - same engine, same algorithm), this assumption breaks and the server would need to become the sole simulator with the client only showing a replay.

## 2026-12-28 — Client mirrors the same deterministic computation instead of waiting on the server for turn order
- What: `client/src/game.js`'s `finish()`/`turn()` flow is untouched between local and online modes - both ends compute their own frame-advance from the same inputs and naturally agree without needing the server's `cur` field during normal play. The server's messages are still the authority for anti-cheat and are used directly for reconnect/resync and match-end/forfeit.
- Why: Reusing the exact same local game-loop code for CPU, 2P-local, and online opponents avoids a second parallel implementation of frame/turn logic that could drift from the first. `tests/online.mjs` actively verifies both ends agree (rolls + oil hash) after every one of 186 throws across 10 matches, which is the thing that actually matters.
- How to change: if a real desync is ever observed in the wild, make `onNetResult` in `client/src/game.js` hard-override local state from the server's `result` message instead of only logging it.

## 2026-12-28 — Online matches are fixed at 10 frames, one shared control scheme, no name entry
- What: Online 1:1 always plays 10 frames (no 5-frame option in the UI, though the server/`enterOnline(N)` support it), has no text-input screen for player names (server defaults to "선수1"/"선수2"), and reuses the exact same character/ball pick screens as local modes (`need()`/`who()` just special-case `'online'` alongside `'solo'`).
- Why: The keyboard-only, no-text-field UI philosophy the handoff restated for the whole game extends naturally to skipping a name-entry screen; 10 frames is the standard full game, matching PLAN.ko.md's description of 1:1 matches. This can be revisited once there's a reason to want shorter online matches.
- How to change: add a frame-count step to the `'online'` screen in `view()`/`enter()` in `client/src/game.js`, and pass the chosen `N` into `enterOnline(N)`.

## 2026-12-28 — Pausing during an online match is a local-only freeze
- What: Escape/pause in online mode only freezes the local tick loop; it does not notify the server or the opponent, and the opponent's throws (and the 40s auto-throw timer) keep running server-side while you're paused.
- Why: Scope - building a proper "both sides must agree to pause" protocol is real additional work for a feature that mostly matters for emergencies, which the 60s reconnect window already covers for disconnects. Noting it here so it isn't mistaken for a bug.
- How to change: have `pause()` send a `{t:'pause'}` message the server relays to the opponent and pauses the turn timer, and `resume()` send the matching unpause.

## 2026-12-28 — Relative asset fetches needed `<base href="/">` once the app can load from `/r/CODE`
- What: `client/src/people.js` (locked) fetches `char/<id>.json`/`.jpg` with relative URLs. Those resolve fine from `/`, but resolve to the wrong path (and silently get the SPA's `index.html` fallback instead, which then fails `r.json()`) when the page is loaded from `/r/ABCD`. Fixed with a single `<base href="/">` in `client/index.html` - no change to the locked prototype code.
- Why: Found via the online-mode browser test (`Unexpected token '<' ... is not valid JSON` on the joining client). This is exactly the kind of case the "use real browser tests, not assumptions" instruction is for.
- How to change: if asset paths ever need to be relative to something other than the site root, this is the one place to revisit.

## 2026-12-29 — Real-network testing found a real bug: don't let the server's 'end' message cut off a client's own in-flight final throw
- What: `onNetEnd` used to force `st.mode='menu'` the instant the server's `end` message arrived. Over a real network (tested via an SSH tunnel to the actual deployed server, not just localhost) the server resolves and broadcasts `end` almost instantly, which could arrive at a client *before* that client's own multi-second local roll/deck/clear animation for the deciding throw had finished - cutting it off before it ever pushed the final roll into `p.rolls`. Fixed by making `onNetEnd` a no-op for a normal match end (both clients reach `end()` on their own, deterministically, once their own `finish()` computes the same final scores - exactly like solo/CPU/2P mode already does) and only acting on a `forfeit` (which has no corresponding local throw to trigger it).
- Why: `tests/online.mjs` passed 16/16 on localhost (near-zero latency hides this) but failed with reproducible score/oil-hash mismatches over the real SSH tunnel to `inryeok-old`, always a trailing roll missing near a match's last throw. This is exactly why KICKOFF insists on "real browser tests, not assumptions" - this one needed a real network path, not just localhost, to surface.
- How to change: if the client ever needs the server's authoritative result forced in (e.g. the mirrored-determinism assumption breaks some day), queue it the same way `pendingThrows` queues an opponent's throw that arrives before this client is ready, rather than clobbering state immediately.

## 2026-12-29 — Also queue an opponent's throwInput if it arrives before this client is ready for it
- What: `onNetThrowInput` used to require `st.mode==='aim'` at the exact instant the message arrived, or silently drop it. Replaced with a small `pendingThrows` queue, drained in `toAim()` when the relevant player's turn comes up.
- Why: same real-network testing session; under latency, a throw can be fully resolved and broadcast before the passive client's own prior-throw animation has finished. Caught this at the same time as the `onNetEnd` bug above - fixed in the same pass even though the `onNetEnd` fix turned out to be the one actually responsible for the observed mismatches.

## 2026-12-29 — hookline's own port and directory layout on inryeok-old
- What: Node service on `127.0.0.1:8420` (chosen by checking `ss -tln` for an unused port at inventory time), systemd unit `hookline.service` (`User=ubuntu`, matching the existing `damapan-server.service` pattern), app directory `/opt/hookline/{releases/<timestamp>,current}` (matching the existing `/opt/damapan`, `/opt/shuttle` layout). Deployed and verified (`docs/reports/04-배포-결과.md`), but **not yet wired into nginx** - see `docs/BLOCKED.md` #1, gated on DNS.
- Why: mirrors the server's own existing conventions exactly (read from `damapan-server.service` and `shuttle.exijn.com.conf` during the read-only inventory) rather than inventing a new one, and keeps the port on loopback only so nginx is the only thing ever exposed to the internet for it.
- How to change: `scripts/deploy.sh`/`scripts/rollback.sh` and `deploy/hookline.service` all read the port from one place; change `HOOKLINE_PORT`/the unit's `Environment=PORT=`.

## 2026-12-28 — SSH alias name
- What: The instructions say `ssh inreok-old`, but `~/.ssh/config` has no such host. The matching host is `inryeok-old` (its own HostName - see `docs/SERVER.md`, git-ignored, for the value; see also the 2026-12-29 harness-install entry below on why this line no longer states it directly). Used `inryeok-old` for all Phase 4 server work.
- Why: Likely a spelling slip between "inreok" and "inryeok" in the handoff text; `inryeok-old` is the only config entry matching "the server" described (old cloud box, key `inreok-bot-cloud.pem`).
- How to change: If a different host was actually meant, tell me and I will redo Phase 4 against the correct host.

## 2026-12-29 — Installed the task-harness from hookline-plan.zip
- What: Followed `INSTALL.md` from the owner's handoff zip exactly: replaced `CLAUDE.md`, added `docs/HARNESS.md`, `docs/plan/*` (including `tasks.json`), `scripts/harness/*.mjs`, `.claude/settings.json`, `.claude/commands/*.md`; added `.harness/` and `client/public/balls/` to `.gitignore`; added `"task"`/`"verify"` npm scripts. `INSTALL.md` itself and the source zip were read but never copied into the repo or committed, per its own "delete this file when done" note.
- Why: the owner's own handoff package, meant to replace the earlier ad hoc docs/reports + DECISIONS/BLOCKED flow with one scripted source of truth (`docs/plan/tasks.json`) that a brand-new session can pick up unattended.
- No real conflicts turned up: none of the copied paths already existed, and the specific locked-physics facts that used to sit inline in the old `CLAUDE.md` (friction ODE 1/960 s, Rapier deck 1/240 s, hand-off at LANE - 0.3 m, pinned `three`/`rapier3d-compat` versions) all carried over into `docs/plan/PHYSICS.md` and the new `CLAUDE.md`, so nothing was lost by the replacement `INSTALL.md` asked for.
- How to change: if a past report or decision needs the server's real address again, it lives only in `docs/SERVER.md` (git-ignored) from now on - see the S1.1 entry below for why, and never put the literal address back into a tracked file.

## 2026-12-29 — S1.1: server address moved out of tracked files
- What: `docs/BLOCKED.md`, `docs/DECISIONS.md` (the entry just above) and `docs/reports/05-수정및배포-결과.md` had the server's real IPv4 addresses written directly in Korean/English prose (found by `git grep` for the two addresses across tracked files, matching `docs/plan/STAGES.md#s1`'s listed known gap). Replaced each with a reference to `docs/SERVER.md` (git-ignored, already excluded before this task) and added the actual values there instead.
- Why: this is a public repository; `scripts/harness/verify.mjs`'s "no secrets or server address" check would fail on exactly this, and task `S1.1`'s accept line is literally this.
- How to change: git history still has the old commits with the address in them (no history rewrite, per `S1.1`'s own accept line and `CLAUDE.md`'s git rules) - if that is ever a real problem, it needs the owner's decision on rewriting a public repo's history, which this harness explicitly does not do on its own.

## 2026-12-29 — Added Codex support to the harness (hookline-codex.zip)
- What: followed its `INSTALL.md` exactly. Added `AGENTS.md` (the rules every agent reads; `CLAUDE.md` now imports it), `.codex/hooks.json`, `.agents/skills/hookline-resume/SKILL.md` and `.agents/skills/hookline-stage-report/SKILL.md`. `CLAUDE.md` is now the single line `@AGENTS.md` - it had no extra rules beyond the ones already in `AGENTS.md`, so nothing needed to move. Replaced `docs/HARNESS.md`, `docs/plan/README.ko.md`, `docs/plan/PLANNING-SESSION.md`, `.claude/commands/hookline-resume.md`, `.claude/commands/hookline-stage-report.md` and `scripts/harness/{task,hook,lib}.mjs` with the Codex zip's versions, since none of them had changed since the first harness install (`git diff 2e27509` on all of them was empty) - a plain copy-over per `INSTALL.md` step 2, not a merge. Left `scripts/harness/verify.mjs`, `.claude/settings.json`, `docs/plan/tasks.json`, `docs/plan/locks.json` and `docs/STATE.md` untouched, per `INSTALL.md` step 4.
- Why: the owner's own handoff package, so Codex can work on the same `docs/plan/tasks.json` as Claude Code, one tool at a time, without a second set of rules to keep in sync.
- Checked per `INSTALL.md` step 5: `task.mjs check` passed; `verify.mjs full` passed (231 s); piping the three sample payloads into `node scripts/harness/hook.mjs guard` gave exit codes 2, 0, 2 as required (locked-file `apply_patch` denied, unlocked-file `apply_patch` allowed, locked-file `Edit` denied).
- Codex's own settings were not touched - the owner reviews and trusts `.codex/hooks.json` himself in Codex (`/hooks`), per `docs/plan/README.ko.md`'s "Codex를 처음 쓸 때" section.
- How to change: if Codex is dropped later, `AGENTS.md` can be folded back into `CLAUDE.md` and `.codex/`, `.agents/skills/` removed; nothing in `docs/plan/tasks.json` depends on either tool by name.

## 2026-12-29 — Plan change 1: visible defects first, cameras, ten oil patterns, own lanes
- What: applied `hookline-change-1.md` (not committed, not copied into the repo) with a one-off, uncommitted node script against `docs/plan/tasks.json`. Added stage `SV` ("Look and motion") between S1 and S2 with an owner gate; added tasks `S1.6` (wrong/overlapping text), `SV.1` (cameras and aim help), `SV.2` (deploy SV); moved `S4.1`-`S4.4` into stage `SV` (deps of `S4.1` now just `S1.4`); added `S3.7` (players on their own lanes, unlocks `client/src/scene.js`); rewrote `S2.1`, `S2.2`, `S2.6`, `S2.7` for ten real oil patterns + one lane per player, replacing the old shared-lane plan everywhere. `S1.4` now also depends on `S1.6`; `S2.1` now depends on `SV.2` instead of `S1.4`; `S3.6` now also depends on `S3.7`. Every existing task's status/notes/evidence/verified was left untouched by the script. Filled in the actual specs the new tasks point to: `docs/plan/UI.md#defects`, `#cameras`, `#own-lanes`; `docs/plan/REALISM.md#defects`; `docs/plan/PHYSICS.md#oil` (now the ten-pattern table with sources) and `#shared-lane` (now describes one lane per player instead); `docs/plan/MODES.md`'s challenge section (one opponent per pattern); `docs/plan/STAGES.md#sv`.
- Owner's words: "10개의 실제 오일 패턴을 랜덤으로 적용. 볼이 지나갈수록 레인 상태가 달라지게. 둘이 대결할 때 서로 다른 레인을 쓰고, 각 플레이어별로 레인 상태가 맞게.", "배포된 부분에서 시각적으로 고칠 게 많다.", "카메라 시점이 너무 가까워 사용자 편의성 부분에서도 다시 검토."
- Why: the owner looked at the deployed S1 build and judged visible defects and cameras more urgent than physics, and decided a shared lane was not worth the complexity once each player gets his own worn line to read and two lanes can be shown side by side.
- `S1.2` was already in progress (with real uncommitted code) when this change arrived; finished it before starting `S1.6`, since discarding working reconnect code to strictly follow "apply the change before the next task" would have been wasteful and the plan-structure change itself does not touch `S1.2`.
- How to change: only on the owner's further word, same as any other plan change.
