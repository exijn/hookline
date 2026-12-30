# Physics

`LaneBall`: friction ODE at 1/960 s. `Deck`: Rapier at a fixed 1/240 s. Hand-off at LANE - 0.3 m. Everything runs the same in the browser and in Node, because the server re-simulates each throw.

<a id="oil"></a>
## Oil: ten real patterns (plan change 1, 2026-12-29)
Today `main` has a wear-only grid (39 x 41, value = dryness). `feature/oil-system` (`13ad161`) has a second model in `shared/oil.js` (39 x 61, value = oil amount) with its own ball class and its own copy of `cpuThink`. It conflicts with `main` in `client/src/game.js`, was made before the neutral aim fix, and starts people on a computed line. So port, do not merge.

Take from the branch: wear 0.004 per throw (0.02 broke a good line on throw 2); carry-down 0.35; the lane view; the charts and search scripts.

Target: one grid, 39 boards x 61 ft, value = oil amount, read by the one `LaneBall`. Friction blends from `muO` to `muD` by oil. Wear removes oil under the ball, carry-down puts part of it further down the lane.

One of ten real patterns is drawn uniformly at match start from the match seed (online, the server draws it). A rematch never repeats the previous pattern. Practice mode lets the player choose. Randomness is only in this one draw; ball and pin physics stay deterministic. In MODES.md each of the ten challenge opponents owns one pattern.

### Status (feature/s2-oil, 2026-12-30) - S2.1 and S2.2 implementation, not merged
- `shared/oil.js` (new): one 39x61 oil-amount grid, `newOil(key)`/`wear()`/`drawPattern(rng, exclude)`/the ten `PATTERNS`. `shared/physics.js`'s `LaneBall#mu()` now reads it directly (`newOil`/`wear`/`DRY` removed from physics.js) - one grid, one `LaneBall`, no second copy of the physics or of `cpuThink` (`shared/rules.js` untouched - it already only talks to `LaneBall`/`Deck` through the grid, not the grid's own shape).
- Main Street V2, both USBC patterns, and all six PBA patterns are built from their published forward/reverse load rows in `shared/oil-loads.js`. The eight new PDF tables were read from the official PBA/Kegel sheets linked there. The Route 66 PDF is image-only in this pass; it uses length/volume/ratio and remains `approximated: true`. Each load deposits its listed microlitres across its board range and travel distance; buffer extends the final loaded profile to pattern length. This is a playable approximation of the machine program, not an exact oil scan.
- Wear/carry-down implemented and unit-tested (`tests/physics.test.mjs`); `tests/golden.json` now covers 100 throws across all ten pattern grids (`node tests/golden.mjs save`).
- Pattern draw wired: `client/src/game.js#start()` draws uniformly from `game.rng` with no-repeat (`lastPatternKey`); `server/index.js#startMatch()` draws server-side from `room.matchSeed` and broadcasts it with the selected pattern. `practicePattern(key)` validates a chosen pattern, and `game.pattern` is its setup hook. The picker screen comes later.
- S2.2: each player owns a fresh copy of the same pattern; `wear()` only touches the thrower, including practice and extra frames. It stops at gutter entry, so the client's longer gutter animation cannot drift from the server. The pattern name and length appear before the first throw using the existing notice band. Resync restores the pattern key, seed and both exact oil arrays. `tests/online-oil.mjs` plays one 5-frame match, compares the server hash and both clients after every throw, and reloads once; the server unit test checks an extra frame. The two-lane visual presentation is a later UI task (`UI.md#own-lanes`).
- `tests/online.mjs` fails at its reconnect-after-reload step on this branch - confirmed via a separate worktree that the same failure already reproduces on unmodified `main`, unrelated to this work.

| Pattern | Length ft | Volume mL | Ratio |
| --- | --- | --- | --- |
| Kegel Main Street V2 | 41 | 24.35 | 12.5 |
| USBC Senior Championships 2026 | 42 | 25.95 | 7.19 |
| USBC Women's Open Championships 2026 | 38 | 27.05 | 5.05 |
| Kegel Route 66 | 45 | 23.3 | 4.3 at 22 ft, 2.6 at 43 ft |
| PBA Scorpion 43 | 43 | 27.06 | 3.10 |
| PBA Viper 37 | 37 | 25.555 | 2.65 |
| PBA Shark 48 | 48 | 32.435 | 2.51 |
| PBA Chameleon 39 | 39 | 32.935 | 2.46 |
| PBA Bear 38 | 38 | 29.58 | 2.01 |
| PBA Cheetah 35 | 35 | 28.785 | 1.56 |

Sources: https://bowling-stars.com/us/blogs/news/bowling-oil-pattern-library (links the PBA, USBC and Kegel sheets), https://www.czechbowling.cz/files/6tjaz0m7llyp2p2w/main-street-v2.pdf, https://www.czechbowling.cz/files/7asb57flxsy1jl2s/mcr-dvojic-2hd.pdf.

Build each grid from the published load table (boards, loads, distances, forward and reverse) where it can be read. Otherwise shape it from length, volume and ratio and mark it "approximated" in the table above/implementation notes. Volume must matter: more oil means less friction and slower wear.

### Main Street V2 full load table (read, 2026-12-29)
From [the Kegel pattern file](https://oilpattern.com/docs/patterns/kegel/899.pdf) (also mirrored at [seniorbowling.cz](https://www.seniorbowling.cz/file/626/2022-04-main-street-v2.pdf)): 41 ft, 24.35 mL total (forward 14.65 mL, reverse 9.7 mL), 50µL Kegel pump, 36 ft drop brush, ratio 12.5:1. 293 forward board-crossings + 194 reverse = 487 total.
- Forward: 2L/2R at 0→3 ft (2 loads), 8L/8R at 3→10 ft (3 loads), 10L/10R at 10→20 ft (4 loads), 13L/13R at 20→30 ft (4 loads), 2L/2R at 30→36 ft and 36→41 ft (0 loads).
- Reverse: 2L/2R at 36→34 ft (0 loads), 15L/15R at 34→31 ft (1 load), 14L/14R at 31→23 ft (3 loads), 13L/13R at 23→16 ft (3 loads), 11L/11R at 16→10 ft (3 loads), 10L/10R at 10→6 ft (2 loads), 2L/2R at 6→0 ft (0 loads).

### Other nine patterns (status, 2026-12-29)
Length/volume/ratio in the table above are confirmed from [bowling-stars.com](https://bowling-stars.com/us/blogs/news/bowling-oil-pattern-library) and the PBA's/USBC's own pattern pages (e.g. the [2026 PBA Shark 48 page](https://patternlibrary.kegel.net/pattern/daec2269-51d3-ef11-8eea-6045bd057455), the [2026 USBC Senior Championships page](https://patternlibrary.kegel.net/pattern/937caad5-d272-f011-bec2-00224803f80b)). The Kegel/PBA/USBC pattern library hosts the full board-by-board load table for each as a PDF (e.g. `patternlibrary.kegel.net`, `pba.com/sites/pba/files/...`), but reading all nine board-by-board tables in full was not finished in this research pass - S2.1 should pull each pattern's own PDF from its page above and transcribe it the same way Main Street V2 is done here, or approximate from length/volume/ratio and mark it so if a given PDF turns out not to be readable.

Measured by the planning session with the branch model (side = 1/ratio; 제임스, 에마, 라이언; one ball): the Main Street line failed on 8 of the other 9 patterns for each of them, which is good. Repeating one line gave up to 12 strikes in a row on the easy patterns, so wear alone is too weak and carry-down/pattern shape must do real work.

<a id="shared-lane"></a>
## Each player's own lane (plan change 1 - replaces the old shared-lane plan everywhere)
Both players draw the same pattern at match start, but from then on each has his own oil grid, moved only by his own throws. True for CPU, two-player and online matches, including extra frames and reconnect. Server and the owning client agree on that player's own oil hash after every one of his own throws. The match intro shows only the pattern name and its length class; nothing hints where to throw.

(The older "share one grid between both players" idea measured 1.8 boards of drift from 6 of my own throws vs only 0.3 from 6 of the opponent's - the owner decided a shared lane was not worth the server/client complexity when each player's own worn line is already the real skill test; own lanes also let two-player and online show two lanes side by side, UI.md#own-lanes.)

<a id="core"></a>
## Core shape
Today only RG is used; differential and mass bias are not. Changing friction alone gives more hook but not a sharper angle: James enters at 3.4 degrees with an entry pearl and 2.5 with a high performance pearl, the wrong way round.

Add an effect of differential (track flare: fresh surface each revolution, so more friction where the lane is dry) and of mass bias (faster change of axis, sharper turn). Use a simple documented formula with few constants. It must be deterministic, cheap (under 0.5 ms per ball in Node) and vanish at zero. Do not claim it is exact physics; say what it approximates.

S2.3 approximation: after 52 ft, add lateral acceleration each 1/960 s step:
`dvx = -sign(initial spin.z) * 9.81 * (3*diff + 4*massBias) * (1-oilAtBall) * clamp((distanceFt-52)/7, 0, 1) * dt`.
The differential term stands for track flare exposing fresh cover; the mass-bias term stands for a later, sharper turn. Both use the same dry-board response. This is a gameplay approximation, not a core dynamics model. With both values zero the original integration path is unchanged, including the no-oil case.

<a id="balance"></a>
## Balance
Simulated on `051f898` physics: each player finds the middle of his strike zone on a fresh lane, then repeats that aim for every first ball, spares helped by the solver. Ten frames:

| 톰 | 제임스 | 빅터 | 에마 | 그레이스 | 오토 | 라이언 | 클로이 | 맥스 | 타일러 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 299 | 183 | 178 | 197 | 198 | 213 | 198 | 189 | 165 | 231 |

Average 205. Tom's ball hardly hooks, so the lane never punishes him. Average width of the strike zone: 2.25 boards.

`scripts/balance.mjs` has to print, per pattern, over all ten patterns (plan change 1 replaces the single shared-lane target table):

| Measure | Target |
| --- | --- |
| First non-strike when repeating one good aim, averaged over the players | throw 3 to 6, on every pattern |
| Same first-ball aim for 10 frames, averaged over the ten patterns, per player | 130 to 200 |
| Highest minus lowest player (same measure) | 50 or less |
| Re-aiming to the current lane each throw | a strike line exists for 12 throws, for every player and pattern with 3+ balls |
| Average entry angle for James by tier | rises from entry to high performance |

These are starting targets from the planning session, not measured results. If one cannot be met without breaking another, record both numbers, choose, and tell the owner in the report.

For Tom, change what a nearly straight ball does at the pins (low entry angle leaves corner pins on small misses), not a hidden rule for one player. Never add randomness to fix a miss.

<a id="straight"></a>
## A straight ball strikes less (UI.15, 2026-12-30)
Measured before this change: a straight ball had no disadvantage at the pins - about 3 to 4% of all aims struck for Tom as for Ryan, and 4 in 10 of Tom's strike aims struck 12 times in a row because wear hardly moves a straight ball. Ball weight is not the cause: 6.8 kg down to 5.4 kg still left Tom's pocket strikes at 28%.

Fix in `shared/physics.js`'s `Deck` constructor: below `DRIVE_DEG` (4°) of entry angle the ball drives the pins with less effective weight, down to `DRIVE_MIN` (0.33) at 0°. One rule for every bowler and ball, no randomness.

| | before | after |
| --- | --- | --- |
| Tom, strikes on pocket hits | 28 to 32% | about 10 to 23% |
| James / Ryan, strikes on pocket hits | 38 / 55% | about 30 to 38 / 55% |
| Tom's strike aims that strike 12 times in a row | 14 of 36 | 0 of 20 |
| Tom as hard CPU, average | 185 | 155 |
| James as CPU, easy / normal / hard | 130 / 169 / 200 | 125 / 161 / 198 |

Strike shares after the change measured at 0.3 and 0.4 either side of the chosen 0.33; averages from 8 games each (allow about 10 points). 77 of the 100 golden throws (`tests/golden.json`, `tests/golden.mjs save` to rewrite) are unchanged after the change, the other 23 differ only in pins. `shared/rules.js#PROTOCOL` raised to 4 (client+server deploy together, no match running). Straight stays the easy way to pick up spares. Do not tune further now: a later stage balances all bowlers on the ten patterns.

<a id="baseline"></a>
## Baseline
Recompute the line tables for all players, balls and patterns, then tune `CPU_AIM_ERROR_DEG`. The CPU reads its own real, worn lane; its level is how large its aim error is. The error comes from the match seed. CPU averages (110-130 / 150-170 / 190-215) must hold across all ten patterns.
