import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright-core';
import {fixture} from './account-fixture.mjs';

const server = await fixture();
let browser;
try {
  const base = await server.start();
  const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
  browser = await chromium.launch({executablePath: chrome, args: process.platform === 'linux' ? ['--no-sandbox'] : []});
  const page = await browser.newPage({viewport: {width: 1440, height: 731}, deviceScaleFactor: 2});
  await page.addInitScript(() => localStorage.setItem('hookline-quality', '2'));
  await page.goto(base + '/#test');
  await page.waitForFunction(() => window.__g, null, {timeout: 120000});
  const sizes = await page.evaluate(() => {
    const g = __g, pixels = () => { const v = g.R.getDrawingBufferSize(new g.T.Vector2()); return v.x * v.y; };
    const out = [];
    for (const q of [2, 1, 0]) { g.setQ(q); out.push(pixels()); }
    return out;
  });
  for (const [i, cap] of [2.2e6, 1.4e6, .8e6].entries()) assert.ok(sizes[i] <= cap * 1.01, `pixel cap ${i}: ${sizes[i]}`);
  const geometry = await page.evaluate(() => {
    const g = __g, far = [];
    g.A.S.traverse(o => { if (o.isInstancedMesh && o.count === 40) far.push(o.geometry.index.count / 3); });
    return {own: g.A.pins[0].geometry.index.count / 3, far, ball: g.A.ball.geometry.index.count / 3};
  });
  assert.ok(geometry.own <= 2500 && geometry.own >= 2200, JSON.stringify(geometry));
  assert.deepEqual(geometry.far, [600]);
  assert.ok(geometry.ball <= 3000 && geometry.ball >= 2900, JSON.stringify(geometry));
  const opaqueDraws = await page.evaluate(() => ['title', 'setup', 'settings', 'online'].map(screen => {
    __g.show(screen); const before = __g.R.info.render.frame; __g.draw(); return __g.R.info.render.frame - before;
  }));
  assert.deepEqual(opaqueDraws.slice(0, 3), [0, 0, 0], 'opaque screens do not render the 3D scene');
  assert.ok(opaqueDraws[3] > 0, 'online screen shows the live lane');
  const automatic = await page.evaluate(() => {
    const g = __g;
    g.setQ(2); g.show('bag');
    for (let i = 0; i < 91; i++) g.sampleFrame(30);
    const first = g.Q;
    for (let i = 0; i < 91; i++) g.sampleFrame(30);
    const second = g.Q;
    g.setQ(2);
    Object.defineProperty(document, 'hidden', {configurable: true, value: true});
    for (let i = 0; i < 91; i++) g.sampleFrame(30);
    const hidden = g.Q;
    return {first, second, hidden};
  });
  assert.deepEqual(automatic, {first: 1, second: 0, hidden: 2});
  await page.reload();
  await page.waitForFunction(() => performance.getEntriesByName('game-title-interactive').length);
  const titleMs = await page.evaluate(() => performance.getEntriesByName('game-title-interactive')[0].startTime);
  assert.ok(titleMs < 2500, `repeat title ${titleMs} ms`);
  console.log(`PASS S6.4 pixel caps ${sizes.join('/')} px, geometry ${JSON.stringify(geometry)}, automatic quality, opaque title and live online lane, repeat title ${Math.round(titleMs)} ms`);
} finally {
  await browser?.close();
  await server.close();
}
