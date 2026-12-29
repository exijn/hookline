// node tests/camera-aim.mjs
// UI.14 (docs/plan/UI.md#aim) accept: one fixed camera spot per hand, both feet and the foul line
// visible in the stance view at both board limits (3 and 37) for a right- and a left-handed bowler;
// Shift held zooms toward the aim spot; the right arrow moves the bowler and the dot right on screen
// for both hands; the ball crosses the foul line at the dot and rolls over the ring.
import {chromium} from 'playwright-core';
import fs from 'fs';
import {BOARD, FT} from '../shared/physics.js';

const base = process.env.URL || 'http://localhost:5173';
const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const SIZES = [[1440, 810], [1920, 1080]];
const BOWLERS = [[1, '제임스 (오른손)'], [2, '빅터 (왼손)']];
const ARW = 15 * FT;

const results = [];
function check(name, cond, detail = '') { results.push({name, pass: !!cond, detail}); console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (detail ? ` (${detail})` : '')); }
const inFrame = (pt, w, h) => !pt.behind && pt.x >= 0 && pt.x <= w && pt.y >= 0 && pt.y <= h;

const b = await chromium.launch({executablePath: chrome, args: process.platform === 'linux' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] : ['--ignore-gpu-blocklist']});
const errors = [];

for (const [w, h] of SIZES) {
  const p = await b.newPage({viewport: {width: w, height: h}});
  p.on('pageerror', e => errors.push(`pageerror ${w}x${h}: ${e.message}`));
  p.on('console', m => { if (m.type() === 'error') errors.push(`console ${w}x${h}: ${m.text()}`); });
  await p.goto(base + '/#test');
  await p.waitForFunction(() => window.__g, null, {timeout: 60000});

  for (const [charIdx, label] of BOWLERS) {
    await p.evaluate(charIdx => { Object.assign(__g.game, {kind: 'solo', N: 5, lv: 1}); __g.pick[0] = charIdx; __g.start(); }, charIdx);
    // st.mode may already be 'aim' from the previous bowler while start() is still swapping PL in.
    await p.waitForFunction(charIdx => __g.st.mode === 'aim' && __g.PL[0]?.c === charIdx, charIdx, {timeout: 60000});

    for (const board of [3, 37]) {
      const r = await p.evaluate(({board, BOARD, ARW}) => {
        const g = __g, pl = g.PL[g.st.cur], h = g.hand(pl);
        Object.assign(g.aimOf(pl), {board, ang: 0});
        for (let n = 0; n < 40; n++) g.tick(1 / 60);
        const box = new g.T.Box3().setFromObject(pl.m.G);
        const feetY = pl.m.G.position.y;
        const footPts = [box.min.x, box.max.x].flatMap(x => [box.min.z, box.max.z].map(z => g.project(x, feetY, z)));
        const dot = g.project(h * (20 - board) * BOARD, .05, 0);
        const ring = g.project(h * (20 - board) * BOARD, .05, -ARW);
        const standZ = pl.m.R.rel.z + .06;
        const tri = g.project(pl.standX, .01, standZ);
        return {footPts, dot, ring, tri};
      }, {board, BOARD, ARW});
      check(`${label} stance ${board} at ${w}x${h}: both feet in frame`, r.footPts.every(pt => inFrame(pt, w, h)));
      check(`${label} stance ${board} at ${w}x${h}: foul-line dot in frame`, inFrame(r.dot, w, h), `${r.dot.x.toFixed(0)},${r.dot.y.toFixed(0)}`);
      check(`${label} stance ${board} at ${w}x${h}: aim-spot ring in frame`, inFrame(r.ring, w, h), `${r.ring.x.toFixed(0)},${r.ring.y.toFixed(0)}`);
      check(`${label} stance ${board} at ${w}x${h}: foot-guide triangle in frame`, inFrame(r.tri, w, h), `${r.tri.x.toFixed(0)},${r.tri.y.toFixed(0)}`);
    }

    // Right arrow moves the bowler and the dot right on screen, for both hands.
    const move = await p.evaluate(({BOARD}) => {
      const g = __g, pl = g.PL[g.st.cur], h = g.hand(pl);
      Object.assign(g.aimOf(pl), {board: 20, ang: 0});
      for (let n = 0; n < 30; n++) g.tick(1 / 60);
      const before = g.project(h * (20 - g.aimOf(pl).board) * BOARD, .05, 0).x;
      g.aimOf(pl).board -= .5 * h; // the same delta a real ArrowRight applies (move(1,false))
      for (let n = 0; n < 30; n++) g.tick(1 / 60);
      const after = g.project(h * (20 - g.aimOf(pl).board) * BOARD, .05, 0).x;
      return {before, after};
    }, {BOARD});
    check(`${label} at ${w}x${h}: right arrow moves the dot right on screen`, move.after > move.before, `${move.before.toFixed(1)} -> ${move.after.toFixed(1)}`);

    // Shift held zooms toward the aim-spot view (narrower fov).
    const zoom = await p.evaluate(() => {
      const g = __g, fov0 = g.cam.fov;
      g.st.shiftHeld = true;
      for (let n = 0; n < 30; n++) g.tick(1 / 60);
      return {fov0, fov1: g.cam.fov};
    });
    check(`${label} at ${w}x${h}: Shift zooms in (narrower fov)`, zoom.fov1 < zoom.fov0 - 5, `${zoom.fov0.toFixed(1)} -> ${zoom.fov1.toFixed(1)}`);
    await p.evaluate(() => { __g.st.shiftHeld = false; });
  }
  await p.close();
}

// -- a straight aim: the ball crosses the foul line at the dot (x=0), and is still near the centre
// line at the aim spot (15ft) - i.e. it rolls over the ring, not past it.
{
  const p = await b.newPage({viewport: {width: 1440, height: 810}});
  p.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await p.goto(base + '/#test');
  await p.waitForFunction(() => window.__g);
  await p.evaluate(() => { Object.assign(__g.game, {kind: 'solo', N: 5, lv: 1}); __g.pick[0] = 1; __g.start(); });
  await p.waitForFunction(() => __g.st.mode === 'aim', null, {timeout: 20000});
  const r = await p.evaluate(({ARW}) => {
    const g = __g, pl = g.PL[0];
    Object.assign(g.aimOf(pl), {board: 20, ang: 0});
    g.st.power = 4; g.st.mode = 'swing'; g.st.t = 0;
    for (let n = 0; n < 200 && g.st.mode === 'swing'; n++) g.tick(1 / 60);
    const dotX = g.A.ball.position.x;
    let ringX = null;
    for (let n = 0; n < 600 && g.st.mode === 'roll'; n++) {
      g.tick(1 / 60);
      if (ringX == null && g.st.lane && g.st.lane.d >= ARW) ringX = g.A.ball.position.x;
    }
    return {dotX, ringX};
  }, {ARW});
  check('straight aim: ball crosses the foul line near x=0 (board 20)', Math.abs(r.dotX) < .15, `${r.dotX?.toFixed(3)}`);
  check('straight aim: ball is still near x=0 at the aim spot (15ft)', r.ringX != null && Math.abs(r.ringX) < .2, `${r.ringX?.toFixed(3)}`);
  await p.close();
}

check('no console/page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
await b.close();
const fail = results.filter(r => !r.pass);
console.log(`\n${results.length - fail.length}/${results.length} passed`);
process.exit(fail.length ? 1 : 0);
