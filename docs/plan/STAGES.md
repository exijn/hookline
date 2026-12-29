# Stages

Order matters. Plan change 1 (2026-12-29, owner) put stage SV (visible defects, cameras, motion) before S2: the deployed build has real screen and camera problems the owner can see today, and camera/motion work should not be redone once oil/physics also changes the lane. All physics still lands in one S2 stage because oil, balls, weights and core shape each move every aim line and the CPU tuning; doing them apart means re-tuning several times.

<a id="s1"></a>
## S1 Stabilise
Starting point `96f17a3`, checked by the planning session on 2026-12-29: build, 9 unit tests, 100 golden throws, 27 bad-input, 8 browser and 8 online checks (2 matches) passed. Known gaps:
- `docs/BLOCKED.md`, `docs/DECISIONS.md` and report 05 contain the server's address in a public repository.
- On a dropped socket the client says it is reconnecting but nothing calls `connect()`; only a page reload resumes (`client/src/game.js`, the `_close` handler). The server side of resume works.
- CI does not run `tests/malformed.mjs`.
- The site has no HTTPS yet: the DNS record points to the wrong address. Only the owner can change it.
- Wrong/overlapping on-screen text and layout, seen on the deployed build (S1.6, UI.md#defects).

Reconnect notes: keep the token in the session storage already used, queue nothing while offline, show one small line. A socket closed on purpose (leaving, idle, limits) must not retry.

<a id="sv"></a>
## SV Look and motion
Read `UI.md#cameras` and `REALISM.md#defects`. Physics and data stay locked (S4.1-S4.4 may touch `client/src/motion.js` and `client/src/people.js` only, never `shared/physics.js` or `shared/data.js`); golden throws must not change.
Owner gate: he plays on his own laptop and approves cameras, throwing motion and characters. Nothing in S2 starts before this.

<a id="s2"></a>
## S2 Physics, once
Read `PHYSICS.md` and `ROSTER.md`. Graphics and motion stay locked. The current menus stay; add only what is needed to pick a pattern and 2 balls.
Owner gate: he plays at least 3 matches. Ask him: did you have to change your line, did you know why, was it fun? If not, change S2 before any S3 work.

<a id="s3"></a>
## S3 Screen and flow
Read `UI.md`, including `UI.md#own-lanes` (S3.7, two lanes side by side once S2 gives each player his own). Physics is locked again.

<a id="s4"></a>
## S4 Realism and sound
Read `REALISM.md` and the players and designs parts of `ROSTER.md`. Physics results must not move: golden stays identical.

<a id="s5"></a>
## S5 Game elements
Read `MODES.md`.

<a id="s6"></a>
## S6 Release
- Frame target on the owner's laptop: 60 fps on 보통, never under 30 on 낮음 with automatic quality on.
- Client errors go to a size-limited log on the server: message, stack, version. No names, no addresses.
- Before opening: long online test, two real laptops, credits page for sounds, short Korean guide for friends.

## Deploy, every task (standing rule, 2026-12-29)
Deploy after every finished task that changes the game (client/shared/server code, not docs-only) - do not wait to be asked. `verify full` on the pushed commit, confirm the other sites and that `healthz` shows `"rooms":0` (nobody mid-match; otherwise re-check every 2 minutes up to 20), `scripts/deploy.sh`, health check, check the other sites again. `scripts/rollback.sh` at once if anything is wrong. Full detail: `AGENTS.md#deploy`, `docs/HARNESS.md`.
For a stage-closing deploy specifically, also use `MATCHES=10` and play one match on the live address.
