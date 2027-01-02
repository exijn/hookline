// node scripts/foot-closeup.mjs <bowlerId> <outfile> [u1,u2,...]
// MO.2: close, low, floor-level camera on the trailing foot at specific u values, for a clear
// before/after comparison (not for general look-review - see scripts/motion-sheet.mjs for that).
import {chromium} from 'playwright-core';
import fs from 'fs';
import {PEOPLE} from '../shared/data.js';

const base = process.env.URL || 'http://127.0.0.1:8891';
const id = process.argv[2];
const outFile = process.argv[3];
const us = (process.argv[4] || '0.85,0.92,1.00,1.08,1.15,1.23').split(',').map(Number);
const charIdx = PEOPLE.findIndex(p => p.id === id);
if (charIdx < 0) throw new Error('unknown bowler ' + id);

const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const b = await chromium.launch({executablePath: chrome, args: ['--ignore-gpu-blocklist']});
const p = await b.newPage({viewport: {width: 900, height: 900}, deviceScaleFactor: 1});
p.on('pageerror', e => console.log('PAGEERROR:', e.message));
await p.goto(base + '/#test');
await p.waitForFunction(() => window.__g, null, {timeout: 30000});

const dataUrl = await p.evaluate(async ({charIdx, us, hand, cellSize}) => {
  const g = window.__g, T = g.T;
  Object.assign(g.game, {kind: 'solo', N: 1});
  g.pick[0] = charIdx;
  g.start();
  await new Promise(r => { const c = () => g.st.mode === 'aim' ? r() : setTimeout(c, 16); c(); });
  const fx = document.getElementById('fxstage');
  if (fx.style.display === 'block') dispatchEvent(new KeyboardEvent('keydown', {code: 'Enter', bubbles: true}));
  await new Promise(r => setTimeout(r, 30));
  Object.assign(g.aimOf(g.PL[0]), {board: 20, ang: 0});
  window.dispatchEvent(new KeyboardEvent('keydown', {code: 'Space'}));
  for (let i = 0; i < 25; i++) g.tick(1 / 60);
  window.dispatchEvent(new KeyboardEvent('keyup', {code: 'Space'}));
  for (let i = 0; i < 2000 && (g.st.mode === 'swing' || g.st.mode === 'aim'); i++) g.tick(1 / 960);
  const pl = g.PL[0], cam = g.cam;
  const trailSide = hand > 0 ? 'R' : 'L';

  const src = document.getElementById('c');
  const sheet = document.createElement('canvas');
  sheet.width = us.length * (cellSize + 2) + 2;
  sheet.height = cellSize + 36;
  const ctx = sheet.getContext('2d');
  ctx.fillStyle = '#10131c'; ctx.fillRect(0, 0, sheet.width, sheet.height);

  for (let col = 0; col < us.length; col++) {
    pl.u = us[col];
    g.tick(0);
    await new Promise(r => setTimeout(r, 40)); // clear the stillScreen 30fps throttle
    const ank = pl.m.P.bones['foot' + trailSide].getWorldPosition(new T.Vector3());
    // low, close camera looking at the trailing ankle from the side, floor included in frame
    cam.position.set(ank.x + .55, .30, ank.z + .55);
    cam.lookAt(ank.x, .0, ank.z);
    cam.fov = 30; cam.updateProjectionMatrix();
    await new Promise(r => setTimeout(r, 40));
    g.draw();
    const x = 2 + col * (cellSize + 2), y = 2;
    ctx.drawImage(src, x, y, cellSize, cellSize);
    ctx.fillStyle = '#fff'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('u=' + us[col].toFixed(2) + ' ankY=' + ank.y.toFixed(3), x + cellSize / 2, y + cellSize + 18);
  }
  return sheet.toDataURL('image/png');
}, {charIdx, us, hand: PEOPLE[charIdx].hand, cellSize: 220});

fs.writeFileSync(outFile, Buffer.from(dataUrl.split(',')[1], 'base64'));
console.log('saved', outFile);
await b.close();
