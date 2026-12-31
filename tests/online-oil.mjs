// One online match and one reload: compare both clients with the server after every throw.
import {chromium} from 'playwright-core';
import fs from 'node:fs';
import {fixture, signup} from './account-fixture.mjs';
import {lineFor} from '../shared/rules.js';
import {PATTERNS} from '../shared/oil.js';

const server = await fixture();
const chrome = process.env.CHROME || ['/usr/bin/google-chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
let browser;
try {
  const base = await server.start();
  const accounts = [await signup(base), await signup(base)];
  browser = await chromium.launch({executablePath: chrome, args: process.platform === 'linux' ? ['--no-sandbox', '--use-angle=swiftshader'] : []});
  async function page(path, player) {
    const p = await browser.newPage({viewport: {width: 1000, height: 700}});
    const value = accounts[player].cookie.slice('hookline_session='.length);
    await p.context().addCookies([{name: 'hookline_session', value, url: base, httpOnly: true, sameSite: 'Lax'}]);
    await p.goto(base + path + '#test');
    await p.waitForFunction(() => window.__g, null, {timeout: 60000});
    return p;
  }
  const a = await page('/', 0);
  await a.evaluate(() => __g.enterOnline(5));
  await a.waitForFunction(() => __g.onl.status === 'created-waiting' && __g.onl.code);
  const code = await a.evaluate(() => __g.onl.code);
  const b = await page('/r/' + code, 1);
  await a.waitForFunction(() => __g.ui.s === 'char');
  await b.waitForFunction(() => __g.ui.s === 'char');
  for (const [p, char] of [[a, 1], [b, 6]]) {
    await p.evaluate(c => { __g.ui.i = c; __g.enter(); }, char);
    // UI.28: the bag starts empty - pick two balls before the second enter() can leave it.
    await p.evaluate(() => { __g.ui.sel = [0, 1]; __g.enter(); });
  }
  await a.waitForFunction(() => __g.st.mode === 'aim');
  await b.waitForFunction(() => __g.st.mode === 'aim');
  const chosen = await a.evaluate(() => __g.game.patternKey);
  const pattern = PATTERNS.find(p => p.key === chosen);
  if (!pattern) throw new Error('match has no published pattern');
  // UI.28: the oil notice can now also auto-close the instant the turn clock starts counting, so
  // it may already be gone by the time we get here - only check its content while it's still up.
  for (const p of [a, b]) {
    const visible = await p.evaluate(() => document.getElementById('fxstage').style.display === 'block');
    if (!visible) continue;
    const notice = await p.locator('#fxstage').textContent();
    if (!notice?.includes(pattern.label) || !notice.includes(`${pattern.lengthFt}피트`))
      throw new Error('pattern name and length are missing before the first throw');
  }
  // UI.28: the oil notice has no timer online either (the server's turn clock closes it on its
  // own once it starts counting) - close it here by hand (Enter) so the throw loop below isn't
  // racing that network event.
  for (const p of [a, b]) await p.keyboard.press('Enter');
  const state = p => p.evaluate(() => ({pattern: __g.game.patternKey,
    rolls: __g.PL.map(q => q.rolls), oil: __g.PL.map(q => __g.hashOilOf(q))}));
  const tick = (p, n) => p.evaluate(n => { for (let i = 0; i < n; i++) __g.tick(1 / 60); }, n);
  let done = false, reloaded = false, throws = 0;
  const boxes = [0, 4, 8], seen = new Set();
  while (!done && throws < 100) {
    const before = await state(a);
    const by = await a.evaluate(() => __g.st.cur);
    const actor = by === 0 ? a : b;
    const {charIdx, ballIdx} = await actor.evaluate(() => { const q = __g.PL[__g.st.cur]; return {charIdx: q.c, ballIdx: q.bag[q.b]}; });
    const [board, ang] = lineFor(charIdx, ballIdx);
    await actor.evaluate(aim => Object.assign(__g.aimOf(__g.PL[__g.st.cur]), aim), {board, ang});
    await a.evaluate(() => { __g.onl.lastResult = null; });
    await b.evaluate(() => { __g.onl.lastResult = null; });
    const box = boxes[throws % boxes.length];
    await actor.keyboard.down('Space'); await tick(actor, [4, 37, 75][throws % boxes.length]); await actor.keyboard.up('Space');
    seen.add(box);
    for (let i = 0; i < 2000; i++) {
      const [ma, mb] = await Promise.all([a.evaluate(() => __g.st.mode), b.evaluate(() => __g.st.mode)]);
      const recorded = await a.evaluate(({by, count}) => __g.PL[by].rolls.length > count, {by, count: before.rolls[by].length});
      if (recorded && (ma === 'aim' || ma === 'menu') && (mb === 'aim' || mb === 'menu') &&
          await a.evaluate(by => __g.onl.lastResult?.by === by, by)) {
        await tick(a, 10); await tick(b, 10);
        await new Promise(r => setTimeout(r, 150));
        done = ma === 'menu' || mb === 'menu';
        break;
      }
      await tick(a, 25); await tick(b, 25);
      if (i === 1999) throw new Error('throw animation timed out');
    }
    throws++;
    const sa = await state(a), sb = await state(b);
    if (JSON.stringify(sa) !== JSON.stringify(sb)) throw new Error(`client oil/score mismatch after throw ${throws}`);
    const result = await a.evaluate(() => __g.onl.lastResult);
    if (JSON.stringify(sa.rolls) !== JSON.stringify(result.rolls) || sa.rolls[by].at(-1) !== result.down)
      throw new Error(`server/client score mismatch at box ${box} after throw ${throws}: client=${JSON.stringify(sa.rolls)}, server=${JSON.stringify(result.rolls)}, down=${result.down}`);
    if (sa.oil[1 - by] !== before.oil[1 - by]) throw new Error(`opponent oil changed after throw ${throws}`);
    const serverHash = await a.evaluate(() => __g.onl.lastResult?.oilHash);
    if (sa.oil[by] !== serverHash) throw new Error(`server oil mismatch after throw ${throws}: by=${by}, client=${sa.oil[by]}, server=${serverHash}, pattern=${sa.pattern}, rolls=${JSON.stringify(sa.rolls)}`);
    if (throws === 3) {
      await b.reload();
      await b.waitForFunction(() => window.__g?.st.mode === 'aim', null, {timeout: 20000});
      if (JSON.stringify(sa) !== JSON.stringify(await state(b))) throw new Error('reload lost pattern, score, or lane oil');
      reloaded = true;
    }
  }
  if (!done || !reloaded || seen.size !== 3) throw new Error(`match incomplete: ${throws} throws, reload ${reloaded}, boxes ${[...seen]}`);
  console.log(`PASS: one 5-frame online match with boxes 0/4/8, ${throws} equal server/client scores and oil hashes, one reload`);
} finally {
  await browser?.close();
  await server.close();
}
