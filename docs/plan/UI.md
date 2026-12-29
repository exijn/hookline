# Screen and flow

While aiming, look at the lane. While it rolls, look at the ball. Afterwards, look at the score. Effects never change physics or score.

<a id="hud"></a>
## Approved design and shared parts (UI.1)
`docs/plan/design/screens.jpg` shows the 19 approved screens on the real game. `design.js` is the exact source at 1440 x 810: every coordinate, colour, text and SVG path. `dom.js` is only the small drawing helper behind it. Reuse the paths and numbers; do not paste the file into the game, build real HTML and CSS with real buttons and inputs. Match the picture closely; small changes for real states are fine. Do not redesign.
Figma, for people: https://www.figma.com/design/LZkzzPmohd1jJNUl7lUnKs page "확정 디자인 (수정안 2)".

- Colours: navy `#0b1440`, blue `#1d46d8`, red `#e8352b`, yellow `#ffc629`, white, soft text `#aeb9e6`. Red is the one action to press next, yellow is what is selected.
- Shapes: slanted plates, cut corners, diagonal stripes taken from the lane sign, burst behind big words.
- Fonts: Black Han Sans for titles, names, big numbers; Gothic A1 for the rest. Both are OFL. Serve them from our own build (woff2, only the glyph ranges needed), no font CDN, `font-display: swap`. Credit them.
- Portraits: `client/public/char/*_p.jpg`, the new ones from part 2, in a slanted frame. Ball icons: the drawing in `design.js`.
- Shared parts once in code: plate, button, header with the 3 steps, burst, pin, portrait frame, ball icon, segmented gauge, scoreboard, throw bar in its 2 states, lane map, pin rack.
- Scale the whole interface from 1440 x 810. It must fit without overlap at 1280 x 720, 1366 x 768, 1440 x 900 and 1920 x 1080. No text under 12 px at 1280 x 720.
- All bottom help bars go away on every screen.
- Every control: mouse, keyboard, visible focus. Motion 0.2 to 0.4 s, none with reduced motion.

Accept: the parts render on a dev-only page and match the picture; no request leaves our own host; the sizes above have no overlap (script).

<a id="cut"></a>
## Scoreboard cut
It plays while the pins are being cleared, so it costs almost no time.
1. Pins stop, the count appears.
2. The scene dims and the board rises.
3. The result is stamped into its box: X, /, -, or a number.
4. Frames that this throw completes fill in from left to right, then the total counts up.
5. One line with the difference, then the next turn.

Screen 34. An open strike or spare shows the marks while its total is unresolved. Frame end: 1.0 s, all five steps. Mid-frame: 0.6 s, steps 2 and 3 only. Every throw, Space skips. Online both screens show it, and it must not delay `aimReady` past the server's 8 s allowance. A strike replay, if any, plays before it.

<a id="menu"></a>
## Menus (UI.2)
| Screen | Notes |
| --- | --- |
| 01 title | Logo is an SVG. Four cards: CPU와 대결, 둘이서 대결, 혼자 연습, 온라인 대결. The button top right opens graphics and sound settings |
| 02 player | One row of ten at the bottom, information on the left, the 3D player in the middle must stay clear |
| 03 ball | Two gauges from the ball data: (muO - 0.02) / 0.032 and muD * lat / 0.31, clamped to 1..10 parts. Colour bar = tier. The bag shows as many slots as the current rules need: 3 now, 2 after S2.5 |
| 04 setup | CPU match: opponent is "?" and 랜덤 상대. Two players: the second player's portrait. Practice: no opponent plate |

Screen 02's info plate (design.js#02) also carries a style tag, a hand tag, and two gauges with
values (속도/회전 - km/h and rpm) exactly as design.js draws them; no job title and no difficulty
number anywhere. One or two lines per player beside that:
톰 "거의 휘지 않고 곧게 갑니다." / 제임스 "손목을 고정하고 던지는 정통파. 휘는 양이 늘 일정합니다." / 빅터 "빠르고 묵직한 왼손 공입니다." / 에마 "어떤 레인에서도 무난한 왼손잡이입니다." / 그레이스 "남들과 반대 방향으로 휩니다." / 오토 "가벼운 공을 팽이처럼 돌립니다." / 라이언 "두 손으로 강하게 감습니다. 회전이 가장 많습니다." / 클로이 "핀 앞에서 급하게 꺾이는 왼손 투핸드입니다." / 맥스 "손목을 털어 큰 각도로 꺾습니다." / 타일러 "엄지를 빼고 던져 회전이 많습니다."

Accept: a match can be started with the mouse alone and with the keyboard alone; captures of 01 to 04 beside the approved picture.
<a id="match"></a>
## Match screens (UI.3, UI.4)
Today only the menus react to the mouse; aiming and throwing are keyboard only. The help text goes away, so the screen itself must be usable.

- Always: menu, `?` and lane-state buttons top left; scoreboard top right with as many boxes as the match has frames (10 frames must fit too); the ball in use under it while aiming, click to change.
- **Stance and aim spot are set by eye.** No board number anywhere while aiming, also not in the close-up strip of SV.1: keep its boards, arrows and marker, drop the numbers; it shows only the current aim. The steps stay as now (half a board, a quarter for the spot).
  - Keyboard: left/right moves the stance, Shift + left/right the spot, holding repeats, as now.
  - Mouse: drag the two handles on the lane, or the same two points on the lane map. The dragged point snaps to the same steps.
  - The handles hide in the turn-start view, where the lane is seen from the side, and show in the lane view. The first drag or arrow key glides there once, as now.
- **One gauge, one hold** (screens 07, 19). Hold Space or the throw button: the gauge fills one box every 0.14 s, 9 boxes. Releasing throws.
  - A box sets speed and revs together: for box i from 0 to 8, `pow = i / 8` and `rev = i / 4 - 1`. The middle box is today's default, pow 0.5 and rev 0.
  - `par()` in `shared/rules.js` must take a fractional rev: factor `1 + (1 - lo) * rev` below 0, `1 + (hi - 1) * rev` above 0. At -1, 0 and 1 this is exactly today's value, so golden and the CPU do not move. The CPU keeps using the middle box.
  - The box is computed in one pure function from the hold time, tested at 30, 60 and 144 frames per second.
  - The network and the server carry one integer `power` 0 to 8 instead of `speed` and `rev`, validated on the server. Bump the protocol version so an old open tab gets a reload message instead of a broken match.
  - A full gauge stays full until release. It never swings back and never fails. A short tap is box 1.
  - Cancel without throwing: Esc while holding, releasing the mouse outside the button, losing focus, or opening `?`. The aim of this turn stays, the gauge empties. Esc without a hold still pauses.
  - While holding, ignore key repeat and any change of ball or aim. Space used to skip a result must be released before it can fill the gauge.
  - Boxes have no numbers, only 약하게 to 강하게.
  - Online the server runs a 20 s clock per throw, starting when the current client reports that it can aim. If it expires, cancel any gauge hold and use the current turn's last valid aim or neutral aim. Three consecutive misses by that player forfeit the match. A manual throw resets their misses.
  - A soft tick at each new box, a light pulse on the box. With reduced motion only the colour changes.
- **No memory help. Every throw starts from the same state**, first and second ball alike: stance 20, spot 20, gauge empty.
  - Remove the per-ball stored aim (`p.aim`), `aimSnapshot` and the C key, `p.last` with the blue trace of the last path, and any mark of an earlier stance, spot or power.
  - On the server `lastAim` is only the live aim of the current turn, for the automatic throw. Clear it at every throw, turn change and rematch.
  - Changing the ball in the same turn keeps the current aim.
  - The full path after a throw stays on the lane during the result and is gone when the next aim starts. The same for the opponent's path. Tab shows speed, rpm and entry angle only during the result; while aiming it shows only the lane state.
  - The lane itself still changes with every throw and stays that way. That is the lane, not a memory.
  - Never write a board number, power box or earlier value anywhere the player can look it up during a match.
- The lane map bottom left shows stance, aim spot and the line between them, nothing past the arrows. Never a hook, a hit point or a hint.
- Keyboard and mouse share one input path, so the same input can never give two results. After a click on the throw button, Space must not press the button a second time.
- Second throw: rack of the pins left, bottom right.
- Rolling: only the scoreboard and the top-left buttons.
- 06 turn banner: 1.2 s, never over the lane sign, never delays input.
- 10 result band, 12 strike (and a spare version in blue): never cover standing pins or the pins while they are still falling. Space or a click skips. They must not make a turn longer than today by more than 0.3 s.
- 13 key list: only from `?` or the pause menu. The match clock online keeps running; say so on the panel in online matches.
- 14 pause, 15 end with a frame-by-frame table from the shared scoring code.
- Tab, Q, G, Esc keep working.

Accept: a whole 5-frame match played by a script with the mouse only and again with the keyboard only gives the same score for the same aim and boxes; holds at the edges of every box give the right box; every cancel case above throws nothing; every throw of the match starts at 20, 20 and empty, also after a ball change on the last throw, a resume and a reconnect to a new turn; no trace of an earlier throw on any aiming screen; the golden throws are identical; no number for stance or spot on any aiming screen; the lane from foul line to pins is not covered while aiming; captures of 06 to 15 and 19 at the four sizes.
<a id="flow"></a>
## Whole flow (UI.8)
- Screens 01–19 captured on the real build at 1440 x 810 beside the approved picture, in `docs/shots/ui`.
- Four sizes, no overlap, no cut text. Longest cases: 그레이스, 랜덤 상대, a 12-character ID, 300 points, 10 frames.
- Frame time while aiming and rolling is not worse than before by more than 5%.
- Online: two browsers, two accounts, invite link while logged out, a full match, a dropped connection.
- Deploy, health check, other sites checked before and after, then a Korean report.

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
| Turn start, (x - 1.7h, 2.2, 7.9), look (x - 1.15h, 0.62, -6), fov 30 | 10-25% width | turn-start view | not used for aiming |
| Lane view, (0, 1.95, 2.3), look (0, -0.25, -9), fov 34 | 0% | 174 px | 4.5 px |

Build this (mirror x for left-handers; numbers are starting values, tune by looking):
1. **Turn start**: position (x - 1.7h, 2.2, 7.9), look (x - 1.15h, 0.62, -6), fov 30, where x is the bowler position and h is the throwing hand. The camera moves sideways with stance. The bowler is in the outer third on the throwing side; the aim line may pass near him here. Aim happens in lane view.
2. **While aiming**: the first arrow key glides once, 0.4 s, to the lane view in front of the player, and it stays there until Space. No other camera movement while aiming. C, Q and Tab do not move it.
3. **Aim close-up**: while the stance or spot changes, a small enlarged strip near the spot shows about 9 boards with arrows and the marker, but no board numbers; gone 1.5 s after the last key. One press must move the marker by 6 px or more. It shows only the player's current aim, never a hint.
4. **Throw**: cut to a view from behind and to the open side, about (-1.9, 1.75, 4.9), look (0.1, 0.55, -5), fov 34. The ball is visible from the top of the backswing until it rolls.
5. **Rolling**: as today, smooth from the throw view, no jump.
6. **Pins**: keep the distance (pulling back made pins small and the sign bigger). Raise the camera or tilt it down so the blue sign takes at most 15% of the picture, no cut-off 스트라이크 or 스페어 letters show at the top edge, and all ten pins plus the flying ones stay in frame.
7. **Opponent**: not in the frame while I aim or throw. He may appear at turn change and in celebrations.
8. With reduced motion on, cut instead of gliding.

Test with a script at 1280x720, 1366x768 and 1440x900 for all ten players and stance 2, 20, 37: the aim line and the spot are unobstructed, at turn start the bowler width is 10-25% of the frame, head margin at least 3%, outer third on the throwing side, camera within 9 m of the foul line, the ball is visible at release.

<a id="own-lanes"></a>
## Players stand on their own lanes (S3.7)
Once S2 replaces the shared lane with one oil grid per player (PHYSICS.md), the scene should show it: in two-player and online matches, two separate lanes are visible side by side, each carrying its own player's wear. CPU and solo/practice keep a single lane, since there is only one player's own line to read. Camera composition (SV.1) must stay readable with two lanes present.

<a id="more-screens"></a>
## Screens 20 to 40

Text, position, size and colour come from `design2.js`. In its pictures the lane, the bowlers and the numbers are samples; in the game they are the live scene and the real values.

| Screen | Behaviour |
| --- | --- |
| 20 spare | Same timing and rules as the strike cut (12). Reduced motion: opacity only |
| 21 gutter | The result strip in grey. The rack picture shows the pins still standing, which is not always ten |
| 22 settings | Opened from the title button and from the pause menu. 그래픽 three steps, 효과음 and 음악 ten steps each. Applied at once, kept in the browser in try/catch. The account part appears only when logged in. Until sound exists (S4.6), and until music exists (S4.8), hide the row that has nothing to control |
| 23 leave | 취소 has the focus when it opens |
| 24 oil notice | Needs the ten patterns (S2.1). Do not show it before that, and never show an invented name |
| 25 lane state | While Tab is held, or toggled by the lane button top left. Drawn from the player's own real oil grid, not from the sample picture. No line, no spot, no advice |
| 26 ten frames | Same scoreboard with ten cells, 560 px wide. The tenth frame can hold three marks |
| 27, 28 clock | Only online. Mine and the opponent's turn both show it. The last 5 s use the big form; the words 곧 자동으로 던집니다 only on my own turn |
| 29 opponent lost | Counts down the real 60 s from the server |
| 30 I am lost | No countdown while the server cannot be reached. Returns to the match by itself |
| 31 closed room | Wording by cause: 이미 끝난 방입니다, 방이 가득 찼습니다, 없는 방입니다 |
| 32 opponent left | Wording by cause: 상대가 경기를 나갔습니다, 상대가 돌아오지 않았습니다, 상대가 3번 연속 던지지 못했습니다. The player who forfeited sees 기권패 with his own cause |
| 33 rematch | Both must agree. If the other leaves, say so and leave 새 경기 and 처음 화면 |
| 34 scoreboard cut | After every throw, short (S3.2). A frame with an open strike or spare shows its marks and no total yet |
| 35 first match | Three steps: stance, aim spot, hold Space. Only in the first match on this browser, closes by itself when the step is done, can be closed at any time |
| 36, 37 | S5.1, S5.2. 스트라이크면 역전! only when the real score makes it true |
| 38, 39, 40 | S5.3, S5.4, S5.5 |

<a id="online-clock"></a>
## Online clock and connection (UI.10)

The server pauses the turn clock during a disconnect. A player has 60 s to return before the other wins. Both players must agree to a rematch. If the other player leaves, show that they left and offer 새 경기 and 처음 화면.

For each new screen task, save a side-by-side capture at 1440×810, check 1280×720 and 1366×768, and list remaining differences. Use the coordinates, colours and wording in `design/design2.js` and the approved `design/screens-more.jpg`. The game uses the live scene and actual values.

<a id="loading"></a>
## Loading screens 41 to 43 (UI.13)
Pictures: `design/screens-loading.jpg`; coordinates and wording: `design/loading.js`.
- **41 first load.** Same place, size and background as the title (01), so the title appears by swapping only the lower part. Written into `index.html` as plain HTML and inline SVG, visible before any script or font arrives. No match HUD box may show while loading.
- The ball's position is the progress: page 10%, scripts 45%, physics ready 70%, scene built 95%, done 100%. It glides between these points (0.4 s) and never jumps back. No percent number. At 100% the pins fall over for 0.3 s while the title takes over; never wait longer than that on purpose.
- **42 match load.** Only if the bowlers take longer than 0.3 s after 경기 시작. Progress is the bowlers loaded so far. 상대 instead of CPU for two players, one plate for practice.
- **43 failed.** When a script, the physics or a bowler cannot be loaded, or nothing arrives for 20 s. 다시 시도 loads again. Replaces the plain fail text; keep the separate message for browsers without WebGL.
- Reduced motion: the ball changes place without gliding, no falling pins.
- One line of help under the lane, picked at random from: 스페이스바를 오래 누를수록 공이 빠르고 많이 돕니다 / 경기 중에 Q를 누르면 공을 바꿉니다 / Shift와 화살표로 에임 스팟을 옮깁니다 / Tab을 누르고 있으면 레인 상태가 보입니다.

Accept: with the network slowed to 1.5 Mbit/s the first screen shows within 1 s and the ball moves; a blocked character file leads to 43 and 다시 시도 works; `verify quick` passes.
