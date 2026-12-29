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
