# NIGHT-0103

Owner's prompt, 2027-01-03 (night run). Codex works at the same time in
C:/Users/user/hookline-night2 on portraits, people.js, char files and CPU
balance - none of that is touched here.

## Progress

- [ ] Pull main first (done - 8396ef9, matches the owner's measured commit)
- [ ] Save this prompt as docs/plan/NIGHT-0103.md with a progress list (this file)
- [ ] task.mjs add MO.3 (arms and finish, unlock client/src/motion.js + motion tests)
- [ ] task.mjs add UI.41 (body vanishes after release, unlock game.js if needed)
- [ ] MO.3: write the hard-limit test first, confirm it fails on current code
- [ ] MO.3: sheet tooling (14 moments x side/behind, >=280x340 cells, game-cam strip)
- [ ] MO.3: james + ryan round 1 - sheets, fresh judge, fix
- [ ] MO.3: sofia + lucy round - sheets, fresh judge, fix
- [ ] MO.3: all 15 - sheets, fresh judge, fix, repeat until limits pass and two fresh
      judges in a row find nothing serious (max 5 hours on this task)
- [ ] MO.3: verify full, deploy, confirm version.json
- [ ] UI.41: read bowlerInPicture()/rollHidden in game.js
- [ ] UI.41: keep the bowler visible until the camera has passed or cuts (nudge camera
      or fade .25s if the body would fill the frame)
- [ ] UI.41: 12 frames from the real camera for james, ryan, lucy
- [ ] UI.41: tests/camera-clearance.mjs still passes
- [ ] UI.41: verify full, deploy, confirm version.json
- [ ] docs/reports/NIGHT-0103.md (Korean): before/after limit table for all 15, the
      sheets, the judges' last answers, what still looks odd

## Owner's prompt (verbatim)

Work in C:/Users/user/hookline through the night. I am asleep: do not ask questions,
choose the safer option, write it down and go on. Pull main first. Save this prompt as
docs/plan/NIGHT-0103.md with a progress list at the top. Codex works at the same time in
C:/Users/user/hookline-night2 on portraits, people.js, char files and CPU balance: do not
touch those. Normal pushes only. Reply to me in Korean.

=== TASK MO.3: ARMS AND FINISH (unlock client/src/motion.js and the motion tests) ===
The legs are good now: keep them. MO.1 and MO.2 were reported as natural, but the arms
are still wrong. Measured on live 8396ef9 at 60 fps (change of joint velocity between two
frames, in m/s):
1. ELBOW JUMP. Free elbow: james 11.7 at u=.39, sofia 13.5, grace 10.3, lucy 9.5, all at
   u=.39-.40. Ryan's support elbow: 33 at u=.93, about half a metre in one frame. Normal
   joints stay under 3. Likely cause: the IK pole for the free arm flips side, or becomes
   parallel to the arm, when one target or pole replaces another. Use one continuous pole
   that turns smoothly with the chest, and blend targets over at least .12 of u.
   Also sofia's throwing hand jumps (5.4) at u=1.62.
2. TWO HANDS. Ryan's left hand floats in front of his chest from about u=.36 to .82 while
   the ball is behind him. The report of MO.1 said this was fixed: it is not. In the
   two-handed branch the line "if(two) cur.z += ..." still pushes the hand forward, and
   the arm is too short for the target. Turn shoulders and spine more, bring the ball
   closer to the hip, and bend the trunk, so that the hand really reaches the ball. Same
   for chloe and maya.
   Ryan's throwing elbow also sticks out high like a wing at u=.48-.75: keep it closer to
   the body.
3. FREE HAND. Fingers are spread wide with the palm forward, like waving, and the
   forearm bends up. Relax it: fingers softly curled and together, palm down or back, arm
   out and slightly behind, hand between waist and shoulder height, elbow softly bent.
4. FINISH. The hand stops before the face (james) or straight above the head (ryan,
   lucy). A real finish: the arm swings through towards the target, the elbow comes up to
   about shoulder or chin height in front of the body, the forearm points forward and up,
   the wrist is relaxed. Never in front of the face as seen from the side, never vertical.
   Differences between bowlers come from elbow height, how far it crosses, and trunk lean.
5. BACK FOOT. From u=.95 to 1.2 it slides backward at 1.0-1.8 m/s, and after release it
   lies on its upper side. Let it sweep sideways behind the other leg, with the inner edge
   of the toe on the floor and the heel up, and then stay.
6. BODY. The head and trunk are stiff. Let the chest turn a little with the swing, the
   shoulders tilt at release, the eyes stay on the target, and the body settle softly
   after release.

=== HARD LIMITS: write them as a test first and see it fail on the present code ===
All 15 bowlers, real game path, 60 fps, u=0 to 1.7:
- change of velocity per frame: elbows and wrists under 3 m/s, hips and head under 1,
  feet under 3.
- two-handed bowlers: distance from the support palm to the ball surface under 3 cm from
  u=.05 to .90.
- finish, u=1.25 to 1.7: in the side view the throwing hand does not cover the face, and
  the forearm is between 20 and 65 degrees above level.
- free hand below the top of the shoulder during the whole throw.
- all limits of tests/motion-foot.mjs still hold. Release point, timing and golden
  throws unchanged.

=== HOW TO WORK ===
Make a sheet per bowler with 14 moments from the side and from behind, each cell at
least 280x340, and a short strip from the real game camera. First james and ryan, then
sofia and lucy, then everyone.
After each round start a fresh subagent that has not seen the code or your notes. Give
it only the sheets and this question: "You are a bowling coach. For each picture say
whether a real bowler could look like this, and list the three oddest things." Fix what
it finds. A bowler is finished when the limits pass and two fresh judges in a row find
nothing serious. Never declare success yourself. At most 5 hours.

=== TASK UI.41: BODY VANISHES AFTER RELEASE (unlock game.js if needed) ===
bowlerInPicture() and rollHidden in game.js hide the bowler in one frame. Keep the
bowler visible until the camera has really passed or the picture cuts. If the body would
fill the picture, move the camera a little or fade over .25 s. Look at 12 frames from the
real camera for james, ryan and lucy. Keep tests/camera-clearance.mjs passing.

Deploy MO.3 when it is finished, then UI.41. One verify full before each deploy, code,
tasks.json, STATE.md and locks.json in one push, and confirm
https://hookline.exijn.com/version.json. Finish with docs/reports/NIGHT-0103.md in
Korean: the table of limits before and after for all 15, the sheets, the judges' last
answers, and honestly what still looks odd.
