# Night 2027-01-02

Owner is asleep. Working autonomously: no questions, safer option chosen and written down, keep going.
This file is the resume point if work stops mid-way — read the progress list first, then the notes
under each job, then the original prompt at the bottom.

## Progress

- [x] Pulled main (d28e417), saved this file.
- [ ] JOB 1 (MO.1): motion fixes
  - [ ] Read motion.js, people.js, docs/plan/POSES.md, docs/plan/REALISM.md
  - [ ] Build contact-sheet screenshot tool (16 frames stance→u=1.7, 3 cameras; 24-frame u=.85-1.35 detail sheet)
  - [ ] James: round 1 sheet + 3 worst faults + fix + compare
  - [ ] James: rounds 2-5
  - [ ] Ryan: round 1 sheet + 3 worst faults + fix + compare
  - [ ] Ryan: rounds 2-5
  - [ ] Deploy after james+ryan good
  - [ ] Apply to remaining 8 bowlers (2 rounds each): tom, victor, emma, grace, otto, chloe, max, tyler
  - [ ] Save final sheets docs/shots/MO.1/ for all 10
  - [ ] Deploy again when all 10 done
  - [ ] task.mjs done MO.1
- [ ] JOB 2 (PPL.1): five new bowlers (starts only after JOB 1 deployed)
  - [ ] Check BALL.1 (Codex) status on main
  - [ ] sofia model + look-pass + BODY/CHEER/GLAD/HOLD row + motion loop
  - [ ] maya model + look-pass + rows + motion loop
  - [ ] henry model + look-pass + rows + motion loop
  - [ ] leo model + look-pass + rows + motion loop
  - [ ] lucy model + look-pass + rows + motion loop
  - [ ] LINES + CPU lines + CPU_AIM_ERROR_BY_BOWLER for all 5, PROTOCOL bump
  - [ ] Balance check (avg 110-145, skilled 180-210, none clearly best)
  - [ ] Replace fixed "10 bowlers" assumptions (game.js, cpu-draw.js, tests, challenge ladder -> 15)
  - [ ] Deploy
  - [ ] task.mjs done PPL.1
- [ ] Write docs/reports/NIGHT-0102.md (Korean)

## Decisions log (owner was asleep, chose the safer option myself)

(append one line per nontrivial call, with why)

## Working notes

(append short notes here as work progresses — what a sheet showed, what was tried and kept/undone)

---

# Original prompt (verbatim)

Work in C:/Users/user/hookline through the night. I am asleep: do not ask questions, choose the safer option, write it down and go on. Pull main first. Save this whole prompt as docs/plan/NIGHT-0102.md and keep a progress list at its top, so that you can continue after a stop.
Codex works at the same time in C:/Users/user/hookline-night2 on the new balls and the select screens. Do not touch menus.js or BALLS. Rebase before every push. Normal pushes only, no git stash. Report to me in Korean.

=== JOB 1: MOTION (task MO.1, unlock client/src/motion.js, people.js and the motion tests) ===
The throws still look wrong. Do not fix this from numbers alone: LOOK at pictures, fix, and look again.

Set up once: a script that renders, for one bowler, 16 moments from stance to u=1.7, from the side, from behind and from the real game camera, as one contact sheet with u printed on each cell. Use the real game path (start a match, mode 'swing', tick in small steps). Open the sheets with your image reading tool. Also make one with 24 frames between u=.85 and u=1.35. If you can find photos or frame sequences of real bowlers on the web, look at them for comparison, but do not save them in the repo.

Loop: make the sheets, write down the 3 worst things you see as a bowling coach would, fix those, render again and compare old with new side by side. Undo a change that does not look better. Work first on james (one hand) and ryan (two hands) until both look natural, then apply it to all ten and repeat per bowler. At least 5 rounds on the first two and 2 on each other bowler. At most 5 hours in total.

Known faults and where they come from:
1. WORST: after release the pelvis drops almost to the floor. Measured hip height for james: 1.02 standing, .63 at release, .31 at u=1.2. Ryan: 1.11, .69, .43. Cause: in pose(), the block "Lower the pelvis before the solver has to pull a foot" lowers the hips to reach a trailing foot fixed far back by TRAIL[2]=1.80, and it comes back right after u=1. Reverse the dependency: the hips follow their own smooth path, and the trailing foot is placed from the hips (behind and across to the non-throwing side, leg long with a soft knee, toe touching the floor). After release the hips stay within 4 cm of release height, then rise slowly while the bowler holds the finish. The trailing knee never touches the floor.
2. Two-handers: the support hand leaves the ball in the backswing. In the two-handed branch cur.z is pushed about 10 cm in front of the ball between u=.2 and .7, and the release starts at support=.66. Keep both hands on the surface of the ball until about u=.93. Let the shoulders and spine turn to make that reach possible, and keep the elbow from sticking out behind.
3. The free arm is a stiff straight bar. Give it a soft elbow, let it go out and slightly back as a counterweight, a little later than the body turn, and let it settle after release.
4. The steps look like gliding. Show weight moving: heel lands first, the standing knee gives a little, the back heel lifts before the foot leaves, hips move over the standing foot, steps get longer and faster. Planted feet must not slide, except the slide foot in the last step.
5. The finish hand stops in front of the face like a salute. It should follow the swing line towards the pins and up, each bowler ending as described in POSES.md, easing out instead of stopping.
6. The hips fall too suddenly between u=.75 and .97. Spread the knee bend over the last two steps.
7. The pushaway reaches straight out at chest height while the feet hardly move. Start it together with the first step, forward and down.
8. In game.js the body vanishes suddenly after release. Keep the bowler until the camera has passed or the cut happens.

Keep: release point R.rel, timing T, golden throws and results, and the ten different styles in BODY. No hand, arm or ball inside the body, no joint that jumps between frames.
Old tests that demand the wrong shape (for example the fixed trailing foot position) may be changed; say which.
Save final sheets for all ten in docs/shots/MO.1/. Deploy after james and ryan are good, and again when all ten are done.

=== JOB 2: FIVE NEW BOWLERS (task PPL.1, unlock shared/data.js, client/public/char/**, tools/characters/**, people.js, motion.js, shared/cpu-lines.js, tests/golden*) ===
Start when JOB 1 is deployed. Check that Codex's ball task (BALL.1) is on main. If it is not there yet, make the models first and compute the lines after it lands.
Append them after tyler in this order, so that saved records keep their indexes:
- sofia 소피아, 스피드 스트로커, right, v31.5 rpm250 rot30 tilt15, lo.9 hi1.1, T1.50 back80, 14 lb. Tall and slim, long brown hair tied high, coral and white diagonal jersey, white trousers.
- henry 헨리, 소프트 크랭커, right, v24.5 rpm400 rot55 tilt15, lo.85 hi1.15, T1.80 back70, 15 lb. Big body with a round belly, short brown beard, sky-blue shirt with white flowers, beige trousers.
- maya 마야, 투핸드 컨트롤, left, two:1, v27.5 rpm380 rot35 tilt8, lo.85 hi1.15, T1.58 back70, 14 lb. Brown skin, short curly hair with a yellow headband, yellow jersey with navy lightning, navy trousers.
- leo 레오, 풀롤러, right, v26 rpm270 rot35 tilt2, lo.9 hi1.1, T1.74 back55, 15 lb. About 55, grey hair combed back, short grey beard, cream shirt with brown diamonds, brown trousers.
- lucy 루시, 파워 롤러, left, v28.5 rpm420 rot10 tilt3, lo.85 hi1.15, T1.55 back88, 14 lb. Short and sturdy, black bob with fringe, pink and black checked jersey, black trousers, pink shoes.
No maker marks, no real person's likeness.
1. Use tools/characters (MakeHuman CC0). If MH_DATA is missing, you may download the official MakeHuman base data and CC0 asset packs listed in CREDITS-people.md, outside the repo. Same mesh and texture size as the present ten, at most 1.1 MB per JSON. Update the credits.
2. Look at each one like in JOB 1: face close-up, front, side, back, and next to two present bowlers. Fix odd faces, hair gaps, clothes going through the body, and hands. Make sofia and maya first, then the others.
3. Give each one a row in BODY, CHEER, GLAD and HOLD, a portrait, and a distinct stance and finish. Run the JOB 1 loop on each.
4. Compute LINES and CPU lines for every new bowler with every ball, set CPU_AIM_ERROR_BY_BOWLER, and check the balance with the existing simulation: average player 110-145, skilled 180-210, and no one clearly better than the present ten. Bump PROTOCOL.
5. Replace every fixed 10 for bowlers, including game.js, cpu-draw.js and the tests. The challenge becomes 15 opponents, and old challenge progress stays.
Do not release a bowler who looks clearly worse than the present ten. Release the finished ones and list the rest.

=== DEPLOY AND REPORT ===
Light verification: targeted tests while working, one verify full before each deploy. Put code, tasks.json, STATE.md and locks.json in one push, then confirm https://hookline.exijn.com/version.json. Finish with docs/reports/NIGHT-0102.md in Korean: what changed, one before/after motion sheet, pictures of the new bowlers, score table, what is left.
