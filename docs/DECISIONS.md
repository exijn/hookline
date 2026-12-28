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

## 2026-12-28 — SSH alias name
- What: The instructions say `ssh inreok-old`, but `~/.ssh/config` has no such host. The matching host is `inryeok-old` (HostName 210.207.108.202). Used `inryeok-old` for all Phase 4 server work.
- Why: Likely a spelling slip between "inreok" and "inryeok" in the handoff text; `inryeok-old` is the only config entry matching "the server" described (old cloud box, key `inreok-bot-cloud.pem`).
- How to change: If a different host was actually meant, tell me and I will redo Phase 4 against the correct host.
