// node tests/camera-clearance.mjs
// Bug found live: about 0.6s after release the roll/deck camera swept close enough to clip through
// the bowler (within 6cm of a forearm). Fixed by hiding the thrower during roll/deck (client/src/
// game.js#person3d). This proves it stays fixed for all ten bowlers (both hands) across the whole
// throw: from the first step of the approach until the pins are cleared, the camera is at least
// 0.8m from every sampled bone whenever the bowler is actually visible.
import {chromium} from 'playwright-core';
import fs from 'fs';

const base = process.env.URL || 'http://localhost:5173';
const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const PLAYERS = ['톰', '제임스', '빅터', '에마', '그레이스', '오토', '라이언', '클로이', '맥스', '타일러'];
const MIN_DIST = 0.8;
// A representative set of bones likely to sweep near the camera path (not literally every bone).
const BONES = ['hips', 'chest', 'head', 'uarmR', 'uarmL', 'farmR', 'farmL', 'handR', 'handL', 'f3R', 'f3L', 'thighR', 'thighL', 'footR', 'footL'];

const results = [];
function check(name, cond, detail = '') { results.push({name, pass: !!cond, detail}); console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (detail ? ` (${detail})` : '')); }

const b = await chromium.launch({executablePath: chrome, args: process.platform === 'linux' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] : ['--ignore-gpu-blocklist']});
const errors = [];
const p = await b.newPage({viewport: {width: 1280, height: 720}});
p.on('pageerror', e => errors.push('pageerror: ' + e.message));
p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await p.goto(base + '/#test');
await p.waitForFunction(() => window.__g, null, {timeout: 60000});

for (let i = 0; i < 10; i++) {
  const r = await p.evaluate(async ({i, BONES, MIN_DIST}) => {
    const g = __g;
    Object.assign(g.game, {kind: 'solo', N: 5, lv: 1});
    g.pick[0] = i; g.start();
    await new Promise(res => { const h = setInterval(() => { if (g.st.mode === 'aim') { clearInterval(h); res(); } }, 10); });
    const dt = 1 / 60;
    let minDist = Infinity, worstBone = null, worstMode = null, samples = 0;
    // Start the throw directly (same effect as releasing the gauge) - the per-frame camera update
    // inside tick() itself (throwView(p, p.u)) takes it from there, same as real play.
    g.st.power = 4; g.st.mode = 'swing'; g.st.t = 0;
    for (let n = 0; n < 2000; n++) {
      g.tick(dt);
      const cur = g.PL[g.st.cur], m = cur.m;
      if (m.G.visible && (g.st.mode === 'swing' || g.st.mode === 'roll' || g.st.mode === 'deck')) {
        m.G.updateMatrixWorld(true);
        for (const bone of BONES) {
          const bn = m.P.bones[bone]; if (!bn) continue;
          const wp = new g.T.Vector3(); bn.getWorldPosition(wp);
          const d = g.cam.position.distanceTo(wp);
          samples++;
          if (d < minDist) { minDist = d; worstBone = bone; worstMode = g.st.mode; }
        }
      }
      if (g.st.mode === 'aim' && n > 10) break; // back to aim: the whole throw finished
    }
    return {minDist, worstBone, worstMode, samples};
  }, {i, BONES, MIN_DIST});
  check(`${PLAYERS[i]}: camera stays >=${MIN_DIST}m from every visible bone (or he's hidden)`, r.minDist >= MIN_DIST || r.samples === 0, `closest ${r.minDist === Infinity ? 'n/a' : r.minDist.toFixed(2) + 'm'} at ${r.worstBone} during ${r.worstMode}, ${r.samples} samples`);
}

check('no console/page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
await b.close();
const fail = results.filter(r => !r.pass);
console.log(`\n${results.length - fail.length}/${results.length} passed`);
process.exit(fail.length ? 1 : 0);
