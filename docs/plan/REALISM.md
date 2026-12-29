# Hands, steps, sound

<a id="measure"></a>
## Measure first
Write a tool that samples each approach at 120 fps or finer and prints one table for all ten. Planning session numbers on today's motion: last finger joint 1.0 to 4.7 cm off the ball, holes not turned to the hand, planted foot travels 23 to 37 cm in total, everyone takes 4 steps.

<a id="defects"></a>
## Known defects (S4.1-S4.4)
- In the forward swing the fingers and the ball come out through the thigh (제임스, about 85% of the approach). No part of hand, arm or ball may enter the body at any sampled frame, for all ten.
- The hand is flat beside the ball. It must hold it as described under Grip.
- The free arm is locked straight out to the side for the whole approach. It should help hold the ball at first, then swing out for balance.
- Shoulders balloon under the shirt in the aiming pose; hair looks like a cap; eyes are wide open and stare; wrists hang in the spare and win poses. Fix these in the character pipeline and poses.
- Fine striped patterns flicker on some shirts (에마). Use textures that stay calm at game distance.

Judge by pictures from the real game cameras as well as from the side. S4.4 may also change hair, faces and body shape. Physics files stay locked; golden throws must not change.

<a id="grip"></a>
## Grip and release
- While the ball is held, the last finger joint is within 1 cm of the point between the two finger holes, and the thumb hole points to the thumb. No thumb rule for Tyler, Ryan or Chloe. The four fingers share one bone chain, so individual 0.5 cm hole targets are impossible with this skeleton.
- The thumb leaves first, the fingers later. The ball leaves the hand and reaches the lane without a jump: 1 cm or less between two frames beyond its own speed.
- The ball turns with the hand without jumps. After release, physics spin continues from the last held orientation.

<a id="steps"></a>
## Steps and arm
- Split the approach into contact phases per foot: planted, swinging, sliding. Four steps; Ryan and Chloe take five.
- A planted foot keeps its world position from touchdown until lift-off, within 1 cm. Lower the hips before letting an unreachable foot move. Report slide movement separately.
- Only the foot opposite the throwing hand slides, in the last step, in one direction, stopping before the foul line.
- Swinging feet follow smooth arcs between planted points. Knee angle changes by less than 12 degrees per 1/120 s. The ball and arm do not enter the thigh or body in any sampled frame.
- The free arm helps support the ball first, then swings out for balance. Wrist, follow-through and body differ by style: straight, wrist support, power stroke, tweener, back-up, spinner, two-hand, cranker, thumbless.
- Victor, Emma and Chloe are left-handed and meet the same numbers. Release position, timing T and golden throws stay identical.
- Compare strips of 8 frames per player, before and after, in the stage report.

<a id="sound"></a>
## Sound
Use recordings for effects. There is no recorded room ambience. The feel to aim for is Nintendo Switch Sports; its files must not be used. The owner picks and downloads. Candidates on Freesound, seen as CC0 on 2026-12-29; check each licence again at download:

| Use | Id |
| --- | --- |
| Strike, close | 870830 |
| Strike, short and hard | 514385 |
| Strike, other colour | 441856 |
| Some pins | 870831 |
| One pin | 499788 |
| Rolling | 128969 |
| Footsteps | 635058 |
| Slide | 503927 |
| Applause | 462362 |
| Cheer | 264377 |
| Pin machine | 675332 |

- First hit: recording and level by ball speed and where it hits. Later pin contacts: single pin sound by force, limited in number.
- Rolling follows speed, distance and left/right position, and gets dull in the gutter.
- Feet and slide play when the foot touches the floor.
- Compress to 2 MB in total. Load after the first screen. The game stays silent, not broken, if a file is missing.

### Preparation (S4.6)

Use the 11 supplied files in `Downloads/hookline-sounds`. Recheck every licence and document the source, author and licence in SOUND-CREDITS.md. Cut the pin machine (675332), separate hits (870831), individual footsteps (635058) and cheer (264377) into short clips. Balance levels, remove leading silence and compress the effects to 2 MB total. Provide a local listening page. Keep the originals out of Git and wait for the owner’s approval before integration.

<a id="music"></a>
## Music (S4.8)

Five owner-made instrumental tracks (WAV or MP3): 01-title across title and menus, 02-match-a or 03-match-b during a match with the other track on rematch, 04-final from the last frame while the outcome is open, and 05-result once before a quiet return to 01-title.

- Cross-fade for 0.8 s between throws. From release until the pins settle, lower music to about 35 percent, including strike and spare cuts.
- Start only after the first input and pause while the tab is hidden. At music volume zero, load and play nothing. Settings has separate effects and music levels, each with ten steps saved in the browser. Hide either setting until its audio exists.
- Cut loops on bar lines with no gap or click. Match levels. Target 60–120 s and at most 1.2 MB per track. Load after the first screen, one required track at a time. Keep music files git-ignored and send them only with deploy. The game works silently if a file is missing.
