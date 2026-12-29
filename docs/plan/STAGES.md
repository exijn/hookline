# Stages

Order matters. All physics lands in one stage because oil, balls, weights and core shape each move every aim line and the CPU tuning; doing them apart means re-tuning several times. Effects come after the lane is fun.

<a id="s1"></a>
## S1 Stabilise
Starting point `96f17a3`, checked by the planning session on 2026-12-29: build, 9 unit tests, 100 golden throws, 27 bad-input, 8 browser and 8 online checks (2 matches) passed. Known gaps:
- `docs/BLOCKED.md`, `docs/DECISIONS.md` and report 05 contain the server's address in a public repository.
- On a dropped socket the client says it is reconnecting but nothing calls `connect()`; only a page reload resumes (`client/src/game.js`, the `_close` handler). The server side of resume works.
- CI does not run `tests/malformed.mjs`.
- The site has no HTTPS yet: the DNS record points to the wrong address. Only the owner can change it.

Reconnect notes: keep the token in the session storage already used, queue nothing while offline, show one small line. A socket closed on purpose (leaving, idle, limits) must not retry.

<a id="s2"></a>
## S2 Physics, once
Read `PHYSICS.md` and `ROSTER.md`. Graphics and motion stay locked. The current menus stay; add only what is needed to pick a pattern and 2 balls.
Owner gate: he plays at least 3 matches. Ask him: did you have to change your line, did you know why, was it fun? If not, change S2 before any S3 work.

<a id="s3"></a>
## S3 Screen and flow
Read `UI.md`. Physics is locked again.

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

## Deploy, every time
`verify full` with `MATCHES=10`, check the other sites, `scripts/deploy.sh`, health check, check the other sites again, play one match on the live address.
