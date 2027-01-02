// node tests/online.mjs
// Two headless browsers play full online 1:1 matches against a running server (npm run build && npm run server).
// Checks: 10 full matches with both ends agreeing on score and oil hash after every throw, plus
// reconnect during the local player's own turn and during the opponent's turn.
import {chromium} from 'playwright-core';
import fs from 'fs';
import {openAccountMatch} from './login-browser.mjs';
import {fixture, signup} from './account-fixture.mjs';
import {lineFor} from '../shared/rules.js';

const server = await fixture();
const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const MATCHES = +(process.env.MATCHES || 10);

const results = [];
function check(name, cond, detail = '') { results.push({name, pass: !!cond, detail}); console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (detail ? ` (${detail})` : '')); }

let b;
try {
const base = await server.start();
const players = [await signup(base), await signup(base)];
b = await chromium.launch({executablePath: chrome, args: process.platform === 'linux' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] : ['--ignore-gpu-blocklist']});
const errors = [];

async function newPage(path = '/', player = 0) {
  const p = await b.newPage({viewport: {width: 1000, height: 700}});
  p.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const value = players[player].cookie.slice('hookline_session='.length);
  await p.context().addCookies([{name: 'hookline_session', value, url: base, httpOnly: true, sameSite: 'Lax'}]);
  await p.goto(base + path + '#test');
  await p.waitForFunction(() => window.__g, null, {timeout: 60000});
  return p;
}
const T = (p, n) => p.evaluate(n => { for (let i = 0; i < n; i++) __g.tick(1 / 60); }, n);
const mode = p => p.evaluate(() => __g.st.mode);
// UI.28: the oil notice at match start closes only on its X button or Enter - dismiss it before the first throw.
async function dismissMatchNotice(p) {
  if (await p.evaluate(() => document.getElementById('fxstage').style.display === 'block')) await p.keyboard.press('Enter');
}
async function waitForOnlineAim(page, seat) {
  try { await page.waitForFunction(() => __g.st.mode === 'aim', null, {timeout: 45000}); }
  catch (error) {
    console.error(`${seat} match-start state`, await page.evaluate(() => ({mode: __g.st.mode, screen: __g.ui.s, online: __g.onl.status, loading: window.__loading?.mode, message: document.querySelector('#s2msg')?.textContent})));
    throw error;
  }
}

async function createMatch(N, charA, charB) {
  const pA = await newPage('/');
  await pA.evaluate(N => __g.enterOnline(N), N);
  await pA.waitForFunction(() => __g.onl.status === 'created-waiting' && __g.onl.code, null, {timeout: 15000});
  const code = await pA.evaluate(() => __g.onl.code);
  const pB = await newPage('/r/' + code, 1);
  await pB.waitForFunction(() => __g.ui.s === 'char', null, {timeout: 15000});
  await pA.waitForFunction(() => __g.ui.s === 'char', null, {timeout: 15000});
  // UI.28: the bag starts empty - pick two balls before the second enter() can leave it.
  await pA.evaluate(c => { __g.ui.i = c; __g.enter(); }, charA);
  await pA.evaluate(() => { __g.ui.sel = [0, 1]; __g.enter(); });
  await pB.evaluate(c => { __g.ui.i = c; __g.enter(); }, charB);
  await pB.evaluate(() => { __g.ui.sel = [0, 1]; __g.enter(); });
  await waitForOnlineAim(pA, 'host');
  await waitForOnlineAim(pB, 'guest');
  await dismissMatchNotice(pA); await dismissMatchNotice(pB);
  return {pA, pB, code};
}
async function whichActs(pA, pB) {
  const cur = await pA.evaluate(() => __g.st.cur);
  const humanA = await pA.evaluate(cur => __g.PL[cur].human, cur);
  return humanA ? pA : pB;
}
let throwN = 0;
async function throwTurn(pA, pB) {
  const actor = await whichActs(pA, pB);
  // Aim at this character's own solved line (same table the CPU's aim comes from), not a blind
  // fixed stance/spot shift - a fixed shift is a real pocket shot for some characters and a sure
  // gutter for others depending on hook, which has nothing to do with what this test checks (that
  // both ends of an online match agree after every throw).
  const {charIdx, ballIdx} = await actor.evaluate(() => { const pl = __g.PL[__g.st.cur]; return {charIdx: pl.c, ballIdx: pl.bag[pl.b]}; });
  const [board, ang] = lineFor(charIdx, ballIdx);
  await actor.evaluate(({board, ang}) => Object.assign(__g.aimOf(__g.PL[__g.st.cur]), {board, ang}), {board, ang});
  // One power gauge: hold Space, let the simulated clock fill a few boxes, release to throw. The
  // hold length varies turn to turn so two matched characters never lock into a symmetric tie loop.
  await actor.keyboard.down('Space'); await T(actor, 14 + (throwN++ % 5) * 6); await actor.keyboard.up('Space');
  for (let i = 0; i < 500; i++) {
    const mA = await mode(pA), mB = await mode(pB);
    if (mA !== 'aim' && mA !== 'swing' && mB !== 'aim' && mB !== 'swing') break;
    await T(pA, 20); await T(pB, 20);
  }
  for (let i = 0; i < 2000; i++) {
    const mA = await mode(pA), mB = await mode(pB);
    if ((mA === 'aim' || mA === 'menu') && (mB === 'aim' || mB === 'menu')) {
      // Real network latency (vs. localhost) can land the two ends a tick or two apart even after
      // both report a stable mode; give any in-flight message a brief moment to land before comparing.
      await T(pA, 10); await T(pB, 10);
      await new Promise(r => setTimeout(r, 150));
      return mA === 'menu' || mB === 'menu' ? 'menu' : 'aim';
    }
    await T(pA, 30); await T(pB, 30);
  }
  throw new Error('throwTurn timed out');
}
async function stateOf(p) {
  return p.evaluate(() => ({rolls: __g.PL.map(q => q.rolls), oilHash: __g.PL.map(q => __g.hashOilOf(q))}));
}

// Exercise the real account forms and invite with no preloaded cookies.
{
  const {pA, pB, errors: loginErrors} = await openAccountMatch(b, base);
  await throwTurn(pA, pB);
  const before = await stateOf(pA);
  await pB.reload();
  await pB.waitForFunction(() => window.__g?.st.mode === 'aim', null, {timeout: 90000});
  check('account invite match resumes after reload', JSON.stringify(before) === JSON.stringify(await stateOf(pB)));
  let done = false, agrees = true, throws = 1;
  while (!done && throws < 200) {
    done = await throwTurn(pA, pB) === 'menu';
    throws++;
    if (JSON.stringify(await stateOf(pA)) !== JSON.stringify(await stateOf(pB))) agrees = false;
  }
  check('account forms and invite lead to a full 10-frame match with matching score and oil',
    done && agrees && await pA.evaluate(() => __g.ui.s === 'end' && __g.game.N === 10)
      && await pB.evaluate(() => __g.ui.s === 'end'), throws + ' throws');
  check('no page errors during account flows', loginErrors.length === 0);
  await pA.close(); await pB.close();
}

// -- 10 full matches, both ends agreeing on score + oil hash after every throw
let mismatches = 0, totalThrows = 0;
for (let m = 0; m < MATCHES; m++) {
  const {pA, pB} = await createMatch(5, m % 10, (m + 5) % 10);
  let guard = 0, done = false;
  while (!done && guard++ < 200) {
    const res = await throwTurn(pA, pB);
    totalThrows++;
    const sA = await stateOf(pA), sB = await stateOf(pB);
    if (JSON.stringify(sA) !== JSON.stringify(sB)) { mismatches++; console.log(`MISMATCH match ${m} throw ${guard}`, JSON.stringify(sA), JSON.stringify(sB)); }
    if (res === 'menu') done = true;
  }
  check(`match ${m + 1}/${MATCHES} completes`, done);
  await pA.close(); await pB.close();
}
check('zero score/oil mismatches across all matches', mismatches === 0, `${mismatches} mismatches over ${totalThrows} throws`);

// -- reconnect during own turn
{
  const {pA, pB} = await createMatch(10, 1, 6);
  const curHuman = await pA.evaluate(() => __g.PL[__g.st.cur].human);
  const page = curHuman ? pA : pB; // the page whose own turn it currently is
  const before = await stateOf(pA);
  await page.reload();
  await page.waitForFunction(() => window.__g, null, {timeout: 20000});
  let resumed = false;
  try { await page.waitForFunction(() => __g.st.mode === 'aim', null, {timeout: 20000}); resumed = true; } catch {}
  const after = await stateOf(pA);
  check('reconnect during own turn resumes', resumed && JSON.stringify(before) === JSON.stringify(after));
  if (resumed) { const r = await throwTurn(pA, pB); check('play continues after own-turn reconnect', r === 'aim' || r === 'menu'); }
  await pA.close(); await pB.close();
}

// -- reconnect during opponent's turn
{
  const {pA, pB} = await createMatch(10, 2, 7);
  let guard = 0;
  while ((await pA.evaluate(() => __g.st.cur)) === 0 && guard++ < 6) await throwTurn(pA, pB);
  const before = await stateOf(pA);
  await pA.reload();
  await pA.waitForFunction(() => window.__g, null, {timeout: 20000});
  let resumed = false;
  try { await pA.waitForFunction(() => __g.st.mode === 'aim', null, {timeout: 20000}); resumed = true; } catch {}
  const after = await stateOf(pA);
  check('reconnect during opponent turn resumes', resumed && JSON.stringify(before) === JSON.stringify(after));
  if (resumed) { const r = await throwTurn(pA, pB); check('play continues after opponent-turn reconnect', r === 'aim' || r === 'menu'); }
  await pA.close(); await pB.close();
}

// -- reconnect without a page reload, during own turn: the client's own backoff loop must redial,
// not a reload (ws.close() with a non-[1000,1008,1009] code simulates a real dropped connection).
{
  const {pA, pB} = await createMatch(10, 3, 8);
  const curHuman = await pA.evaluate(() => __g.PL[__g.st.cur].human);
  const page = curHuman ? pA : pB;
  const before = await stateOf(pA);
  await page.evaluate(() => __g.Net.close(4000, 'simulated drop'));
  let resumed = false;
  try { await page.waitForFunction(() => __g.st.mode === 'aim', null, {timeout: 15000}); resumed = true; } catch {}
  const after = await stateOf(pA);
  check('reconnect without reload during own turn resumes', resumed && JSON.stringify(before) === JSON.stringify(after));
  if (resumed) { const r = await throwTurn(pA, pB); check('play continues after own-turn no-reload reconnect', r === 'aim' || r === 'menu'); }
  await pA.close(); await pB.close();
}

// -- reconnect without a page reload, during opponent's turn
{
  const {pA, pB} = await createMatch(10, 4, 9);
  let guard = 0;
  while ((await pA.evaluate(() => __g.st.cur)) === 0 && guard++ < 6) await throwTurn(pA, pB);
  const before = await stateOf(pA);
  await pA.evaluate(() => __g.Net.close(4000, 'simulated drop'));
  let resumed = false;
  try { await pA.waitForFunction(() => __g.st.mode === 'aim', null, {timeout: 15000}); resumed = true; } catch {}
  const after = await stateOf(pA);
  check('reconnect without reload during opponent turn resumes', resumed && JSON.stringify(before) === JSON.stringify(after));
  if (resumed) { const r = await throwTurn(pA, pB); check('play continues after opponent-turn no-reload reconnect', r === 'aim' || r === 'menu'); }
  await pA.close(); await pB.close();
}

check('no console/page errors across all online scenarios', errors.length === 0, errors.slice(0, 5).join(' | '));

const fail = results.filter(r => !r.pass);
console.log(`\n${results.length - fail.length}/${results.length} passed`);
process.exitCode = fail.length ? 1 : 0;
} finally {
  await b?.close();
  await server.close();
}
