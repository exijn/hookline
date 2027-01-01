# One body per bowler

Today `pose()` in client/src/motion.js holds one stance for everybody: `hold`, `lean`, knee flex, shoulder line and feet are the same for all ten. Only the backswing angle, the follow-through (`FINISH`) and a fifth step differ. Two-handers even drop the second hand at u .25 to .47, in the first half of the approach.

Add one `BODY` table with a row per bowler and read it in the idle stance, the approach and the finish.

Fixed, never change: release position `R.rel`, timing `T`, all speed and rev values, golden throws, foot contact rules in REALISM.md#steps.

Angles in degrees. Ball height is the ball centre in the stance.

| id | Stance | Approach | Release | Finish |
| --- | --- | --- | --- | --- |
| tom, straight | Ball at the waist, lean 5, shoulders square, feet together | Straight arm, low swing 55, shoulders stay square | Hand flat behind the ball, no turn | Short, palm up, hand stops at chest height towards the pins |
| james, classic with wrist support | Ball between waist and chest, lean 10, shoulders square, elbow on the hip | Straight arm, swing 62, square shoulders, long slide | Wrist locked in line with the forearm | "Shake hands" to chin height, holds still longest |
| victor, power stroker (left) | Ball at chest height, lean 12, ball-side shoulder a little back | Shoulders open 25 at the top, deep knee, long slide | Firm wrist, quick finger turn | High and long, past the ear |
| emma, tweener (left) | Ball at chest height, lean 12, light knee bend | Swing to shoulder height, shoulders open 15 | Slight cup, turn of about 45 | Hand to the cheek, elbow bent |
| grace, backup | Ball a little outside the shoulder, lean 8, shoulders slightly closed | Swing 62, arm close to the body | Hand turns outwards, thumb away from the body | Hand ends outside her own shoulder, palm out |
| otto, spinner | Ball low at the belly, nearly upright, narrow feet, small knee bend | Short low swing 45, small quiet steps | Hand comes round the side and over the top, palm down | Very short and low, hand stays palm down near the knee |
| ryan, two-handed | Ball at the ball-side hip, both hands on it, lean 25, hips open | Both hands on the ball until just before release, spine 45 then about 75 near release, hop into the power step | Deep side tilt, hand under the ball | Arm whips up over the shoulder, back leg sweeps wide |
| chloe, two-handed side turn (left) | Ball in front of the navel, both hands, lean 20, more side tilt | Like ryan but lower swing 80 and rounder turn | Hand turns round the side of the ball | Arm crosses the body to the other shoulder |
| max, cranker | Ball high, at shoulder height, wrist cupped | Swing 105, shoulders open 40, late: foot plants before the ball arrives, almost no slide | Elbow bent, strong lift | Hand up past the ear with a bent elbow, body rises |
| tyler, no thumb | Ball lies on the forearm, elbow bent 90, wrist fully cupped | Elbow stays bent through the swing, swing 92 | Uncups fast, thumb never in the ball | Hand past the face, fingers open |
| sofia, speed stroker | Ball at the waist, lean 9, narrow feet, light knee bend | Straight-ish arm, swing 80, shoulders stay close to square, quick tempo (T 1.50) | Light cup, small turn | Hand finishes high and forward, minimal lean |
| henry, soft cranker | Ball at chest height, lean 10, soft stance for a heavier build | Swing 70, more shoulder turn than tom, unhurried tempo (T 1.80) | Cupped wrist, moderate turn | Hand up past the ear, body settles rather than rises |
| maya, two-handed control (left) | Ball in front of the navel, both hands, lean 14, moderate hip opening | Both hands on the ball until late, spine turn milder than ryan/chloe, swing 70 | Firm wrist, controlled turn | Arm finishes toward the pins, less cross-body than chloe |
| leo, full roller | Ball low, nearly upright axis (tilt 2), narrow feet, small knee bend | Short smooth swing 55, quiet unhurried steps | Hand stays mostly behind the ball, little turn | Short, low finish, palm trailing down |
| lucy, power roller (left, two-handed) | Ball at the hip, both hands, lean 22, strong hip opening | Both hands on the ball until late, swing 88, sturdy wide base | Deep side tilt, strong turn | Arm whips up and across, wide back-leg sweep |

Sources: Wikipedia "Bowling form"; bowling.com "Bowler types explained"; Bowling This Month, two-handed parts 2 and 3 and "Training two-handed players"; bowlingball.com stance articles (waist height, 10 to 15 degrees of lean); Human Kinetics "Timing on the approach". Stance values without a source are design choices to keep ten people apart at a glance.

Accept: one picture with all ten in the aiming stance from the real aiming camera, and one strip per bowler (stance, top of swing, release, finish). With shirts covered, the styles can still be told apart. No hand, arm or ball enters the body. Golden throws unchanged.
