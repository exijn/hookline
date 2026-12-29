// node scripts/motion-check.mjs [output directory] [before|after]
// Samples the game pose at 120 Hz. Collision distances approximate the mesh with skeleton capsules.
import {chromium} from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const base = process.env.URL || 'http://localhost:5173';
const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const argv = process.argv.slice(2);
const verify = argv.includes('--check');
const [out, label = 'after'] = argv.filter(arg => arg !== '--check');
const ids = ['tom', 'james', 'victor', 'emma', 'grace', 'otto', 'ryan', 'chloe', 'max', 'tyler'];
if (out) fs.mkdirSync(out, {recursive: true});

const browser = await chromium.launch({executablePath: chrome, args: process.platform === 'linux' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] : ['--ignore-gpu-blocklist']});
try {
  const page = await browser.newPage({viewport: {width: 960, height: 540}});
  await page.goto(base + '/#test');
  await page.waitForFunction(() => window.__g, null, {timeout: 60000});
  const rows = [];
  for (const [i, id] of ids.entries()) {
    await page.evaluate(i => {
      const g = __g;
      Object.assign(g.game, {kind: 'cpu', N: 5, lv: 1});
      g.pick[0] = i; g.pick[1] = (i + 1) % 10;
      g.start();
    }, i);
    await page.waitForFunction(() => __g.st.mode === 'aim', null, {timeout: 60000});
    await page.keyboard.press('Space');
    await page.waitForFunction(() => __g.st.mode === 'swing');
    const {row, images} = await page.evaluate(async capture => {
      const g = __g;
      const motion = await import('/src/motion.js');
      const player = g.PL[g.st.cur], {P, R} = player.m;
      const {Vector3} = g.T;
      const A = R.c.hand > 0 ? 'R' : 'L', O = A === 'R' ? 'L' : 'R';
      const position = n => P.bones[n].getWorldPosition(new Vector3());
      const oldPhase = (foot, u) => {
        if (foot === O && u >= .86) return 'sliding';
        const arcs = foot === A ? [[.02,.22], [.46,.68]] : [[.20,.44], [.66,.86]];
        return arcs.some(([from,to]) => u >= from && u < to) ? 'swinging' : 'planted';
      };
      function segmentDistance(point, start, end) {
        const axis = end.clone().sub(start);
        const t = Math.min(1, Math.max(0, point.clone().sub(start).dot(axis) / axis.lengthSq()));
        return point.distanceTo(start.clone().addScaledVector(axis, t));
      }
      const feet = {L: [], R: []}, previousAngle = {};
      const maxKnee = {L: 0, R: 0};
      const collision = Object.fromEntries(['ballThigh','ballBody','armThigh','armBody'].map(key => [key, {frames: 0, minCm: Infinity}]));
      const mark = (key, distance, u) => {
        const m = collision[key];
        if (distance * 100 < m.minCm) { m.minCm = distance * 100; m.worstU = u; }
        if (distance < 0) {
          m.frames++;
          m.firstU ??= u;
          m.lastU = u;
        }
      };
      let gripCm = 0, surfaceCm = 0, gripU = 0;
      const sample = u => {
        g.st.t = u * R.c.T;
        g.st.clock = 1 + g.st.t;
        g.tick(0);
        P.root.updateWorldMatrix(true, true);
      };
      let samples = 0, unsupportedFrames = 0;
      for (let t = 0; t < R.c.T; t = ++samples / 120) {
        const u = t / R.c.T;
        sample(u);
        const ball = g.A.ball.position;
        const world = {};
        for (const s of ['L','R']) {
          const hip = position('thigh'+s), knee = position('shin'+s), ankle = position('foot'+s);
          world[s] = {hip, knee, ankle};
          const phase = motion.footPhase ? motion.footPhase(R, s, u) : oldPhase(s, u);
          let run = feet[s].at(-1);
          if (!run || run.phase !== phase) {
            run = {phase, start: u, end: u, pathCm: 0, maxFromStartCm: 0, minToeCm: Infinity, backtrackCm: 0, first: ankle, last: ankle};
            feet[s].push(run);
          }
          run.end = u;
          run.pathCm += 100 * ankle.distanceTo(run.last);
          run.maxFromStartCm = Math.max(run.maxFromStartCm, 100 * ankle.distanceTo(run.first));
          run.backtrackCm += 100 * Math.max(0, ankle.z - run.last.z);
          run.minToeCm = Math.min(run.minToeCm, 100 * position('toe'+s).z);
          run.last = ankle;
          const angle = hip.clone().sub(knee).angleTo(ankle.clone().sub(knee)) * 180 / Math.PI;
          if (previousAngle[s] !== undefined) maxKnee[s] = Math.max(maxKnee[s], Math.abs(angle - previousAngle[s]));
          previousAngle[s] = angle;
        }
        if (Object.values(feet).every(runs => runs.at(-1).phase === 'swinging')) unsupportedFrames++;
        const chest = position('chest'), hips = position('hips');
        const trunk = [hips.clone().lerp(chest,.15), hips.clone().lerp(chest,.88)];
        const thighDistance = point => Math.min(...Object.values(world).map(({hip,knee}) => segmentDistance(point, hip.clone().lerp(knee,.10), knee))) - .065 * R.k;
        const torsoDistance = point => segmentDistance(point,...trunk) - .135 * R.k;
        mark('ballThigh', thighDistance(ball) - .1085, u);
        mark('ballBody', torsoDistance(ball) - .1085, u);
        const arms = [];
        for (const s of ['L','R']) {
          const shoulder = position('uarm'+s), elbow = position('farm'+s), wrist = position('hand'+s), finger = position('f3'+s);
          for (let n = 1; n <= 8; n++) {
            const f = n / 8;
            if (f >= .5) arms.push([shoulder.clone().lerp(elbow,f), .034]);
            arms.push([elbow.clone().lerp(wrist,f), .026], [wrist.clone().lerp(finger,f), .014]);
          }
        }
        mark('armThigh', Math.min(...arms.map(([point,r]) => thighDistance(point) - r * R.k)), u);
        mark('armBody', Math.min(...arms.map(([point,r]) => torsoDistance(point) - r * R.k)), u);
        const finger = position('f3'+A);
        const hole = new Vector3(0,.955,.27).normalize().multiplyScalar(.1085).applyQuaternion(g.A.ball.quaternion).add(ball);
        const gap = 100 * finger.distanceTo(hole);
        if (gap > gripCm) { gripCm = gap; gripU = u; }
        surfaceCm = Math.max(surfaceCm, 100 * Math.abs(finger.distanceTo(ball) - .1085));
      }
      const stepCount = Object.values(feet).flatMap(runs => runs.slice(0,-1)).filter(run => run.phase === 'swinging').length;
      const row = {name: player.name, hand: A, samples, stepCount, unsupportedFrames, T: R.c.T, release: R.rel.toArray(), gripCm, gripU, surfaceCm,
        feet: Object.fromEntries(Object.entries(feet).map(([s,runs]) => [s,runs.map(({first,last,...run}) => run)])), maxKnee, collision};
      const images = {};
      if (capture) {
        const camera = g.cam.clone();
        const panel = document.createElement('canvas');
        panel.width = 1280; panel.height = 360;
        const ctx = panel.getContext('2d');
        const times = [0,.16,.31,.46,.61,.75,.9,1.15];
        for (const view of ['throw', 'side']) {
          for (const [n,u] of times.entries()) {
            g.st.mode = 'swing';
            g.cam.position.copy(camera.position);
            g.cam.quaternion.copy(camera.quaternion);
            g.cam.fov = camera.fov;
            if (u < 1) sample(u);
            else {
              sample(.99);
              for (let i = 0; i < Math.round((u-.99)*R.c.T*120); i++) g.tick(1/120);
            }
            if (view === 'side') {
              const x = g.A.ball.position.x;
              g.cam.position.set(x + R.c.hand * 4.8, 1.65, 1.64);
              g.cam.lookAt(x, .92, 1.64);
              g.cam.fov = 32;
            }
            g.cam.updateProjectionMatrix();
            g.cam.updateMatrixWorld(true);
            g.draw();
            const x = n % 4 * 320, y = Math.floor(n/4) * 180;
            ctx.drawImage(g.R.domElement,x,y,320,180);
            ctx.fillStyle = '#000b'; ctx.fillRect(x,y+156,66,24);
            ctx.font = '14px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText(Math.round(u*100)+'%',x+8,y+173);
          }
          images[view] = panel.toDataURL('image/jpeg',.88).split(',')[1];
        }
        g.cam.copy(camera);
      }
      return {row, images};
    }, Boolean(out));
    rows.push({id, ...row});
    for (const [view, jpg] of Object.entries(images)) fs.writeFileSync(path.join(out, [label,id,view].join('-')+'.jpg'), Buffer.from(jpg,'base64'));
    const planted = Math.max(...Object.values(row.feet).flat().filter(p => p.phase === 'planted').map(p => p.maxFromStartCm));
    const slides = row.feet[row.hand === 'L' ? 'R' : 'L'].filter(p => p.phase === 'sliding');
    console.log(id+': '+row.stepCount+' steps; planted '+planted.toFixed(2)+' cm; slide '+slides.map(s => s.pathCm.toFixed(2)).join(', ')+' cm; knee '+Math.max(...Object.values(row.maxKnee)).toFixed(2)+' degrees; grip '+row.gripCm.toFixed(2)+' cm at '+row.gripU.toFixed(3)+' (surface '+row.surfaceCm.toFixed(2)+' cm); collision frames '+Object.values(row.collision).map(x => x.frames).join('/'));
  }
  if (out) fs.writeFileSync(path.join(out,label+'.json'), JSON.stringify(rows,null,2)+'\n');
  if (verify) {
    const before = JSON.parse(fs.readFileSync(new URL('../docs/shots/s4.3/before.json',import.meta.url),'utf8'));
    for (const row of rows) {
      const original = before.find(r => r.id === row.id);
      const opposite = row.hand === 'L' ? 'R' : 'L';
      const slide = row.feet[opposite].filter(run => run.phase === 'sliding');
      const expectedSteps = ['ryan','chloe'].includes(row.id) ? 5 : 4;
      const checks = {
        steps: row.stepCount === expectedSteps && row.unsupportedFrames === 0,
        contact: Object.values(row.feet).flat().filter(run => run.phase === 'planted').every(run => run.maxFromStartCm <= 1),
        slide: !row.feet[row.hand].some(run => run.phase === 'sliding') && slide.length === 1 && slide[0].pathCm > 0 && slide[0].backtrackCm < .01 && slide[0].minToeCm > 0,
        knees: Math.max(...Object.values(row.maxKnee)) < 12,
        collisionProxies: Object.values(row.collision).every(entry => entry.frames === 0),
        grip: row.gripCm <= 1,
        release: row.T === original.T && row.release.every((value, i) => value === original.release[i])
      };
      const failed = Object.keys(checks).filter(key => !checks[key]);
      if (failed.length) { console.error(row.id+': '+failed.join(', ')); process.exitCode = 1; }
    }
    if (!process.exitCode) console.log('Motion checks passed for all ten bowlers.');
  }
} finally { await browser.close(); }
