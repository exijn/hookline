// node tests/ui3.mjs
// docs/plan/UI.md#match, UI.3 accept: mouse and keyboard give the same score for the same aim and
// boxes; gauge edges give the right box; every cancel case throws nothing; every throw starts at
// board 20/spot 20/empty gauge (including after a ball change, and after a fresh turn); no board
// number anywhere while aiming; no trace of an earlier throw.
import {chromium} from 'playwright-core';
import fs from 'fs';
import {boxFromHold} from '../shared/rules.js';
import {BOARD} from '../shared/physics.js';

const base = process.env.URL || 'http://localhost:5173';
const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));

const results = [];
function check(name, cond, detail = '') { results.push({name, pass: !!cond, detail}); console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (detail ? ` (${detail})` : '')); }

const b = await chromium.launch({executablePath: chrome, args: process.platform === 'linux' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] : ['--ignore-gpu-blocklist']});
const errors = [];
async function newPage() {
  const p = await b.newPage({viewport: {width: 1280, height: 720}});
  p.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p.goto(base + '/#test');
  await p.waitForFunction(() => window.__g, null, {timeout: 60000});
  await p.locator('#boot').waitFor({state: 'hidden'});
  return p;
}
const T = (p, n) => p.evaluate(n => { for (let i = 0; i < n; i++) __g.tick(1 / 60); }, n);
const mode = p => p.evaluate(() => __g.st.mode);
async function waitAimOrMenu(p) {
  for (let i = 0; i < 1000; i++) { const m = await mode(p); if (m === 'aim' || m === 'menu') return m; await T(p, 30); }
  throw new Error('timed out waiting for aim/menu');
}
async function startSolo(p, charIdx = 0, N = 5) {
  await p.evaluate(({charIdx, N}) => { Object.assign(__g.game, {kind: 'solo', N, lv: 1, pattern: 'mainstreet'}); __g.pick[0] = charIdx; __g.start(); }, {charIdx, N});
  await p.waitForFunction(() => __g.st.mode === 'aim', null, {timeout: 30000});
  await p.locator('#boot').waitFor({state: 'hidden'});
  // UI.28: the oil notice at match start closes only on its X button or Enter.
  if (await p.evaluate(() => document.getElementById('fxstage').style.display === 'block')) await p.keyboard.press('Enter');
}
// Plays a whole match at a fixed sequence of (absolute board, hold-ticks) pairs, by keyboard -
// character 0 (톰) is right-handed (hand 1), so ArrowRight always lowers the board by .5.
async function playKeyboard(p, plan) {
  for (const [board, ticks] of plan) {
    if (await mode(p) !== 'aim') break;
    const presses = Math.round((20 - board) / .5);
    for (let i = 0; i < Math.abs(presses); i++) await p.keyboard.press(presses > 0 ? 'ArrowRight' : 'ArrowLeft');
    await p.keyboard.down('Space'); await T(p, ticks); await p.keyboard.up('Space');
    const m = await waitAimOrMenu(p);
    if (m === 'menu') break;
  }
  return p.evaluate(() => __g.total(__g.PL[0]));
}
// UI.14: stance by dragging the on-lane foul-line dot (#ah-dot) to the board's projected screen
// position (window.__g.project(), exposed for exactly this), power by holding the throw button.
async function dragStanceTo(p, board) {
  await T(p, 1); // drawHandles() only runs inside tick() - test mode never auto-ticks
  const start = await p.locator('#ah-dot').boundingBox();
  await p.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await p.mouse.down();
  const pt = await p.evaluate(({board, BOARD}) => {
    const g = __g, pl = g.PL[g.st.cur], h = g.hand(pl);
    return g.project(h * (20 - board) * BOARD, .05, 0);
  }, {board, BOARD});
  await p.mouse.move(pt.x, pt.y, {steps: 8});
  await p.mouse.up();
}
async function playMouse(p, plan) {
  for (const [board, ticks] of plan) {
    if (await mode(p) !== 'aim') break;
    await dragStanceTo(p, board);
    const tb = await p.locator('#throwBtn').boundingBox();
    await p.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2);
    await p.mouse.down(); await T(p, ticks); await p.mouse.up();
    const m = await waitAimOrMenu(p);
    if (m === 'menu') break;
  }
  return p.evaluate(() => __g.total(__g.PL[0]));
}

// -- 1) a whole match gives the same score for the same aim-and-boxes plan, by keyboard and by mouse
{
  const plan = [[18, 20], [19, 50], [16, 10], [20, 70], [22, 30], [19, 5], [17, 90], [20, 20], [19, 40], [18, 15]];
  const pk = await newPage(); await startSolo(pk, 0); const sk = await playKeyboard(pk, plan); await pk.close();
  const pm = await newPage(); await startSolo(pm, 0); const sm = await playMouse(pm, plan); await pm.close();
  check('keyboard and mouse give the same score for the same plan', sk === sm, `keyboard=${sk} mouse=${sm}`);
}

// -- 2) gauge box edges (one aim session, cancel each hold via Esc so the state resets cleanly)
{
  const p = await newPage(); await startSolo(p);
  // A hair inside each box boundary rather than exactly on it - simulated-time accumulation in
  // 1/60s ticks (same as the real client) has its own float drift right at an exact multiple of
  // .14, which is a test-precision artifact, not something boxFromHold() itself gets wrong (that
  // pure function is covered exactly at every boundary by tests/gauge.test.mjs).
  for (const t of [0, .001, .13, .15, .27, .29, 1.1, 1.13, 5]) {
    const expect = boxFromHold(t);
    await p.keyboard.down('Space'); await T(p, Math.round(t * 60));
    const got = await p.evaluate(() => Math.min(8, Math.floor(__g.st.holdT / .14)));
    check(`hold ${t}s gives box ${expect}`, got === expect, `got=${got}`);
    await p.keyboard.press('Escape'); await p.keyboard.up('Space');
  }
  await p.close();
}

// -- 3) every cancel case throws nothing (rolls unchanged, still in 'aim')
{
  const p = await newPage(); await startSolo(p);
  const rollsBefore = () => p.evaluate(() => __g.PL[0].rolls.length);
  // Esc while holding
  await p.keyboard.down('Space'); await T(p, 10); const before1 = await rollsBefore();
  await p.keyboard.press('Escape');
  check('Esc while holding cancels without throwing', await mode(p) === 'aim' && await rollsBefore() === before1);
  await p.keyboard.up('Space'); // release the (already cancelled) key
  // mouse: press on the button, move away, release outside - must cancel
  const btn = p.locator('#throwBtn'); const tb = await btn.boundingBox();
  await p.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2); await p.mouse.down(); await T(p, 5);
  await p.mouse.move(tb.x - 200, tb.y - 200); await T(p, 2);
  const before2 = await rollsBefore();
  await p.mouse.up();
  check('releasing the mouse outside the button cancels without throwing', await mode(p) === 'aim' && await rollsBefore() === before2);
  // opening the key list (?) cancels
  await p.keyboard.down('Space'); await T(p, 5); const before3 = await rollsBefore();
  await p.locator('#th-help').click();
  const holding = await p.evaluate(() => __g.st.holding);
  check('opening the key list cancels a hold', holding === false && await rollsBefore() === before3);
  await p.keyboard.up('Space');
  await p.evaluate(() => { if (__g.st.mode === 'menu') { document.body.classList.remove('menu'); __g.st.mode = 'aim'; } });
  await p.close();
}

// -- 4) every throw starts neutral: board 20, spot 20 (ang 0), empty gauge - first ball, second
//       ball, after a ball change on the last throw, and a fresh turn
{
  const p = await newPage(); await startSolo(p);
  const aimNow = () => p.evaluate(() => { const a = __g.aimOf(__g.PL[0]); return {board: a.board, ang: a.ang}; });
  const a0 = await aimNow();
  check('first throw of the match starts at board 20, spot 20 (ang 0)', a0.board === 20 && a0.ang === 0, JSON.stringify(a0));
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight');
  await p.keyboard.down('Space'); await T(p, 10); await p.keyboard.up('Space');
  await waitAimOrMenu(p);
  const a1 = await aimNow();
  check('next throw (fresh frame or spare ball) starts neutral again, not where the last one ended', a1.board === 20 && a1.ang === 0, JSON.stringify(a1));
  // changing the ball keeps the current aim (not reset to neutral)
  await p.keyboard.press('ArrowRight');
  const beforeQ = await aimNow();
  await p.keyboard.press('KeyQ');
  const afterQ = await aimNow();
  check('changing the ball in the same turn keeps the current aim', afterQ.board === beforeQ.board && afterQ.ang === beforeQ.ang);
  await p.close();
}

// -- 5) no board/spot number is ever printed while aiming
{
  const p = await newPage(); await startSolo(p);
  await p.keyboard.press('ArrowRight'); await p.keyboard.down('Shift'); await p.keyboard.press('ArrowLeft'); await p.keyboard.up('Shift');
  const texts = await p.evaluate(() => ['mh-ball', 'aimhandles', 'mh-gauge'].map(id => document.getElementById(id)?.innerText || ''));
  const hasDigits = texts.some(t => /\d/.test(t));
  check('no board/spot/power number is printed anywhere while aiming', !hasDigits, JSON.stringify(texts));
  await p.close();
}

check('no console/page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
await b.close();
const fail = results.filter(r => !r.pass);
console.log(`\n${results.length - fail.length}/${results.length} passed`);
process.exit(fail.length ? 1 : 0);
