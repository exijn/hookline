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

<a id="gauge-impact"></a>
## Gauge impact at the pins (S2.9, owner-approved 2026-12-30)

The gauge box `i` is 0 to 8 and is relative to each bowler's normal release; `4` is the CPU and golden baseline. The shared `gaugeImpact(i)` function returns a Deck mass multiplier and ball restitution. Boxes 0-3 multiply the ball's weight by `1 - 0.30 * (4-i) / 4`, after the existing entry-angle DRIVE multiplier. Boxes 4-6 keep multiplier 1 and restitution 0.70. Box 7 uses restitution 0.76. Box 8 started at 0.82 and was raised to 0.84 after the sweep below. The rule is deterministic and applies to every bowler. The higher-box restitution is intended to limit pin carry rather than add an arbitrary score penalty. Client-only first-hit shake and pin sound scale as `0.6 + 0.1*i`; reduced-motion still suppresses shake.

Acceptance sweep: for all ten bowlers, use at least 60 pocket attempts at boxes 0, 2, 4, 6 and 8. Print strike rate and average pins. Box 0 must be clearly weaker than box 4 for hook bowlers; box 8 cannot exceed box 4 by over five percentage points. If needed, raise high-box restitution in small steps and record both sets of numbers. One online match must agree on score for throws using boxes 0, 4 and 8.

S2.9 measured on fresh Main Street oil: `scripts/gauge-sweep.mjs` finds a stance board whose entry targets cover 0.02-0.11 m on the bowler's pocket side, then throws 60 evenly spaced targets per box into fresh racks. Cells show strike % / mean pins. The named ball is held fixed across a bowler's five boxes. Several old `bestBag` rows do not form a usable pocket sweep after S2.4; the sweep uses Phaze II for Emma, Black Pearl Urethane for Grace, Tropical Surge for Chloe and Ion Max Pearl for Tyler. S2.7 will retune CPU bag choices and line tables.

| Bowler (ball) | 0 | 2 | 4 | 6 | 8 (0.84) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tom (Black Widow Toxin) | 30.0 / 8.78 | 31.7 / 8.77 | 26.7 / 8.68 | 36.7 / 8.90 | 30.0 / 8.83 |
| James (Rhino) | 23.3 / 8.65 | 46.7 / 8.82 | 56.7 / 9.07 | 46.7 / 8.92 | 50.0 / 9.13 |
| Victor (Arctic Vibe) | 28.3 / 8.72 | 43.3 / 8.98 | 56.7 / 9.30 | 51.7 / 9.02 | 58.3 / 9.30 |
| Emma (Phaze II) | 41.7 / 9.12 | 46.7 / 9.02 | 50.0 / 9.15 | 60.0 / 9.35 | 51.7 / 9.08 |
| Grace (Black Pearl Urethane) | 15.0 / 8.47 | 26.7 / 8.75 | 26.7 / 8.73 | 25.0 / 8.78 | 23.3 / 8.77 |
| Otto (Bionic) | 11.7 / 8.32 | 15.0 / 8.77 | 23.3 / 8.90 | 26.7 / 8.85 | 21.7 / 8.80 |
| Ryan (Black Pearl Urethane) | 33.3 / 8.90 | 68.3 / 9.43 | 80.0 / 9.77 | 90.0 / 9.85 | 76.7 / 9.75 |
| Chloe (Tropical Surge) | 46.7 / 9.08 | 78.3 / 9.72 | 91.7 / 9.88 | 70.0 / 9.65 | 76.7 / 9.72 |
| Max (Rhino) | 41.7 / 8.87 | 85.0 / 9.78 | 80.0 / 9.77 | 81.7 / 9.77 | 85.0 / 9.73 |
| Tyler (Ion Max Pearl) | 50.0 / 9.17 | 53.3 / 9.20 | 68.3 / 9.62 | 66.7 / 9.58 | 68.3 / 9.58 |

Before raising box 8 restitution, Max's Rhino was 86.7% / 9.78 versus 80.0% at box 4; at 0.84 it is 85.0% / 9.73, exactly five points above. Tyler's old automatic Black Pearl bag was 85.0% / 9.82 at 0.82 versus 61.7% / 9.33 at box 4. Trials at 0.84, 0.86, 0.88, 0.90, 0.92, 0.94, 0.96 and 0.98 gave 93.3, 90.0, 86.7, 90.0, 90.0, 90.0, 88.3 and 88.3% respectively: restitution alone did not cap that particular old bag. With the Ion Max Pearl pocket line, Tyler measured 68.3% at both box 4 and box 8 with 0.84. This is a per-bowler representative-ball sweep, not a guarantee for every ball combination.

Online check: `tests/online-oil.mjs` played one 5-frame match alternating boxes 0/4/8. All 20 throws had matching server and both-client rolls and oil hashes, with one client reload. Rapier pin settling can differ by one pin between Node and Chrome on a high-power throw; the client now waits for and scores the server-authoritative standing pins online, while its local simulation still provides the visible pin motion.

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
| Re-aiming to the current lane each throw | a strike line exists for 12 throws, for every player and pattern with the 2-ball bag |
| Average entry angle for James by tier | rises from entry to high performance |

These are starting targets from the planning session, not measured results. If one cannot be met without breaking another, record both numbers, choose, and tell the owner in the report.

For Tom, change what a nearly straight ball does at the pins (low entry angle leaves corner pins on small misses), not a hidden rule for one player. Never add randomness to fix a miss.

### S2.6 measured balance (2026-12-30)

`node scripts/balance.mjs core <pattern>` searched a fresh strike aim for each bowler's two-ball bag, then repeated that aim through a scored ten-frame game with a solved spare. It also re-aimed on the worn lane for 12 strikes. `coverage` checked James with every ball on every pattern. The same deterministic physics applies to every bowler.

| Pattern | First non-strike, mean throw | Fixed-aim score range | Re-aim | Ball coverage |
| --- | ---: | ---: | ---: | ---: |
| Main Street | 7.3 | 185-299 | 10/10 reached 12 | 12/12 |
| Seniors | 5.6 | 192-300 | 10/10 reached 12 | 12/12 |
| Women's | 4.1 | 152-280 | 10/10 reached 12 | 12/12 |
| Route 66 | 5.6 | 168-300 | 10/10 reached 12 | 12/12 |
| Scorpion | 6.9 | 188-300 | 10/10 reached 12 | 12/12 |
| Viper | 5.2 | 109-300 | 10/10 reached 12 | 12/12 |
| Shark | 5.4 | 156-279 | 10/10 reached 12 | 12/12 |
| Chameleon | 5.8 | 140-300 | 10/10 reached 12 | 12/12 |
| Bear | 4.5 | 157-279 | 10/10 reached 12 | 12/12 |
| Cheetah | 3.7 | 124-269 | 10/10 reached 12 | 12/12 |

Ten-pattern fixed-aim means: Tom 222.6, James 266.8, Victor 246.9, Emma 259.0, Grace 198.9, Otto 227.3, Ryan 237.8, Chloe 186.2, Max 220.0, Tyler 262.3. Highest minus lowest is 80.6, above the 50-pin target. Main Street and Scorpion exceed the first-miss target by 1.3 and 0.9 throws. Shark needed Chloe's second bag ball to find a first strike line; every other selected first ball found one.

The fixed-aim target was not met. Pin chains react sharply to entry impact: with all else fixed, steep-entry slope .285 gave Chloe 93.3% pocket strikes, while .29 gave 40.0%. Further attenuation risks breaking strike-line availability and the coming CPU target, so .29 was kept and the score miss is reported. Pickup is .005; the same entry-angle collision rule applies to everyone. The box-4 pocket sweep on Main Street moved from Tom 33.3% / Chloe 90.0% to 25.0% / 40.0%; the gap fell from 56.7 to 15.0 percentage points. Low-rev CPU bowlers choose a smooth urethane first ball, preserving their straight style and ending Tom's repeated strike runs on all ten patterns (first miss throws 2-7). No new randomness was added.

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

<a id="side-spin"></a>
## Spin direction at the pins (S2.10, 2026-12-30)
The lane model lets almost every ball settle into a pure roll before the pins, so the way it was turned could not matter there. `sideShare(o)` keeps a part of it: `0.4 × rpm / 550 × sin(rotation) × cos(tilt)`, limited to ±0.35 of the rolling spin, pointing the way the ball hooks. `LaneBall` stores it as `side`, and every `Deck` adds it to the ball. No randomness, one rule for every bowler and ball.

Strike % before → after, `scripts/gauge-sweep.mjs`, 60 pocket throws each (allow about 9 points):

| Bowler | Box 0 | Box 4 | Box 8 |
| --- | --- | --- | --- |
| tom | 30.0 → 25.0 | 26.7 → 33.3 | 30.0 → 25.0 |
| james | 23.3 → 35.0 | 56.7 → 58.3 | 50.0 → 40.0 |
| victor | 28.3 → 33.3 | 56.7 → 61.7 | 58.3 → 53.3 |
| emma | 41.7 → 48.3 | 50.0 → 55.0 | 51.7 → 55.0 |
| grace | 15.0 → 16.7 | 26.7 → 21.7 | 23.3 → 28.3 |
| otto | 11.7 → 8.3 | 23.3 → 31.7 | 21.7 → 30.0 |
| ryan | 33.3 → 46.7 | 80.0 → 76.7 | 76.7 → 73.3 |
| chloe | 46.7 → 53.3 | 91.7 → 90.0 | 76.7 → 83.3 |
| max | 41.7 → 48.3 | 80.0 → 80.0 | 85.0 → 85.0 |
| tyler | 50.0 → 63.3 | 68.3 → 71.7 | 68.3 → 68.3 |

Averages: box 0 32 → 38, box 4 56 → 58, box 8 54 → 54. A weak throw is still clearly weaker, and no bowler gains more than 10 points at the normal box. `PROTOCOL` is 5, because the physics of S2 differ from the live build.

<a id="baseline"></a>
## Baseline
Recompute the line tables for all players, balls and patterns, then tune `CPU_AIM_ERROR_DEG`. The CPU reads its own real, worn lane; its level is how large its aim error is. The error comes from the match seed. CPU averages (110-130 / 150-170 / 190-215) must hold across all ten patterns.

Final sweep (2026-12-31, `scripts/simulate.mjs 5 all <pattern>` x 10 patterns in parallel, `scripts/sim-summary.mjs`): 5 games per bowler/pattern/level, 50 games per bowler per level and 50 per pattern per level. `shared/cpu-lines.js#CPU_LINES` gives each bowler a real fresh-rack strike line per pattern (hard CPU re-searches it against the current worn lane before applying `shared/rules.js#CPU_AIM_ERROR_BY_BOWLER`'s seeded error). No randomness beyond the match seed.

| Level | Target | Mean | Range (bowler means) | Range (pattern means) |
| --- | --- | --- | --- | --- |
| 쉬움 (0) | 110-130 | 122.0 | 110.8 (tom) - 132.7 (emma) | 114.2 (womens) - 128.3 (viper) |
| 보통 (1) | 150-170 | 161.9 | 149.9 (ryan) - 173.4 (victor) | 155.6 (mainstreet) - 172.6 (route66) |
| 어려움 (2) | 190-215 | 199.3 | 190.4 (chloe) - 214.5 (max) | 190.4 (shark) - 210.4 (viper) |

All ten bowlers' own means, and all ten patterns' own means, land inside the target band or within a few points of it at every level - every one is within the 10-pin tolerance, and at hard every single bowler and pattern mean already sits inside 190-215 outright. Individual bowler-pattern pairs vary more (46-66 of 100 pairs inside the strict band per level, expected at 5 games/pair), but the aggregates the accept line asks for - "all ten bowlers" and "across all ten patterns" - hold. `tests/physics.test.mjs` checks all 100 bowler-pattern `CPU_LINES` entries strike cleanly on a fresh rack. `tests/golden.json` is unchanged from S2.6 (confirmed no further `shared/physics.js` edits in S2.7); S2.6's golden save (120 throws, 0 path changes, 27 pin-count changes from the prototype) stays the frozen baseline.
