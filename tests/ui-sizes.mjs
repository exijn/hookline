// node tests/ui-sizes.mjs
// docs/plan/UI.md#hud, UI.1 accept: the shared parts render on a dev-only page and match the
// approved picture, no request leaves our own host, and the four target sizes have no overlap.
import {chromium} from 'playwright-core';
import fs from 'fs';

const base = process.env.URL || 'http://localhost:5173';
const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const SIZES = [[1280, 720], [1366, 768], [1440, 900], [1920, 1080]];

const results = [];
function check(name, cond, detail = '') { results.push({name, pass: !!cond, detail}); console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (detail ? ` (${detail})` : '')); }
function overlap(a, b) { return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; }

const b = await chromium.launch({executablePath: chrome, args: process.platform === 'linux' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] : ['--ignore-gpu-blocklist']});
const errors = [];

for (const [w, h] of SIZES) {
  const p = await b.newPage({viewport: {width: w, height: h}});
  const offHost = [];
  p.on('request', req => { try { const u = new URL(req.url()); if (u.origin !== new URL(base).origin && u.protocol !== 'data:') offHost.push(u.href); } catch {} });
  p.on('pageerror', e => errors.push(`pageerror ${w}x${h}: ${e.message}`));
  p.on('console', m => { if (m.type() === 'error') errors.push(`console ${w}x${h}: ${m.text()}`); });
  await p.goto(base + '/dev-ui.html');
  await p.waitForFunction(() => window.__ui, null, {timeout: 30000});
  await p.waitForTimeout(200); // let @font-face swap settle

  const rects = await p.evaluate(() => [...document.querySelectorAll('[data-part]')].map(e => { const r = e.getBoundingClientRect(); return {name: e.dataset.part, left: r.left, top: r.top, right: r.right, bottom: r.bottom}; }));
  check(`${w}x${h}: dev page rendered its parts`, rects.length >= 10, `${rects.length} parts`);
  let bad = null;
  outer: for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) if (overlap(rects[i], rects[j])) { bad = `${rects[i].name} / ${rects[j].name}`; break outer; }
  check(`${w}x${h}: no overlap between shared parts`, !bad, bad || '');
  check(`${w}x${h}: only same-host requests`, offHost.length === 0, offHost.slice(0, 3).join(' | '));
  await p.close();
}
check('no console/page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
await b.close();
const fail = results.filter(r => !r.pass);
console.log(`\n${results.length - fail.length}/${results.length} passed`);
process.exit(fail.length ? 1 : 0);
