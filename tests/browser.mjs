// node tests/browser.mjs
// Headless Playwright checks against a running dev/preview server (default http://localhost:5173).
// Covers: full CPU match, full 2-player match, pause/resume, restart, ball change, left-hander, no console errors.
import {chromium} from 'playwright-core';
import fs from 'fs';
import {lineFor} from '../shared/rules.js';

const base = process.env.URL || 'http://localhost:5173';
const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));

const results = [];
function check(name, cond, detail = '') {
  results.push({name, pass: !!cond, detail});
  console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (detail ? ` (${detail})` : ''));
}

const b = await chromium.launch({executablePath: chrome, args: process.platform === 'linux' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] : ['--ignore-gpu-blocklist']});
const errors = [];

async function newPage() {
  const p = await b.newPage({viewport: {width: 1280, height: 720}});
  p.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p.goto(base + '/#test');
  await p.waitForFunction(() => window.__g, null, {timeout: 60000});
  return p;
}
const T = (p, n) => p.evaluate(n => { for (let i = 0; i < n; i++) __g.tick(1 / 60); }, n);
const mode = p => p.evaluate(() => __g.st.mode);
async function dismissMatchNotice(p) {
  // UI.12: the oil notice at match start skips on Space (or a click), not Escape.
  if (await p.evaluate(() => document.getElementById('fxstage').style.display === 'block')) await p.keyboard.press('Space');
}
const curHuman = p => p.evaluate(() => __g.PL[__g.st.cur]?.human);
const ballSlot = p => p.evaluate(() => __g.PL[__g.st.cur]?.b);

// Two-phase wait: first until the ball actually launches (mode leaves aim/swing), then until the
// next stable state (back to aim for the next throw, or menu when the match ends).
async function throwOne(p, n = 0) {
  if (await mode(p) === 'aim' && await curHuman(p)) {
    // A blind fixed stance/spot shift from neutral is a real pocket shot for some characters and a
    // sure gutter for others, depending on hook (a 5-degree-hook 톰 and a 45-degree 제임스 need very
    // different boards to hit the same spot) - this isn't what the test is checking, so set the aim
    // straight to that character's own solved line (same table the CPU's own aim is built from) and
    // exercise the real part: the hold-and-release power gauge, launch, physics and scoring.
    const {charIdx, ballIdx} = await p.evaluate(() => { const pl = __g.PL[__g.st.cur]; return {charIdx: pl.c, ballIdx: pl.bag[pl.b]}; });
    const [board, ang] = lineFor(charIdx, ballIdx);
    await p.evaluate(({board, ang}) => Object.assign(__g.aimOf(__g.PL[__g.st.cur]), {board, ang}), {board, ang});
    // The hold length varies turn to turn so two players with identical physics never lock into a
    // perfectly symmetric tie-break loop (board, spot and power all reset to the same neutral state
    // every throw - UI.md#match).
    await p.keyboard.down('Space'); await T(p, 14 + (n % 5) * 6); await p.keyboard.up('Space');
  }
  for (let i = 0; i < 400; i++) {
    const m = await mode(p);
    if (m !== 'aim' && m !== 'swing') break;
    await T(p, 30);
  }
  for (let i = 0; i < 1000; i++) {
    const m = await mode(p);
    if (m === 'aim' || m === 'menu') return m;
    await T(p, 60);
  }
  throw new Error('throwOne timed out, mode=' + await mode(p));
}
async function playMatch(p, {kind, c0, c1, N, lv = 1}) {
  await p.evaluate(({kind, c0, c1, N, lv}) => {
    Object.assign(__g.game, {kind, N, lv});
    __g.pick[0] = c0; __g.pick[1] = c1;
    __g.start();
  }, {kind, c0, c1, N, lv});
  await p.waitForFunction(() => __g.st.mode === 'aim', null, {timeout: 30000});
  await dismissMatchNotice(p);
  let guard = 0;
  while (guard++ < 400) {
    const m = await throwOne(p, guard);
    if (m === 'menu') return true;
  }
  return false;
}

// A loaded title must never turn into the stall error after 20 seconds.
{
  const p = await newPage();
  await p.waitForFunction(() => document.getElementById('boot').hidden, null, {timeout: 30000});
  await p.waitForTimeout(25000);
  check('title remains loaded after 25 seconds', await p.evaluate(() => document.getElementById('boot').hidden && document.getElementById('boot').dataset.mode !== 'error'));
  await p.close();
}

// 1) full CPU match, 5 frames
{
  const p = await newPage();
  const audioResponses = [];
  p.on('response', response => { if (response.url().includes('/audio/')) audioResponses.push(response.status()); });
  await p.mouse.click(10, 10); // Browser gesture unlocks recorded audio.
  const ok = await playMatch(p, {kind: 'cpu', c0: 0, c1: 8, N: 5, lv: 1});
  check('full CPU match completes (5 frames)', ok);
  check('full CPU match serves audio without asset errors', audioResponses.length > 0 && audioResponses.every(status => status === 200 || status === 206), audioResponses.join(','));
  const levels = await p.evaluate(() => {
    const s = __g.Sound; s.setVolume('effects', 4); s.setVolume('music', 3);
    s.screen('title'); s.screen('end'); s.screen('title');
    return s.getVolumes();
  });
  await p.reload(); await p.waitForFunction(() => window.__g);
  const persisted = await p.evaluate(() => __g.Sound.getVolumes());
  check('independent volume settings survive reload', levels.effects === 4 && levels.music === 3 && persisted.effects === 4 && persisted.music === 3);
  await p.close();
}

// 2) full two-player match, 5 frames
{
  const p = await newPage();
  const ok = await playMatch(p, {kind: 'two', c0: 1, c1: 6, N: 5, lv: 1});
  check('full two-player match completes (5 frames)', ok);
  await p.close();
}

// 3) pause / resume
{
  const p = await newPage();
  await p.evaluate(() => { Object.assign(__g.game, {kind: 'cpu', N: 5, lv: 1}); __g.pick[0] = 0; __g.pick[1] = 8; __g.start(); });
  await p.waitForFunction(() => __g.st.mode === 'aim', null, {timeout: 30000});
  await dismissMatchNotice(p);
  const before = await mode(p);
  await p.keyboard.press('Escape');
  await T(p, 5);
  const paused = await p.evaluate(() => __g.st.mode === 'menu' && __g.ui.s === 'pause');
  check('Escape opens pause menu', paused);
  await p.keyboard.press('Enter'); // "계속하기"
  await T(p, 5);
  const resumed = await mode(p);
  check('resume returns to previous mode', resumed === before, `before=${before} after=${resumed}`);
  await p.close();
}

// 4) pause -> key list (UI.4, screen 13) -> close -> exit to title (UI.4, screen 14's 4 buttons:
// 계속하기/조작법/그래픽/처음 화면으로)
{
  const p = await newPage();
  await p.evaluate(() => { Object.assign(__g.game, {kind: 'cpu', N: 5, lv: 1}); __g.pick[0] = 0; __g.pick[1] = 8; __g.start(); });
  await p.waitForFunction(() => __g.st.mode === 'aim', null, {timeout: 30000});
  await dismissMatchNotice(p);
  await p.keyboard.press('Escape');
  await T(p, 5);
  await p.keyboard.press('ArrowDown'); // "조작법"
  await p.keyboard.press('Enter');
  await T(p, 5);
  const keysShown = await p.evaluate(() => document.getElementById('fxstage').style.display === 'block');
  check('조작법 opens the key list over the pause menu', keysShown);
  await p.keyboard.press('Escape'); // closes the key list only, still paused
  await T(p, 5);
  const stillPaused = await p.evaluate(() => document.getElementById('fxstage').style.display !== 'block' && __g.ui.s === 'pause');
  check('Escape closes the key list without leaving pause', stillPaused);
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); // "조작법" -> "그래픽" -> "처음 화면으로"
  await p.keyboard.press('Enter');
  await T(p, 5);
  const atTitle = await p.evaluate(() => __g.ui.s === 'title');
  check('restart returns to title screen', atTitle);
  await p.close();
}

// 5) ball change (Q cycles bag slot)
{
  const p = await newPage();
  await p.evaluate(() => { Object.assign(__g.game, {kind: 'solo', N: 5, lv: 1}); __g.pick[0] = 0; __g.start(); });
  await p.waitForFunction(() => __g.st.mode === 'aim', null, {timeout: 30000});
  await dismissMatchNotice(p);
  const b0 = await ballSlot(p);
  await p.keyboard.press('KeyQ'); await T(p, 2);
  const b1 = await ballSlot(p);
  await p.keyboard.press('KeyQ'); await T(p, 2);
  const b2 = await ballSlot(p);
  check('Q cycles the ball bag slot', b0 !== b1 && b1 !== b2 && new Set([b0, b1, b2]).size === 3, `${b0}->${b1}->${b2}`);
  await p.close();
}

// 6) left-hander plays a full frame without error
{
  const p = await newPage();
  await p.evaluate(() => { Object.assign(__g.game, {kind: 'solo', N: 5, lv: 1}); __g.pick[0] = 2; /* victor: hand -1 */ __g.start(); });
  await p.waitForFunction(() => __g.st.mode === 'aim', null, {timeout: 30000});
  await dismissMatchNotice(p);
  const isLefty = await p.evaluate(() => __g.PL[0].human && __g.PL[0].c === 2);
  const m = await throwOne(p);
  check('left-handed character throws without error', isLefty && (m === 'aim' || m === 'menu'));
  await p.close();
}

check('no console/page errors across all scenarios', errors.length === 0, errors.slice(0, 5).join(' | '));

await b.close();
const fail = results.filter(r => !r.pass);
console.log(`\n${results.length - fail.length}/${results.length} passed`);
process.exit(fail.length ? 1 : 0);
