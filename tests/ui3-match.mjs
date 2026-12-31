// node tests/ui3-match.mjs
// Owner follow-up on UI.3's match screens (06-09, 11, 19) vs docs/plan/design/design.js: checks the
// approved elements exist, not just "no overflow" - new scoreboard (top-right, stacked rows, ten
// frames fit), ball under the scoreboard, slanted power bar with a title and a pin on the throw
// button, a bigger lane map, the turn banner, and the pin rack only on the second throw.
import {chromium} from 'playwright-core';
import fs from 'fs';

const base = process.env.URL || 'http://localhost:5173';
const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));

const results = [];
function check(name, cond, detail = '') { results.push({name, pass: !!cond, detail}); console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (detail ? ` (${detail})` : '')); }

const b = await chromium.launch({executablePath: chrome, args: process.platform === 'linux' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] : ['--ignore-gpu-blocklist']});
const errors = [];
const p = await b.newPage({viewport: {width: 1440, height: 810}});
p.on('pageerror', e => errors.push('pageerror: ' + e.message));
p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await p.goto(base + '/#test');
await p.waitForFunction(() => window.__g, null, {timeout: 60000});
const T = n => p.evaluate(n => { for (let i = 0; i < n; i++) __g.tick(1 / 60); }, n);

await p.evaluate(() => { Object.assign(__g.game, {kind: 'two', N: 10, lv: 1}); __g.pick[0] = 1; __g.pick[1] = 6; __g.start(); });
await p.waitForFunction(() => __g.st.mode === 'aim', null, {timeout: 30000});
// UI.28: the oil notice (no timer now) hides the aim line, on-lane handles and first-move hint
// while it's open - close it (Enter) before checking any of those.
if (await p.evaluate(() => document.getElementById('fxstage').style.display === 'block')) await p.keyboard.press('Enter');
await T(3);

// UI.18, then clear-14: the turn banner (and its red wash) is gone entirely - the bowler's name as
// a glowing floor-text plane is the only turn-start cue now; #floor-aria keeps the same frame/ball
// info for screen readers.
check('06: turn start floor text carries frame/ball info for screen readers', await p.evaluate(() => {
  const aria = document.getElementById('floor-aria');
  return aria.textContent.includes('프레임') && /번째 공$/.test(aria.textContent);
}));
check('06: scoreboard fits all 10 frames', await p.evaluate(() => document.querySelectorAll('#mh-score [data-part="나"] [data-part$="칸"]').length === 10));
check('06/07: scoreboard is top-right, not overlapping the top-left buttons', await p.evaluate(() => {
  const sheet = document.getElementById('mh-score').getBoundingClientRect(), lastButton = document.getElementById('th-lane').getBoundingClientRect();
  return sheet.left > lastButton.right;
}));
check('07: ball in use sits under the scoreboard', await p.evaluate(() => {
  const ball = document.getElementById('mh-ball').getBoundingClientRect(), sheet = document.getElementById('mh-score').getBoundingClientRect();
  return Math.abs(ball.right - sheet.right) < 40 && ball.top > sheet.bottom - 5;
}));
check('07: power bar has 약/강 words, no leftover title', await p.evaluate(() => {
  const g = document.getElementById('mh-gauge');
  return !!g && g.textContent.includes('약') && g.textContent.includes('강') && !g.textContent.includes('속도와 회전');
}));
check('07: power bar has 9 slanted boxes', await p.evaluate(() => document.querySelectorAll('#mh-gauge [data-part$="칸"]').length === 9));
check('07: throw button has a pin icon', await p.evaluate(() => !!document.querySelector('#throwBtn svg')));
// UI.14: the lane map is gone; the remaining-pins panel sits where it used to be (bottom left).
check('07: remaining pins moved to the bottom left (lane map removed)', await p.evaluate(() => {
  const pins = document.getElementById('mh-pins').getBoundingClientRect();
  return pins.left < innerWidth / 2 && !document.getElementById('lanemap');
}));
check('07: on-lane handles exist (foul-line dot and aim-spot ring)', await p.evaluate(() => !!document.getElementById('ah-dot') && !!document.getElementById('ah-ring')));
check('the two help lines over the lane are gone', await p.evaluate(() => !document.getElementById('prompt')));
check('no text labels on the lane (UI.16 owner override)', await p.evaluate(() => !document.querySelector('.ah-label')));

// UI.16 point 3: remaining pins stay visible the whole time a human aims, on every throw.
check('remaining pins visible on the first throw too', await p.evaluate(() => document.getElementById('mh-pins').style.opacity === '1'));
await p.evaluate(() => { Object.assign(__g.aimOf(__g.PL[0]), {board: 20, ang: 0}); __g.st.power = 4; __g.st.mode = 'swing'; __g.st.t = 0; });
for (let i = 0; i < 2000 && (await p.evaluate(() => __g.st.mode)) !== 'aim'; i++) await T(10);
check('11: remaining pins still visible on the second throw', await p.evaluate(() => document.getElementById('mh-pins').style.opacity === '1'));

check('no console/page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
await b.close();
const fail = results.filter(r => !r.pass);
console.log(`\n${results.length - fail.length}/${results.length} passed`);
process.exit(fail.length ? 1 : 0);
