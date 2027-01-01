// node scripts/char-portrait.mjs <bowlerId> [<bowlerId2> ...]
// PPL.1: the character-select portrait (client/public/char/<id>_p.jpg, 300x375 per the existing
// ten - tools/characters/port.mjs's own site/ preview harness is not set up in this repo, so this
// captures the same head-and-shoulders framing directly from the real running game instead.
import {chromium} from 'playwright-core';
import fs from 'fs';
import {PEOPLE} from '../shared/data.js';

const base = process.env.URL || 'http://127.0.0.1:8891';
const ids = process.argv.slice(2);
if (!ids.length) throw new Error('usage: char-portrait.mjs <id> [id2 ...]');
const outDir = process.env.OUT || 'client/public/char';

const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const b = await chromium.launch({executablePath: chrome, args: ['--ignore-gpu-blocklist']});
const p = await b.newPage({viewport: {width: 300, height: 375}, deviceScaleFactor: 1});
p.on('pageerror', e => console.log('PAGEERROR:', e.message));
await p.goto(base + '/#test');
await p.waitForFunction(() => window.__g, null, {timeout: 30000});

fs.mkdirSync(outDir, {recursive: true});
for (const id of ids) {
  const charIdx = PEOPLE.findIndex(pp => pp.id === id);
  if (charIdx < 0) throw new Error('unknown bowler ' + id);
  const dataUrl = await p.evaluate(async ({charIdx}) => {
    const g = window.__g;
    Object.assign(g.game, {kind: 'solo', N: 1});
    g.pick[0] = charIdx;
    g.start();
    await new Promise(r => { const c = () => g.st.mode === 'aim' ? r() : setTimeout(c, 16); c(); });
    const fx = document.getElementById('fxstage');
    if (fx.style.display === 'block') dispatchEvent(new KeyboardEvent('keydown', {code: 'Enter', bubbles: true}));
    await new Promise(r => setTimeout(r, 30));
    g.tick(1 / 60);
    const pl = g.PL[0], cam = g.cam;
    const headY = pl.m.P.bones.head.getWorldPosition(new g.T.Vector3()).y;
    const gp = pl.m.G.position, bx = gp.x, bz = gp.z;
    cam.position.set(bx, headY + .01, bz - 1.8);
    cam.lookAt(bx, headY - .12, bz);
    cam.fov = 17.5; cam.updateProjectionMatrix();
    // canvas only, no HTML/CSS HUD overlay on top (that overlay is drawn in its own DOM layer, not
    // baked into the WebGL canvas - a plain page screenshot would pick it up, this does not)
    await new Promise(r => setTimeout(r, 40));
    g.draw();
    const src = document.getElementById('c');
    const cnv = document.createElement('canvas');
    cnv.width = 300; cnv.height = 375;
    cnv.getContext('2d').drawImage(src, 0, 0, 300, 375);
    return cnv.toDataURL('image/jpeg', 0.88);
  }, {charIdx});
  const file = `${outDir}/${id}_p.jpg`;
  fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
  console.log('saved', file);
}
await b.close();
