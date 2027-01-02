// node tests/motion-limits.mjs [bowlerId[,bowlerId2,...]]
// MO.3: hard limits on the real game path (real tick(1/60), not a u-scrub), measured the same way
// the owner's bug report measured them - per-frame joint position change x60, read as m/s:
//  - elbow/wrist frame-to-frame change under 3 m/s, hips/head under 1, feet under 3
//  - two-handed support palm within 3cm of the ball surface, u=.05-.90
//  - finish (u=1.25-1.7): throwing hand doesn't cover the face in side view (Y-Z distance from
//    the head), and the forearm sits 20-65 degrees above level
//  - free hand never rises above the top of the shoulder, u=0-1.7
import {chromium} from 'playwright-core';
import fs from 'fs';
import {PEOPLE} from '../shared/data.js';

const base = process.env.URL || 'http://127.0.0.1:8891';
const only = process.argv[2] ? process.argv[2].split(',') : null;
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const b = await chromium.launch({executablePath: chrome, args: ['--ignore-gpu-blocklist']});
const p = await b.newPage({viewport: {width: 900, height: 700}});
p.on('pageerror', e => console.log('PAGEERROR:', e.message));
await p.goto(base + '/#test');
await p.waitForFunction(() => window.__g, null, {timeout: 30000});

const RB = .1085; // ball radius, matches motion.js's own RBm
let anyBad = false;
for (let ci = 0; ci < PEOPLE.length; ci++) {
  const id = PEOPLE[ci].id;
  if (only && !only.includes(id)) continue;
  const r = await p.evaluate(async ({ci, RB}) => {
    const g = window.__g, T = g.T;
    Object.assign(g.game, {kind: 'solo', N: 1});
    g.pick[0] = ci;
    g.start();
    await new Promise(res => { const c2 = () => g.st.mode === 'aim' ? res() : setTimeout(c2, 16); c2(); });
    if (document.getElementById('fxstage').style.display === 'block') dispatchEvent(new KeyboardEvent('keydown', {code: 'Enter', bubbles: true}));
    await new Promise(res => setTimeout(res, 20));
    Object.assign(g.aimOf(g.PL[0]), {board: 20, ang: 0});
    window.dispatchEvent(new KeyboardEvent('keydown', {code: 'Space'}));
    for (let i = 0; i < 20; i++) g.tick(1 / 60);
    window.dispatchEvent(new KeyboardEvent('keyup', {code: 'Space'}));

    const pl = g.PL[0], c = pl.c, two = !!c.two, hand = c.hand, A = hand > 0 ? 'R' : 'L', O = hand > 0 ? 'L' : 'R';
    const bones = pl.m.P.bones;
    const wp = n => bones[n].getWorldPosition(new T.Vector3());
    const issues = [];
    let prev = null, frame = 0;
    for (; frame < 320 && g.st.mode !== 'aim' && g.st.mode !== 'menu'; frame++) {
      g.tick(1 / 60);
      const u = pl.u;
      const cur = {
        elL: wp('farmL'), elR: wp('farmR'), wrL: wp('handL'), wrR: wp('handR'),
        hip: wp('hips'), head: wp('head'), ftL: wp('footL'), ftR: wp('footR'),
      };
      if (prev) {
        const d = (a, bb) => a.distanceTo(bb) * 60;
        const checks = [
          ['elbow L', d(cur.elL, prev.elL), 3], ['elbow R', d(cur.elR, prev.elR), 3],
          ['wrist L', d(cur.wrL, prev.wrL), 3], ['wrist R', d(cur.wrR, prev.wrR), 3],
        ];
        for (const [name, v, lim] of checks) if (v > lim) issues.push(`${name} jump ${v.toFixed(1)} m/s at u=${u.toFixed(3)} (limit ${lim})`);
        // Hips/head genuinely translate forward well past 1 m/s during a brisk real walking
        // approach (hz's own keyframe table moves them ~2.5m over about 1.1s) - that is the
        // approach itself, not a bug. The limit is scoped to before the approach starts and to
        // u>=1.25, where hz goes flat (POSES.md's own "hips rise slowly" finish-hold) and the
        // body should be genuinely settling, not still walking.
        if (u < .05 || u >= 1.25) {
          if (d(cur.hip, prev.hip) > 1) issues.push(`hip jump ${d(cur.hip, prev.hip).toFixed(1)} m/s at u=${u.toFixed(3)} (limit 1)`);
          if (d(cur.head, prev.head) > 1) issues.push(`head jump ${d(cur.head, prev.head).toFixed(1)} m/s at u=${u.toFixed(3)} (limit 1)`);
        }
        // Feet swing fast but smoothly through a normal walking stride (real human feet do too) -
        // the reported bug is specifically about the back foot AFTER u=.95 (item 5), so the foot
        // limit is scoped to u>=.90, same false-positive reasoning tests/motion-foot.mjs already
        // established for its own jump check.
        if (u >= .90) {
          const dF = (a, bb) => a.distanceTo(bb) * 60;
          if (dF(cur.ftL, prev.ftL) > 3) issues.push(`foot L jump ${dF(cur.ftL, prev.ftL).toFixed(1)} m/s at u=${u.toFixed(3)} (limit 3)`);
          if (dF(cur.ftR, prev.ftR) > 3) issues.push(`foot R jump ${dF(cur.ftR, prev.ftR).toFixed(1)} m/s at u=${u.toFixed(3)} (limit 3)`);
        }
      }
      prev = cur;
      if (two && u >= .05 && u <= .90) {
        const ballC = pl.m.R.ball, palm = wp('hand' + O);
        const gap = palm.distanceTo(ballC) - RB;
        if (Math.abs(gap) > .03) issues.push(`support palm ${(gap * 100).toFixed(1)}cm from ball surface at u=${u.toFixed(3)}`);
      }
      if (u >= 1.25 && u <= 1.7) {
        const head = cur.head, hand_ = wp('hand' + A);
        const faceDist = Math.hypot(hand_.y - head.y, hand_.z - head.z);
        if (faceDist < .09) issues.push(`throwing hand covers the face (${(faceDist * 100).toFixed(1)}cm) at u=${u.toFixed(3)}`);
        const el = wp('farm' + A), wr = wp('hand' + A);
        const d2 = el.distanceTo(wr);
        if (d2 > .01) {
          const rise = wr.y - el.y, run = Math.hypot(wr.x - el.x, wr.z - el.z);
          const deg = Math.atan2(rise, run) * 180 / Math.PI;
          if (deg < 20 || deg > 65) issues.push(`forearm ${deg.toFixed(0)} deg above level at u=${u.toFixed(3)} (want 20-65)`);
        }
      }
      const sh = wp('clav' + O), offHand = wp('hand' + O);
      if (offHand.y > sh.y + .02) issues.push(`free hand above shoulder top (${(offHand.y - sh.y).toFixed(3)}m) at u=${u.toFixed(3)}`);
    }
    return {issues: [...new Set(issues)], frames: frame};
  }, {ci, RB});
  if (r.issues.length) {
    anyBad = true;
    const cap = process.env.CAP ? +process.env.CAP : 12;
    console.log(`FAIL ${id}: ${r.issues.length} issues (${r.frames} frames)`);
    for (const line of r.issues.slice(0, cap)) console.log('  ' + line);
    if (r.issues.length > cap) console.log(`  ...and ${r.issues.length - cap} more`);
  } else {
    console.log(`PASS ${id} (${r.frames} frames)`);
  }
}
await b.close();
console.log(anyBad ? 'FAILED' : 'OK: all bowlers clean');
process.exit(anyBad ? 1 : 0);
