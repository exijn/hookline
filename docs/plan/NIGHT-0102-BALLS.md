# Night work, 2027-01-02: five balls and selection screens

## Progress
- [x] Pulled `origin/main` into the clean night workspace and created `feature/balls-0102`.
- [x] BALL.1: five balls, lines, goldens and private images deployed in run 56; the live run 57 contains it too.
- [x] BALL.2: Korean Toxin Hybrid image and fallback colours deployed in run 59; live version and healthz confirmed.
- [x] UI.40: fit 17 balls and 15 bowlers on the approved selection screens, verify, and deploy. Live run 65 serves `049b785`, `/healthz` returned 200; GitHub deploy and quick verify green. The task harness still lists UI.40 as todo because PPL.2 is active and the owner required its entry to stay intact.
- [x] UI.40 step: saved the prior UI.33 retry on its own branch, merged main, and recorded the owner's approval to work alongside MO.2 without changing its lock entry.
- [x] UI.40 step: added grade or material recommendations for the five new bowlers from `LINES`; added a focused check for every `PEOPLE` id and finite, in-lane style paths. Recheck Lucy's recommendation after PPL.2 makes her one-handed.
- [x] UI.40 step: inspected all 15 style paths together; every path stays in the lane, Maya and Lucy curve left, Lucy stays nearly straight, and Henry curves most among the five new bowlers. UI2 passed 1440x810 and 1280x720; a slow 1366x768 run timed out waiting for entrance animation. Kept the two viewports required by the speed rule and allowed 90 seconds for loaded animation to settle.
- [x] UI.40 step: captured and inspected bowler, ball, hub, challenge and records at 1440x731 and 1920x1080 in `.harness/ui40-shots/*-final.png`; all ten arrangements fit. The first challenge capture caught late portraits, recorded for UI.33. `task.mjs start UI.40` refused because PPL.2 is active, so keep PPL.2 intact and finish the approved parallel work on this branch.
- [x] UI.40 step: first full verify passed build, unit, goldens, server, accounts and browser match; smoke, history and clock timed out or failed under heavy browser load, then the verifier exited before its summary. Diagnosed the built title screen: four buttons present, boot hidden, no page errors. Smoke was racing boot; after waiting for title readiness, standalone CPU, two-player and solo smoke all passed. History and clock need isolated results before deployment.
- [x] UI.40 step: standalone history and online clock passed. UI2 passed 1440x810 and 1920x1080, including real mouse clicks, keyboard start, all 15 ball-fit ids and finite paths. The large viewport needed a current-center mouse click because Playwright's stability wait timed out on the moving title card. PPL.2 has published Lucy's one-handed checkpoint; merge and recheck her fit before the final full verify.
- [x] UI.40 step: merged Lucy's one-handed PPL.2 checkpoint without editing its files; the refreshed `LINES` still ranks Equinox first for Lucy (quality 93), so her `하이` recommendation remains correct.
- [x] UI.40 step: second full verify reached its final summary after 2585 seconds. Smoke, history, clock, quality, camera clearance, UI.1 and UI.3 passed; cold model or online waits timed out in browser, online, camera and UI.4. UI.2 revealed our new dynamic imports worked in Vite but not the built bundle. Moved the fit id check to source data in Node and exposed the existing `renderPlayer` only in the test API so paths render in the built bundle; production build passed and built 1440 mouse flow passed. Keyboard start needs a longer cold-model wait and is being rerun.
- [x] Missing ball pictures: `Downloads/hookline-balls` exists but contains neither `lightning-storm.*` nor `hyroad-pearl.*`; keep the existing plain colours and do not upload or commit images.
- [ ] UI.33: retry once with menu input responsive during loading; leave off main if UI2 fails twice.
- [x] UI.33 step: restored the saved background-preload retry on its own branch, merged current main and UI.40 deployment notes, unblocked and authorized the owner's second try without changing PPL.2. Focused UI2 passed at 1440x810 for mouse and keyboard match start. Next: delayed-load responsiveness, captures, then full verify.
- [ ] Write the Korean report with captures, hook comparisons, missing images, and remaining work.

## Working rules
Work in `C:/Users/user/hookline-night2` without questions. Choose the safer option, record decisions, and continue. Claude Code concurrently changes motion and five bowlers in `C:/Users/user/hookline`; do not edit `motion.js`, `people.js`, `client/public/char`, or `PEOPLE`. Rebase onto current main before every push. Use normal pushes, no stash. Never commit private ball pictures, secrets, or the server address. Use one full verification before each deploy, and confirm live `version.json`. Report in Korean.

## BALL.1 — five new balls
Append after the existing twelve, preserving existing indices and existing ball parameters:
1. 라이트닝 스톰 (하드볼): Storm Lightning Storm Clear, clear polyester, 15 lb RG 2.69 / diff .006, same motion as Ice. [Maker](https://www.stormbowling.com/storm-lightning-storm-clear-bowling-ball).
2. 블랙 위도우 핑크 (우레탄): Hammer Black Widow Urethane Pink Pearl. 16 lb 2.510/.048/.015; 15 lb 2.500/.058/.016; 14 lb 2.500/.056/.016; 12 lb 2.612/.043/.011. Early, smooth, and more hook than Purple Pearl. [Maker](https://hammerbowling.com/products/black-widow-urethane).
3. 데인저 존 퍼플 아이스 (미드 퍼포먼스): Brunswick Danger Zone Purple Ice, pearl. 16 lb 2.488/.048; 15 lb 2.501/.048; 14 lb 2.518/.048; 12 lb 2.597/.040. Long, then a sharp turn. [Maker](https://brunswickbowling.com/products/balls/current/danger-zone-purple-ice).
4. 하이로드 펄 (어퍼 미드 퍼포먼스): Storm Hy-Road Pearl, blue/purple. Use original Hy-Road core figures, after checking the maker: 16 lb 2.52/.058; 15 lb 2.57/.046; 14 lb 2.58/.037; 12 lb 2.65/.035. Long and strong.
5. 이퀴녹스 (하이 퍼포먼스): Storm Equinox, gold/deep violet/chromium, pearl asymmetric. 16 lb 2.47/.054/.016; 15 lb 2.48/.054/.018; 14 lb 2.49/.053/.017; 12 lb 2.58/.031/.009. Long, then the sharpest turn next to Ion Max Pearl. [Maker](https://www.stormbowling.com/storm-equinox-bowling-ball).

Choose distinct estimated `muO`, `muD`, and `lat`, and mark estimates in `ROSTER.md`. Take each front image from its maker's own page, check name and colour, and prepare it as in `ROSTER.md#designs`. Keep images outside git; upload only to `/opt/hookline/private/balls`. If the page refuses download, do not work around it: use plain colours and record the page. Lightning Storm must show the design under a glossy clear-looking layer without real transparency or extra frame time. Compute `LINES` and CPU lines for the present ten bowlers with the five balls; preserve existing golden throws and add new ones. Bump `PROTOCOL`. Inspect all five on the ball screen and lane. Deploy BALL.1 promptly so Claude Code can proceed.

## BALL.2 — Black Widow Toxin Hybrid design

Use the owner's saved `C:/Users/user/Downloads/hookline-balls/toxin-hybrid.*` picture first. If absent, use the main product image from [Boko](https://boko.co.kr/product/%ED%96%84%EB%A8%B8-%EB%B8%94%EB%9E%99%EC%9C%84%EB%8F%84%EC%9A%B0-%ED%86%A1%EC%8B%A0-%ED%95%98%EC%9D%B4%EB%B8%8C%EB%A6%AC%EB%93%9C-%EB%B3%BC%EB%A7%81%EA%B3%B5-%EC%86%8C%ED%94%84%ED%8A%B8%EB%B3%BC-%EB%B9%84%EB%8C%80%EC%B9%AD/1275/); do not work around a refused page. An earlier orange, grey and green Toxin prompt was for the wrong ball. The source must be dark red, violet-blue and black with thin yellow spider lines and yellow BLACK WIDOW / TOXIN words. Check the picture before using it.

Prepare a 1024px-or-smaller WebP private texture like the other balls. Even out the studio highlight without making a small source artificially sharp. Keep the logo clear of the finger holes and red and blue visible on the rolling lane. Inspect it on the ball screen, small row and lane. Replace the old private server picture and use a new file name or version to defeat caches. Never commit the picture. Change only ball 11's plain fallback colours and its neon-green description in `shared/data.js`; keep its name, index and all physics. Update `ROSTER.md` and `BALL-CREDITS.md`; old golden throws must remain identical. Run targeted tests and one full verify, deploy separately because BALL.1 is already live, confirm `version.json`, and put one Toxin capture in the morning report. Then continue UI.40.

## UI.40 — selection screens
Keep the approved look without extra boxes, labels, or edge gaps. Show 17 balls in one row, grouped 하드볼, 우레탄, 리액티브; make small balls a little smaller and the selected ball large, with names never overlapping. Show one strip of 15 slanted portraits; crop near faces so narrow portraits stay readable and keep the selected one wide. Test 10 and 15 entries by repeating portraits only in a local test. Replace fixed counts in `menus.js` and keyboard handling with actual lengths. Check mouse, arrows, Space, and Enter. Inspect 1440x731 and 1920x1080 captures and fix crowding.

## UI.33 — second attempt
If blocked, retry the task as written in `tasks.json`, keeping menu input responsive through loading. If UI2 fails twice, leave this job off main and document why.

## Delivery
Create `docs/reports/NIGHT-0102-BALLS.md` in Korean with five ball captures, hook comparisons against existing balls, missing images, and remaining work.
