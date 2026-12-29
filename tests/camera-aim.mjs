// node tests/camera-aim.mjs
// docs/plan/UI.md#cameras, accept line 9: at 1280x720/1366x768/1440x900, for all ten players and
// stance 2/20/37: the aim line and spot stay unobstructed once glided to the lane view, the player
// covers 10-25% of frame width at turn start with head margin and side placement, and ball is visible at release.
import {chromium} from 'playwright-core';
import fs from 'fs';

const base = process.env.URL || 'http://localhost:5173';
const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const SIZES = [[1280, 720], [1366, 768], [1440, 900]];
const STANCES = [2, 20, 37];
const PLAYERS = ['tom', 'james', 'victor', 'emma', 'grace', 'otto', 'ryan', 'chloe', 'max', 'tyler'];

const results = [];
function check(name, cond, detail = '') { results.push({name, pass: !!cond, detail}); console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (detail ? ` (${detail})` : '')); }

const b = await chromium.launch({executablePath: chrome, args: process.platform === 'linux' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] : ['--ignore-gpu-blocklist']});
const errors = [];

for (const [w, h] of SIZES) {
  const p = await b.newPage({viewport: {width: w, height: h}});
  p.on('pageerror', e => errors.push(`pageerror ${w}x${h}: ${e.message}`));
  p.on('console', m => { if (m.type() === 'error') errors.push(`console ${w}x${h}: ${m.text()}`); });
  await p.goto(base + '/#test');
  await p.waitForFunction(() => window.__g, null, {timeout: 60000});
  for (let i = 0; i < 10; i++) {
    await p.evaluate(i => { Object.assign(__g.game, {kind: 'cpu', N: 5, lv: 1}); __g.pick[0] = i; __g.pick[1] = (i + 1) % 10; __g.start(); }, i);
    await p.waitForFunction(() => __g.st.mode === 'aim', null, {timeout: 60000});
    for (const stance of STANCES) {
      // turn start: approved coverage, head margin, side placement and camera distance
      const r1 = await p.evaluate(stance => {
        const g = __g, pl = g.PL[g.st.cur]; Object.assign(g.aimOf(pl), {board: stance, ang: 0});
        for (let n = 0; n < 60; n++) g.tick(1 / 60); // settle at turnStartView (aimGlided still false)
        const box = new g.T.Box3().setFromObject(pl.m.G);
        const corners = [box.min.x, box.max.x].flatMap(x => [box.min.y, box.max.y].flatMap(y => [box.min.z, box.max.z].map(z => new g.T.Vector3(x, y, z).project(g.cam))));
        const xs = [box.min.x, box.max.x].flatMap(x => [box.min.z, box.max.z].map(z => new g.T.Vector3(x, (box.min.y + box.max.y) / 2, z).project(g.cam).x));
        const ys = corners.map(v => v.y);
        const widthFrac = (Math.max(...xs) - Math.min(...xs)) / 2;
        const centerX = (Math.max(...xs) + Math.min(...xs)) / 2;
        const headMargin = (1 - Math.max(...ys)) / 2;
        return {widthFrac, centerX, headMargin, cameraDistance: g.cam.position.z, hand: pl.m.R.c.hand, aimGlided: g.st.aimGlided};
      }, stance);
      check(`${PLAYERS[i]} stance ${stance} at ${w}x${h}: turn-start width 10-25%`, r1.widthFrac >= .10 && r1.widthFrac <= .25, `${(r1.widthFrac * 100).toFixed(1)}%`);
      check(`${PLAYERS[i]} stance ${stance} at ${w}x${h}: head margin >=3%`, r1.headMargin >= .03, `${(r1.headMargin * 100).toFixed(1)}%`);
      check(`${PLAYERS[i]} stance ${stance} at ${w}x${h}: throwing-side outer third`, r1.centerX * r1.hand >= 1/3, `x=${r1.centerX.toFixed(2)}`);
      check(`${PLAYERS[i]} stance ${stance} at ${w}x${h}: camera within 9m`, r1.cameraDistance <= 9, `${r1.cameraDistance.toFixed(2)}m`);

      // glide to lane view, then the player must not be in frame at all (0% - the view is lane-centred)
      const r2 = await p.evaluate(() => {
        const g = __g; g.st.aimGlided = true;
        for (let n = 0; n < 90; n++) g.tick(1 / 60);
        const pl = g.PL[g.st.cur], box = new g.T.Box3().setFromObject(pl.m.G);
        const corners = [[box.min.x, box.min.y, box.min.z], [box.max.x, box.max.y, box.max.z]].map(a => new g.T.Vector3(...a).project(g.cam));
        const inFrame = corners.some(c => c.z > -1 && c.z < 1 && c.x > -1.05 && c.x < 1.05 && c.y > -1.05 && c.y < 1.05);
        return {inFrame};
      });
      check(`${PLAYERS[i]} stance ${stance} at ${w}x${h}: lane view keeps the player out of frame`, !r2.inFrame);

      // reset for the next stance
      await p.evaluate(() => { __g.st.aimGlided = false; });
    }
    // throw view: ball visible at release (just before launch, late in the backswing)
    const r3 = await p.evaluate(() => {
      const g = __g; Object.assign(g.aimOf(g.PL[g.st.cur]), {board: 20, ang: 0});
      g.st.mode = 'aim'; for (let n = 0; n < 30; n++) g.tick(1 / 60);
      g.st.mode = 'swing'; g.st.t = 0; const T0 = (g.PL[g.st.cur].m.P.bones ? 1 : 1);
      const swingLen = 60; for (let n = 0; n < swingLen - 2; n++) g.tick(1 / 60);
      const ball = g.A.ball.position.clone().project(g.cam);
      return {inFrame: ball.z > -1 && ball.z < 1 && Math.abs(ball.x) < 1.05 && Math.abs(ball.y) < 1.05, mode: g.st.mode};
    });
    check(`${PLAYERS[i]} at ${w}x${h}: ball visible late in the backswing`, r3.inFrame, `mode=${r3.mode}`);
  }
  await p.close();
}
check('no console/page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
await b.close();
const fail = results.filter(r => !r.pass);
console.log(`\n${results.length - fail.length}/${results.length} passed`);
process.exit(fail.length ? 1 : 0);
