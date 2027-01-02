# Night work, 2027-01-03: unified portraits and CPU balance

## Progress

- [x] Pulled `origin/main` and created `feature/portraits-0103` from `8396ef9`; continued on `feature/portraits-0103-v2` after concurrent main task records required a rebase, preserving normal pushes.
- [x] Confirmed BALL.2, UI.40 and UI.33 are deployed in the 2027-01-02 night report; UI.40 still needs its task status corrected.
- [x] Checked `Downloads/hookline-balls`: the Toxin Hybrid source is present; `lightning-storm.*` and `hyroad-pearl.*` are absent, so their plain colour fallback remains.
- [x] Added PPL.3 and S2.11 through the task harness; started PPL.3 on this branch.
- [x] Built and measured the head-bone portrait pilot; an independent blind review could not identify the later five but flagged facial details, so model details are being revised before the final set.
- [x] Rebuilt Maya's continuous yellow headband and Henry's textured beard; fitted the band against a local portrait before committing the model assets.
- [ ] Make all 15 portraits in one run and obtain a fresh independent visual judgment.
- [ ] Check all portrait limits and the select, challenge and opponent draw screens; verify full, deploy PPL.3 and confirm live version.
- [ ] Add S2.11 through the task harness; measure and tune 15 bowlers at three CPU levels, verify full, deploy separately.
- [ ] Correct UI.40 and obsolete PPL.1b through the harness, then write the Korean report.

## Owner request

Work in `C:/Users/user/hookline-night2` through the night. Do not ask questions. Choose the safer option, record it and continue. Pull main and use a new branch. Claude Code works at the same time in `C:/Users/user/hookline` on `motion.js` and `game.js`; do not touch those files. Parallel work is approved. Use normal pushes only. Reply in Korean.

### JOB 1: ALL 15 PORTRAITS IN ONE STYLE (task PPL.3)

Unlock `client/public/char/**`, `client/src/people.js`, `tools/characters/**`. Two attempts to match only the five new portraits to the old ten failed. Make all 15 again in one run, with the same script, camera, lens, light, background and pose. Keep the first ten's look: three quarter view, shoulders and collar visible.

Faults in the live files: the new five have background (15,32,62) instead of (34,48,74), larger and lower heads, and hazy contrast. Maya and Lucy are pushed to the right and Lucy's face is cut off. Grace's eyes are closed. Many faces look tense or stare.

In `scripts/char-portrait.mjs`, place the camera from each bowler's head bone, not a fixed point. Load each bowler in a fresh page. Disable blinking and idle motion.

Check hard limits with a script using projected head points and pixels: background exactly (34,48,74); hair top 15–20% of image height; chin 52–58%; face center 44–52% of width; head turned 30–35 degrees in the same direction; eyes open; no hands, ball or lane; 300x375, with only the body cut by the lower edge; face brightness within 12% for similar skin tones.

Expressions should be calm and friendly: relaxed brows, a small closed mouth smile and eyes slightly past the camera. Keep small personal differences. Sofia needs a visible ponytail and volume above her forehead. Maya needs a clear yellow headband. Henry and Leo need beards with an edge and hair texture. If hair assets are missing, use the CC0 sources in `CREDITS-people.md` outside the repository.

Make one sheet of all 15. Ask a fresh agent with no history: “Five of these 15 were made later. Which five?” and “Which faces look odd, and why?” Repeat until it cannot tell and sees no serious fault. Do not declare success yourself.

Inspect the real select screen at 1440x731 and 1920x1080 with every bowler selected, plus the challenge strip and opponent draw. Remove the extra zoom for narrow portraits in `menus.js` if it cuts a face. Version image names or addresses to avoid stale cached portraits. Run one full verify, deploy and confirm `https://hookline.exijn.com/version.json`.

### JOB 2: CPU BALANCE OF ALL 15 (task S2.11)

Unlock `shared/rules.js`, `shared/cpu-lines.js`, `tests/golden*`. New five scored 158–168 on middle level against target 110–145. Measure 100 games per bowler per level, all 15 under the same oil pattern and their fitting ball. Tune only `CPU_AIM_ERROR_BY_BOWLER` so beginners score 80–110, middle 110–145 and skilled 180–210, with no clear outlier. Do not change ball physics or `LINES`. Bump `PROTOCOL` if needed. Deploy separately.

### CLEAN UP

UI.40 is live but still `todo` in `tasks.json`; PPL.1b is obsolete. Correct both through the harness. Commit and push the branch and this progress list after every step. Finish with `docs/reports/NIGHT-0103-PORTRAITS.md` in Korean, including the 15 portrait sheet, measured limits, final independent judgment, before/after scores and remaining work.
