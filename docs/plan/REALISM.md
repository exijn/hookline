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
- Middle and ring finger and thumb sit in their own holes. Gap from fingertip to its hole 0.5 cm or less. No thumb for 타일러, 라이언, 클로이.
- The thumb leaves first, the fingers later. The ball leaves the hand and reaches the lane without a jump: 1 cm or less between two frames beyond its own speed.
- Holes turn with the spin the physics gives.

<a id="steps"></a>
## Steps and arm
- A planted foot moves 1 cm or less. Four steps; two-handers five.
- The slide foot is opposite the throwing hand and stops before the foul line.
- Wrist, follow-through and body differ by style: straight, wrist support, power stroke, tweener, back-up, spinner, two-hand, cranker, thumbless.
- The ball and the arm never pass through the legs or body.
- 빅터, 에마 and 클로이 are left-handed and meet the same numbers.

Compare strips of 8 frames per player, before and after, in the stage report.

<a id="sound"></a>
## Sound
Real recordings instead of generated ones. The feel to aim for is Nintendo Switch Sports; its files must not be used. The owner picks and downloads. Candidates on Freesound, seen as CC0 on 2026-12-29; check each licence again at download:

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
| Room | 870829, licence not confirmed |

- First hit: recording and level by ball speed and where it hits. Later pin contacts: single pin sound by force, limited in number.
- Rolling follows speed, distance and left/right position, and gets dull in the gutter.
- Feet and slide play when the foot touches the floor.
- Compress to 2 MB in total. Load after the first screen. The game stays silent, not broken, if a file is missing.
