# Fix 8: for Codex

Work only in C:/Users/user/hookline-menus, new branch feature/fix-8 from the latest main. Claude Code works in C:/Users/user/hookline on the aiming screen (UI.16) and oil. Do not touch HUD, aiming, camera or physics code. Never git stash. Deploy after each job; wait if Claude Code is deploying. Report in Korean, at most ten lines per job. Add each job to tasks.json.

## A. Loading bug, side gaps, fonts, music at start (do first, deploy at once)
Made and tested on main 6cb2062: `git apply fix.patch`, then copy fonts/*.woff2 over client/public/fonts/.
1. complete() never stopped the 20 s stall timer, so anyone who stayed in the menu about 20 s got "불러오지 못했습니다". Reproduced and fixed.
2. The three loading screens now fill wide windows.
3. The shipped fonts held 367 Hangul letters, so 된, 옵, 옮 and about 80 more fell back to another font. The new files hold all 2350 (KS X 1001). Update fonts/README.md. Add `node tests/glyphs.mjs` to verify quick.
4. Music tries to start on page load. Browsers may refuse until the first click or key; then it starts on that first input.
Add to the browser test: stay in the menu 25 s, no error screen.

## B. Back button (browser, mouse, Alt+Left)
There is no history handling today, so Back leaves the site.
1. One history entry per step forward: title, player, ball, setup or online, match. Same URL; keep the /r/CODE links working.
2. Browser Back does exactly what the on-screen back button does. The on-screen button and Esc call history.back(), so both stay in step.
3. In a match Back never quits: it closes an open overlay, else opens the pause menu; in the pause menu it resumes. "처음 화면으로" is the only way out. Online too.
4. On the title screen Back leaves the site as usual.
5. Chrome skips history entries added without a click or key press, so add entries only while handling one.
Accept: title to setup and back with three quick browser Backs; Back in a match pauses; Forward never breaks a screen; reload works on every screen.

## C. Ten different bodies
Follow POSES.md (copy it to docs/plan/POSES.md). Only client/src/motion.js and data for it. Deploy, then ask the owner to look; do not approve SV.2.
