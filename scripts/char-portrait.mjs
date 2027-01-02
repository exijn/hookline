// node scripts/char-portrait.mjs <bowlerId> [<bowlerId2> ...]
// PPL.3: one studio recipe for all fifteen, each in a fresh page at a fixed pose.
import {chromium} from 'playwright-core';
import fs from 'fs';
import {PEOPLE} from '../shared/data.js';

const base = process.env.URL || 'http://127.0.0.1:8891';
const ids = process.argv.slice(2);
if (!ids.length) throw new Error('usage: char-portrait.mjs <id> [id2 ...]');
const outDir = process.env.OUT || 'client/public/char';
// Sampled from the committed tom_p.jpg background (flat, no lane geometry visible).
// Renderer tone mapping turns this input into the approved exact RGB (34,48,74).
const BG = 0x323d52;
const TURN = 32 * Math.PI / 180;

const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const b = await chromium.launch({executablePath: chrome, args: ['--ignore-gpu-blocklist']});
fs.mkdirSync(outDir, {recursive: true});
const metrics = {};
for (const id of ids) {
  const p = await b.newPage({viewport: {width: 300, height: 375}, deviceScaleFactor: 1});
  p.on('pageerror', e => console.log(id, 'PAGEERROR:', e.message));
  await p.goto(base + '/#test');
  await p.waitForFunction(() => window.__g, null, {timeout: 90000});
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
    // Fix one idle frame for all bowlers, then set a common head yaw. Nothing ticks afterwards.
    const m = g.show3d;
    g.st.clock = 0; g.st.t = 0; m.turn0 = 0; g.tick(0);
    const {pose} = await import('/src/motion.js');
    pose(m.R, 0, {idle: 1, t: 0, ball: false, win: 0, yaw: 0});
    m.G.rotation.y = 0; m.G.updateMatrixWorld(true);
    const head = m.P.bones.head;
    const headAt = () => head.getWorldPosition(new T.Vector3());
    const front = head.localToWorld(new T.Vector3(0, 0, 1)).sub(headAt()).normalize();
    m.G.rotation.y = TURN - Math.atan2(front.x, front.z);
    m.G.updateMatrixWorld(true);
    m.P.face({smile: .28, open: 0, wide: .08, blink: 0, focus: 0});
    // Portraits end at the shoulders; omit exposed hands and forearms from this capture only.
    m.P.mesh.geometry = m.P.mesh.geometry.clone();
    const geo = m.P.mesh.geometry, position = geo.getAttribute('position'), skinIndex = geo.getAttribute('skinIndex'), skinWeight = geo.getAttribute('skinWeight');
    const armBones = new Set(m.P.H.bones.map((row, i) => /^farm|^hand|^thumb|^[ifrp][123][LR]$/.test(row[0]) ? i : -1).filter(i => i >= 0));
    const skinPart = m.P.H.parts.find(row => row[1] === 'skin');
    const onArm = v => { for (let j = 0; j < 4; j++) if (armBones.has(skinIndex.getComponent(v, j)) && skinWeight.getComponent(v, j) > .35) return true; return false; };
    for (let k = skinPart[2]; k < skinPart[2] + skinPart[3]; k += 3) {
      const a = geo.index.getX(k), b = geo.index.getX(k + 1), c = geo.index.getX(k + 2);
      if (onArm(a) || onArm(b) || onArm(c)) { geo.index.setX(k + 1, a); geo.index.setX(k + 2, a); }
    }
    geo.index.needsUpdate = true;
    const headIndex = m.P.H.bones.findIndex(row => row[0] === 'head');
    const bounds = kind => {
      let low = Infinity, high = -Infinity;
      for (const part of m.P.H.parts.filter(row => row[1].startsWith(kind))) for (let k = part[2]; k < part[2] + part[3]; k++) {
        const v = geo.index.getX(k);
        let onHead = false;
        for (let j = 0; j < 4; j++) if (skinIndex.getComponent(v, j) === headIndex && skinWeight.getComponent(v, j) > .5) onHead = true;
        if (onHead) { const y = position.getY(v); low = Math.min(low, y); high = Math.max(high, y); }
      }
      return {low, high};
    };
    const skin = bounds('skin'), hair = bounds('hair');
    const headRestY = m.P.H.bones[headIndex][2][1];
    const topOffset = Math.max(skin.high, hair.high) - headRestY, chinOffset = skin.low - headRestY;
    // One soft light from the front, roughly along the camera axis - the lane's own key/front/fill
    // lights are angled and coloured for the approach, not a face close-up.
    A.key.intensity = 0; A.follow.intensity = 0;
    const h = headAt();
    A.front.position.set(h.x + .15, h.y + .45, h.z + 1.4);
    A.front.target.position.set(h.x, h.y - .08, h.z);
    A.front.angle = 1.0; A.front.penumbra = 1; A.front.intensity = 7; A.front.color.set(0xfff3e0);
    A.front.target.updateMatrixWorld();
    // Hide the lane and props so every background pixel is the same studio colour.
    for (const child of A.S.children) if (child !== m.G && !child.isLight) child.visible = false;
    A.ball.visible = A.blob.visible = false;
    A.S.background.set(BG); A.S.fog = null;
    // The lane's atmospheric light-beam cones (scene.js "빛줄기") live on layer 1, invisible to
    // the normal gameplay camera unless enabled - except this *is* that same camera object, which
    // does enable layer 1, so a portrait framing that happens to look toward them picks them up.
    cam.layers.disable(1);
    // The same 13.5-degree lens fits each model's actual head-bound vertices to one frame.
    const span = topOffset - chinOffset, targetTop = .175 * 375, targetChin = .55 * 375;
    const distance = span * 375 / ((targetChin - targetTop) * 2 * Math.tan(13.5 * Math.PI / 360));
    const targetOffset = (topOffset + chinOffset) / 2 - (187.5 - (targetTop + targetChin) / 2) * span / (targetChin - targetTop) + .008;
    cam.position.set(h.x + .015, h.y + .08, h.z + distance);
    cam.lookAt(h.x + .015, h.y + targetOffset, h.z);
    cam.fov = 13.5; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    // The eyes track whatever cam.position was as of the last tick (stage()'s own eyes.lookAt) -
    // redo it now that the portrait camera has replaced that position.
    m.P.eyes.forEach(e => { e.parent.updateWorldMatrix(true, false); e.lookAt(cam.position.clone().add(new T.Vector3(.035, 0, 0))); });
    const point = (x, y, z) => { const q = head.localToWorld(new T.Vector3(x, y, z)).project(cam); return [(q.x + 1) * 150, (1 - q.y) * 187.5]; };
    const blinkIndex = m.P.H.mood?.n.indexOf('blink') ?? -1;
    const landmarks = {hair: point(0, topOffset, 0), center: point(0, 0, 0), chin: point(0, chinOffset, 0), yaw: Math.atan2(head.localToWorld(new T.Vector3(0, 0, 1)).sub(headAt()).x, head.localToWorld(new T.Vector3(0, 0, 1)).sub(headAt()).z) * 180 / Math.PI, distance, blink: blinkIndex < 0 ? null : m.P.mesh.morphTargetInfluences[blinkIndex], eyesVisible: m.P.eyes.every(e => e.visible)};
    await new Promise(r => setTimeout(r, 40));
    g.draw();
    const src = document.getElementById('c');
    const cnv = document.createElement('canvas');
    cnv.width = 300; cnv.height = 375;
    cnv.getContext('2d').drawImage(src, 0, 0, 300, 375);
    return {dataUrl: cnv.toDataURL('image/jpeg', 0.9), landmarks};
  }, {charIdx, BG, TURN});
  const file = `${outDir}/${id}_p.jpg`;
  fs.writeFileSync(file, Buffer.from(dataUrl.dataUrl.split(',')[1], 'base64'));
  metrics[id] = dataUrl.landmarks;
  console.log('saved', file, JSON.stringify(dataUrl.landmarks));
  await p.close();
}
fs.mkdirSync('.harness', {recursive: true});
fs.writeFileSync(process.env.METRICS || '.harness/portrait-metrics.json', JSON.stringify(metrics, null, 2) + '\n');
await b.close();
