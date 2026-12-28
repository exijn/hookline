# Hookline

1:1 web bowling game. Players win by calculating the ball's path on the lane, not by reflexes.
Repo: https://github.com/exijn/hookline. Target URL: https://hookline.exijn.com

## Language and reports
- Code, comments, commit messages: English.
- Every report, question and summary for the owner: Korean, polite (존댓말), plain words, short sentences.
- Write each report as Markdown in `docs/reports/NN-name.md`, then open it with `code <file>`. If `code` is missing, skip opening and continue.
- In-game text is Korean. Character names are the existing Korean spellings (톰, 제임스, ...).

## Working unattended
- The owner is away. Never ask a question and wait. Pick the most sensible option, record it in `docs/DECISIONS.md` (Korean: what, why, how to change it), continue.
- Never repeat an action that was denied or blocked. Record it in `docs/BLOCKED.md` with the exact command the owner can run, and go on with other work.
- Before ending a turn, stop dev servers and other background processes you started.
- After a context compaction, reread this file, `handoff/KICKOFF.md` and `docs/PROGRESS.md`.

## Locked: approved by the owner, must stay identical
- Graphics: scene, lighting, reflections, materials, post-processing, characters, throwing motion, ball and pin look, camera style, impact effects, sounds.
- Physics: `LaneBall` friction ODE (1/960 s), Rapier pin deck (1/240 s fixed), pin colliders, ball and character constants, hand-off point at LANE - 0.3 m.
- Pinned versions: three 0.187.0, @dimforge/rapier3d-compat 0.21.0. Do not upgrade.
- `npm run test:golden` (100 throws from `handoff/tools/golden.json`) must pass on every commit. Never edit golden.json to make it pass.
- Port code by moving it. Do not rewrite, "clean up", restyle or swap libraries in locked modules. Splitting files is fine if output is identical.

## Game rules that override older text in the plan
1. No timing input at all: no timing bar, no hold-to-fill power, no momentum gauge, no focus skill.
2. Before the throw, show the line only as far as the aim spot (the arrows, 15 ft). Never show the predicted hook, the hit point, or a hint of the result. After the throw, show the full path actually travelled.
3. No randomness in physics. Same lane state + same inputs = same result.
4. Friction is always read from an oil grid (39 boards x 60 ft).
5. Easy to operate for beginners, believable for real bowlers. Keyboard only, laptop first.
6. Runs on the owner's own server, not Cloudflare.

## Server safety (ssh inreok-old)
Other services may be running there.
- Look first, read-only: OS, running services, ports, web server, docker, disk, memory.
- Only add: own directory, own service, own port on 127.0.0.1, own site config for hookline.exijn.com.
- Never stop, restart, edit or delete anything that existed before. A web server may be reloaded only after its config test passes.
- Never touch: SSH config, firewall rules, other sites' config, databases, OS upgrades, reboots.
- Back up any file before adding to it. If the new site breaks something, undo at once.
- Never print, copy or commit secrets, keys, .env contents or the server's IP. The repo may be public.

## Git
- Small commits. Push to origin after each finished phase. No force push, no history rewrite.
