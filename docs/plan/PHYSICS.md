# Physics

`LaneBall`: friction ODE at 1/960 s. `Deck`: Rapier at a fixed 1/240 s. Hand-off at LANE - 0.3 m. Everything runs the same in the browser and in Node, because the server re-simulates each throw.

<a id="oil"></a>
## Oil
Today `main` has a wear-only grid (39 x 41, value = dryness). `feature/oil-system` (`13ad161`) has a second model in `shared/oil.js` (39 x 61, value = oil amount) with its own ball class and its own copy of `cpuThink`. It conflicts with `main` in `client/src/game.js`, was made before the neutral aim fix, and starts people on a computed line. So port, do not merge.

Take from the branch: patterns house 40 ft/.35, short 35/.5, long 45/.6, flat 41/.95 (length / edge-to-centre ratio); wear 0.004 per throw (0.02 broke a good line on throw 2); carry-down 0.35; the lane view; the charts and search scripts.

Target: one grid, 39 boards x 61 ft, value = oil amount, read by the one `LaneBall`. Friction blends from `muO` to `muD` by oil. Wear removes oil under the ball, carry-down puts part of it further down the lane.

<a id="shared-lane"></a>
## Shared lane
One grid per match. Every throw changes it for both, including practice throws and gutter balls up to where they leave the lane. Practice mode has one grid for one person.

Measured on today's wear model (10 players, default lines): six of my own throws move my ball 1.8 boards on average; six of the opponent's move it only 0.3, and 0.5 or more in 17 percent of pairs. Sharing alone is therefore not enough. Carry-down and pattern shape have to make the opponent matter.

<a id="core"></a>
## Core shape
Today only RG is used; differential and mass bias are not. Changing friction alone gives more hook but not a sharper angle: James enters at 3.4 degrees with an entry pearl and 2.5 with a high performance pearl, the wrong way round.

Add an effect of differential (track flare: fresh surface each revolution, so more friction where the lane is dry) and of mass bias (faster change of axis, sharper turn). Use a simple documented formula with few constants. It must be deterministic, cheap (under 0.5 ms per ball in Node) and vanish at zero. Do not claim it is exact physics; say what it approximates.

<a id="balance"></a>
## Balance
Simulated on `051f898` physics: each player finds the middle of his strike zone on a fresh lane, then repeats that aim for every first ball, spares helped by the solver. Ten frames:

| 톰 | 제임스 | 빅터 | 에마 | 그레이스 | 오토 | 라이언 | 클로이 | 맥스 | 타일러 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 299 | 183 | 178 | 197 | 198 | 213 | 198 | 189 | 165 | 231 |

Average 205. Tom's ball hardly hooks, so the lane never punishes him. Average width of the strike zone: 2.25 boards.

`scripts/balance.mjs` has to print, for the house pattern and the shared lane:

| Measure | Target |
| --- | --- |
| Same first-ball aim for 10 frames, every player | 130 to 200 |
| Highest minus lowest player | 50 or less |
| First non-strike when repeating one aim | throw 3 to 6 |
| Strike zone width on a fresh lane | 1.0 to 2.5 boards, Tom at the narrow end |
| My ball moved by 6 opponent throws, average of pairs | 0.7 boards or more |
| Re-solving the aim each throw | strikes stay possible for 12 throws on every pattern |
| Average entry angle for James by tier | rises from entry to high performance |

These are starting targets from the planning session, not measured results. If one cannot be met without breaking another, record both numbers, choose, and tell the owner in the report.

For Tom, change what a nearly straight ball does at the pins (low entry angle leaves corner pins on small misses), not a hidden rule for one player. Never add randomness.

<a id="baseline"></a>
## Baseline
Recompute the line tables for all players, balls and patterns, then tune `CPU_AIM_ERROR_DEG`. The CPU reads the real, shared, worn lane; its level is how large its aim error is. The error comes from the match seed.
