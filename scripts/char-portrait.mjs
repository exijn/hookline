// node scripts/char-portrait.mjs <bowlerId> [<bowlerId2> ...]
// PPL.2: the character-select portrait (client/public/char/<id>_p.jpg, 300x375), built from a
// dedicated portrait camera/light/pose/background instead of the real match/aim camera and lane -
// the old approach (still in git history) put the straight-on aim camera in front of the bowler,
// with the tense "focus" expression from aim mode and the dark lane behind them. This uses the
// same idle pose the character-select screen's own live preview already shows (calm, smiling,
// holding the ball), but freezes its sway at a fixed three-quarter turn, replaces the lane lights
// with one soft front light, and crushes the background to a flat colour via tight fog - matching
// the first ten portraits' own style (tom_p.jpg / james_p.jpg / emma_p.jpg).
import {chromium} from 'playwright-core';
import fs from 'fs';
import {PEOPLE} from '../shared/data.js';

const base = process.env.URL || 'http://127.0.0.1:8891';
const ids = process.argv.slice(2);
if (!ids.length) throw new Error('usage: char-portrait.mjs <id> [id2 ...]');
const outDir = process.env.OUT || 'client/public/char';
// Sampled from the committed tom_p.jpg background (flat, no lane geometry visible).
const BG = 0x22304a;
// Positive turns the bowler so more of their own right cheek shows to camera, matching the
// reference three - tuned once against tom_p.jpg, then reused for every bowler.
const TURN = +(process.env.TURN ?? .42);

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
  const dataUrl = await p.evaluate(async ({charIdx, BG, TURN}) => {
    const g = window.__g, T = g.T, A = g.A, cam = g.cam;
    g.pick[0] = charIdx;
    g.show('char', 0);
    // Model fetch/decode is real async work (GLTF load) - it only resolves if the event loop gets
    // to run between ticks, so this waits in real time, not simulated tick() time.
    for (let i = 0; i < 300 && !(g.show3d && g.show3d.index === charIdx); i++) { g.tick(1 / 60); await new Promise(r => setTimeout(r, 16)); }
    if (!(g.show3d && g.show3d.index === charIdx)) throw new Error('model did not load');
    // Let the existing idle sway (stage()'s own Math.sin((t-turn0)*.45)*.55) carry on ticking
    // until it naturally passes through the turn we want - the head's own counter-yaw in pose()
    // is keyed off that same rotation, so waiting for it keeps head and body consistent, instead
    // of hand-setting rotation.y afterwards and leaving the face's counter-turn stale.
    // express()'s blink(id,t) is its own deterministic per-bowler cycle, independent of the idle
    // sway's rotation - a capture needs both the turn we want AND eyes open, or it freezes mid-blink.
    const blink = (id, t) => { const n = id.charCodeAt(0) + id.length * 7, per = 2.8 + n % 9 * .19, a = t + n * .37, i = Math.floor(a / per), x = a - i * per, one = y => y > 0 && y < .17 ? Math.sin(Math.PI * y / .17) : 0; return Math.max(one(x - .4), i % 3 ? 0 : one(x - .68)); };
    let m = g.show3d;
    for (let i = 0; i < 4000 && (Math.abs(m.G.rotation.y - TURN) > .004 || blink(m.R.c.id, g.st.clock) > .02); i++) { g.tick(1 / 60); m = g.show3d; }
    // One soft light from the front, roughly along the camera axis - the lane's own key/front/fill
    // lights are angled and coloured for the approach, not a face close-up.
    A.key.intensity = 0; A.follow.intensity = 0;
    const headY = m.P.bones.head.getWorldPosition(new T.Vector3()).y;
    const bx = m.G.position.x, bz = m.G.position.z;
    A.front.position.set(bx + .15, headY + .45, bz + 1.4);
    A.front.target.position.set(bx, headY - .08, bz);
    A.front.angle = 1.0; A.front.penumbra = 1; A.front.intensity = 7; A.front.color.set(0xfff3e0);
    A.front.target.updateMatrixWorld();
    // Flat background: the lane's own rim/ceiling lights are not exposed on A to switch off
    // individually, so a dense exponential fog (not the lane's own gentle linear one) crushes
    // everything behind the bowler to one flat colour regardless of what is still lit back there.
    A.S.background.set(BG); A.S.fog = new T.FogExp2(BG, .2);
    // The lane's atmospheric light-beam cones (scene.js "빛줄기") live on layer 1, invisible to
    // the normal gameplay camera unless enabled - except this *is* that same camera object, which
    // does enable layer 1, so a portrait framing that happens to look toward them picks them up.
    cam.layers.disable(1);
    cam.position.set(bx, headY + .08, bz + 2.8);
    cam.lookAt(bx, headY + .05, bz);
    cam.fov = 11; cam.updateProjectionMatrix();
    // The eyes track whatever cam.position was as of the last tick (stage()'s own eyes.lookAt) -
    // redo it now that the portrait camera has replaced that position.
    m.P.eyes.forEach(e => { e.parent.updateWorldMatrix(true, false); e.lookAt(cam.position); });
    await new Promise(r => setTimeout(r, 40));
    g.draw();
    const src = document.getElementById('c');
    const cnv = document.createElement('canvas');
    cnv.width = 300; cnv.height = 375;
    cnv.getContext('2d').drawImage(src, 0, 0, 300, 375);
    return cnv.toDataURL('image/jpeg', 0.88);
  }, {charIdx, BG, TURN});
  const file = `${outDir}/${id}_p.jpg`;
  fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
  console.log('saved', file);
}
await b.close();
