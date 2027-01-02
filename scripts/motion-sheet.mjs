// node scripts/motion-sheet.mjs <bowlerId> [detail]
// MO.1: contact sheet for one bowler's throwing motion, through the real game path (start a solo
// match, release for real, tick in small real steps through swing/roll/deck). Three camera columns
// per moment - side, behind, and the real in-game camera (throwView()'s own formula, or whatever
// the live roll/deck camera settled on for that frame) - with u printed on each cell.
// Default: 16 moments from stance (u=0) to u=1.7. With "detail": 24 moments, u=.85 to 1.35.
import {chromium} from 'playwright-core';
import fs from 'fs';
import {PEOPLE} from '../shared/data.js';

const base = process.env.URL || 'http://127.0.0.1:8891';
const id = process.argv[2];
const detail = process.argv[3] === 'detail';
const outDir = process.argv[4] || 'docs/shots/MO.1';
const charIdx = PEOPLE.findIndex(p => p.id === id);
if (charIdx < 0) throw new Error('unknown bowler ' + id);

const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const b = await chromium.launch({executablePath: chrome, args: ['--ignore-gpu-blocklist']});
const p = await b.newPage({viewport: {width: 900, height: 700}, deviceScaleFactor: 1});
p.on('pageerror', e => console.log('PAGEERROR:', e.message));
await p.goto(base + '/#test');
await p.waitForFunction(() => window.__g, null, {timeout: 30000});

const N = process.env.SHEET_N ? +process.env.SHEET_N : (detail ? 24 : 16);
const [lo, hi] = process.env.SHEET_LO != null ? [+process.env.SHEET_LO, +process.env.SHEET_HI] : detail ? [.85, 1.35] : [0, 1.7];
const targets = Array.from({length: N}, (_, i) => +(lo + (hi - lo) * i / (N - 1)).toFixed(3));
const onlyRows = process.env.SHEET_ROWS ? process.env.SHEET_ROWS.split(',').map(Number) : [0, 1, 2];
const cellSize = process.env.SHEET_CELL ? +process.env.SHEET_CELL : 150;

const dataUrl = await p.evaluate(async ({charIdx, targets, label, onlyRows, cellSize}) => {
  const g = window.__g, T = g.T;
  Object.assign(g.game, {kind: 'solo', N: 5});
  g.pick[0] = charIdx;
  g.start();
  await new Promise(r => { const c = () => g.st.mode === 'aim' ? r() : setTimeout(c, 16); c(); });
  const fx = document.getElementById('fxstage');
  if (fx.style.display === 'block') dispatchEvent(new KeyboardEvent('keydown', {code: 'Enter', bubbles: true}));
  await new Promise(r => setTimeout(r, 30));
  // neutral aim, then a real release (held long enough to land on the middle power box)
  Object.assign(g.aimOf(g.PL[g.st.cur]), {board: 20, ang: 0});
  window.dispatchEvent(new KeyboardEvent('keydown', {code: 'Space'}));
  for (let i = 0; i < 20; i++) g.tick(1 / 60);
  window.dispatchEvent(new KeyboardEvent('keyup', {code: 'Space'}));

  const src = document.getElementById('c');
  const cellW = cellSize, cellH = cellSize, labelH = 16, pad = 2;
  const cols = targets.length, rows = onlyRows.length;
  const sheet = document.createElement('canvas');
  sheet.width = cols * (cellW + pad) + pad;
  sheet.height = rows * (cellH + labelH + pad) + pad + 20;
  const ctx = sheet.getContext('2d');
  ctx.fillStyle = '#10131c'; ctx.fillRect(0, 0, sheet.width, sheet.height);
  ctx.fillStyle = '#fff'; ctx.font = '14px sans-serif'; ctx.fillText(label, 4, 14);
  const rowNames = ['side', 'behind', 'game cam'];

  const pl = g.PL[g.st.cur];
  const cam = g.cam, h = g.hand(pl);

  const drawCell = (col, row) => {
    if (!onlyRows.includes(row)) return;
    const ri = onlyRows.indexOf(row);
    const wasVisible = pl.m.G.visible;
    pl.m.G.visible = true; // MO.1: review the true pose, not the roll-hidden latch
    g.draw();
    pl.m.G.visible = wasVisible;
    const x = pad + col * (cellW + pad), y = 20 + pad + ri * (cellH + labelH + pad);
    ctx.drawImage(src, x, y, cellW, cellH);
    ctx.fillStyle = '#fff'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(rowNames[row] + ' u=' + targets[col].toFixed(2), x + cellW / 2, y + cellH + 12);
  };

  let ti = 0;
  const HZ = 960;
  for (let n = 0; n < 20000 && ti < targets.length; n++) {
    g.tick(1 / HZ);
    const u = pl.u;
    while (ti < targets.length && u >= targets[ti] - 1e-6) {
      const col = ti;
      // game cam first, while cam.position/quaternion/fov are still exactly what this real tick()
      // just computed from cp/cl/fov - the other two columns overwrite them to draw from elsewhere.
      drawCell(col, 2);
      const realFov = cam.fov;
      // both reference cameras track the bowler's own current hip position every frame - G itself
      // stays anchored at the release point, but the hips bone walks several metres through the
      // approach in local space, so a camera framed off G alone loses him by u~1.1.
      const bp = pl.m.P.bones.hips.getWorldPosition(new T.Vector3()), bowlerX = bp.x, bowlerZ = bp.z;
      // side: fixed rig facing the lane from the bowler's non-throwing side
      cam.position.set(bowlerX + h * 3.4, 1.15, bowlerZ);
      cam.lookAt(bowlerX, 1.0, bowlerZ);
      cam.fov = 45; cam.updateProjectionMatrix();
      drawCell(col, 0);
      // behind: looking down the approach from behind the bowler, towards the pins
      cam.position.set(bowlerX, 2.0, bowlerZ + 2.6);
      cam.lookAt(bowlerX, 1.0, bowlerZ - 3);
      cam.fov = 40; cam.updateProjectionMatrix();
      drawCell(col, 1);
      // cam.position/quaternion get fully overwritten by the next real tick() regardless; only fov
      // is a running lerp (cam.fov += (fov-cam.fov)*k) that must not carry this override forward.
      cam.fov = realFov;
      ti++;
    }
    if (g.st.mode === 'clear' || g.st.mode === 'menu') break;
  }
  return sheet.toDataURL('image/png');
}, {charIdx, targets, label: `${id} (${detail ? 'detail u=.85-1.35' : 'stance-1.7'})`, onlyRows, cellSize});

fs.mkdirSync(outDir, {recursive: true});
const file = `${outDir}/${id}${detail ? '-detail' : ''}.png`;
fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
console.log('saved', file);
await b.close();
