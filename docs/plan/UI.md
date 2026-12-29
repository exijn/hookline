# Screen and flow

While aiming, look at the lane. While it rolls, look at the ball. Afterwards, look at the score. Effects never change physics or score.

<a id="hud"></a>
## HUD
| Moment | Shown | Gone compared to today |
| --- | --- | --- |
| Always | Top right, small: my total, frame, picture and name of the ball in use | |
| Aiming | Under it: opponent's total, my second ball | Bottom key bar, left number panel, right rack panel |
| While a value changes | Only that value, beside the aim spot, for 1.5 s | Always-on board, speed, revs |
| Second throw | Small picture of the pins left | |
| Rolling | My block, dimmed | Everything else |
| Result | Pins and one line of fact | Five-line stat panel |

- My block shows my score and my ball during the opponent's turn too. With two players on one laptop it belongs to whoever is throwing.
- Changing the ball rolls the picture over in place.
- Speed, RPM, breakpoint and entry angle show only while Tab is held.
- Graphics quality and the key list live in the Esc menu.

<a id="cut"></a>
## Scoreboard cut
It plays while the pins are being cleared, so it costs almost no time.
1. Pins stop, the count appears.
2. The scene dims and the board rises.
3. The result is stamped into its box: X, /, -, or a number.
4. Frames that this throw completes fill in from left to right, then the total counts up.
5. One line with the difference, then the next turn.

Frame end: 1.0 s, all five steps. Mid-frame: 0.6 s, steps 2 and 3 only. Every throw, Space skips. Online both screens show it, and it must not delay `aimReady` past the server's 8 s allowance. A strike replay, if any, plays before it.

<a id="menu"></a>
## Menus
Title, player, balls. Today there are four.
- Player: the character large on the stage, a row of ten. CPU level, frames and pattern on one line below.
- Balls: one ball large and turning; left and right to browse, Enter to pack; 2 slots. Name and tier only.
- Result: winner and score first, details further down.

## Motion of the interface
Only when a number or a state changes, 0.2 to 0.4 s. Nothing moves while aiming. With reduced motion on, use opacity only. No sound longer than the cut.

<a id="defects"></a>
## Known defects on `292ba3b` (S1.6), 1440x810
- 브루클린 is said even when the ball only clips the corner pin without truly entering the pocket from the other side; it must say which side was missed instead, e.g. 왼쪽으로 크게 벗어남.
- A ball that never turns still shows a breakpoint, "20.0쪽, 0피트"; show nothing, or 꺾임 없음.
- Leaving 9 pins prints every number ("1-2-3-4-5-6-8-9-10번 핀 남음"); 5+ pins left should print only the count, 4 or fewer still list the numbers.
- The big result text can sit over a still-standing pin at some step of the clearing animation; it must never overlap a standing pin, with enough contrast throughout.
- The five-line stat panel can appear while pins are still falling; it must not, until Tab is held.
- Page title/heading still read "3D 볼링 대전"; must read 훅라인.
- Player screens still show descriptions, jobs, and difficulty text (and a stray timing mention for 맥스); ROSTER.md already says these go away.
- Tom's cap touches the top edge and feet sit under the footer on the player screen; every player must fit with a margin at 1280x720, 1366x768 and 1440x900.
- The two-line aim help across the lane hides the lane itself; until the coach (S3.4) exists, show it only on the first throw of a match, at the bottom, never over the lane; drop the "레인이 말라...다시 맞추세요" line (reading the lane is the player's job).
- On the ball screen the two friction bars sit on top of the blue sign and are unreadable; remove them, name and tier are enough.
- With WebGL missing, show only the centred message, no empty panels.

<a id="cameras"></a>
## Cameras and aim help (SV.1)
Measured at 1280x720 while aiming (today's camera leaves little lane visible and a single Shift+arrow press moves the spot by about 1 px on screen, too fine to see):

| View | Player covers | Lane width at the arrows | One board |
| --- | --- | --- | --- |
| Today, position (-0.98, 1.98, 6.0), fov 26 | 16% | 152 px | 3.9 px |
| Turn start, (-1.45, 2.15, 7.3), look (-0.05, 0.5, -10), fov 27 | 9% | 130 px | 3.3 px |
| Lane view, (0, 1.95, 2.3), look (0, -0.25, -9), fov 34 | 0% | 174 px | 4.5 px |

Build this (mirror x for left-handers; numbers are starting values, tune by looking):
1. **Turn start**: the farther, offset view. Player whole or nearly whole, never over his own lane's aim line for stance boards 2 to 37.
2. **While aiming**: the first arrow key glides once, 0.4 s, to the lane view in front of the player, and it stays there until Space. No other camera movement while aiming. C, Q and Tab do not move it.
3. **Aim close-up**: while the stance or spot changes, a small enlarged strip near the spot shows about 9 boards with board numbers, arrows and the marker; gone 1.5 s after the last key. One press must move the marker by 6 px or more. It shows only the player's own aim, never a hint.
4. **Throw**: cut to a view from behind and to the open side, about (-1.9, 1.75, 4.9), look (0.1, 0.55, -5), fov 34. The ball is visible from the top of the backswing until it rolls.
5. **Rolling**: as today, smooth from the throw view, no jump.
6. **Pins**: keep the distance (pulling back made pins small and the sign bigger). Raise the camera or tilt it down so the blue sign takes at most 15% of the picture, no cut-off 스트라이크 or 스페어 letters show at the top edge, and all ten pins plus the flying ones stay in frame.
7. **Opponent**: not in the frame while I aim or throw. He may appear at turn change and in celebrations.
8. With reduced motion on, cut instead of gliding.

Test with a script at 1280x720, 1366x768 and 1440x900 for all ten players and stance 2, 20, 37: the aim line and the spot are unobstructed, the player covers 10% or less at turn start, the ball is visible at release.

<a id="own-lanes"></a>
## Players stand on their own lanes (S3.7)
Once S2 replaces the shared lane with one oil grid per player (PHYSICS.md), the scene should show it: in two-player and online matches, two separate lanes are visible side by side, each carrying its own player's wear. CPU and solo/practice keep a single lane, since there is only one player's own line to read. Camera composition (SV.1) must stay readable with two lanes present.
