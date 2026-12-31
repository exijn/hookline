// node tests/camera-margins.mjs
// Headless check: on the character-select screen, every player's head and feet must sit at least
// 3% of the frame height clear of the top/bottom edges, at each of three common window sizes.
// Measures real projected pixel positions (bounding-box top/bottom at the box's own horizontal
// centre, through the camera's actual projection matrix) - not a screenshot eyeballed by hand.
import {chromium} from 'playwright-core';
import fs from 'fs';

const base = process.env.URL || 'http://localhost:5173';
const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const MARGIN = 0.03;
const SIZES = [[1280, 720], [1366, 768], [1440, 900]];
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
    await p.evaluate(i => { __g.pick[0] = i; __g.show('char', 0); }, i);
    await p.waitForFunction(i => __g.model[i], i, {timeout: 20000});
    await p.waitForFunction(i => __g.show3d?.index === i, i, {timeout: 20000});
    // enough ticks for the camera's lerp-toward-target to fully settle, so the measurement is
    // the actual resting frame, not a mid-transition one.
    await p.evaluate(() => { for (let n = 0; n < 180; n++) __g.tick(1 / 60); });
    const r = await p.evaluate(async () => {
      const g = __g, m = await g.model[g.pick[0]], box = new g.T.Box3().setFromObject(m.G), c = box.getCenter(new g.T.Vector3());
      g.cam.updateMatrixWorld();
      const topFrac = v => (1 - (v + 1) / 2); // NDC y (-1 bottom..1 top) -> fraction from the top edge
      const headY = topFrac(new g.T.Vector3(c.x, box.max.y, c.z).project(g.cam).y);
      const footY = topFrac(new g.T.Vector3(c.x, box.min.y, c.z).project(g.cam).y);
      return {headY, footY, topMargin: headY, bottomMargin: 1 - footY};
    });
    const name = `${PLAYERS[i]} margins at ${w}x${h}`;
    check(name, r.topMargin >= MARGIN && r.bottomMargin >= MARGIN, `top=${(r.topMargin * 100).toFixed(1)}% bottom=${(r.bottomMargin * 100).toFixed(1)}%`);
  }
  await p.close();
}
check('no console/page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
await b.close();
const fail = results.filter(r => !r.pass);
console.log(`\n${results.length - fail.length}/${results.length} passed`);
process.exit(fail.length ? 1 : 0);
