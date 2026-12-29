// node scripts/motion-check.mjs
// S4.1: samples each of the 10 players' approach at 1/120s (finer than 120fps) and reports, in one
// table: last-finger-to-ball gap at release, planted-foot total travel, ball-to-hand gap at
// release, and the closest the ball/hand ever comes to the throwing-side thigh (a proxy for
// "passes through the body"). Against a running dev/preview server. Env: URL, CHROME.
import {chromium} from 'playwright-core';
import fs from 'fs';

const base = process.env.URL || 'http://localhost:5173';
const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const PLAYERS = ['톰', '제임스', '빅터', '에마', '그레이스', '오토', '라이언', '클로이', '맥스', '타일러'];

const b = await chromium.launch({executablePath: chrome, args: process.platform === 'linux' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] : ['--ignore-gpu-blocklist']});
const p = await b.newPage({viewport: {width: 1280, height: 720}});
p.on('pageerror', e => console.log('PAGE ERROR', e.message));
await p.goto(base + '/#test');
await p.waitForFunction(() => window.__g, null, {timeout: 60000});

const rows = [];
for (let i = 0; i < 10; i++) {
  const r = await p.evaluate(async i => {
    const g = __g;
    Object.assign(g.game, {kind: 'cpu', N: 5, lv: 1});
    g.pick[0] = i; g.pick[1] = (i + 1) % 10;
    g.start();
    await new Promise(res => { const h = setInterval(() => { if (g.st.mode === 'aim') { clearInterval(h); res(); } }, 10); });
    const {P, R} = await g.model[i];
    const hand = R.c.hand > 0 ? 'R' : 'L';
    const A = hand, O = hand === 'R' ? 'L' : 'R';
    const upd = () => P.root.updateMatrixWorld(true);
    const wp = name => { const v = new g.T.Vector3(); P.bones[name].getWorldPosition(v); return v; };

    g.st.mode = 'swing'; g.st.t = 0;
    const dt = 1 / 120;
    let minBallThigh = Infinity, releaseGap = null, maxHeldHoleGap = 0, maxHeldSurfaceGap = 0, heldSamples = 0;
    // "Planted foot" travel is only meaningful during the delivery/slide stride at the end of the
    // approach (the slide-foot easing in pose() ramps from u=.84 to u=1.05 and holds through 1.6) -
    // the early walking steps obviously move both feet a lot and are not what REALISM.md means.
    const footPos = {L: [], R: []};
    let steps = 0;
    while (g.st.mode === 'swing' && steps++ < 4000) {
      g.tick(dt); upd();
      const ball = g.A.ball.position;
      const f3 = wp('f3' + A), thighA = wp('thigh' + A), u = g.PL[g.st.cur].u;
      if (u >= .84) { footPos.L.push(wp('foot' + 'L')); footPos.R.push(wp('foot' + 'R')); }
      minBallThigh = Math.min(minBallThigh, ball.distanceTo(thighA));
      if (u < 1.02) {
        const hole = new g.T.Vector3(0, .955, .27).normalize().multiplyScalar(.1085).applyQuaternion(g.A.ball.quaternion).add(ball);
        maxHeldHoleGap = Math.max(maxHeldHoleGap, f3.distanceTo(hole));
        maxHeldSurfaceGap = Math.max(maxHeldSurfaceGap, Math.abs(f3.distanceTo(ball) - .1085));
        heldSamples++;
      }
      // capture the release-moment gap: the last tick where mode is still 'swing', right before launch() fires
      releaseGap = {finger: f3.distanceTo(ball), hand: wp('hand' + A).distanceTo(ball)};
    }
    const travel = arr => { let d = 0; for (let k = 1; k < arr.length; k++) d += arr[k - 1].distanceTo(arr[k]); return d; };
    const travelL = travel(footPos.L), travelR = travel(footPos.R);
    return {
      name: g.PL[0].name, hand: A,
      fingerBallGap: releaseGap ? releaseGap.finger : null,
      maxHeldSurfaceGap, maxHeldHoleGap, heldSamples,
      handBallGap: releaseGap ? releaseGap.hand : null,
      plantedTravel: Math.min(travelL, travelR), slideTravel: Math.max(travelL, travelR),
      minBallThigh,
      samples: steps
    };
  }, i);
  rows.push(r);
  console.log(`${PLAYERS[i]} (${r.hand}): finger-ball ${(r.fingerBallGap * 100).toFixed(1)}cm, max held surface gap ${(r.maxHeldSurfaceGap * 100).toFixed(2)}cm, max held hole gap ${(r.maxHeldHoleGap * 100).toFixed(2)}cm, hand-ball ${(r.handBallGap * 100).toFixed(1)}cm, planted-foot travel ${(r.plantedTravel * 100).toFixed(1)}cm, slide-foot travel ${(r.slideTravel * 100).toFixed(1)}cm, min ball-thigh gap ${(r.minBallThigh * 100).toFixed(1)}cm (${r.samples} samples)`);
}
console.log('\n| Player | Finger-ball (cm) | Max held surface gap (cm) | Max held hole gap (cm) | Hand-ball (cm) | Planted foot travel (cm) | Slide foot travel (cm) | Min ball-thigh gap (cm) |');
console.log('| --- | --- | --- | --- | --- | --- |');
for (let i = 0; i < 10; i++) { const r = rows[i]; console.log(`| ${PLAYERS[i]} | ${(r.fingerBallGap * 100).toFixed(1)} | ${(r.maxHeldSurfaceGap * 100).toFixed(2)} | ${(r.maxHeldHoleGap * 100).toFixed(2)} | ${(r.handBallGap * 100).toFixed(1)} | ${(r.plantedTravel * 100).toFixed(1)} | ${(r.slideTravel * 100).toFixed(1)} | ${(r.minBallThigh * 100).toFixed(1)} |`); }
await b.close();
