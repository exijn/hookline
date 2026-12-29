import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ready, LaneBall, Deck, score, HZ, LANE, BOARD, RB, CG, END, SPOTS, newOil, wear, HALF, FT} from '../../shared/physics.js';
import {build} from './scene.js';
import {PEOPLE, BALLS} from '../../shared/data.js';
import {person} from './people.js';
import {rig, pose} from './motion.js';
import {frameNow as frameNowRaw, total as totalRaw, live as liveRaw, lineFor, par as rulesPar, bestBag, cpuThink, freshRack, hashOil, powerOf, boxFromHold, GAUGE_BOXES, GAUGE_STEP_S, CPU_POWER, PROTOCOL} from '../../shared/rules.js';
import {makeRng} from '../../shared/rng.js';
import * as Net from './net.js';
import {onlineAccount, renderOnline} from './login.js';
import {mountStage, icon, headerHTML, ballSvg, segGauge, logoSvg, btn, YEL, WH, RED, laneMapSvg, laneMapInv, LANEMAP_STANCE_Y, LANEMAP_SPOT_Y, artSvg, burstSvg, pinSvg} from './ui.js';

const $ = i => document.getElementById(i), test = location.hash === '#test', reduced = matchMedia('(prefers-reduced-motion:reduce)').matches, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const R = new T.WebGLRenderer({canvas: $('c'), antialias: false, powerPreference: 'high-performance'});
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.02;
const cam = new T.PerspectiveCamera(34, 1, .05, 60); cam.layers.enable(1);
let A, comp, bloom, Q = 1;
const mats = [], mat = i => mats[i] ??= A.ballMat(BALLS[i].c, BALLS[i].p);
const RACK = freshRack;
const st = {mode: 'load', pins: RACK(), slow: 1, shake: 0, acc: 0, stop: 0, t: 0, cur: 0, clock: 0, power: CPU_POWER, holding: false, holdT: 0};
let game = {kind: 'cpu', N: 5, lv: 0}, PL = [];
try { Object.assign(game, JSON.parse(localStorage.bowl || '{}'), {kind: 'cpu'}); } catch {}
// -- online 1:1: the server is authoritative. See client/src/net.js and server/.
let onl = {status: 'idle', code: null, token: null, you: 0, opponentName: null, error: null, lastResult: null, endReason: null};
const cp = new T.Vector3(-1.2, 1.5, 4.6), cl = new T.Vector3(0, .4, -9), tp = cp.clone(), tl = cl.clone();
let fov = 34;
const cut = () => { cp.copy(tp); cl.copy(tl); cam.fov = fov; };

// -- sound: synthesized, no audio files
let ac, out, roll, rollG, noiseB;
function audio() {
  if (ac) return;
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = .8;
    const comp = ac.createDynamicsCompressor(); out.connect(comp).connect(ac.destination);
    noiseB = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = ac.createBuffer(2, ac.sampleRate * 1.3, ac.sampleRate); for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3.2); }
    const cv = ac.createConvolver(); cv.buffer = ir; const wet = ac.createGain(); wet.gain.value = .22; out.connect(cv).connect(wet).connect(comp);
    roll = ac.createBufferSource(); roll.buffer = noiseB; roll.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 230; f.Q.value = 2.5; rollG = ac.createGain(); rollG.gain.value = 0; roll.connect(f).connect(rollG).connect(out); roll.start();
  } catch (e) { ac = null; }
}
function hit(v, pan = 0) {
  if (!ac) return;
  const t = ac.currentTime, g = Math.min(1, v / 7), P = ac.createStereoPanner(); P.pan.value = Math.max(-1, Math.min(1, pan * 1.4)); P.connect(out);
  for (const [f, q, a, d] of [[1050 + Math.random() * 350, 9, 1.7, .085], [2300 + Math.random() * 700, 7, .9, .05], [430 + Math.random() * 90, 6, .9, .12]]) {
    const s = ac.createBufferSource(); s.buffer = noiseB; const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q;
    const e = ac.createGain(); e.gain.setValueAtTime(a * g, t); e.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(b).connect(e).connect(P); s.start(t, Math.random() * 1.5, d + .02);
  }
}
function thud(v) {
  if (!ac) return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(38, t + .25);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .4); o.connect(g).connect(out); o.start(t); o.stop(t + .45);
}
function cheer(v) {
  if (!ac) return;
  const t = ac.currentTime, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseB; s.loop = true; b.type = 'bandpass'; b.frequency.value = 1100; b.Q.value = .6;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16 * v, t + .35); g.gain.exponentialRampToValueAtTime(.0001, t + 2.4);
  s.connect(b).connect(g).connect(out); s.start(t); s.stop(t + 2.5);
}
const click = () => { if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = 520; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .07); o.connect(g).connect(out); o.start(t); o.stop(t + .08); };

// -- on-screen text
const kb = (k, l) => `<span>${k.map(x => `<kbd>${x}</kbd>`).join('')}${l}</span>`;
const say = (a, b = '', ms = 1900) => { const m = $('msg'); m.children[0].textContent = a; m.children[1].textContent = b; m.style.opacity = 1; m.classList.remove('pop'); void m.offsetWidth; m.classList.add('pop'); clearTimeout(say.t); say.t = setTimeout(() => m.style.opacity = 0, ms); };
const ARW = 15 * FT; // aim-spot distance (arrows): the line is only ever shown this far before the throw
const side = v => v > 0 ? '오른쪽' : '왼쪽', pk = p => Math.sign(C(p).rot) * C(p).hand;
const target = (p, a) => a.board - Math.tan(a.ang * Math.PI / 180) * ARW / BOARD;
// Small close-up strip (SV.1): ~9 boards around the aim spot, with the player's own marker only -
// never a hint of where to actually aim. Fades 1.5s after the last stance/spot key (st.aimStripT).
// SV.1's close-up strip keeps its board ticks, arrows and marker but never prints a board number
// (UI.md#match) - a bowler reads this by eye, the same way they read the real lane.
function aimStripHTML(p, a) {
  const t = target(p, a), lo = clamp(Math.round(a.board) - 4, 1, 31), hi = lo + 8, pct = v => clamp((v - lo) / (hi - lo) * 100, 0, 100);
  let ticks = ''; for (let b = lo; b <= hi; b++) ticks += `<i style="left:${pct(b)}%"></i>`;
  return `<b class="stance" style="left:${pct(a.board)}%"></b><b class="spot" style="left:${pct(t)}%"></b><div class="track">${ticks}</div>`;
}
const me = () => PL[st.cur], C = p => PEOPLE[p.c], ballOf = p => BALLS[p.bag[p.b]];
const frameNowOf = p => frameNowRaw(p.rolls, game.N);
const totalOf = p => totalRaw(p.rolls, game.N);
const liveOf = p => liveRaw(p.rolls, game.N);
const parFor = (p, a, power = st.power) => { const {pow, rev} = powerOf(power); return rulesPar(C(p), a, pow, rev); };

function statHTML(h) {
  return `<b>${h.tip}</b><p>속도<b>${h.v.toFixed(1)}km/h</b></p><p>회전수<b>${h.rpm}rpm</b></p>${h.gut ? '' : `<p>브레이크 포인트<b>${h.noTurn ? '꺾임 없음' : `${h.bp.toFixed(1)}쪽, ${h.bd.toFixed(0)}피트`}</b></p><p>핀에 닿은 자리<b>${h.at.toFixed(1)}쪽</b></p><p>입사각<b>${h.ea.toFixed(1)}°</b></p>`}`;
}
// -- UI.3 HUD parts: current ball, power gauge, lane map (docs/plan/UI.md#match). No board number,
// power box or earlier aim/path is ever shown - see analyse()/finish() for the post-throw stats,
// which are the real thrown result, not a pre-throw forecast.
function ballHudHTML(p) {
  const b = BALLS[p.bag[p.b]];
  return `<button id="ballhud-btn" aria-label="공 바꾸기 (Q)">${ballSvg(p.bag[p.b], 40)}<b>${b.n}</b></button>`;
}
const HOT = ['#ffd84a', '#ffc629', '#ffb020', '#ff9f1c', '#ff8a20', '#fb7428', '#f45c2c', '#ec442c', '#e8352b'];
function gaugeHTML() {
  const filled = st.holding ? boxFromHold(st.holdT) + 1 : 0;
  let boxes = ''; for (let i = 0; i < GAUGE_BOXES; i++) boxes += `<i style="${i < filled ? `background:${HOT[i]};outline-color:${HOT[i]}` : ''}"></i>`;
  return `<div class="title"><b>${icon('speed', 18, YEL, 2.4)}속도와 회전</b></div><span>약하게</span><div class="bar">${boxes}</div><span>강하게</span><button id="throwBtn" class="${st.holding ? 'on' : ''}" aria-label="던지기 (Space)">${pinSvg(34)}던지기</button>`;
}
function topHudHTML() {
  return `<button id="th-menu" aria-label="메뉴 (Esc)">${icon('menu', 22, WH, 2.6)}</button><button id="th-help" aria-label="조작법 (?)">${icon('help', 22, WH, 2.6)}</button><button id="th-lane" aria-label="레인 상태 (Tab)">${icon('lane', 22, WH, 2.6)}</button>`;
}
function hud() {
  if (!PL.length || st.mode === 'menu') return;
  const p = me(), a = aimOf(p), N = game.N;
  if (game.kind === 'online' && p.human && st.mode === 'aim') {
    const now = performance.now();
    // power is only ever decided at release; a fixed middle value here is just the auto-throw
    // fallback's input if the 40s clock runs out before any throw (see server/index.js#defaultAim).
    if (!hud.lastAimSend || now - hud.lastAimSend > 200) { hud.lastAimSend = now; Net.send({t: 'aim', board: a.board, ang: a.ang, power: CPU_POWER, ballSlot: p.b}); }
  }
  $('sheet').innerHTML = PL.map((q, k) => {
    const f = score(q.rolls, N), fr = frameNowOf(q), over = f[N - 1].s != null;
    return `<div class="row${k ? ' r' : ''}${k === st.cur ? ' now' : ''}"><img src="char/${PEOPLE[q.c].id}_p.jpg" alt=""><div class="nm">${q.name}</div><ol>${f.map((x, i) => `<li class="${i === fr && !over ? 'on' : ''}"><small>${x.m.join('') || '&nbsp;'}</small><b>${x.s ?? '&nbsp;'}</b></li>`).join('')}</ol><strong>${liveOf(q)}</strong></div>`;
  }).join('');
  if (p.human && st.mode === 'aim') {
    $('aimstrip').innerHTML = aimStripHTML(p, a);
    $('ballhud').innerHTML = ballHudHTML(p); $('ballhud-btn').onclick = () => { if (!st.holding) { p.b = (p.b + 1) % 3; A.ball.material = mat(p.bag[p.b]); hud(); } };
    $('gauge').innerHTML = gaugeHTML();
    const tb = $('throwBtn'); tb.onpointerdown = e => { e.preventDefault(); startHold(); }; tb.onpointerup = releaseHold; tb.onpointerleave = () => { if (st.holding) cancelHold(); };
    drawLaneMap(p, a);
  }
  const h = st.shot, m = st.mode;
  $('stat').innerHTML = h && m === 'clear' && st.tabHeld ? statHTML(h) : '';
  const now = m === 'clear' ? st.stand : st.pins;
  $('rack').innerHTML = `<svg width="132" height="132" viewBox="-48 -8 96 96">${SPOTS.map((s, i) => `<circle cx="${s[0] * 66}" cy="${(s[1] + LANE) * 66 + 60}" r="6.5" fill="${now[i] ? '#f4f1ea' : 'none'}" stroke="#f4f1ea" stroke-opacity="${now[i] ? 1 : .3}"/>`).join('')}</svg>`;
  $('tophud').innerHTML = topHudHTML();
  $('th-menu').onclick = () => pause(); $('th-help').onclick = () => openHelp(); $('th-lane').onclick = () => { if (st.mode === 'aim' && p.human) { oilM.visible = !oilM.visible; if (oilM.visible) drawOil(); } };
}
function openHelp() { if (st.holding) cancelHold(); if (st.mode !== 'menu') pause(); }
// Only repaints the existing boxes/button in place - never replaces #gauge's innerHTML, which would
// tear off the throw button's pointerup/pointerleave listeners mid-hold.
function drawGauge() {
  const bar = document.querySelector('#gauge .bar'); if (!bar) return;
  const filled = st.holding ? boxFromHold(st.holdT) + 1 : 0;
  [...bar.children].forEach((el, i) => el.style.background = i < filled ? HOT[i] : '');
  $('throwBtn')?.classList.toggle('on', st.holding);
}
// -- one power gauge, hold Space or the throw button, release to throw (UI.md#match). A full tap
// (pressed and released before the next frame) still gives box 0 - it never fails. While holding,
// stance/spot/ball and Space-to-skip are all ignored; Esc, losing focus, opening the key list, or
// (online) the ball change button all cancel without throwing.
function startHold() {
  const p = me(); if (!p || !p.human || st.mode !== 'aim' || st.holding) return;
  st.holding = true; st.holdT = 0; click(); drawGauge();
}
function cancelHold() { if (!st.holding) return; st.holding = false; st.holdT = 0; drawGauge(); }
function releaseHold() {
  if (!st.holding) return;
  const p = me(); st.power = boxFromHold(st.holdT); st.holding = false; st.held_ = 0; oilM.visible = false;
  st.mode = 'swing'; st.t = 0; throwView(p, 0); cut(); hud();
}

// -- aim line: only as far as the aim spot (15ft), board numbers the player can read. After the throw, the full path.
let rib, mark, oilM, oilC;
function guideInit() {
  A.aim.clear(); A.aim.position.set(0, 0, 0);
  const mk = (col, op) => {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(400 * 3), 3)); g.setAttribute('a', new T.BufferAttribute(new Float32Array(400), 1));
    const ix = []; for (let i = 0; i < 199; i++) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } g.setIndex(ix);
    const m = new T.Mesh(g, new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: {c: {value: new T.Color(col)}, t: {value: 0}, o: {value: op}}, vertexShader: 'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;uniform float t,o;varying float v;void main(){float k=.55+.45*smoothstep(.35,.65,abs(fract(v*.9-t*1.6)-.5)*2.);gl_FragColor=vec4(c*(.8+k*.7),o*k*smoothstep(0.,.6,v));}'}));
    m.frustumCulled = false; m.renderOrder = 2; A.aim.add(m); return m;
  };
  rib = mk('#ffb52e', .95);
  mark = new T.Mesh(new T.RingGeometry(.075, .105, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({color: new T.Color(2.2, .35, .12), transparent: true, depthWrite: false})); mark.renderOrder = 3; A.aim.add(mark);
  oilC = document.createElement('canvas'); oilC.width = 39; oilC.height = 60; const tx = new T.CanvasTexture(oilC);
  oilM = new T.Mesh(new T.PlaneGeometry(2 * HALF, LANE).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({map: tx, transparent: true, depthWrite: false})); oilM.position.set(0, .003, -LANE / 2); oilM.visible = false; oilM.renderOrder = 1; A.aim.add(oilM);
}
function strip(m, path, w, max = 99) {
  const P = m.geometry.attributes.position, L = m.geometry.attributes.a, q = path.filter(p => p[1] <= max);
  let n = 0; const st_ = Math.max(1, Math.ceil(q.length / 199));
  for (let i = 0; i < q.length && n < 199; i += st_, n++) { const [x, d] = q[i], k = w * (1 + d * .09); P.setXYZ(n * 2, x - k, .005, -d); P.setXYZ(n * 2 + 1, x + k, .005, -d); L.setX(n * 2, d); L.setX(n * 2 + 1, d); }
  m.geometry.setDrawRange(0, Math.max(0, (n - 1) * 6)); P.needsUpdate = L.needsUpdate = true;
}
function guide() {
  const p = me(); if (!p || !rib) return;
  const a = aimOf(p), key = [st.cur, a.board, a.ang, p.bag[p.b], p.throws].join();
  if (guide.k === key) return; guide.k = key;
  // The 15ft preview always uses the middle power, regardless of a live gauge hold - showing more
  // than the aim spot, or letting the hold itself leak curvature information, is never allowed here.
  const L = new LaneBall(parFor(p, a, CPU_POWER), ballOf(p), p.oil);
  while (L.d < LANE - .2 && !L.gutter) L.step();
  strip(rib, L.path, .014, ARW);
  const h = C(p).hand; mark.position.set(h * (20 - target(p, a)) * BOARD, .006, -ARW); mark.scale.setScalar(.42);
}
function drawOil() {
  const p = me(), c = oilC.getContext('2d'), im = c.createImageData(39, 60);
  for (let r = 0; r < 60; r++) for (let b = 0; b < 39; b++) {
    const d = 59 - r, o = d < 40 ? 1 - p.oil[d * 39 + b] * 3.2 : 0, i = (r * 39 + (38 - b)) * 4, k = clamp(o, 0, 1);
    im.data[i] = k > .0 ? 40 + 200 * (1 - k) : 120; im.data[i + 1] = 120 + 30 * k; im.data[i + 2] = 60 + 195 * k; im.data[i + 3] = d < 40 ? 130 : 60;
  }
  c.putImageData(im, 0, 0); oilM.material.map.needsUpdate = true;
}

// -- players
const model = {};
async function getModel(c, alt) { const k = c + (alt ? 'b' : ''); return model[k] ??= person(PEOPLE[c].id, alt).then(P => { const G = new T.Group(); G.add(P.root); G.visible = false; A.S.add(G); return {G, P, R: rig(P, PEOPLE[c])}; }).catch(e => { delete model[k]; throw e; }); }
const hideAll = () => Object.values(model).forEach(p => p.then(m => m.G.visible = false, () => {}));
// Humans (local or online) always start a ball at a neutral aim (board 20, aim spot board 20 = ang 0)
// and never see LINES or a solver result - the aim has to be their own work. CPU keeps using the
// precomputed line as its starting point (shared/rules.js#cpuThink then refines it per level).
// p.aim is a single live object for the whole turn, reset fresh in toAim() - changing the ball
// (Q) does not touch it, but nothing before this turn (an earlier throw's board/spot, power or
// path) is ever remembered or shown (UI.md#match, GAME.md#6).
const aimOf = p => p.aim;

// -- progression
function toAim() {
  const p = me();
  st.mode = 'aim'; st.t = 0; st.slow = 1; p.u = 0; st.shot = null; oilM.visible = false; p.plan = null;
  p.aim = p.human || p.net ? {board: 20, ang: 0} : {board: lineFor(p.c, p.bag[p.b])[0], ang: lineFor(p.c, p.bag[p.b])[1]};
  st.aimGlided = false; st.aimStripT = 0; st.holding = false; st.holdT = 0; turnStartView(p); cut(); // wide turn-start shot; the first arrow key glides to cutAim()
  A.drawLED(); A.ball.visible = A.blob.visible = true; A.ball.material = mat(p.bag[p.b]); A.ball.quaternion.set(0, 0, 0, 1);
  if (p.net) {
    // Online opponent: a throwInput for this turn may have already arrived (and queued) while we
    // were still animating the previous throw, under real network latency - apply it right away.
    const qi = pendingThrows.findIndex(m => m.by === st.cur);
    if (qi >= 0) applyNetThrow(p, pendingThrows.splice(qi, 1)[0]);
  }
  else if (!p.human) p.job = think(p);
  else if (p.fresh && p.b === 2) p.b = 0;
  // Online: tell the server we can actually aim now, so its 40s clock starts here - not the moment
  // it sent the result, while we might still be watching the previous throw's animation.
  if (p.human && game.kind === 'online') Net.send({t: 'aimReady'});
  A.ball.material = mat(p.bag[p.b]); hud();
}
// CPU: same physics as a player, searched ahead against the true lane state, then thrown with a per-level aim error
// (how well it "reads" the lane) from the match's seeded RNG - so a match can be replayed exactly.
function* think(p) {
  const gen = cpuThink({charIdx: p.c, bag: p.bag, fresh: p.fresh, pins: st.pins, oil: p.oil, level: game.lv, rng: game.rng});
  let r = gen.next();
  while (!r.done) { yield; r = gen.next(); }
  p.b = r.value.ballSlot;
  return {board: r.value.board, ang: r.value.ang};
}
function launch() {
  const p = me(), a = aimOf(p), o = parFor(p, a, st.power);
  if (game.kind === 'online' && p.human) Net.send({t: 'throw', board: a.board, ang: a.ang, power: st.power, ballSlot: p.b});
  st.lane = new LaneBall(o, ballOf(p), p.oil); p.throws++;
  st.shot0 = {v: o.v * 3.6, rpm: Math.round(o.rpm)};
  st.rec = []; st.off = A.ball.position.clone().sub(new T.Vector3(o.x, RB, 0));
  st.mode = 'roll'; st.acc = 0; st.t = 0; thud(.35); hud();
}
// post-throw record and a plain-language hint: teaches reading the lane, never gives the answer outright.
function analyse(p, L) {
  const h = C(p).hand, s = pk(p), b = x => 20 - h * x / BOARD;
  const far = L.path.reduce((m, q) => q[0] * s > m[0] * s ? q : m);
  const r = st.shot = {...st.shot0, gut: !!L.gutter};
  if (L.gutter) { r.tip = `거터. 다음엔 ${side(-L.gutter)}으로`; return; }
  const x = L.x + L.vx / -L.vz * .2, u = x * s;
  r.bp = b(far[0]); r.bd = far[1] / FT; r.noTurn = far[1] < .3; r.at = b(x); r.ea = Math.abs(Math.atan2(L.vx, -L.vz)) * 180 / Math.PI;
  if (!p.fresh) r.tip = '스페어 도전';
  else if (u > .028 && u < .098) r.tip = '포켓 적중';
  else if (u >= .098) r.tip = `얇게 맞음. 다음엔 조금 ${side(-s)}으로`;
  else if (u > -.03) r.tip = `두껍게 맞음. 다음엔 조금 ${side(s)}으로`;
  else { r.crossed = true; r.tip = `${side(-s)}으로 ${u < -.12 ? '크게 ' : ''}벗어남`; }
}
function leave(stand) {
  const u = stand.map((q, i) => q ? i : -1).filter(i => i >= 0); if (!u.length) return '';
  const label = u.length <= 4 ? `${u.map(i => i + 1).join('-')}번 핀` : `${u.length}개 핀`;
  if (u.includes(0) || u.length < 2) return `${label} 남음`;
  const seen = new Set([u[0]]), go = [u[0]];
  while (go.length) { const a = go.pop(); for (const b of u) if (!seen.has(b) && Math.hypot(SPOTS[a][0] - SPOTS[b][0], SPOTS[a][1] - SPOTS[b][1]) < .32) { seen.add(b); go.push(b); } }
  return seen.size < u.length ? `${label} 스플릿` : `${label} 남음`;
}
function finish(stand) {
  const p = me(), before = st.pins.filter(Boolean).length, left = stand.filter(Boolean).length, down = before - left, N = game.N;
  wear(p.oil, st.lane.path); st.stand = stand; st.win = 0; st.rep = 0;
  $('msg').classList.add('low'); // keep the result text clear of the standing pins through the whole clearing animation
  if (st.off2) {
    p.extra = down; const o = PL[1 - st.cur]; st.next = RACK();
    st.after = () => {
      if (o.extra == null) turn(1 - st.cur);
      else if (o.extra === p.extra) { PL.forEach(q => q.extra = null); say('또 동점', '한 번 더 던집니다'); turn(0); }
      else end(PL[0].extra > PL[1].extra ? 0 : 1);
    };
    say(`${down}핀`, '연장 한 번 던지기');
  } else {
    const clean = left === 0;
    const fr = frameNowOf(p), f = score([...p.rolls, down], N), done = f[N - 1].s != null;
    const fd = fr < N - 1 ? (p.fresh ? down === 10 : true) : done;
    p.rolls.push(down);
    if (clean && p.fresh) {
      let n = 0; for (let i = p.rolls.length - 1; i >= 0 && p.rolls[i] === 10; i--) n++;
      const nm = ['', '', '더블', '터키', '포배거', '파이브배거'][n] || (n > 5 ? `${n}번 연속` : '');
      say('스트라이크!', nm, 2300); A.drawLED('스트라이크'); st.win = 1;
      st.shot.tip = st.shot.tip === '포켓 적중' ? '포켓 적중, 스트라이크' : st.shot.crossed ? '브루클린! 반대편 포켓으로 넘어가 스트라이크' : '포켓은 비껴갔지만 스트라이크';
      if (n > 1 && st.rec.length > 30) st.rep = 1.9;
      cheer(1);
    } else if (clean) { say('스페어!', '', 2100); st.shot.tip = '스페어 처리'; A.drawLED('스페어'); st.win = .8; cheer(.6); }
    else say(down ? `${down}핀` : st.lane.gutter ? '거터' : '0핀', p.fresh ? leave(stand) : '', 1700);
    const nr = fd || clean; st.next = nr ? RACK() : stand; p.fresh = nr;
    st.after = () => {
      const all = PL.every(q => score(q.rolls, N)[N - 1].s != null);
      if (all) {
        if (PL.length > 1 && totalOf(PL[0]) === totalOf(PL[1])) { st.off2 = true; PL.forEach(q => { q.extra = null; q.fresh = true; }); say('동점', '한 번씩 더 던져 많이 쓰러뜨린 쪽이 이깁니다', 3200); turn(0); }
        else end(PL.length < 2 ? 0 : totalOf(PL[0]) > totalOf(PL[1]) ? 0 : 1);
      } else if (fd && PL.length > 1) turn(1 - st.cur);
      else toAim();
    };
  }
  st.mode = 'clear'; st.t = 0; st.fast = 1; p.u = 9; hud();
}
// Screen 06 (design.js#06): a slanted red/navy band, not plain text - 1.2s, never delays input.
function turnBanner(p) {
  const el = $('turnbanner'), f = frameNowOf(p) + 1;
  el.querySelector('.num').textContent = f;
  el.querySelector('.info b').textContent = p.name;
  el.querySelector('.info span').textContent = `${f}프레임, ${p.fresh ? '첫' : '두'} 번째 공`;
  el.style.opacity = 1;
  clearTimeout(turnBanner.t); turnBanner.t = setTimeout(() => { el.style.opacity = 0; }, 1200);
}
function turn(i) { st.cur = i; toAim(); const p = me(); if (PL.length > 1) turnBanner(p); }
function end(w) { st.mode = 'menu'; st.winner = w; show('end'); }

const from = [];
function person3d(dt) {
  const cur = me();
  PL.forEach((p, i) => {
    const m = p.m, G = m.G, c = C(p); if (!m) return; const active = i === st.cur;
    // Nobody is on screen while the ball is rolling toward the pins: the opponent was already kept
    // out (he used to pop in large right at release); the thrower himself is now hidden there too -
    // the roll/deck camera sweeps away from his fixed follow-through position toward the moving
    // ball, and for a stretch of that sweep it can pass within centimetres of him (a real bug found
    // live: the camera clipped through 제임스's forearm about 0.6s after release). Hiding him for
    // the roll removes the geometry the camera could ever clip, rather than trying to route around
    // it. He reappears once the result is actually shown, or in celebrations (UI.md#cameras).
    G.visible = (active && st.mode !== 'roll' && st.mode !== 'deck') || (Q > 0 && st.mode === 'clear');
    if (active && st.mode !== 'clear') { const a = aimOf(p), x0 = c.hand * (20 - a.board) * BOARD; G.rotation.y = Math.PI; G.position.set(x0 + m.R.rel.x, 0, m.R.rel.z + .06); pose(m.R, Math.min(p.u, 1.7), {t: st.clock}); }
    else if (active && st.win) { G.rotation.y += (-.25 * c.hand - G.rotation.y) * Math.min(1, dt * 7); G.position.set(.15 * c.hand, 0, .9); pose(m.R, 0, {idle: 1, win: st.win * clamp((st.t - .15) * 5, 0, 1), t: st.clock}); }
    else if (active) pose(m.R, 1.7, {t: st.clock});
    else { const h = C(cur).hand; G.position.set(-2.25 * h, 0, .9); G.rotation.y = Math.PI + .4 * h; pose(m.R, 0, {idle: 1, t: st.clock + 3, yaw: .1}); }
  });
  if (cur && (st.mode === 'aim' || st.mode === 'swing')) { const g = cur.m.G; A.ball.position.copy(cur.m.R.ball).applyAxisAngle(new T.Vector3(0, 1, 0), Math.PI).add(g.position); A.blob.position.set(A.ball.position.x, .0025, A.ball.position.z); A.blob.scale.setScalar(1.5); gripBall(cur.m, C(cur)); }
}
// Turn the held ball so that its finger holes lie under the fingertips and its thumb hole towards the thumb.
// The hole directions are the ones painted in scene.js. After release the physics spin carries on from here.
const HOLE_F = new T.Vector3(0, .955, .27).normalize(), HOLE_T = new T.Vector3(0, .93, -.36).normalize();
function gripBall(m, c) {
  const s = c.hand > 0 ? 'R' : 'L', at = n => m.P.bones[n + s].getWorldPosition(new T.Vector3()).sub(A.ball.position).normalize();
  m.G.updateMatrixWorld(true);
  const frame = (a, b) => { const z = a.clone(), x = new T.Vector3().crossVectors(b, a).normalize(), y = new T.Vector3().crossVectors(z, x); return new T.Matrix4().makeBasis(x, y, z); };
  const to = frame(at('f3'), at('thumb')), from = frame(HOLE_F, HOLE_T);
  A.ball.quaternion.setFromRotationMatrix(to.multiply(from.transpose()));
}
// The farther, offset shot shown at turn start: the whole player, never over his own aim line.
function turnStartView(p) { const h = C(p).hand, x = p.m.G.position.x; tp.set(x - 1.7 * h, 2.2, 7.9); tl.set(x - 1.15 * h, .62, -6); fov = 30; }
// The lane view the first arrow key glides to and holds until Space: centred on the lane itself
// (not the player's stance), so the aim line and spot stay clear. docs/plan/UI.md#cameras.
function cutAim() { tp.set(0, 1.95, 2.3); tl.set(0, -.25, -9); fov = 34; }
// Cut to this for the throw itself: behind and to the open side, ball visible through release.
// Blends from a wider first-step framing (u=0, the hard cut at release-hold/CPU-plan/net-throw) to
// the tuned close release shot (u=1, SV.1) as the approach plays out, so the bowler - and the ball -
// never walk out of frame partway through, without the camera dipping into the lane itself.
function throwView(p, u = 1) {
  const h = C(p).hand, x = p.m.G.position.x, k = clamp(u, 0, 1);
  const sx0 = x - 1.55 * h, sy0 = 2.05, sz0 = 6.7, lx0 = x - 1.05 * h, ly0 = .75, lz0 = -3.6, fov0 = 32;
  const sx1 = -1.9 * h, sy1 = 1.75, sz1 = 4.9, lx1 = .1 * h, ly1 = .55, lz1 = -5, fov1 = 34;
  tp.set(sx0 + (sx1 - sx0) * k, sy0 + (sy1 - sy0) * k, sz0 + (sz1 - sz0) * k);
  tl.set(lx0 + (lx1 - lx0) * k, ly0 + (ly1 - ly0) * k, lz0 + (lz1 - lz0) * k);
  fov = fov0 + (fov1 - fov0) * k;
}

function tick(dt) {
  st.clock += dt; st.t += dt; if (st.aimStripT > 0) st.aimStripT -= dt; if (st.mode === 'load') return;
  if (st.mode === 'menu') { stage(dt); }
  else {
    const p = me(), c = C(p);
    if (st.mode === 'aim') {
      if (p.job) { for (let t0 = performance.now(); performance.now() - t0 < 7;) { const r = p.job.next(); if (r.done) { p.plan = r.value; p.job = null; A.ball.material = mat(p.bag[p.b]); hud(); break; } } }
      if (!p.human && p.plan) {
        const a = aimOf(p), k = 1 - Math.exp(-dt * 5); a.board += (p.plan.board - a.board) * k; a.ang += (p.plan.ang - a.ang) * k;
        if (st.t > 1.5 && Math.abs(a.board - p.plan.board) < .03) { a.board = p.plan.board; a.ang = p.plan.ang; st.power = CPU_POWER; st.mode = 'swing'; st.t = 0; throwView(p, 0); cut(); hud(); }
      }
      if (st.aimGlided) cutAim(); else turnStartView(p);
      if (p.human) {
        nudge(dt); guide();
        if (st.holding) { const before = boxFromHold(st.holdT); st.holdT += dt; if (boxFromHold(st.holdT) !== before) drawGauge(); }
      }
      rib.material.uniforms.t.value = st.clock;
    } else if (st.mode === 'swing') {
      p.u = st.t / c.T;
      throwView(p, p.u); // tracks the bowler from the first step through release (docs/plan/UI.md#cameras)
      if (st.t >= c.T) { person3d(0); launch(); }
    } else if (st.mode === 'roll' || st.mode === 'deck') {
      p.u += dt / c.T; const slow = st.stop > 0 ? 0 : st.slow; st.stop -= dt; st.acc += dt * slow; let done = false;
      while (st.acc >= 1 / HZ && !done) {
        st.acc -= 1 / HZ;
        if (st.mode === 'roll') {
          const L = st.lane; L.step(); const w = L.w, a = Math.hypot(w.x, w.y, w.z) / HZ;
          if (a) A.ball.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(w.x, w.y, w.z).normalize(), a));
          const k = Math.exp(-L.t * 13); A.ball.position.set(L.x + st.off.x * k, L.y + Math.max(0, st.off.y) * k, -L.d + st.off.z * k);
          if (!L.gutter && L.d >= LANE - .3) { analyse(p, L); st.deck = new Deck(st.pins, L, c.mass); st.mode = 'deck'; st.first = true; st.t = 0; hud(); }
          else if (L.d > END + .4) { A.ball.visible = A.blob.visible = false; analyse(p, L); finish(st.pins.map(q => q && [...q])); done = true; }
        } else {
          done = st.deck.step();
          if ((st.rn = (st.rn | 0) + 1) % 4 === 0 && st.rec.length < 100) { const f = q => { const t = q.translation(), r = q.rotation(); return [t.x, t.y, t.z, r.x, r.y, r.z, r.w]; }; st.rec.push([f(st.deck.ball), ...st.deck.pins.map(q => q && f(q))]); }
          for (const [i, j, q] of st.deck.hits.splice(0)) {
            hit(j, q.x);
            if (st.first) { st.first = false; const f = clamp((st.lane.speed - 5) / 4, .4, 1.2); st.stop = .055; st.shake = .05 * f + .01; thud(.9); A.burst({x: (q.x + A.ball.position.x) / 2, y: .13, z: q.z + .06}, 46, 1.7); st.slow = .3; st.slowT = .62; }
            else if (j > 3) A.burst(q, 5, .9);
          }
          if (done) { const s = st.deck.standing(); sync(); st.deck.free(); st.deck = null; finish(s); }
        }
      }
      if (st.mode === 'clear') hud(); if (st.deck) sync(); if (st.slowT > 0) { st.slowT -= dt; if (st.slowT <= 0) st.slow = 1; }
      const b = A.ball.position, z = Math.max(b.z + 2.15, -(LANE - 3.05));
      if (st.mode === 'roll' && st.lane.t < .42) { tp.set(cp.x, 1.5, 3.9); tl.set(b.x * .5, .2, -9); fov = 33; }
      else { tp.set(b.z > -(LANE - 4.5) ? b.x * .75 : tp.x * .985, .92 - .16 * Math.min(1, -b.z / 12), z); tl.set(b.x * .4, b.z < -(LANE - 6) ? .13 : .2, Math.max(b.z - 3.4, -(LANE + .5))); fov = b.z < -(LANE - 6) ? 33 : 38; }
      if (st.mode === 'roll') { A.blob.position.set(b.x, b.y < .09 ? -.07 : .0025, b.z); A.blob.scale.setScalar(1); } else { A.blob.position.set(b.x, .0025, b.z); if (b.z < -END + .1) A.blob.visible = false; }
    } else if (st.mode === 'clear') {
      if (st.fast > 1 && st.rep === 1.9) st.rep = 0;
      if (st.rep > 0 && st.t > .7) {
        if (st.fast > 1) st.rep = .0001;
        const n = st.rec.length, i = Math.min(n - 1, (1.9 - st.rep) * 34 | 0), F = st.rec[i];
        const put = (o, f) => { o.position.set(f[0], f[1], f[2]); o.quaternion.set(f[3], f[4], f[5], f[6]); };
        if (st.rep === 1.9) { st.keep = A.pins.map(q => [q.position.clone(), q.quaternion.clone()]); const s = pk(p); tp.set(-s * .62, .62, -(LANE - 1.05)); tl.set(s * .05, .12, -(LANE + .5)); fov = 46; cut(); $('msg').classList.add('low'); }
        st.rep -= dt; st.t = .7001; put(A.ball, F[0]); A.ball.visible = true; F.slice(1).forEach((f, k) => f && put(A.pins[k], f)); tp.x += dt * .09 * pk(p);
        if (st.rep <= 0) { st.rep = 0; A.ball.visible = false; st.keep.forEach((k, j) => { A.pins[j].position.copy(k[0]); A.pins[j].quaternion.copy(k[1]); }); }
      } else {
        const T0 = (st.t - 1 - (st.win ? 1 : 0)) * st.fast * 1.25; const dz = -(LANE - .34), lift = (a, b) => clamp((T0 - a) / (b - a), 0, 1), e = u => u * u * (3 - 2 * u);
        if (st.win && st.t > .45) { if (!st.cutw) { st.cutw = 1; st.t2 = 0; const h = c.hand; tp.set(-h * .5, 1.5, 5.1); tl.set(h * .1, 1.28, .6); fov = 30; cut(); $('msg').classList.add('low'); } else tp.z -= dt * .12; }
        else { tp.set(0, .84, -(LANE - 3.3)); tl.set(0, .16, -(LANE + .45)); fov = 33; }
        if (T0 > 0 && !from.length) A.pins.forEach((q, i) => from[i] = q.position.clone());
        A.rake.position.y = 1.2 - 1.14 * e(lift(0, .35)) + 1.14 * e(lift(2.1, 2.5)); A.rake.position.z = dz - 1.25 * e(lift(.75, 1.45)) + 1.25 * e(lift(1.45, 1.95));
        if (T0 > 0) A.pins.forEach((q, i) => {
          const s = st.stand[i]; if (s && T0 < 1.7) q.position.y = from[i].y + 1.3 * e(lift(.3, .75));
          else if (!s && T0 < 1.7) { if (q.position.z > A.rake.position.z - .12 && T0 > .75) q.position.z = A.rake.position.z - .12; if (T0 > 1.45) q.visible = false; }
          if (T0 >= 1.7) { const n = st.next[i]; q.visible = !!n; if (n) { q.quaternion.set(0, 0, 0, 1); q.position.set(n[0], CG + 1.3 * (1 - e(lift(1.75, 2.35))), n[1]); } }
        });
        if (T0 > 2.6) { from.length = 0; st.pins = st.next; A.rake.position.set(0, 1.2, dz); st.cutw = 0; $('msg').classList.remove('low'); st.win = 0; const f = st.after; st.after = null; f(); }
      }
    }
    if (st.mode !== 'menu') person3d(dt);
  }
  const on = (i, v) => $(i).style.opacity = v ? 1 : 0, m = st.mode, hm = m !== 'menu' && me()?.human;
  A.aim.visible = hm && m === 'aim';
  on('tophud', m !== 'menu'); on('ballhud', hm && m === 'aim'); on('lanemap', hm && m === 'aim'); on('gauge', hm && m === 'aim');
  // The pin rack (standing pins so far this frame) only matters once there is something to show -
  // the second throw of a frame (docs/plan/design/design.js#11), never the first.
  on('rack', m !== 'menu' && m !== 'clear' && !!me() && !me().fresh);
  on('stat', m === 'clear' && st.tabHeld && !!st.shot && me()?.human && !st.cutw); on('aimstrip', hm && m === 'aim' && st.aimStripT > 0);
  if (rollG) rollG.gain.setTargetAtTime(m === 'roll' ? .16 + .02 * st.lane.speed + (st.lane.gutter ? .2 : 0) : 0, ac.currentTime, .05);
  A.front.intensity = m === 'menu' && ui.s !== 'title' || m === 'clear' && st.win ? 14 : 42;
  A.sparks(dt * (st.stop > 0 ? .1 : st.slow));
  const k = 1 - Math.exp(-dt * (m === 'roll' ? 6 : 4.5)); cp.lerp(tp, k); cl.lerp(tl, k); cam.fov += (fov - cam.fov) * k; st.shake *= Math.exp(-dt * 7);
  const q = reduced ? 0 : st.shake; cam.position.set(cp.x + (Math.random() - .5) * q, cp.y + (Math.random() - .5) * q, cp.z); cam.lookAt(cl); cam.updateProjectionMatrix();
  if (m === 'roll' || m === 'deck') { A.follow.position.set(A.ball.position.x + .5, 2.2, A.ball.position.z + .9); A.follow.target.position.copy(A.ball.position); }
  else if (m !== 'menu') { const g = me().m; A.follow.position.set(g.G.position.x + 1.4, 3.1, st.win ? 3.4 : 5.2); A.follow.target.position.set(g.G.position.x, 1.1, st.win ? .9 : Math.max(.6, g.G.position.z - (m === 'swing' ? 2 : 0))); }
  A.follow.intensity = m === 'roll' || m === 'deck' ? 7 : m === 'menu' ? (ui.s === 'bag' ? 14 : 11) : st.win ? 12 : 20; A.follow.distance = m === 'roll' || m === 'deck' ? 6 : 9;
}
function sync() { st.deck.pins.forEach((p, i) => { if (!p) return; const t = p.translation(), r = p.rotation(); A.pins[i].position.set(t.x, t.y, t.z); A.pins[i].quaternion.set(r.x, r.y, r.z, r.w); }); const t = st.deck.ball.translation(), r = st.deck.ball.rotation(); A.ball.position.set(t.x, t.y, t.z); A.ball.quaternion.set(r.x, r.y, r.z, r.w); }
function syncPinsVisual(standing) { from.length = 0; A.pins.forEach((p, i) => { const s = standing[i]; p.visible = !!s; p.quaternion.set(0, 0, 0, 1); if (s) p.position.set(s[0], CG, s[1]); }); A.rake.position.set(0, 1.2, -(LANE - .34)); }
function resetPins() { st.pins = RACK(); syncPinsVisual(st.pins); }

// -- menus
let ui = {s: 'title', i: 0}, pick = [0, 8], bags = [], show3d = null, busy = 0;
const MENU = [['CPU와 대결', 'cpu'], ['한 노트북에서 둘이 대결', 'two'], ['혼자 연습', 'solo'], ['온라인 1:1', 'online']];
const need = () => (game.kind === 'solo' || game.kind === 'online') ? 1 : 2;
const who = k => (game.kind === 'solo' || game.kind === 'online') ? '내' : game.kind === 'cpu' ? (k ? 'CPU' : '내') : (k ? '2번 선수' : '1번 선수');
function show(s, k = 0) { ui = {s, i: 0, k, sel: []}; st.mode = 'menu'; document.body.classList.add('menu'); $('msg').style.opacity = 0; if (s === 'char') ui.i = pick[k]; if (s === 'bag') { ui.sel = [...(bags[k] || bestBag(pick[k]))]; ui.i = ui.sel[0]; } if (s === 'setup') ui.i = rows().length; view(); }
const rows = () => [...(game.kind === 'cpu' ? [['CPU 실력', 'lv']] : []), ['프레임 수', 'N']];
const rval = k => k === 'lv' ? ['쉬움', '보통', '어려움'][game.lv] : `${game.N}프레임`;

// -- UI.2: title, player, ball, setup screens on the stage2 overlay (docs/plan/UI.md#menu).
// One line per player, no jobs/difficulty/axis numbers (ROSTER.md already dropped those).
const QUOTES = ['거의 휘지 않고 곧게 갑니다.', '손목을 고정하고 던지는 정통파. 휘는 양이 늘 일정합니다.', '빠르고 묵직한 왼손 공입니다.', '어떤 레인에서도 무난한 왼손잡이입니다.', '남들과 반대 방향으로 휩니다.', '가벼운 공을 팽이처럼 돌립니다.', '두 손으로 강하게 감습니다. 회전이 가장 많습니다.', '핀 앞에서 급하게 꺾이는 왼손 투핸드입니다.', '손목을 털어 큰 각도로 꺾습니다.', '엄지를 빼고 던져 회전이 많습니다.'];
const BAG_SLOTS = 3; // 3 now, 2 after S2.5 (docs/plan/UI.md#menu)
const TIER_COLOR = {하드볼: '#8b95b8', 우레탄: '#35c9a5', 입문: '#58c13f', 중급: '#3a9cf0', 고급: '#c052f0'};
const tierColor = g => TIER_COLOR[g.split(' ')[0]] || '#888';
let stage2el;
const getStage2 = () => stage2el ??= mountStage($('stage2'));
const s2err = msg => { const e = document.getElementById('s2msg'); if (e) e.textContent = msg; };
function vsPlateHTML(label, img) {
  return `<div class="s2-vsplate">${img ? `<img src="char/${img}_p.jpg" alt="">` : `<div class="ph">?</div>`}<div class="name">${label}</div></div>`;
}
// Six small decorative pins scattered over the striped background (docs/plan/design/design.js#01).
const TITLE_PINS = [[196, 330, .36, -38], [1246, 322, .36, 36], [120, 130, .24, 24], [1330, 126, .24, -28], [330, 120, .2, -70], [1118, 96, .2, 64]];
function renderTitle(st2) {
  st2.innerHTML = artSvg(520) +
    burstSvg(1440, 810, [[720, 255, 620, 290, 22, .76, '#0b1440'], [720, 245, 590, 268, 22, .76, YEL], [720, 245, 520, 226, 22, .8, '#ff9d1c']]) +
    TITLE_PINS.map(([x, y, s, r]) => { const sz = 622 * s; return `<div style="position:absolute;left:${x - sz / 2}px;top:${y - sz / 2}px">${pinSvg(sz, r)}</div>`; }).join('') +
    `<div style="position:absolute;left:50%;top:40px;transform:translateX(-50%)">${logoSvg(560, 236)}</div>` +
    `<button id="s2set" class="btn blue" style="position:absolute;right:40px;top:30px;width:118px;height:48px;font-size:15px;gap:6px">${icon('set', 18, WH, 2.6)}설정</button>` +
    `<div style="position:absolute;left:0;right:0;bottom:60px;display:flex;justify-content:center;gap:24px">` +
    // docs/plan/UI.md#menu: "CPU와 대결, 둘이서 대결, 혼자 연습, 온라인 대결" - the approved short labels
    // (MENU[i][1] still carries the internal game.kind value used everywhere else).
    MENU.map((m, i) => `<button data-i="${i}" class="s2-card${i === ui.i ? ' on' : ''}" style="width:262px;height:164px">${icon(['cpu', 'duo', 'solo', 'net'][i], 44, i === ui.i ? WH : YEL, 1.9)}<b>${['CPU와 대결', '둘이서 대결', '혼자 연습', '온라인 대결'][i]}</b><span>${['실력을 골라 한 판', '한 컴퓨터에서 번갈아', '편하게 몸풀기', '링크로 친구 초대'][i]}</span></button>`).join('') +
    `</div>`;
  st2.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { ui.i = +b.dataset.i; audio(); enter(); });
  $('s2set').onclick = () => nextQ();
}
function infoGaugeRow(iconKey, label, value, pct) {
  return `<div class="s2-gauge-row"><span class="lbl">${icon(iconKey, 18, YEL, 2.4)} ${label}</span>${value ? `<span class="val">${value}</span>` : ''}${segGauge(10, pct)}</div>`;
}
function renderChar(st2) {
  const c = PEOPLE[ui.i];
  st2.innerHTML = headerHTML({title: `${who(ui.k)} 선수 선택`, step: 0}) +
    `<div class="s2-plate" style="left:48px;top:150px;width:400px;height:400px"></div>` +
    `<div class="s2-info">` +
    `<div class="s2-tag" style="background:${RED};left:0;top:0">${c.st}</div><div class="s2-tag" style="background:#1d46d8;left:134px;top:0">${c.hand > 0 ? '오른손' : '왼손'}</div>` +
    `<h1>${c.n}</h1><p class="quote">${QUOTES[ui.i]}</p>` +
    infoGaugeRow('speed', '속도', `${c.v}km/h`, clamp(Math.round((c.v - 22) / 9 * 10), 1, 10)) +
    infoGaugeRow('spin', '회전', `${c.rpm}rpm`, clamp(Math.round(c.rpm / 560 * 10), 1, 10)) +
    `</div>` +
    `<div class="s2-stripplate"></div>` +
    `<div class="s2-roster"><div class="row">${PEOPLE.map((p, i) => `<button data-i="${i}" class="${i === ui.i ? 'on' : ''}"><img src="char/${p.id}_p.jpg" alt="${p.n}"></button>`).join('')}</div></div>` +
    `<div class="s2-pick" style="left:${294 + 96 * ui.i - 69}px;top:656px"><img src="char/${c.id}_p.jpg" alt=""><div class="frame"></div><div class="nm">${c.n}</div></div>` +
    btn({x: 1222, y: 700, w: 186, h: 62, label: '다음', kind: 'red', fs: 25, arrow: 1, id: 's2next'});
  $('hdrBack').onclick = back; $('s2next').onclick = enter;
  st2.querySelectorAll('.s2-roster button').forEach(b => b.onclick = () => { ui.i = +b.dataset.i; audio(); view(); });
  want(ui.i, ui.k === 1 && pick[0] === ui.i);
}
function renderBag(st2) {
  const b = BALLS[ui.i], my = ui.sel.filter(i => !BALLS[i].hard).length, hd = ui.sel.length - my, ok = my === 2 && hd === 1;
  const g1 = clamp(Math.round((b.muO - .02) / .032 * 10), 1, 10), g2 = clamp(Math.round(b.muD * b.lat / .31 * 10), 1, 10);
  st2.innerHTML = headerHTML({title: `${who(ui.k)} 볼 가방`, step: 1}) +
    `<div class="s2-plate" style="left:48px;top:150px;width:400px;height:420px"></div>` +
    `<div class="s2-info" style="top:150px">` +
    `<div class="s2-tag" style="background:${tierColor(b.g)};left:0;top:0;color:#0b1440">${b.g}</div>` +
    `<h1 style="margin-top:86px">${b.n}</h1>` +
    infoGaugeRow('speed', '오일에서 잡는 힘', '', g1) +
    infoGaugeRow('spin', '핀 앞에서 꺾이는 힘', '', g2) +
    `</div>` +
    `<div class="s2-plate" style="left:1120px;top:150px;width:272px;height:230px"></div>` +
    `<div class="s2-bag-list" style="left:1140px;top:170px;width:232px"><div class="lbl">내 가방 <span style="color:${YEL}">${ui.sel.length}/${BAG_SLOTS}</span></div>` +
    ui.sel.map(i => `<div class="item">${ballSvg(i, 28)}<b>${BALLS[i].n}</b></div>`).join('') +
    `</div>` +
    `<div class="s2-stripplate"></div>` +
    // The current ball's own yellow ring (drawn into the svg itself, like design.js#ball) is enough
    // of a "selected" cue - no extra white box around it.
    `<div class="s2-balls"><div class="row">${BALLS.map((x, i) => { const picked = ui.sel.includes(i), cur = i === ui.i; return `<button data-i="${i}" class="slot${picked ? ' on' : ''}"><span class="pick">✓</span>${ballSvg(i, cur ? 84 : 64, cur ? YEL : undefined)}<i style="background:${tierColor(x.g)}"></i></button>`; }).join('')}</div></div>` +
    btn({x: 1222, y: 700, w: 186, h: 62, label: '다음', kind: 'red', fs: 25, arrow: 1, id: 's2next', disabled: !ok});
  $('hdrBack').onclick = back; $('s2next').onclick = () => { if (ok) enter(); };
  st2.querySelectorAll('.s2-balls button').forEach(bn => bn.onclick = () => { ui.i = +bn.dataset.i; audio(); toggle(); view(); });
}
function renderSetup(st2) {
  const r = rows();
  const vs = game.kind === 'solo' ? '' : `<div class="s2-vs">${vsPlateHTML(PEOPLE[pick[0]].n, PEOPLE[pick[0]].id)}<b class="vtext">VS</b>${game.kind === 'two' ? vsPlateHTML(PEOPLE[pick[1]].n, PEOPLE[pick[1]].id) : vsPlateHTML('랜덤 상대')}</div>`;
  st2.innerHTML = artSvg(480) + headerHTML({title: '경기 설정', step: 2}) +
    (game.kind === 'solo' ? '' : `<div class="s2-vsburst" style="position:absolute;left:50%;top:60px;transform:translate(-50%,-50%)">${burstSvg(220, 200, [[110, 100, 108, 96, 14, .72, '#0b1440'], [110, 100, 94, 82, 14, .72, YEL]])}</div>`) +
    vs +
    `<div class="s2-rows">${r.map(([label, key], i) => `<div class="s2-row" style="outline:${ui.i === i ? `3px solid ${YEL}` : 'none'};outline-offset:6px;padding:4px"><b>${label}</b><div class="opts">${(key === 'lv' ? ['쉬움', '보통', '어려움'] : ['5프레임', '10프레임']).map((o, oi) => `<button data-row="${i}" data-opt="${oi}" class="${(key === 'lv' ? game.lv : (game.N === 10 ? 1 : 0)) === oi ? 'on' : ''}">${o}</button>`).join('')}</div></div>`).join('')}</div>` +
    btn({x: 570, y: 692, w: 300, h: 78, label: busy ? '불러오는 중' : '경기 시작', kind: 'red', fs: 28, id: 's2start', disabled: !!busy, extra: ui.i === r.length ? `outline:3px solid ${YEL};outline-offset:4px` : ''});
  $('hdrBack').onclick = back; $('s2start').onclick = start;
  st2.querySelectorAll('.s2-row button').forEach(b => b.onclick = () => {
    const i = +b.dataset.row, oi = +b.dataset.opt, key = r[i][1];
    if (key === 'lv') game.lv = oi; else game.N = oi === 0 ? 5 : 10;
    try { localStorage.bowl = JSON.stringify({N: game.N, lv: game.lv}); } catch {}
    view();
  });
}
const S2_SCREENS = ['title', 'char', 'bag', 'setup']; // UI.2: new design, mouse + keyboard, no help bars
function view() {
  const s = ui.s;
  if (s === 'online' || S2_SCREENS.includes(s)) {
    $('ui').style.display = 'none';
    const st2 = getStage2(); $('stage2').style.display = 'block';
    if (s === 'online') {
      const session = onl;
      renderOnline(st2, {...onl, photo: onl.status === 'created-waiting' ? 'james' : PEOPLE[pick[0]].id}, {
        back, retry: () => enterOnline(onl.N),
        logout: () => { if (onl === session && game.kind === 'online') leaveOnline(); }
      });
    } else if (s === 'title') renderTitle(st2); else if (s === 'char') renderChar(st2); else if (s === 'bag') renderBag(st2); else renderSetup(st2);
    return;
  }
  $('stage2').style.display = 'none';
  const u = $('ui'); u.style.display = ''; u.className = 's-' + s; const K = (...a) => `<footer>${a.join('')}</footer>`;
  if (s === 'end') { const t = PL.map(totalOf), w = PL[st.winner]; u.innerHTML = `<h1>${PL.length > 1 ? `${w.name} 승리` : `${t[0]}점`}</h1>${onl.endReason ? `<p class="d">${onl.endReason}</p>` : ''}${PL.length > 1 ? `<p class="big">${PL.map((p, i) => `${p.name} ${t[i]}`).join(' : ')}</p>` : ''}<nav>${['다시 하기', '캐릭터 다시 고르기', '처음 화면'].map((x, i) => `<button data-i="${i}" class="${i === ui.i ? 'on' : ''}">${x}</button>`).join('')}</nav>` + K(kb(['↑', '↓'], '고르기'), kb(['Enter'], '결정')); }
  if (s === 'pause') u.innerHTML = `<h2>잠시 멈춤</h2><nav>${['계속하기', '처음 화면으로 나가기'].map((x, i) => `<button data-i="${i}" class="${i === ui.i ? 'on' : ''}">${x}</button>`).join('')}</nav>` + K(kb(['↑', '↓'], '고르기'), kb(['Enter'], '결정'));
  u.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { ui.i = +b.dataset.i; audio(); b.blur(); enter(); });
}
function want(i, alt) { show3d = null; const id = i + (alt ? 'b' : ''); want.id = id; getModel(i, alt).then(m => { if (want.id === id && ui.s === 'char') show3d = m; }, () => { if (want.id === id) s2err('이 캐릭터 모형을 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 다시 골라 주세요.'); }); }
function toggle() { const i = ui.i, h = !!BALLS[i].hard, k = ui.sel.indexOf(i); if (k < 0) { const same = ui.sel.filter(j => !!BALLS[j].hard === h); if (same.length >= (h ? 1 : 2)) ui.sel.splice(ui.sel.indexOf(same[0]), 1); ui.sel.push(i); } }
function change(d) { const k = rows()[ui.i][1]; if (k === 'lv') game.lv = (game.lv + d + 3) % 3; else if (k === 'N') game.N = game.N === 10 ? 5 : 10; try { localStorage.bowl = JSON.stringify({N: game.N, lv: game.lv}); } catch {} view(); }
function enter() {
  const s = ui.s, i = ui.i, k = ui.k; click();
  if (s === 'title') { game.kind = MENU[i][1]; if (game.kind === 'online') enterOnline(); else show('char', 0); }
  else if (s === 'char') { if (pick[k] !== i) bags[k] = null; pick[k] = i; if (k + 1 < need()) show('char', k + 1); else show('bag', 0); }
  else if (s === 'bag') {
    const my = ui.sel.filter(i => !BALLS[i].hard), hd = ui.sel.filter(i => BALLS[i].hard); if (my.length !== 2 || hd.length !== 1) return;
    bags[k] = [...my, ...hd];
    if (game.kind === 'two' && k === 0) show('bag', 1);
    else if (game.kind === 'online') { Net.send({t: 'pick', charIdx: pick[0], bag: bags[0]}); Net.send({t: 'ready'}); onl.status = 'waiting-start'; show('online'); }
    else show('setup');
  }
  else if (s === 'setup') { if (i < rows().length) change(1); else start(); }
  else if (s === 'end') { if (i === 0) start(); else if (i === 1) show('char', 0); else show('title'); }
  else if (s === 'pause') { if (i === 0) resume(); else { PL = []; resetPins(); show('title'); } }
}
function back() {
  const s = ui.s, k = ui.k;
  if (s === 'char' && game.kind === 'online') leaveOnline();
  else if (s === 'char') k ? show('char', 0) : show('title');
  else if (s === 'bag') k ? show('bag', 0) : show('char', need() - 1);
  else if (s === 'setup') show('bag', game.kind === 'two' ? 1 : 0);
  else if (s === 'pause') resume();
  else if (s === 'online') leaveOnline();
}
function leaveOnline() {
  if (Net.roomCodeFromPath()) history.replaceState(history.state, '', '/' + location.search + location.hash);
  stopReconnect(); Net.close(); Net.clearSession();
  onl = {status: 'idle', code: null, token: null, you: 0, opponentName: null, error: null, lastResult: null, endReason: null};
  show('title');
}
function pause() { if (st.mode === 'menu' || st.mode === 'load') return; st.held = st.mode; st.heldT = st.t; show('pause'); }
function resume() { document.body.classList.remove('menu'); st.mode = st.held; st.t = st.heldT; hud(); }
async function start() {
  if (busy) return; busy = 1; if (ui.s === 'setup') view();
  try {
    const n = need(), ms = []; for (let k = 0; k < n; k++) ms.push(await getModel(pick[k], k === 1 && pick[0] === pick[1]));
    hideAll(); await Promise.resolve();
    PL = ms.map((m, k) => {
      const c = pick[k], bag = game.kind === 'cpu' && k === 1 ? bestBag(c) : [...(bags[k] || bestBag(c))], nm = PEOPLE[c].n;
      return {c, m, bag, b: 0, human: !(game.kind === 'cpu' && k === 1), name: game.kind === 'cpu' ? (k ? `CPU ${nm}` : nm) : (pick[0] === pick[1] && n > 1 ? `${nm} ${k + 1}` : nm), rolls: [], fresh: true, oil: newOil(), aim: {board: 20, ang: 0}, u: 0, extra: null, throws: 0};
    });
    PL.forEach(p => p.bag.forEach(mat));
    st.cur = 0; st.off2 = false; st.win = 0; st.cutw = 0; st.after = null; st.deck?.free(); st.deck = null; guide.k = ''; st.rep = 0; resetPins(); document.body.classList.remove('menu'); $('stage2').style.display = 'none';
    game.seed = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0; game.rng = makeRng(game.seed);
    turn(0);
    if (game.kind === 'solo') say('연습 모드', '화살표로 조준하고 Space로 던지세요. 결과를 보고 다음 투구를 고쳐 보세요.', 3400);
  } catch (e) { console.error(e); s2err('캐릭터를 불러오지 못했습니다. 인터넷 연결을 확인하고 경기 시작을 다시 눌러 주세요.'); }
  busy = 0; if (ui.s === 'setup') view();
}
// -- online 1:1: the server owns turn order, frame, score and oil state (server/rooms.js runs the
// exact same shared/physics.js + shared/rules.js code). This client only sends the thrower's inputs
// and replays whatever the network tells it; see client/src/net.js for the transport.
// A dropped socket during a match retries with backoff until the server's own reconnect window
// closes the room; the server side of 'resume'/'resync' already works, this only has to keep
// calling it. RECONNECT_WINDOW_MS must match RECONNECT_SECONDS in server/rooms.js.
const RECONNECT_WINDOW_MS = 60000, RECONNECT_DELAYS = [500, 1000, 2000, 4000];
let reconnecting = false, reconnectDeadline = 0, reconnectN = 0, reconnectTimer = null;
function stopReconnect() { reconnecting = false; clearTimeout(reconnectTimer); reconnectTimer = null; }
function giveUpReconnect(reason) {
  stopReconnect(); Net.clearSession();
  onl.endReason = reason; st.winner = 1 - onl.you; st.mode = 'menu'; show('end');
}
function nextDelay() { const d = RECONNECT_DELAYS[reconnectN] ?? 5000; if (reconnectN < RECONNECT_DELAYS.length) reconnectN++; return d; }
async function tryResume() {
  if (!reconnecting) return;
  const session = Net.loadSession();
  if (!session) { giveUpReconnect('세션 정보를 찾을 수 없어 경기가 종료되었습니다'); return; }
  try { if (!Net.isOpen()) await Net.connect(); Net.send({t: 'resume', code: session.code, token: session.token, protocol: PROTOCOL}); } catch {}
  if (!reconnecting) return; // resumed, or gave up, while connecting
  if (Date.now() >= reconnectDeadline) { giveUpReconnect('연결이 끊겨 경기가 종료되었습니다'); return; }
  reconnectTimer = setTimeout(tryResume, nextDelay());
}
function startReconnect() {
  if (reconnecting) return;
  reconnecting = true; reconnectN = 0; reconnectDeadline = Date.now() + RECONNECT_WINDOW_MS;
  say('연결이 끊겼습니다', '다시 연결을 시도합니다', 2000);
  reconnectTimer = setTimeout(tryResume, nextDelay());
}
let netHandlersRegistered = false;
function registerNetHandlers() {
  if (netHandlersRegistered) return; netHandlersRegistered = true;
  Net.on('room', m => {
    onl.code = m.code; onl.you = m.you; onl.token = m.token; onl.error = null;
    onl.opponentName = m.names[1 - m.you];
    Net.saveSession(m.code, m.token, onl.id);
    if (onl.you === 0) { onl.status = 'created-waiting'; view(); } else { onl.status = 'ready'; show('char', 0); }
  });
  Net.on('opponentJoined', m => { onl.opponentName = m.name; if (onl.you === 0) show('char', 0); });
  Net.on('error', m => {
    onl.status = 'error'; onl.error = m.code === 'stale_client' ? '새 버전이 올라왔습니다. 새로고침 해주세요.' : m.code;
    if (reconnecting && (m.code === 'bad_token' || m.code === 'room_not_found')) { giveUpReconnect('경기를 더 이상 이어갈 수 없어 종료되었습니다'); return; }
    if (ui.s === 'online') view();
  });
  Net.on('start', onNetStart);
  Net.on('throwInput', onNetThrowInput);
  Net.on('result', m => { onl.lastResult = m; });
  Net.on('end', onNetEnd);
  Net.on('resync', onNetResync);
  Net.on('message', m => say(m.text, '', 2600));
  Net.on('opponentReconnected', () => say('상대가 다시 연결했습니다', '', 1500));
  Net.on('_close', ev => {
    if (game.kind !== 'online' || st.mode === 'menu') return;
    if (ev && [1000, 1008, 1009].includes(ev.code)) return; // closed on purpose (idle, rate limit, oversized) - never retry
    startReconnect();
  });
}
async function enterOnline(N = 10) {
  const codeFromUrl = Net.roomCodeFromPath();
  game.kind = 'online'; onl.N = N; onl.status = codeFromUrl ? 'joining' : 'connecting';
  show('online');
  const screen = ui;
  try {
    const id = await onlineAccount();
    if (ui !== screen) return;
    onl.id = id;
    if (!id) { onl.status = 'login'; view(); return; }
    if (!Net.isOpen()) await Net.connect();
    if (ui !== screen) return;
    registerNetHandlers();
    const existing = Net.loadSession();
    const canResume = existing?.id === id && (!codeFromUrl || existing.code === codeFromUrl);
    if (!canResume) Net.clearSession();
    if (canResume) Net.send({t: 'resume', code: existing.code, token: existing.token, protocol: PROTOCOL});
    else if (codeFromUrl) { onl.code = codeFromUrl; onl.status = 'joining'; view(); Net.send({t: 'join', code: codeFromUrl, protocol: PROTOCOL}); }
    else Net.send({t: 'create', N, protocol: PROTOCOL});
  } catch (e) {
    if (ui !== screen) return;
    onl.status = 'error'; onl.error = e instanceof Error ? e.message : '서버에 연결하지 못했습니다'; view();
  }
}
async function onNetStart(m) {
  const session = onl;
  stopReconnect(); onl.endReason = null;
  const ms = await Promise.all(m.players.map((pl, i) => getModel(pl.charIdx, m.players[0].charIdx === m.players[1].charIdx && i === 1)));
  if (onl !== session) return;
  hideAll(); await Promise.resolve();
  PL = m.players.map((pl, i) => ({
    c: pl.charIdx, m: ms[i], bag: pl.bag, b: 0, human: i === onl.you, net: i !== onl.you, name: pl.name,
    rolls: [], fresh: true, oil: newOil(), aim: {board: 20, ang: 0}, u: 0, extra: null, throws: 0
  }));
  PL.forEach(p => p.bag.forEach(mat));
  game.N = m.N; st.off2 = false; st.win = 0; st.cutw = 0; st.after = null; st.deck?.free(); st.deck = null; guide.k = ''; st.rep = 0; pendingThrows = [];
  resetPins(); document.body.classList.remove('menu'); $('stage2').style.display = 'none';
  turn(m.cur);
}
// Queue of opponent throws received before we were ready to animate them (real network latency
// can land a 'throwInput' while this client is still mid-animation on the previous throw).
let pendingThrows = [];
function applyNetThrow(p, m) {
  p.b = m.ballSlot; st.power = m.power;
  Object.assign(aimOf(p), {board: m.board, ang: m.ang});
  st.mode = 'swing'; st.t = 0; throwView(p, 0); cut();
}
function onNetThrowInput(m) {
  if (!PL.length) return;
  const p = PL[m.by]; if (!p) return;
  if (m.by === onl.you) {
    // The server's echo of our own manual throw - we already started animating it locally the
    // instant we sent 'throw', so st.mode is already past 'aim' and this is a no-op. If instead the
    // 40s clock ran out without us throwing (m.auto), we are still in 'aim' (maybe mid gauge-hold)
    // and must cancel the hold and play the server's forced throw ourselves.
    if (st.mode === 'aim' && st.cur === m.by) { if (st.holding) cancelHold(); applyNetThrow(p, m); }
    return;
  }
  if (!p.net) return;
  if (st.mode === 'aim' && st.cur === m.by) applyNetThrow(p, m);
  else pendingThrows.push(m);
}
function onNetEnd(m) {
  // A normal match end is already reached locally once this client's own deterministic finish()
  // computes the same final scores (mirrors the server exactly) - forcing it here too could cut off
  // this client's own in-flight animation for the deciding throw before it records the last roll.
  // Only a forfeit (no corresponding local throw to trigger it) needs to be driven from the network.
  if (!m.forfeit) return;
  stopReconnect();
  st.mode = 'menu'; st.winner = m.winner; onl.forfeit = true; onl.endReason = '상대방의 연결이 끊어져 승리했습니다'; show('end');
}
async function onNetResync(m) {
  const session = onl;
  stopReconnect(); onl.endReason = null;
  onl.you = m.you; onl.code = m.code; game.kind = 'online'; game.N = m.N;
  if (m.phase === 'lobby') {
    onl.opponentName = m.players[1 - m.you].name;
    if (onl.opponentName) show('char', 0);
    else { onl.status = 'created-waiting'; show('online'); }
    return;
  }
  const ms = await Promise.all(m.players.map((pl, i) => getModel(pl.charIdx, m.players[0].charIdx === m.players[1].charIdx && i === 1)));
  if (onl !== session) return;
  hideAll(); await Promise.resolve();
  PL = m.players.map((pl, i) => ({
    c: pl.charIdx, m: ms[i], bag: pl.bag, b: pl.fresh ? 0 : 2, human: i === onl.you, net: i !== onl.you, name: pl.name,
    rolls: pl.rolls, fresh: pl.fresh, oil: new Float32Array(pl.oil), aim: {board: 20, ang: 0}, u: 0, extra: null, throws: pl.rolls.length
  }));
  PL.forEach(p => p.bag.forEach(mat));
  st.off2 = m.phase === 'off2'; st.win = 0; st.cutw = 0; st.after = null; st.deck?.free(); st.deck = null; guide.k = ''; st.rep = 0; pendingThrows = [];
  st.pins = m.pins; syncPinsVisual(st.pins); document.body.classList.remove('menu'); $('stage2').style.display = 'none';
  turn(m.cur);
}

// -- background 3D behind the menu
let shown = null;
function stage(dt) {
  const s = ui.s, t = st.clock; A.aim.visible = false; if (s === 'pause') return;
  const m = s === 'char' ? show3d : s === 'end' ? PL[st.winner].m : null; if (shown && shown !== m) shown.G.visible = false; if (s !== 'end') PL.forEach(p => p.m.G.visible = false); else PL.forEach(p => { if (p.m !== m) p.m.G.visible = false; }); shown = m; A.ball.visible = A.blob.visible = false;
  if (s === 'bag') { A.ball.visible = true; A.ball.material = mat(ui.i); A.ball.position.set(.0, 1.12, 3.0); A.ball.rotation.set(.5, t * .7, 0); tp.set(.0, 1.2, 3.95); tl.set(.0, 1.12, 0); fov = 34; A.follow.position.set(1.2, 2.4, 4.2); A.follow.target.position.copy(A.ball.position); }
  else if (m) {
    m.G.visible = true; m.G.position.set(s === 'end' ? .55 : -.12, 0, 1.5); m.G.rotation.y = s === 'end' ? -.2 : Math.sin(t * .45) * .55; const bl = s === 'char'; pose(m.R, 0, {idle: 1, t, ball: bl, win: s === 'end' ? 1 : 0});
    if (bl) { A.ball.visible = true; A.ball.material = mat(bestBag(ui.i)[0]); A.ball.position.copy(m.R.ball).applyAxisAngle(new T.Vector3(0, 1, 0), m.G.rotation.y).add(m.G.position); gripBall(m, PEOPLE[ui.i]); }
    // The 02 player screen now has an 84px header and a 170px bottom strip (UI.2) eating into the
    // vertical frame that the old full-bleed camera assumed - pull back and look a little higher so
    // the whole bowler clears both, instead of his head sitting behind the header.
    if (s === 'char') { tp.set(-.12, 1.5, 8.6); tl.set(-.12, 1.05, 1.5); fov = 36; }
    else { tp.set(-.12, 1.28, 5.7); tl.set(-.12, 1.0, 1.5); fov = 40; }
    A.follow.position.set(1.3, 2.7, 4.4); A.follow.target.position.set(0, 1.15, 1.5);
  }
  else { tp.set(Math.sin(t * .12) * 1.1, 1.15 + Math.sin(t * .09) * .2, 3.4); tl.set(0, .5, -10); fov = 34; }
}
// -- keyboard: reads key position (event.code), not the character, so it works regardless of 한/영 state
addEventListener('keydown', e => {
  if (st.mode === 'menu' && ui.s === 'online') { if (e.code === 'Escape') back(); return; }
  const c = e.code; if (/^(Space|Arrow|Enter|Tab)/.test(c) && c !== 'Tab') e.preventDefault(); if (st.mode === 'load') return; audio();
  if (c === 'KeyG' && !e.repeat) { nextQ(); return; }
  if (st.mode === 'menu') {
    const s = ui.s, n = {title: MENU.length, char: 10, bag: 10, setup: rows().length + 1, end: 3, pause: 2}[s];
    if (c === 'Enter' || c === 'NumpadEnter' || (c === 'Space' && s !== 'bag')) { if (!e.repeat) enter(); return; }
    if (c === 'Escape') { back(); return; }
    if (s === 'bag' && c === 'Space') { toggle(); click(); view(); return; }
    if (!n) return;
    let d = 0; if (s === 'char') d = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -5, ArrowDown: 5}[c] || 0; else d = {ArrowUp: -1, ArrowDown: 1}[c] || 0;
    if (s === 'setup' && (c === 'ArrowLeft' || c === 'ArrowRight') && ui.i < rows().length) { change(c === 'ArrowRight' ? 1 : -1); return; }
    if (d) { ui.i = (ui.i + d + n) % n; click(); view(); }
    return;
  }
  if (c === 'Escape') { if (st.holding) cancelHold(); else pause(); return; }
  if (c === 'Slash' && !e.repeat) { openHelp(); return; }
  const p = me(); if (c === 'Tab') { e.preventDefault(); if (!e.repeat) { st.tabHeld = true; if (st.mode === 'aim' && p.human) { oilM.visible = !oilM.visible; if (oilM.visible) drawOil(); } if (st.mode === 'clear') hud(); } return; }
  if (st.mode === 'clear') { if (c === 'Space' && !e.repeat) st.fast = 2.6; return; }
  if (!p.human || st.mode !== 'aim') return;
  // The first arrow key (stance or spot) glides the camera once to the lane view and holds it
  // there until release; Q/Tab never move it. docs/plan/UI.md#cameras.
  if (!st.aimGlided && c.startsWith('Arrow')) { st.aimGlided = true; if (reduced) cut(); }
  if (st.holding) return; // ignore any aim/ball change and key repeat while the gauge is filling
  if (c === 'ArrowLeft' || c === 'ArrowRight') { if (!e.repeat) { st.held_ = c; st.shift = e.shiftKey; st.ht = 0; move(c === 'ArrowRight' ? 1 : -1, e.shiftKey); } return; }
  if (e.repeat) return;
  if (c === 'KeyQ') { p.b = (p.b + 1) % 3; A.ball.material = mat(p.bag[p.b]); }
  else if (c === 'Space') { startHold(); return; }
  else return;
  hud();
});
// Absolute setters (used by both keyboard deltas and mouse drag on the lane map) - moving the
// stance keeps aiming at the same spot (recomputes the throwing angle), same as it always has.
function setStance(v) {
  const p = me(), a = aimOf(p), t = target(p, a);
  a.board = clamp(Math.round(v * 2) / 2, 2, 37);
  a.ang = clamp(Math.atan((a.board - t) * BOARD / ARW) * 180 / Math.PI, -8, 8); st.aimStripT = 1.5; hud();
}
function setSpot(v) {
  const p = me(), a = aimOf(p), t = clamp(Math.round(v * 4) / 4, 1, 39);
  a.ang = clamp(Math.atan((a.board - t) * BOARD / ARW) * 180 / Math.PI, -8, 8); st.aimStripT = 1.5; hud();
}
function move(d, shift) {
  const p = me(), a = aimOf(p), h = C(p).hand, s = d * h;
  if (shift) setSpot(target(p, a) - s * .25); else setStance(a.board - s * .5);
}
function nudge(dt) { if (!st.held_ || st.mode !== 'aim' || st.holding) return; st.ht += dt; while (st.ht > .26) { st.ht -= .035; move(st.held_ === 'ArrowRight' ? 1 : -1, st.shift); } }
// -- lane map drag (mouse): the aim spot and stance handles, as an alternative to the keyboard.
let lmDrag = null;
function drawLaneMap(p, a) {
  const el = $('lanemap'); if (!el) return; el.innerHTML = laneMapSvg(a.board, target(p, a));
  const svg = el.querySelector('svg');
  const xOf = e => { const r = svg.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 118; };
  svg.onpointerdown = e => {
    if (st.holding) return;
    const r = svg.getBoundingClientRect(), y = (e.clientY - r.top) / r.height * 236;
    if (!st.aimGlided) { st.aimGlided = true; if (reduced) cut(); }
    lmDrag = Math.abs(y - LANEMAP_SPOT_Y) < Math.abs(y - LANEMAP_STANCE_Y) ? 'spot' : 'stance';
    svg.setPointerCapture(e.pointerId); laneMapDragTo(xOf(e));
  };
  svg.onpointermove = e => { if (lmDrag) laneMapDragTo(xOf(e)); };
  svg.onpointerup = svg.onpointercancel = () => { lmDrag = null; };
}
function laneMapDragTo(x) {
  const p = me(); if (!p || !p.human || st.mode !== 'aim' || st.holding) return;
  const v = laneMapInv(x);
  if (lmDrag === 'spot') setSpot(v); else setStance(v);
}
addEventListener('keyup', e => { if (e.code === st.held_) st.held_ = 0; if (e.code === 'Space') releaseHold(); if (e.code === 'Tab') { st.tabHeld = false; if (st.mode === 'clear') hud(); } });
addEventListener('blur', () => { st.held_ = 0; if (st.holding) cancelHold(); });
// Safety net: any mouse-up that isn't on the throw button itself cancels a hold (releasing outside
// the button must never throw - UI.md#match).
addEventListener('pointerup', e => { if (st.holding && e.target.id !== 'throwBtn') cancelHold(); });

// -- quality
let auto = true, fr = [], lastT = 0;
function size() { const w = innerWidth, h = innerHeight, p = Math.min(devicePixelRatio || 1, [.85, 1.25, 2][Q]); R.setPixelRatio(p); R.setSize(w, h, false); comp.setPixelRatio(p); comp.setSize(w, h); cam.aspect = w / h; A.setQuality(Q, w * p, h * p); }
const nextQ = () => { auto = false; setQ((Q + 1) % 3); };
function setQ(q) { Q = q; bloom.enabled = q > 0; comp.renderTarget1.samples = comp.renderTarget2.samples = q > 0 ? 4 : 2; comp.renderTarget1.dispose(); comp.renderTarget2.dispose(); size(); hud(); }
function draw() { A.reflect(cam); comp.render(); }
function loop(t) { requestAnimationFrame(loop); const dt = Math.min(.05, (t - lastT) / 1000 || .016); if (auto && lastT && t - lastT < 500 && !document.hidden) { fr.push(t - lastT); if (fr.length > 90) { fr.sort((a, b) => a - b); if (fr[45] > 24 && Q > 0) setQ(Q - 1); fr = []; } } lastT = t; tick(dt); draw(); }
await ready; A = build(R); A.ball.material = mat(7); resetPins(); guideInit();
{ const rt = new T.WebGLRenderTarget(8, 8, {type: T.HalfFloatType, samples: 4}); comp = new EffectComposer(R, rt); comp.addPass(new RenderPass(A.S, cam)); bloom = new UnrealBloomPass(new T.Vector2(512, 256), .26, .5, 1.15); comp.addPass(bloom); comp.addPass(new OutputPass()); }
size(); addEventListener('resize', size); $('boot').remove();
if (Net.loadSession() || Net.roomCodeFromPath()) enterOnline(); else show('title');
if (test) window.__g = {
  st, tick, draw, R, cam, cut, setQ, hud, A, game, get PL() { return PL; }, get ui() { return ui; }, pick, show, start, enter, launch, view, aimOf,
  total: totalOf, model, get rib() { return rib; }, Net, get onl() { return onl; }, enterOnline, hashOilOf: p => hashOil(p.oil), T
};
else requestAnimationFrame(loop);
