// node scripts/char-sheet.mjs <bowlerId> [<bowlerId2> ...]
// PPL.1 look-review: for each bowler, one row of face closeup / front / side / back, in the real
// game's own ready stance (solo match, mode 'aim', u=0 - no walk, G.position fixed per game.js'
// person3d()). Multiple ids make one sheet with one row per id, for comparison.
import {chromium} from 'playwright-core';
import fs from 'fs';
import {PEOPLE} from '../shared/data.js';

const base = process.env.URL || 'http://127.0.0.1:8891';
const ids = process.argv.slice(2);
if (!ids.length) throw new Error('usage: char-sheet.mjs <id> [id2 ...]');
const outDir = process.env.OUT || 'docs/shots/PPL.1';
const outName = process.env.NAME || ids.join('-');
const cellSize = process.env.SHEET_CELL ? +process.env.SHEET_CELL : 220;

const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const b = await chromium.launch({executablePath: chrome, args: ['--ignore-gpu-blocklist']});
const p = await b.newPage({viewport: {width: 900, height: 900}, deviceScaleFactor: 1});
p.on('pageerror', e => console.log('PAGEERROR:', e.message));
await p.goto(base + '/#test');
await p.waitForFunction(() => window.__g, null, {timeout: 30000});

const rowNames = ['face', 'front', 'side', 'back'];
await p.evaluate(({cellSize, cols, rows}) => {
  const labelH = 16, pad = 2;
  const sheet = document.createElement('canvas');
  sheet.width = cols * (cellSize + pad) + pad;
  sheet.height = rows * (cellSize + labelH + pad) + pad + 20;
  window.__sheet = sheet;
  const ctx = sheet.getContext('2d');
  ctx.fillStyle = '#10131c'; ctx.fillRect(0, 0, sheet.width, sheet.height);
}, {cellSize, cols: 4, rows: ids.length});

for (let ri = 0; ri < ids.length; ri++) {
  const id = ids[ri];
  const charIdx = PEOPLE.findIndex(pp => pp.id === id);
  if (charIdx < 0) throw new Error('unknown bowler ' + id);
  await p.evaluate(async ({charIdx, id, cellSize, ri, rowNames}) => {
    const g = window.__g, T = g.T;
    Object.assign(g.game, {kind: 'solo', N: 1});
    g.pick[0] = charIdx;
    g.start();
    await new Promise(r => { const c = () => g.st.mode === 'aim' ? r() : setTimeout(c, 16); c(); });
    const fx = document.getElementById('fxstage');
    if (fx.style.display === 'block') dispatchEvent(new KeyboardEvent('keydown', {code: 'Enter', bubbles: true}));
    await new Promise(r => setTimeout(r, 30));
    g.tick(1 / 60); // one real tick so G.position/pose settle at u=0 ready stance

    const src = document.getElementById('c');
    const pl = g.PL[0], cam = g.cam;
    const headY = pl.m.P.bones.head.getWorldPosition(new T.Vector3()).y;
    const gp = pl.m.G.position, bx = gp.x, bz = gp.z;
    const views = [
      {pos: [bx, headY + .04, bz - .75], look: [bx, headY, bz], fov: 20},
      {pos: [bx, .8, bz - 2.6], look: [bx, .8, bz], fov: 48},
      {pos: [bx + 2.6, .8, bz], look: [bx, .8, bz], fov: 48},
      {pos: [bx, .8, bz + 2.6], look: [bx, .8, bz], fov: 48},
    ];
    const sheet = window.__sheet, ctx = sheet.getContext('2d');
    const labelH = 16, pad = 2;
    ctx.fillStyle = '#fff'; ctx.font = '14px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(id, 4, 14 + ri * (cellSize + labelH + pad));
    for (let col = 0; col < views.length; col++) {
      const v = views[col];
      cam.position.set(...v.pos);
      cam.lookAt(...v.look);
      cam.fov = v.fov; cam.updateProjectionMatrix();
      // draw() throttles to 30fps and skips the real render whenever the 'aim' scene looks still
      // (game.js stillScreen) - a real wait is needed so this forced redraw clears that throttle.
      await new Promise(r => setTimeout(r, 40));
      g.draw();
      const x = pad + col * (cellSize + pad), y = 20 + pad + ri * (cellSize + labelH + pad);
      ctx.drawImage(src, x, y, cellSize, cellSize);
      ctx.fillStyle = '#fff'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(rowNames[col], x + cellSize / 2, y + cellSize + 12);
    }
  }, {charIdx, id, cellSize, ri, rowNames});
}

const dataUrl = await p.evaluate(() => window.__sheet.toDataURL('image/png'));
fs.mkdirSync(outDir, {recursive: true});
const file = `${outDir}/${outName}.png`;
fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
console.log('saved', file);
await b.close();
