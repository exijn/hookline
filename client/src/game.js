import * as T from 'three';
import './error-report.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js';
import {ready, LaneBall, Deck, score, HZ, LANE, BOARD, RB, CG, END, SPOTS, HALF, FT} from '../../shared/physics.js';
import {newOil, wear, drawPattern, practicePattern, PATTERNS} from '../../shared/oil.js';
import {build, PITCH, MIRROR_LAYER} from './scene.js';
import {PEOPLE, BALLS} from '../../shared/data.js';
import {person, NAME} from './people.js';
import {rig, pose, footPhase} from './motion.js';
import {frameNow as frameNowRaw, total as totalRaw, live as liveRaw, lineFor, par as rulesPar, bestBag, cpuThink, freshRack, hashOil, powerOf, boxFromHold, gaugeAimPull, GAUGE_BOXES, GAUGE_STEP_S, CPU_POWER, PROTOCOL} from '../../shared/rules.js';
import {makeRng} from '../../shared/rng.js';
import * as Net from './net.js';
import {onlineAccount, renderOnline} from './login.js';
import {mountStage, icon, WH} from './ui.js';
import {renderTitle, renderPlayer, renderBag, renderSetup, renderOpponentDraw, renderHub, renderChallenge, renderRecords, BALL_ORDER, ballOrderStep} from './menus.js';
import {ballFiles, preloadBallPhoto, preloadBallPhotos} from './ball-icon.js';
import {renderSettings} from './settings.js';
import * as Sound from './audio.js';
import * as Nav from './history.js';
import {drawOpponent} from './cpu-draw.js';
import {renderPracticeBand, renderResultBand, renderTieNotice, renderCelebration, renderKeyList, renderPause, renderEnd, renderLaneState, renderScoreCut, renderOilNotice, renderSpareStage} from './match-screens.js';
import {CHALLENGE_LEVEL, CHALLENGE_PATTERN} from './challenge.js';
import {matchStats} from './stats.js';
import * as Progress from './progress.js';
import {SPARE_STAGES, SPARE_TRIES, SPARE_PATTERN, spareRack} from '../../shared/spares.js';
import {roomReasons, showClock, showConnection, showClosedRoom, showForfeit, showRematch} from './online-ui.js';
import {scoreboard2, ballPlate2, pinsPanel2, gauge2, renderFirstMove} from './aim-hud.js';

const $ = i => document.getElementById(i), test = location.hash === '#test', reduced = matchMedia('(prefers-reduced-motion:reduce)').matches, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const loading = window.__loading;
loading?.progress(45); void Sound.autoplay();
const R = new T.WebGLRenderer({canvas: $('c'), antialias: false, powerPreference: 'high-performance'});
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.02;
// S6.6 item 2: autoUpdate redraws both shadow maps (key + front spotlight) every single frame,
// whether anything that casts a shadow moved or not. needsUpdate is a one-shot per-render flag -
// draw() below sets it true only on a frame where something actually changed; resetPins()/
// syncPinsVisual() (pins appeared/disappeared/moved) and placeBowler() (a model appeared) also set
// it directly, and setQ() forces it after A.setQuality() recreates the shadow map at a new size.
R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = true;
const cam = new T.PerspectiveCamera(34, 1, .05, 60); cam.layers.enable(1);
let A, comp, bloom, fxaa, Q = 1;
const mats = [], mat = i => mats[i] ??= A.ballMat(BALLS[i].c, BALLS[i].p, i);
const RACK = freshRack;
const st = {mode: 'load', pins: RACK(), slow: 1, shake: 0, acc: 0, stop: 0, t: 0, cur: 0, clock: 0, power: CPU_POWER, holding: false, holdT: 0};
let game = {kind: 'cpu', N: 5, lv: 0}, PL = [];
try { Object.assign(game, JSON.parse(localStorage.bowl || '{}'), {kind: 'cpu'}); } catch {}
// -- online 1:1: the server is authoritative. See client/src/net.js and server/.
let onl = {status: 'idle', code: null, token: null, you: 0, opponentName: null, error: null, lastResult: null, endReason: null};
const cp = new T.Vector3(-1.2, 1.5, 4.6), cl = new T.Vector3(0, .4, -9), tp = cp.clone(), tl = cl.clone();
let fov = 34;
const cut = () => { cp.copy(tp); cl.copy(tl); cam.fov = fov; };

// -- recorded sound (all loading and mixing lives in audio.js)
const audio = Sound.unlock;
const click = () => Sound.uiClick();

// -- on-screen text
// Screens 10/12 (design.js#10/#12): painted on #fxstage, the always-on overlay above the live 3D
// scene - see getFxStage()/fxShow()/closeFx() further down, next to the stage2 menu equivalents.
function say(main, label = '', ms = 1900, opts = {}) {
  clearTimeout(say.t);
  const token = fxShow(fx => renderResultBand(fx, {main, label, label2: opts.label2, spareHint: !!opts.spareHint, standing: opts.standing, color: opts.color}));
  say.t = setTimeout(() => { if (token === fxToken) closeFx(); }, ms);
}
// UI.34 (owner correction): a tie, shown between the last pins clearing and aiming starting - cb
// (always turn(0)) only runs once this closes, so toAim()'s Net.send({t:'aimReady'}) is delayed by
// at most this notice's own short, bounded wait, never by anything unbounded. Space or a click
// skips early; either way the scene dims, the word and rule line show, then it closes.
function sayTie(main, cb) {
  clearTimeout(say.t);
  const token = fxShow(fx => renderTieNotice(fx, {text: main}));
  const finish = () => { if (token !== fxToken) return; skipTieNotice = null; closeFx(); cb(); };
  skipTieNotice = finish;
  say.t = setTimeout(finish, 1500);
}
const CHEER_MS = 800;
function sayCelebrate(spare, ms) {
  clearTimeout(say.t);
  const token = fxShow(fx => renderCelebration(fx, {spare, ballIndex: me() ? me().bag[me().b] : 4}));
  // Big for 0.8 s, then it slides away so the bowler's own celebration can be seen.
  say.t = setTimeout(() => {
    if (token !== fxToken) return;
    if (!reduced) getFxStage().animate([{opacity: 1}, {opacity: 0}], {duration: 280, easing: 'ease-in', fill: 'none'});
    say.t = setTimeout(() => { if (token === fxToken) closeFx(); }, reduced ? 0 : 270);
  }, ms);
}
// Screen 34 (screens-10 job 4, S3.2): only on a lead change, before the last frame; 1.6s, any key
// skips it (see the keydown handler's scoreCutOpen check).
function showScoreCut(rows, fromTotal) {
  clearTimeout(say.t);
  const token = fxShow(fx => renderScoreCut(fx, {rows, fromTotal}));
  scoreCutOpen = true;
  say.t = setTimeout(() => { if (token === fxToken) { scoreCutOpen = false; closeFx(); } }, 1600);
}
const ARW = 15 * FT; // aim-spot distance (arrows): the line is only ever shown this far before the throw
const side = v => v > 0 ? '오른쪽' : '왼쪽', pk = p => Math.sign(C(p).rot) * C(p).hand;
const target = (p, a) => a.board - Math.tan(a.ang * Math.PI / 180) * ARW / BOARD;
const me = () => PL[st.cur], C = p => PEOPLE[p.c], ballOf = p => BALLS[p.bag[p.b]];
const frameNowOf = p => frameNowRaw(p.rolls, game.N);
const totalOf = p => totalRaw(p.rolls, game.N);
const liveOf = p => liveRaw(p.rolls, game.N);
// S2.9b: missing a bowler's own gauge tolerance pulls the released aim off by a few degrees. Online,
// the thrower's own client folds this into the ang it sends (see releaseHold below), and the server
// just resimulates that already-pulled angle like any other reported aim - so parFor must not pull a
// second time there, for either side's own rendering of the throw, or it would apply twice.
const pulledAng = (p, a, power) => a.ang + gaugeAimPull(p.c, power);
const parFor = (p, a, power = st.power) => { const {pow, rev} = powerOf(power); const ang = game.kind === 'online' ? a.ang : pulledAng(p, a, power); return rulesPar(C(p), {...a, ang}, pow, rev); };

function statHTML(h) {
  return `<b>${h.tip}</b><p>속도<b>${h.v.toFixed(1)}km/h</b></p><p>회전수<b>${h.rpm}rpm</b></p>${h.gut ? '' : `<p>브레이크 포인트<b>${h.noTurn ? '꺾임 없음' : `${h.bp.toFixed(1)}쪽, ${h.bd.toFixed(0)}피트`}</b></p><p>핀에 닿은 자리<b>${h.at.toFixed(1)}쪽</b></p><p>입사각<b>${h.ea.toFixed(1)}°</b></p>`}`;
}
// -- UI.16 HUD parts: scoreboard, current ball, remaining pins, power gauge (docs/plan/UI.md#aim),
// ported from docs/plan/design/aim.js's score2/ball2/pins2/gauge2 the way menus.js uses parts.js -
// one 1440x810 stage (client/src/ui.js#mountStage), not hand-tuned per-breakpoint CSS. No board
// number, power box or earlier aim/path is ever shown - see analyse()/finish() for the post-throw
// stats, which are the real thrown result, not a pre-throw forecast.
const movedOnce = () => { try { return localStorage.getItem('hookline-moved-once') === '1'; } catch { return true; } };
const markMovedOnce = () => { try { localStorage.setItem('hookline-moved-once', '1'); } catch {} };
const coachStep = () => { try { return Number(localStorage.getItem('hookline-coach-step') ?? (movedOnce() ? 3 : 0)); } catch { return 3; } };
const setCoachStep = step => { try { localStorage.setItem('hookline-coach-step', String(step)); } catch {} };
let matchhudStage, topHudStage, gaugeRef, coachAllowed = false;
const getMatchHud = () => matchhudStage ??= mountStage($('matchhud'));
const getTopHud = () => topHudStage ??= mountStage($('tophud'));
function topHudHTML() {
  return `<button id="th-menu" style="left:24px" aria-label="메뉴 (Esc)">${icon('menu', 24, WH, 1.6)}</button><button id="th-help" style="left:88px" aria-label="조작법 (?)">${icon('help', 24, WH, 1.6)}</button><button id="th-lane" style="left:152px" aria-label="레인 상태 (Tab)">${icon('lane', 24, WH, 1.6)}</button>`;
}
// S6.6 item 5: hud() used to tear off and rebuild all 5 parts (score, ball, pins, gauge, first-move
// hint) on every call, 2.5ms median/8ms worst measured - most calls only actually change one of
// them (a Q press only changes the ball plate; a held gauge box already repaints itself in place
// via drawGauge(), never through here). Each part now keeps one stable, never-reordered wrapper
// slot under the match-hud stage (position:absolute containing-block resolution skips straight
// past a plain static wrapper, so the existing x/y-authored parts.js coordinates are untouched);
// a part only tears down and rebuilds its own slot when the exact state it depends on changed
// since the last call, compared by a small signature string rather than a deep object diff.
// Every render callback below already appends its own content directly into the `stage` param
// it's given (K.g()/K.t()/rect() etc. all append-on-create) and some (gauge2) return unrelated
// metadata rather than a node - so hudPart only ever forwards the callback's own return value to
// the caller, it never touches the DOM itself beyond clearing/reusing the slot.
let hudSlots = {}, hudSigs = {}, hudLast = {};
function hudPart(key, sig, render) {
  if (hudSigs[key] === sig) return hudLast[key];
  hudSigs[key] = sig;
  const slot = hudSlots[key] ??= (() => { const w = document.createElement('div'); getMatchHud().append(w); return w; })();
  slot.replaceChildren();
  return hudLast[key] = render(slot);
}
function hud() {
  if (!PL.length || st.mode === 'menu') return;
  const p = me(), a = aimOf(p), N = game.N;
  if (game.kind === 'online' && p.human && st.mode === 'aim') queueOnlineAim();
  if (game.kind === 'spare') {
    hudPart('score', `spare:${st.spareStage}:${st.spareTries}`, stage => renderSpareStage(stage, st.spareStage + 1, SPARE_STAGES.length, SPARE_TRIES - (st.spareTries || 0), SPARE_TRIES));
  } else {
    const rows = PL.map((q, k) => {
      const f = score(q.rolls, N), fr = frameNowOf(q), over = f[N - 1].s != null;
      return [q.c, k === 0 ? 'e8352b' : '1d46d8', f.map(x => x.m.join('') || ''), f.map(x => x.s), over ? -1 : fr, liveOf(q), q.name];
    });
    hudPart('score', JSON.stringify(rows) + ':' + N + ':' + st.cur, stage => scoreboard2(stage, rows, N, st.cur));
  }
  hudPart('ball', p.bag[p.b] + ':' + p.bag[(p.b + 1) % 2], stage => ballPlate2(stage, p.bag[p.b], p.bag[(p.b + 1) % 2], () => { if (!st.holding && !inputLocked()) { p.b = (p.b + 1) % 2; A.ball.material = mat(p.bag[p.b]); hud(); } }));
  const m = st.mode;
  const now = m === 'clear' ? st.stand : st.pins;
  const downNumbers = now.map((v, i) => v ? null : i + 1).filter(Boolean);
  hudPart('pins', downNumbers.join(','), stage => pinsPanel2(stage, downNumbers));
  const filled = st.holding ? boxFromHold(st.holdT) + 1 : 0;
  gaugeRef = hudPart('gauge', filled + ':' + st.holding, stage => gauge2(stage, filled, st.holding, e => { e.preventDefault(); if (!strayPress()) startHold(); }, releaseHold, () => { if (st.holding) cancelHold(); }));
  const showFirst = m === 'aim' && p.human && coachAllowed && !oilM.visible && !patternNoticeOpen && coachStep() < 3;
  hudPart('first', showFirst ? 'step:' + coachStep() : '', stage => showFirst ? renderFirstMove(stage, coachStep()) : null);
  const h = st.shot;
  $('stat').innerHTML = h && m === 'clear' && st.tabHeld ? statHTML(h) : '';
  if (!topHudStage) {
    getTopHud().innerHTML = topHudHTML();
    $('th-menu').onclick = () => pause(); $('th-help').onclick = () => openHelp(); $('th-lane').onclick = () => { if (st.mode === 'aim') toggleLaneState(); };
  }
}
function openHelp() { showKeys(); }
// Only repaints the existing gauge boxes/button in place - never rebuilds the whole stage, which
// would tear off the throw button's pointerup/pointerleave listeners mid-hold.
const GAUGE_HOT = ['ffd84a', 'ffc629', 'ffb020', 'ff9f1c', 'ff8a20', 'fb7428', 'f45c2c', 'ec442c', 'e8352b'];
function drawGauge() {
  if (!gaugeRef) return;
  const filled = st.holding ? boxFromHold(st.holdT) + 1 : 0;
  gaugeRef.boxPaths.forEach((el, i) => { if (!el) return; const on = i < filled; el.setAttribute('fill', '#' + (on ? GAUGE_HOT[i] : 'ffffff')); el.setAttribute('fill-opacity', on ? 1 : .12); });
  gaugeRef.btn?.classList.toggle('on', st.holding);
}
// -- one power gauge, hold Space or the throw button, release to throw (UI.md#match). A full tap
// (pressed and released before the next frame) still gives box 0 - it never fails. While holding,
// stance/spot/ball are all ignored; Esc, losing focus, opening the key list, or
// (online) the ball change button all cancel without throwing.
// While the key list or the lane panel is open, nothing behind it can be aimed, switched or thrown.
const inputLocked = () => keysOpen || oilM.visible || patternNoticeOpen || networkBlocksAim();
// Space tapped while the ball rolls or the machine works must not leak into the next throw: it only
// counts again after a pause of SPACE_REST ms without a tap.
const SPACE_REST = 600; let strayTap = -Infinity;
function strayPress() {
  const now = performance.now();
  if (st.mode === 'aim' && now - strayTap > SPACE_REST) return false;
  strayTap = now; return true;
}
function startHold() {
  const p = me(); if (!p || !p.human || st.mode !== 'aim' || st.holding || inputLocked()) return;
  if (coachAllowed && coachStep() === 2) { setCoachStep(3); $('first-move-hint')?.remove(); }
  st.holding = true; st.holdT = 0; click(); drawGauge();
}
function cancelHold() { if (!st.holding) return; st.holding = false; st.holdT = 0; drawGauge(); }
function releaseHold() {
  if (!st.holding) return;
  const p = me(), power = boxFromHold(st.holdT);
  cancelHold(); st.held_ = 0; hideLaneState();
  if (game.kind === 'online' && p.human) {
    if (networkBlocksAim()) return;
    const {board, ang: rawAng} = aimOf(p), ang = pulledAng(p, {ang: rawAng}, power);
    onl.submitting = Net.send({t: 'throw', turn: onl.turnId, board, ang, power, ballSlot: p.b});
    return;
  }
  st.power = power; st.mode = 'swing'; st.t = 0; throwView(p, 0); cut(); hud();
}

// -- lane-state overlay (Tab): the only thing left in the 3D aim group (UI.14 replaced the aim
// ribbon/marker with the on-screen handles - see drawHandles()).
let oilM, oilC, pinCeilingLight, signBlanked = false;
function guideInit() {
  A.aim.clear(); A.aim.position.set(0, 0, 0);
  oilC = document.createElement('canvas'); oilC.width = 39; oilC.height = 60; const tx = new T.CanvasTexture(oilC);
  oilM = new T.Mesh(new T.PlaneGeometry(2 * HALF, LANE).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({map: tx, transparent: true, depthWrite: false})); oilM.position.set(0, .003, -LANE / 2); oilM.visible = false; oilM.renderOrder = 1; A.aim.add(oilM);
  // QA fix 3: the overhead RectAreaLight above the pin deck (scene.js's pinA, colour fff3e2, not
  // itself exposed on A) throws a long specular streak back up the near boards at the low aim-zoom
  // pitch, reading as a second, white aim line next to the real yellow one. Found once here by its
  // fixed colour rather than scene.js unlock, and only dimmed while aiming (tick()); never during
  // roll/deck where the deck needs its real light.
  A.S.traverse(o => { if (o.isRectAreaLight && o.color.getHex() === 0xfff3e2) pinCeilingLight = o; });
}
// S2.1 (in progress): the grid is now oil AMOUNT directly (1 = oiled, 0 = dry), 39x61 over the
// full lane - no more fixed 40ft cutoff, every pattern's own real length shows through here.
function paintWear(ctx, mesh, oil, sheen = false) { // sheen: wet shine only, no colour map on the wood
  const im = ctx.createImageData(39, 60);
  if (sheen) { // soft wet shine: melt the 39 x 60 grid so no blocks show on the wood
    let k = Float32Array.from({length: 2340}, (_, i) => clamp(oil[i] ?? 0, 0, 1));
    for (let n = 0; n < 5; n++) { const o = k; k = o.map((v, i) => { const b = i % 39; return (2 * v + (o[i - 39] ?? v) + (o[i + 39] ?? v) + (b ? o[i - 1] : v) + (b < 38 ? o[i + 1] : v)) / 6; }); }
    oil = k;
  }
  for (let r = 0; r < 60; r++) for (let b = 0; b < 39; b++) {
    const d = 59 - r, k = clamp(oil[d * 39 + b], 0, 1), i = (r * 39 + (38 - b)) * 4;
    if (sheen) { im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = 26 * k * Math.min(1, r / 5, (59 - r) / 5 + .2); continue; }
    im.data[i] = k > 0 ? 40 + 200 * (1 - k) : 120; im.data[i + 1] = 120 + 30 * k; im.data[i + 2] = 60 + 195 * k; im.data[i + 3] = 170;
  }
  ctx.putImageData(im, 0, 0); mesh.material.map.needsUpdate = true;
}
function drawOil() { paintWear(oilC.getContext('2d'), oilM, me().oil); }
// S3.7 (UI.md#own-lanes): two players (two-player or online, never CPU) each keep their own lane's
// wear visible at all times, not just on Tab - a second plane on the neighbouring lane (x=-PITCH),
// entirely separate from the Tab info panel above so none of its input-lock/visibility wiring
// changes for cpu/solo.
let ownA, ownB;
function ownLaneInit() {
  const mk = x => {
    const c = document.createElement('canvas'); c.width = 39; c.height = 60;
    const m = new T.Mesh(new T.PlaneGeometry(2 * HALF, LANE).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({map: new T.CanvasTexture(c), transparent: true, depthWrite: false}));
    m.position.set(x, .003, -LANE / 2); m.visible = false; m.renderOrder = 1; A.S.add(m);
    return {c, m};
  };
  ownA = mk(0); ownB = mk(-PITCH);
}
function updateOwnLanes() {
  const twoUp = PL.length > 1 && game.kind !== 'cpu';
  ownA.m.visible = ownB.m.visible = twoUp;
  if (twoUp) { paintWear(ownA.c.getContext('2d'), ownA.m, me().oil, true); paintWear(ownB.c.getContext('2d'), ownB.m, PL[1 - st.cur].oil, true); }
}
// UI.18 (screens-10 job 2): words "projected" onto the lane floor - 06 (turn start), 10 (result)
// and 21 (gutter) - not HTML over the picture. A flat plane 1.5cm above the floor, Black Han Sans,
// white at 92% with a soft glow (the canvas's own shadowBlur plus the renderer's existing bloom
// pass - no extra lights needed). One mesh is reused for whichever of the three is showing at a
// time; the full text also goes to #floor-aria for screen readers, since the glow-word alone has
// no equivalent spoken content (the visual is intentionally simplified - GAME.md/UI.md - but the
// information behind it, same as before, is not supposed to disappear for a reader).
let floorCanvas, floorTex, floorMesh, floorHideT, floorRevealId = 0;
const FLOOR_CW = 1400, FLOOR_CH = 380; // fixed size: resizing the backing canvas left stale GPU texture content around the edges
function floorTextInit() {
  floorCanvas = document.createElement('canvas');
  floorCanvas.width = FLOOR_CW; floorCanvas.height = FLOOR_CH;
  floorTex = new T.CanvasTexture(floorCanvas);
  floorTex.colorSpace = T.SRGBColorSpace; floorTex.anisotropy = 16; // read at a flat angle
  floorMesh = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({map: floorTex, transparent: true, depthWrite: false, toneMapped: false}));
  floorMesh.visible = false; floorMesh.renderOrder = 2; A.S.add(floorMesh);
}
function floorText(text, {x = 0, right, z, height = .55, stretch = 1.5, color = '#ffffff', aria, maxWidth = FLOOR_CW - 100} = {}) {
  if (!floorMesh) floorTextInit();
  clearTimeout(floorHideT);
  const ctx = floorCanvas.getContext('2d');
  ctx.clearRect(0, 0, FLOOR_CW, FLOOR_CH);
  ctx.font = '900 300px "Black Han Sans"'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  const width = ctx.measureText(text).width;
  if (width > maxWidth) ctx.font = `900 ${Math.floor(300 * maxWidth / width)}px "Black Han Sans"`;
  // Pale wood and its glare swallow light letters, so they stand on a dark soft edge, not on a glow.
  ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(8,12,40,.9)'; ctx.lineWidth = 20; ctx.shadowColor = 'rgba(8,12,40,.7)'; ctx.shadowBlur = 22;
  ctx.strokeText(text, FLOOR_CW / 2, FLOOR_CH / 2);
  ctx.shadowBlur = 0; ctx.fillStyle = color;
  ctx.fillText(text, FLOOR_CW / 2, FLOOR_CH / 2);
  floorTex.needsUpdate = true;
  // Keep short names at their approved size; shrink long online names to fit the canvas.
  const w = height * (FLOOR_CW / FLOOR_CH);
  if (right != null) x = right - ctx.measureText(text).width / FLOOR_CW * w / 2; // the last letter ends here
  const leftX = x - w / 2;
  floorMesh.material.opacity = 1;
  floorMesh.position.set(x, .015, z);
  floorMesh.visible = true;
  const el = $('floor-aria'); if (el) el.textContent = aria ?? text;
  Sound.uiWhoosh();
  // motion/index.html#lane,turn: floor words reveal left to right in 300ms (plain fade if reduced).
  const rid = ++floorRevealId, t0 = performance.now(), dur = reduced ? 1 : 300;
  (function step(now) {
    if (rid !== floorRevealId) return;
    const k = Math.min(1, (now - t0) / dur);
    floorMesh.scale.set(w * k, 1, height * stretch);
    floorMesh.position.set(leftX + w * k / 2, .015, z);
    if (k < 1) requestAnimationFrame(step);
  })(t0);
}
function hideFloorText(ms) {
  if (!floorMesh) return;
  clearTimeout(floorHideT);
  // motion/index.html's off(): a plain 260ms fade (1ms if reduced motion is on).
  const fade = () => {
    const rid = ++floorRevealId, t0 = performance.now(), dur = reduced ? 1 : 260;
    (function step(now) {
      if (rid !== floorRevealId) return;
      const k = Math.min(1, (now - t0) / dur);
      floorMesh.material.opacity = 1 - k;
      if (k < 1) requestAnimationFrame(step); else floorMesh.visible = false;
    })(t0);
  };
  if (ms) floorHideT = setTimeout(fade, ms); else fade();
}
// Screen 25 (design2.js#25): the same real oil grid as drawOil(), as an opaque picture for the
// 2D lane-state panel instead of a translucent 3D overlay - no line, spot or advice, Tab only.
let laneStateCanvas;
// UI.17: the lane picture's colours must be exactly the legend's three (2fbf5b green, ffd23f yellow, ff7a2f orange),
// blended by oil amount - not a flat two-colour split that matches none of them.
const LANE_HI = [0x2f, 0xbf, 0x5b], LANE_MID = [0xff, 0xd2, 0x3f], LANE_LO = [0xff, 0x7a, 0x2f];
function laneColor(k) {
  const [a, b, t] = k >= .5 ? [LANE_MID, LANE_HI, (k - .5) * 2] : [LANE_LO, LANE_MID, k * 2];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
function laneStateDataUrl(p) {
  const c = laneStateCanvas ??= document.createElement('canvas'); c.width = 39; c.height = 60;
  const ctx = c.getContext('2d'), im = ctx.createImageData(39, 60);
  for (let r = 0; r < 60; r++) for (let b = 0; b < 39; b++) {
    const d = 59 - r, k = clamp(p.oil[d * 39 + b], 0, 1), i = (r * 39 + (38 - b)) * 4;
    const [R, G, B] = laneColor(k);
    im.data[i] = R; im.data[i + 1] = G; im.data[i + 2] = B; im.data[i + 3] = 255;
  }
  ctx.putImageData(im, 0, 0);
  return c.toDataURL();
}
// UI.md#more-screens 25: shown while Tab is held (released -> hidden, per the panel's own hint
// text), or toggled on/off by the lane button top left.
function showLaneState() {
  const p = me(); if (!p?.human || st.mode !== 'aim' || oilM.visible) return;
  cancelHold(); st.held_ = 0;
  fxShow(fx => renderLaneState(fx, {oilUrl: laneStateDataUrl(p), patternLabel: PATTERNS.find(item => item.key === game.patternKey)?.label}));
  oilM.visible = true; oilM.material.opacity = 0; $('mh-pins').style.opacity = 0; if ($('first-move-hint')) $('first-move-hint').style.opacity = 0; drawOil(); hideHandles();
}
function hideLaneState() { if (oilM.visible) closeFx(); }
function toggleLaneState() { if (oilM.visible) hideLaneState(); else showLaneState(); }

// -- players
const model = {};
async function getModel(c, alt) { const k = c + (alt ? 'b' : ''); return model[k] ??= person(PEOPLE[c].id, alt).then(P => { const G = new T.Group(); G.add(P.root); G.traverse(o => o.layers.enable(MIRROR_LAYER)); G.visible = false; A.S.add(G); return {G, P, R: rig(P, PEOPLE[c]), index: c}; }).catch(e => { delete model[k]; throw e; }); }
const modelWarm = new WeakMap();
// S6.5 item 2/3: compileAsync (and the manual R.initTexture pass below, a known compileAsync gap
// for textures) only reach the skinned mesh's own materials - the eyes and the soft contact-shadow
// marks use their own separate materials/textures that stay unrealized until the model is first
// actually rendered somewhere, which for an opponent never browsed on the char screen (drawn CPU,
// challenge ladder) is otherwise the player's own first match frame that shows them. A real render
// to a throwaway off-screen target, with a throwaway camera framing whatever this model's current
// bounds are, realizes all of it regardless of which specific sub-material needed it - never the
// visible canvas, so it is safe to run while a real screen is already drawing for real.
function warmModelRender(m) {
  const box = new T.Box3().setFromObject(m.G);
  // SkinnedMesh.boundingBox (unlike geometry.boundingBox) is computed from the CURRENT pose and
  // then cached forever on the mesh - Box3.expandByObject only recomputes it while still null.
  // This model is never posed for real yet (placeBowler/stage() haven't run), so leaving that
  // cache in place would freeze every later bounding-box read (including UI.md's own framing
  // checks) at this wrong, unposed silhouette. Clear it back to null so the first real caller
  // still gets a fresh, correctly-posed box.
  m.P.mesh.boundingBox = null;
  if (box.isEmpty()) return;
  const center = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3()).length() || 2;
  const tmpCam = new T.PerspectiveCamera(50, 1, .05, size * 4 + 1);
  tmpCam.position.set(center.x, center.y, center.z + size); tmpCam.lookAt(center); tmpCam.updateProjectionMatrix();
  const wasVisible = m.G.visible; m.G.visible = true;
  const rt = new T.WebGLRenderTarget(8, 8), prevTarget = R.getRenderTarget();
  R.setRenderTarget(rt); R.render(A.S, tmpCam); R.setRenderTarget(prevTarget); rt.dispose();
  m.G.visible = wasVisible;
}
function warmModel(m) {
  if (!modelWarm.has(m)) modelWarm.set(m, R.compileAsync(m.G, cam, A.S).then(() => {
    for (const q of m.P.mesh.material) for (const k of ['map', 'bumpMap']) if (q[k]) R.initTexture(q[k]);
    warmModelRender(m);
  }).catch(e => { modelWarm.delete(m); throw e; }));
  return modelWarm.get(m);
}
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
  if (frameNowOf(p) >= game.N - 1) Sound.finalFrame();
  st.mode = 'aim'; st.t = 0; st.slow = 1; p.u = 0; st.shot = null; hideLaneState(); p.plan = null;
  // UI.28: the second throw of a frame used to force the bag's hard ball (slot 1) no matter what the
  // first throw used - now it just keeps whatever ball was already in play; only a fresh frame resets
  // to the bag's first ball. Q still changes it by hand (keydown KeyQ below).
  if (p.fresh) p.b = 0;
  p.aim = p.human || p.net ? {board: 20, ang: 0} : {board: lineFor(p.c, p.bag[p.b])[0], ang: lineFor(p.c, p.bag[p.b])[1]};
  st.zoomT = 0; st.aimZoomUntil = -1; st.holding = false; st.holdT = 0; stanceView(p); cut();
  A.drawLED(); signBlanked = false; A.ball.visible = A.blob.visible = true; A.ball.material = mat(p.bag[p.b]); A.ball.quaternion.set(0, 0, 0, 1);
  if (!p.human && !p.net) p.job = think(p);
  if (game.kind === 'online') {
    if (!playQueuedThrow() && p.human) Net.send({t: 'aimReady'});
  }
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
  st.lane = new LaneBall(o, ballOf(p), p.oil); p.throws++;
  st.shot0 = {v: o.v * 3.6, rpm: Math.round(o.rpm)};
  st.rec = []; st.off = A.ball.position.clone().sub(new T.Vector3(o.x, RB, 0));
  st.mode = 'roll'; st.acc = 0; st.t = 0; p.rollHidden = false; Sound.release(); hud();
}
// S6.5: a new Deck() builds a fresh Rapier World - the first one ever made pays a one-time
// wasm/glue warmup cost (measured ~251ms, felt as a freeze right before pin contact on the
// player's actual first strike ball). Paying it once here, during loading, with throwaway
// inputs that never touch st.*, game.rng or any player's data, keeps every real throw fast.
function warmDeck() {
  const c = PEOPLE[0], ball = BALLS[0], oil = newOil(PATTERNS[0].key);
  const L = new LaneBall(rulesPar(c, {board: 20, ang: 0}, .5, 0), ball, oil);
  while (L.d < LANE - .3 && !L.gutter) L.step();
  if (L.gutter) return;
  const D = new Deck(freshRack(), L, c.mass, CPU_POWER, 0);
  let n = 0; while (!D.step() && n++ < 2000);
  D.free();
}
// post-throw record and a plain-language hint: teaches reading the lane, never gives the answer outright.
// S3.5 (GAME.md#feedback): a direction to correct only against the easy CPU and in practice -
// elsewhere (normal/hard CPU, two players, online) it would do the thinking for the player.
const coaching = () => game.kind === 'solo' || (game.kind === 'cpu' && game.lv === 0);
function analyse(p, L) {
  const h = C(p).hand, s = pk(p), b = x => 20 - h * x / BOARD, correct = coaching();
  const far = L.path.reduce((m, q) => q[0] * s > m[0] * s ? q : m);
  const r = st.shot = {...st.shot0, gut: !!L.gutter};
  if (L.gutter) { if (p.fresh) p.pocketLog?.push(false); r.tip = correct ? `거터. 다음엔 ${side(-L.gutter)}으로` : '거터'; return; }
  const x = L.x + L.vx / -L.vz * .2, u = x * s;
  if (p.fresh) p.pocketLog?.push(u > .028 && u < .098);
  r.bp = b(far[0]); r.bd = far[1] / FT; r.noTurn = far[1] < .3; r.at = b(x); r.ea = Math.abs(Math.atan2(L.vx, -L.vz)) * 180 / Math.PI;
  if (!p.fresh) r.tip = '스페어 도전';
  else if (u > .028 && u < .098) r.tip = '포켓 적중';
  else if (u >= .098) r.tip = correct ? `얇게 맞음. 다음엔 조금 ${side(-s)}으로` : '얇게 맞음';
  else if (u > -.03) r.tip = correct ? `두껍게 맞음. 다음엔 조금 ${side(s)}으로` : '두껍게 맞음';
  else { r.crossed = true; r.tip = `${side(-s)}으로 ${u < -.12 ? '크게 ' : ''}벗어남`; }
}
// UI.25 (screens-10 job 4, screen 37): the raw split check, also used by leave()'s own wording.
function isSplit(stand) {
  const u = stand.map((q, i) => q ? i : -1).filter(i => i >= 0);
  if (!u.length || u.includes(0) || u.length < 2) return false;
  const seen = new Set([u[0]]), go = [u[0]];
  while (go.length) { const a = go.pop(); for (const b of u) if (!seen.has(b) && Math.hypot(SPOTS[a][0] - SPOTS[b][0], SPOTS[a][1] - SPOTS[b][1]) < .32) { seen.add(b); go.push(b); } }
  return seen.size < u.length;
}
function leave(stand) {
  const u = stand.map((q, i) => q ? i : -1).filter(i => i >= 0); if (!u.length) return '';
  const label = u.length <= 4 ? `${u.map(i => i + 1).join('-')}번 핀` : `${u.length}개 핀`;
  return `${label} ${isSplit(stand) ? '스플릿' : '남음'}`;
}
// Screen 37 (design2.js#37): names the pins left, same two-pin wording as the approved mockup.
function splitLabel(stand) {
  const u = stand.map((q, i) => q ? i : -1).filter(i => i >= 0);
  return u.length === 2 ? `${u[0] + 1}번과 ${u[1] + 1}번` : `${u.map(i => i + 1).join('-')}번`;
}
// S5.2 (screen 37): strikes in a row, read straight off the roll history so it never drifts from
// the score shown elsewhere (reconnect/resume included) - no separate counter to keep in sync.
function trailingStrikes(rolls) { let n = 0; for (let i = rolls.length - 1; i >= 0 && rolls[i] === 10; i--) n++; return n; }
// From the 2nd strike the lane neon starts filling toward the pins; owner's choice (2026-12-30,
// see DECISIONS.md) spreads the fill across 2nd-6th so it keeps growing through a realistic run.
const streakFill = n => n < 2 ? 0 : Math.min(1, (n - 1) / 4);
function finish(stand) {
  const p = me();
  // S5.4 (MODES.md#spares, screen 39): no frames, no score - just "did this stage's pins come down".
  // Fresh lane every attempt (own oil, never worn), three tries per stage, then move on regardless.
  if (game.kind === 'spare') {
    const stage = SPARE_STAGES[st.spareStage], cleared = stage.pins.every(n => !stand[n - 1]);
    st.stand = stand; st.win = 0; st.sad = 0; st.rep = 0;
    const tries = st.spareTries = (st.spareTries || 0) + 1;
    if (cleared) { sayCelebrate(true, CHEER_MS); st.shot.tip = '스페어 처리'; A.drawLED('SPARE'); st.win = .8; Sound.celebrate(false); }
    else { st.sad = tries >= SPARE_TRIES ? 1 : 0; floorText(`${stand.filter(Boolean).length} LEFT`, {z: -(LANE - .95), height: .5, aria: leave(stand)}); hideFloorText(1700); }
    const advance = cleared || tries >= SPARE_TRIES, doneAll = advance && st.spareStage >= SPARE_STAGES.length - 1;
    st.next = doneAll ? RACK() : advance ? spareRack(SPARE_STAGES[st.spareStage + 1]) : spareRack(stage);
    st.after = () => {
      if (doneAll) { titleScreen(); return; }
      if (advance) { st.spareStage++; st.spareTries = 0; }
      p.oil = newOil(SPARE_PATTERN);
      toAim();
    };
    st.mode = 'clear'; st.t = 0; p.u = 9; Sound.settled(false); hud();
    return;
  }
  if (game.kind === 'online') {
    const result = onl.lastResult;
    if (!result || result.by !== st.cur || (!st.off2 && result.rolls[st.cur].length !== p.rolls.length + 1)) {
      st.waitingStand = stand; st.mode = 'wait-result'; return;
    }
    stand = result.standing;
  }
  const before = st.pins.filter(Boolean).length, left = stand.filter(Boolean).length, down = before - left, N = game.N;
  wear(p.oil, st.lane.path); st.stand = stand; st.win = 0; st.sad = 0; st.rep = 0; updateOwnLanes();
  if (st.off2) {
    p.extra = down; const o = PL[1 - st.cur]; st.next = RACK();
    st.after = () => {
      if (o.extra == null) turn(1 - st.cur);
      else if (o.extra === p.extra) { PL.forEach(q => q.extra = null); sayTie('또 동점', () => turn(0)); }
      else end(PL[0].extra > PL[1].extra ? 0 : 1);
    };
    say(`${down}핀`, '연장 한 번 던지기');
  } else {
    const clean = left === 0;
    const fr = frameNowOf(p), f = score([...p.rolls, down], N), done = f[N - 1].s != null;
    const fd = fr < N - 1 ? (p.fresh ? down === 10 : true) : done;
    // UI.25 (screens-10 job 4, screen 34): who's ahead right now, before this roll counts.
    const prevLive = PL.length > 1 ? PL.map(liveOf) : null, prevLead = prevLive && prevLive[0] !== prevLive[1] ? (prevLive[0] > prevLive[1] ? 0 : 1) : -1;
    p.rolls.push(down);
    const streak = trailingStrikes(p.rolls);
    A.setStreak(streakFill(streak));
    if (fr >= N - 1 && !done) Sound.finalFrame();
    if (clean && p.fresh) {
      sayCelebrate(false, CHEER_MS); A.drawLED('STRIKE'); st.win = 1;
      st.shot.tip = st.shot.tip === '포켓 적중' ? '포켓 적중, 스트라이크' : st.shot.crossed ? '브루클린! 반대편 포켓으로 넘어가 스트라이크' : '포켓은 비껴갔지만 스트라이크';
      if (streak > 1 && st.rec.length > 30) st.rep = 1.9;
      Sound.celebrate(true);
    } else if (clean) {
      // S5.2 (screen 37): converting a split (the leave before this ball was one) gets the same
      // celebration as a strike, not the plain spare treatment.
      const convertedSplit = !p.fresh && isSplit(st.pins);
      if (convertedSplit) { sayCelebrate(false, CHEER_MS); A.drawLED('STRIKE'); st.win = 1; st.shot.tip = '스플릿 처리! 스트라이크급 축하'; Sound.celebrate(true); }
      else { sayCelebrate(true, CHEER_MS); st.shot.tip = '스페어 처리'; A.drawLED('SPARE'); st.win = .8; Sound.celebrate(false); }
    } else {
      if (!down && st.lane.gutter) { floorText('GUTTER', {z: -(LANE - .95), height: .42, color: '#ff5a3c', aria: '거터, 옆 홈으로 빠졌어요'}); hideFloorText(1700); }
      // Screen 37: the split word stands in for the pin count on the first ball of a frame that
      // leaves one (behaviour/aria unchanged - leave() already said so, just not on the floor).
      else if (p.fresh && isSplit(stand)) { floorText('SPLIT', {z: -(LANE - .95), height: .5, aria: `${down}핀, ${leave(stand)}`}); hideFloorText(1700); say('스플릿', splitLabel(stand), 2200, {standing: stand}); }
      else { floorText(down ? String(down) : '0', {z: -(LANE - .95), height: .5, aria: `${down}핀${p.fresh ? ', ' + leave(stand) : ''}`}); hideFloorText(1700); }
      if (PL.length > 1 && fr < N - 1) {
        const live = PL.map(liveOf), lead = live[0] !== live[1] ? (live[0] > live[1] ? 0 : 1) : -1;
        if (lead >= 0 && prevLead >= 0 && lead !== prevLead) showScoreCut(PL.map((q, k) => ({player: q.c, marks: score(q.rolls, N).map(x => x.m.join('') || ''), perFrame: score(q.rolls, N).map(x => x.s), final: live[k], side: k, lead: k === lead})), prevLive[lead]);
      }
    }
    st.sad = !clean && (st.lane.gutter || p.fresh && down < 4) ? 1 : 0;
    const nr = fd || clean; st.next = nr ? RACK() : stand; p.fresh = nr;
    st.after = () => {
      const all = PL.every(q => score(q.rolls, N)[N - 1].s != null);
      if (all) {
        if (PL.length > 1 && totalOf(PL[0]) === totalOf(PL[1])) { st.off2 = true; PL.forEach(q => { q.extra = null; q.fresh = true; }); sayTie('동점', () => turn(0)); }
        else end(PL.length < 2 ? 0 : totalOf(PL[0]) > totalOf(PL[1]) ? 0 : 1);
      } else if (fd && PL.length > 1) turn(1 - st.cur);
      else toAim();
    };
  }
  st.mode = 'clear'; st.t = 0; p.u = 9; Sound.settled(!!st.lane.gutter); hud();
}
// Screen 06 (screens-10 job 2): a red light wash plus the player's name on the floor to the left of
// his approach - 1.2s, never delays input.
// QA fix 2: p.name is always set (Korean, "CPU " + Korean, or an online nickname) - the old
// `p.name === C(p).name` check compared it against a field that does not exist (PEOPLE rows use
// `n`, not `name`) and so always fell through to showing p.name verbatim. The floor banner should
// show the English bowler name with no "CPU " prefix, except an online nickname the person actually
// typed, which stays exactly as typed. A local two-up match with the same bowler picked twice keeps
// its " 1"/" 2" suffix so the two turns stay distinguishable.
function turnBannerLabel(p) {
  if (game.kind === 'online') return p.name;
  const suffix = p.name.match(/ (\d+)$/);
  return NAME[C(p).id] + (suffix ? ' ' + suffix[1] : '');
}
function turnBanner(p) {
  const f = frameNowOf(p) + 1;
  // QA fix 2b: the bowler's own stance x is ~0 here (toAim() resets aim.board to its centre default
  // before this runs), but the fixed ball-return rack always sits further out on the same physical
  // side - mirroring this by hand (the old -h*1.95) put left-handers' banner into that rack and
  // under their own trailing leg. One fixed side, clear for both hands, since the rack never moves.
  floorText(turnBannerLabel(p), {right: ((p.standX ?? 0) + p.m.R.rel.x) - (C(p).hand > 0 ? 1.05 : .75), z: 1.3, height: .95, stretch: 1.9, maxWidth: game.kind === 'online' ? 650 : FLOOR_CW - 100, aria: `${p.name}, ${f}프레임, ${p.fresh ? '첫' : '두'} 번째 공`});
  clearTimeout(turnBanner.t); turnBanner.t = setTimeout(() => { hideFloorText(); }, 1200);
}
function turn(i) { st.cur = i; toAim(); const p = me(); if (PL.length > 1) turnBanner(p); updateOwnLanes(); }
// UI.12/UI.28 (screen 24): the real drawn pattern's name and length class. No timer - the player
// closes it himself (X button or Enter); Esc still opens pause instead of just closing this.
// Online, the turn clock starting to count also closes it (setClock()), so it never holds up the
// other player even if the local one leaves it open.
function announcePattern(key) {
  const p = PATTERNS.find(item => item.key === key); if (!p) return;
  const lengthClass = p.lengthFt <= 37 ? 0 : p.lengthFt <= 42 ? 1 : 2;
  clearTimeout(say.t);
  const token = fxShow(fx => renderOilNotice(fx, {label: p.label, lengthClass, oilUrl: laneStateDataUrl(PL[0]), close: () => skipPatternNotice()}));
  patternNoticeOpen = true;
  skipPatternNotice = () => { patternNoticeOpen = false; if (token === fxToken) closeFx(); coachAllowed = true; hud(); };
}
// S5.3/S5.5: challenge matches only ever earn a stamp (MODES.md#challenge: "no stat rewards");
// everything else (cpu/duo/online) feeds the offline records page (MODES.md#records). solo/spare
// have no opponent to win or lose against and are never recorded here.
function end(w) {
  A.ball.visible = A.blob.visible = false; // no ball shadow left on the result picture
  st.mode = 'menu'; st.winner = w;
  if (game.kind === 'challenge') Progress.recordChallengeResult(game.challengeIndex, w === 0);
  else if (game.kind !== 'solo' && game.kind !== 'spare') {
    const p = PL[0];
    Progress.recordMatch({
      score: totalOf(p), won: w === 0, lost: w !== 0,
      stats: matchStats(p.rolls, game.N, p.pocketLog || []),
      opponentName: game.kind === 'online' ? onl.opponentName : null
    });
  }
  show('end');
}

// UI.16 point 5: is he still on screen and a safe distance from the roll/deck camera? Checked once
// per frame only while rolling (person3d(), below) - a cheap bone sample, not the full sweep
// tests/camera-clearance.mjs itself uses, but enough margin (ROLL_SAFE_M, above the hard 0.8m
// floor) that a one-frame-late hide never actually crosses it.
const ROLL_SAFE_M = 1.0, ROLL_BONES = ['hips', 'chest', 'handR', 'handL'];
function bowlerInPicture(m) {
  m.G.updateMatrixWorld(true);
  const wp = new T.Vector3(), hips = m.P.bones.hips;
  if (hips) {
    hips.getWorldPosition(wp);
    const scr = project(wp.x, wp.y, wp.z);
    if (scr.behind || scr.x < -innerWidth * .2 || scr.x > innerWidth * 1.2 || scr.y < -innerHeight * .2 || scr.y > innerHeight * 1.2) return false;
  }
  for (const name of ROLL_BONES) {
    const bone = m.P.bones[name]; if (!bone) continue;
    bone.getWorldPosition(wp);
    if (cam.position.distanceTo(wp) < ROLL_SAFE_M) return false;
  }
  return true;
}
const from = [];
function person3d(dt) {
  const cur = me();
  PL.forEach((p, i) => {
    const m = p.m, G = m.G, c = C(p); if (!m) return; const active = i === st.cur;
    const rolling = active && (st.mode === 'roll' || st.mode === 'deck');
    if (active && st.mode !== 'clear') {
      // UI.14 point 2: arrow keys move him, easing over ~0.15s - no steps, no walk animation (pose
      // phase stays 0 throughout 'aim'); the camera itself never tracks him (UI.md#aim point 1).
      const a = aimOf(p), x0 = c.hand * (20 - a.board) * BOARD;
      p.standX = p.standX == null ? x0 : p.standX + (x0 - p.standX) * Math.min(1, dt * 20);
      G.rotation.y = Math.PI; G.position.set(p.standX + m.R.rel.x, 0, m.R.rel.z + .06); pose(m.R, Math.min(p.u, 1.7), {t: st.clock});
    }
    else if (active && st.win) { G.rotation.y += (-.25 * c.hand - G.rotation.y) * Math.min(1, dt * 7); G.position.set(.15 * c.hand, 0, .9); pose(m.R, 0, {idle: 1, win: st.win * clamp((st.t - .15) * 5, 0, 1), t: st.clock}); }
    else if (active) pose(m.R, 1.7, {t: st.clock, sad: st.sad ? clamp(st.t * 1.6) : 0});
    else { const h = C(cur).hand; G.position.set(-2.25 * h, 0, .9); G.rotation.y = Math.PI + .4 * h; pose(m.R, 0, {idle: 1, t: st.clock + 3, yaw: .1}); }
    // UI.16 point 5: he stays visible through the follow-through and is hidden only once he is
    // actually out of the picture - a bug found live showed the opposite risk (the roll/deck camera
    // sweeping away from his fixed follow-through spot can pass within centimetres of him, about
    // 0.6s after release), so the hide is a one-way latch the moment the camera would otherwise come
    // within rollSafeMargin of a sampled bone or he leaves the frustum, never a flicker back to
    // visible (tests/camera-clearance.mjs keeps the hard 0.8m floor honest).
    if (rolling && !p.rollHidden && !bowlerInPicture(m)) p.rollHidden = true;
    // Prompt 7 (hookline-design-qa/FIX-PROMPTS.md): only the thrower celebrates - everyone else
    // stays hidden for the strike/spare cheer, back once st.win resets to 0 for the next turn.
    G.visible = (active && st.mode !== 'roll' && st.mode !== 'deck') || (rolling && !p.rollHidden) || (Q > 0 && st.mode === 'clear' && !(st.win && !active));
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
  const mid = at('f2').add(at('r2')).normalize(), to = frame(mid, at('thumb3')), from = frame(HOLE_F, HOLE_T);
  A.ball.quaternion.setFromRotationMatrix(to.multiply(from.transpose()));
}
// UI.14 (docs/plan/UI.md#aim): one fixed camera spot over the throwing shoulder - it never follows
// the bowler sideways, he moves inside a fixed picture (handles on the lane show where he is).
// pitchDeg/fov interpolate between the stance view (24deg, fov 45) and the aim-spot zoom (15.6deg,
// fov 25); mirrored for left-handers via the hand sign on both the x offset and the yaw.
function aimCamera(p, pitchDeg, fovDeg) {
  const h = C(p).hand, px = .75 * h, py = 3.4, pz = 7.8;
  const yaw = -h * 3.4 * Math.PI / 180, pitch = -pitchDeg * Math.PI / 180, dist = 10;
  return {
    px, py, pz, fov: fovDeg,
    lx: px + Math.sin(yaw) * Math.cos(pitch) * dist,
    ly: py + Math.sin(pitch) * dist,
    lz: pz - Math.cos(yaw) * Math.cos(pitch) * dist
  };
}
function setAimCamera(v) { tp.set(v.px, v.py, v.pz); tl.set(v.lx, v.ly, v.lz); fov = v.fov; }
// Stance view alone (also the throw's own starting frame, u=0 in throwView - UI.md#aim point 11).
function stanceView(p) { setAimCamera(aimCamera(p, 24, 45)); }
// Zoomed while Shift is held or the aim-spot ring is dragged, and 0.6s after (st.aimZoomUntil);
// eases over exactly 0.25s each way, snapping instantly with reduced motion.
function updateAimZoom(p, dt) {
  if (st.shiftHeld || st.ringDragging) st.aimZoomUntil = st.clock + .6;
  const target = st.clock < (st.aimZoomUntil ?? -1) ? 1 : 0;
  st.zoomT = reduced ? target : clamp((st.zoomT ?? 0) + Math.sign(target - (st.zoomT ?? 0)) * dt / .25, 0, 1);
  const t = st.zoomT;
  setAimCamera(aimCamera(p, 24 + (15.6 - 24) * t, 45 + (25 - 45) * t));
}
// Cut to this for the throw itself: behind and to the open side, ball visible through release.
// Blends from a wider first-step framing (u=0, the hard cut at release-hold/CPU-plan/net-throw) to
// the tuned close release shot (u=1, SV.1) as the approach plays out, so the bowler - and the ball -
// never walk out of frame partway through, without the camera dipping into the lane itself.
function throwView(p, u = 1) {
  const h = C(p).hand, k = clamp(u, 0, 1);
  const v0 = aimCamera(p, 24, 45); // u=0: the stance view itself (UI.md#aim point 11)
  const sx1 = -1.9 * h, sy1 = 1.75, sz1 = 4.9, lx1 = .1 * h, ly1 = .55, lz1 = -5, fov1 = 34;
  tp.set(v0.px + (sx1 - v0.px) * k, v0.py + (sy1 - v0.py) * k, v0.pz + (sz1 - v0.pz) * k);
  tl.set(v0.lx + (lx1 - v0.lx) * k, v0.ly + (ly1 - v0.ly) * k, v0.lz + (lz1 - v0.lz) * k);
  fov = v0.fov + (fov1 - v0.fov) * k;
}

function tick(dt) {
  if (game.kind === 'online') updateOnlineLayer();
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
      updateAimZoom(p, dt);
      if (p.human) {
        nudge(dt);
        if (st.holding) { const before = boxFromHold(st.holdT); st.holdT += dt; if (boxFromHold(st.holdT) !== before) drawGauge(); }
      }
    } else if (st.mode === 'swing') {
      p.u = st.t / c.T;
      // UI.28: the slide step was still as loud as a plant; halved again on top of UI.27's own pass.
      for (const s of 'LR') { const f = footPhase(p.m.R, s, p.u); if (st['foot' + s] === 'swinging' && f !== 'swinging' && p.u < .97) Sound.effect('step', f === 'sliding' ? .175 : .6, s === 'L' ? -.1 : .1); st['foot' + s] = f; }
      throwView(p, p.u); // tracks the bowler from the first step through release (docs/plan/UI.md#cameras)
      if (st.t >= c.T) { person3d(0); launch(); }
    } else if (st.mode === 'roll' || st.mode === 'deck') {
      p.u += dt / c.T; const slow = st.stop > 0 ? 0 : st.slow; st.stop -= dt; st.acc += dt * slow * (st.mode === 'deck' && deckQuiet() ? 7 : 1); let done = false;
      while (st.acc >= 1 / HZ && !done) {
        st.acc -= 1 / HZ;
        if (st.mode === 'roll') {
          const L = st.lane; L.step(); const w = L.w, a = Math.hypot(w.x, w.y, w.z) / HZ;
          if (a) A.ball.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(w.x, w.y, w.z).normalize(), a));
          const k = Math.exp(-L.t * 13); A.ball.position.set(L.x + st.off.x * k, L.y + Math.max(0, st.off.y) * k, -L.d + st.off.z * k);
          if (!L.gutter && L.d >= LANE - .3) { analyse(p, L); st.deck = new Deck(st.pins, L, c.mass, st.power, p.c); st.mode = 'deck'; st.first = true; st.t = 0; hud(); }
          else if (L.d > END + .4) { A.ball.visible = A.blob.visible = false; analyse(p, L); finish(st.pins.map(q => q && [...q])); done = true; }
        } else {
          done = st.deck.step();
          if ((st.rn = (st.rn | 0) + 1) % 4 === 0 && st.rec.length < 100) { const f = q => { const t = q.translation(), r = q.rotation(); return [t.x, t.y, t.z, r.x, r.y, r.z, r.w]; }; st.rec.push([f(st.deck.ball), ...st.deck.pins.map(q => q && f(q))]); }
          for (const [i, j, q] of st.deck.hits.splice(0)) {
            const feel = .6 + .1 * st.power;
            Sound.hit(j * (st.first ? feel : 1), q.x, st.first, st.lane.speed);
            if (st.first) { st.first = false; const f = clamp((st.lane.speed - 5) / 4, .4, 1.2); st.stop = .055; st.shake = (.05 * f + .01) * feel; A.burst({x: (q.x + A.ball.position.x) / 2, y: .13, z: q.z + .06}, 46, 1.7); st.slow = .3; st.slowT = .62; }
            else if (j > 3) A.burst(q, 5, .9);
          }
          if (done) { const s = st.deck.standing(); sync(); st.deck.free(); st.deck = null; finish(s); }
        }
      }
      if (st.mode === 'clear') hud(); if (st.deck) sync(); if (st.slowT > 0) { st.slowT -= dt; if (st.slowT <= 0) st.slow = 1; }
      const b = A.ball.position, z = Math.max(b.z + 2.15, -(LANE - 3.05));
      // Prompt 7: start the move toward the ball 0.1s earlier than before (.42 -> .32).
      if (st.mode === 'roll' && st.lane.t < .32) { tp.set(cp.x, 1.5, 3.9); tl.set(b.x * .5, .2, -9); fov = 33; }
      else {
        const close = b.z < -(LANE - 6);
        tp.set(b.z > -(LANE - 4.5) ? b.x * .75 : tp.x * .985, .92 - .16 * Math.min(1, -b.z / 12), z); tl.set(b.x * .4, close ? .13 : .2, Math.max(b.z - 3.4, -(LANE + .5))); fov = close ? 33 : 38;
        // QA fix 6: this close view already keeps the sign under 15% of frame height (SV.1), but its
        // top edge still runs past the top of the frame here, leaving only a cut, glowing sliver of
        // whichever digit is centred - blank the sign instead of showing that; toAim()'s own
        // A.drawLED() already redraws the numbers for the next throw regardless of this flag.
        if (close && !signBlanked && (st.mode === 'roll' || st.mode === 'deck')) { A.drawLED(' '); signBlanked = true; } // ' ' = the same blue sign without numbers; toAim() puts them back
      }
      if (st.mode === 'roll') { A.blob.position.set(b.x, b.y < .09 ? -.07 : .0025, b.z); A.blob.scale.setScalar(1); } else { A.blob.position.set(b.x, .0025, b.z); if (b.z < -END + .1) A.blob.visible = false; }
    } else if (st.mode === 'clear') {
      if (st.rep > 0 && st.t > .7) {
        const n = st.rec.length, i = Math.min(n - 1, (1.9 - st.rep) * 34 | 0), F = st.rec[i];
        const put = (o, f) => { o.position.set(f[0], f[1], f[2]); o.quaternion.set(f[3], f[4], f[5], f[6]); };
        if (st.rep === 1.9) { st.keep = A.pins.map(q => [q.position.clone(), q.quaternion.clone()]); const s = pk(p); tp.set(-s * .62, .62, -(LANE - 1.05)); tl.set(s * .05, .12, -(LANE + .5)); fov = 46; cut(); }
        st.rep -= dt; st.t = .7001; put(A.ball, F[0]); A.ball.visible = true; F.slice(1).forEach((f, k) => f && put(A.pins[k], f)); tp.x += dt * .09 * pk(p);
        if (st.rep <= 0) { st.rep = 0; A.ball.visible = false; st.keep.forEach((k, j) => { A.pins[j].position.copy(k[0]); A.pins[j].quaternion.copy(k[1]); }); }
      } else {
        // QA fix 4: pins are already at rest the instant 'clear' starts (Deck.step() only reports
        // done once settled) - the old flat 1s pause before the rake even began was pure dead time on
        // top of that, separate from st.win's own celebration pacing (left unchanged). Shortened to .4s.
        const T0 = (st.t - .4 - (st.win ? 1 : 0)) * 1.25; const dz = -(LANE - .34), lift = (a, b) => clamp((T0 - a) / (b - a), 0, 1), e = u => u * u * (3 - 2 * u);
        if (st.win && st.t > .45) { if (!st.cutw) { st.cutw = 1; st.t2 = 0; const h = c.hand; tp.set(-h * .5, 1.5, 5.1); tl.set(h * .1, 1.28, .6); fov = 30; cut(); } else tp.z -= dt * .12; }
        else { tp.set(0, .84, -(LANE - 3.3)); tl.set(0, .16, -(LANE + .45)); fov = 33; }
        if (T0 > 0 && !from.length) A.pins.forEach((q, i) => from[i] = q.position.clone());
        A.rake.position.y = 1.2 - 1.14 * e(lift(0, .35)) + 1.14 * e(lift(2.1, 2.5)); A.rake.position.z = dz - 1.25 * e(lift(.75, 1.45)) + 1.25 * e(lift(1.45, 1.95));
        if (T0 > 0) A.pins.forEach((q, i) => {
          const s = st.stand[i]; if (s && T0 < 1.7) q.position.y = from[i].y + 1.3 * e(lift(.3, .75));
          else if (!s && T0 < 1.7) { if (q.position.z > A.rake.position.z - .12 && T0 > .75) q.position.z = A.rake.position.z - .12; if (T0 > 1.45) q.visible = false; }
          if (T0 >= 1.7) { const n = st.next[i]; q.visible = !!n; if (n) { q.quaternion.set(0, 0, 0, 1); q.position.set(n[0], CG + 1.3 * (1 - e(lift(1.75, 2.35))), n[1]); } }
        });
        // UI.34: st.after may now stay unset for a while (sayTie defers turn() until it closes) -
        // without this guard st.mode stays 'clear' and T0 stays > 2.6, so every later tick here
        // would read the already-nulled st.after again and crash calling it.
        if (T0 > 2.6 && st.after) { from.length = 0; st.pins = st.next; A.rake.position.set(0, 1.2, dz); Sound.effect('machine', .22); st.cutw = 0; st.win = 0; const f = st.after; st.after = null; f(); }
      }
    }
    if (st.mode !== 'menu') person3d(dt);
  }
  const on = (i, v) => { const e = $(i); if (e) e.style.opacity = v ? 1 : 0; }, m = st.mode, hm = m !== 'menu' && me()?.human;
  A.aim.visible = hm && m === 'aim' && !patternNoticeOpen;
  on('tophud', m !== 'menu'); on('mh-score', m !== 'menu'); on('mh-ball', hm && m === 'aim'); on('mh-gauge', hm && m === 'aim');
  // The remaining pins stay visible while aiming, except while the lane panel is open.
  on('mh-pins', hm && m === 'aim' && !oilM.visible);
  on('stat', m === 'clear' && st.tabHeld && !!st.shot && me()?.human && !st.cutw);
  // UI.14 point 10: weaken the player's own lane reflection while aiming - full strength otherwise.
  A.setReflection(hm && m === 'aim' ? .35 : 1);
  // QA fix 3: the pin-deck ceiling light's own reflection fades to almost nothing while aiming too
  // (see guideInit()'s pinCeilingLight) - back to its normal 3.6 the moment aim ends.
  if (pinCeilingLight) pinCeilingLight.intensity = hm && m === 'aim' ? .25 : 3.6;
  if (m === 'roll') void Sound.roll(st.lane.speed, !!st.lane.gutter, st.lane.x);
  A.front.intensity = m === 'menu' && ui.s !== 'title' || m === 'clear' && st.win ? 14 : 42;
  A.sparks(dt * (st.stop > 0 ? .1 : st.slow));
  const k = 1 - Math.exp(-dt * (m === 'roll' ? 6 : 4.5)); cp.lerp(tp, k); cl.lerp(tl, k); cam.fov += (fov - cam.fov) * k; st.shake *= Math.exp(-dt * 7);
  const q = reduced ? 0 : st.shake; cam.position.set(cp.x + (Math.random() - .5) * q, cp.y + (Math.random() - .5) * q, cp.z); cam.lookAt(cl); cam.updateProjectionMatrix();
  // UI.16 point 5: re-checked here, after cam.position is this frame's real final value (person3d()
  // ran earlier against last frame's position, which is exactly the one-frame lag that let the
  // camera's own lerp land it closer than the check above thought on a few bowlers).
  { const p = me(); if ((m === 'roll' || m === 'deck') && p?.m && !p.rollHidden && !bowlerInPicture(p.m)) { p.rollHidden = true; p.m.G.visible = false; } }
  // UI.16 point: the aim markers hide behind any overlay drawn over the lane (lane state, key list;
  // pause/settings/strike/spare already leave 'aim' mode, which already hides them below).
  if (hm && m === 'aim' && !oilM.visible && !keysOpen && !patternNoticeOpen) drawHandles(me()); else hideHandles();
  if (m === 'roll' || m === 'deck') { A.follow.position.set(A.ball.position.x + .5, 2.2, A.ball.position.z + .9); A.follow.target.position.copy(A.ball.position); }
  else if (m !== 'menu') { const g = me().m; A.follow.position.set(g.G.position.x + 1.4, 3.1, st.win ? 3.4 : 5.2); A.follow.target.position.set(g.G.position.x, 1.1, st.win ? .9 : Math.max(.6, g.G.position.z - (m === 'swing' ? 2 : 0))); }
  A.follow.intensity = m === 'roll' || m === 'deck' ? 7 : m === 'menu' ? (ui.s === 'bag' ? 14 : 11) : st.win ? 12 : 20; A.follow.distance = m === 'roll' || m === 'deck' ? 6 : 9;
  bagLight(m === 'menu' && ui.s === 'bag');
}
// Ball screen: the hall goes dark and only the follow light stays, as one narrow pool on the floor. Everything is
// put back the moment another screen opens. No floor reflection there either (nothing to mirror, one pass less).
let hallLights = null;
function bagLight(on) {
  if (!on && !hallLights) return;
  const F = A.follow;
  if (on && !hallLights) {
    hallLights = {env: A.S.environmentIntensity, angle: F.angle, penumbra: F.penumbra, list: []};
    A.S.traverse(o => { if (o.isLight && o !== F) hallLights.list.push([o, o.intensity]); });
    cp.copy(tp); cl.copy(tl); cam.fov = fov; // a cut, not a flight through the hall
  }
  if (on) {
    for (const [o, i] of hallLights.list) o.intensity = i * .02;
    A.S.environmentIntensity = .3; F.angle = .125; F.penumbra = 1; F.intensity = 17; A.setReflection(0);
  } else {
    for (const [o, i] of hallLights.list) o.intensity = i;
    A.S.environmentIntensity = hallLights.env; F.angle = hallLights.angle; F.penumbra = hallLights.penumbra; hallLights = null;
  }
}
// The pins still standing are quite still and the fallen ones only creep: the rest of the wait is the same
// simulation at 7x, so every pin ends exactly where it would have (golden results unchanged).
function deckQuiet() {
  const D = st.deck; if (!D || D.t < 1.1) return false;
  for (const p of D.pins) {
    if (!p) continue; const t = p.translation(); if (t.y < -.05 || -t.z > END) continue;
    const l = p.linvel(), a = p.angvel(), q = p.rotation(), up = 1 - 2 * (q.x * q.x + q.z * q.z);
    if (Math.hypot(l.x, l.y, l.z) + .1 * Math.hypot(a.x, a.y, a.z) > (up > .5 ? .035 : .16)) return false;
  }
  return true;
}
// Behind the pin deck everything sinks out of sight into the pit instead of lying at its edge.
const pit = o => { const d = clamp((-o.position.z - END + .04) / .22, 0, 1); if (d > 0 && o.position.y < .16) o.position.y -= .5 * d * d; };
function sync() { st.deck.pins.forEach((p, i) => { if (!p) return; const t = p.translation(), r = p.rotation(); A.pins[i].position.set(t.x, t.y, t.z); A.pins[i].quaternion.set(r.x, r.y, r.z, r.w); pit(A.pins[i]); }); const t = st.deck.ball.translation(), r = st.deck.ball.rotation(); A.ball.position.set(t.x, t.y, t.z); A.ball.quaternion.set(r.x, r.y, r.z, r.w); pit(A.ball); if (A.ball.position.y < -.4) A.ball.visible = false; }
function syncPinsVisual(standing) { from.length = 0; A.pins.forEach((p, i) => { const s = standing[i]; p.visible = !!s; p.quaternion.set(0, 0, 0, 1); if (s) p.position.set(s[0], CG, s[1]); }); A.rake.position.set(0, 1.2, -(LANE - .34)); R.shadowMap.needsUpdate = true; }
function resetPins() { st.pins = RACK(); syncPinsVisual(st.pins); A.setStreak(0); updateOwnLanes(); }

// -- menus
let ui = {s: 'title', i: 0}, pick = [0, 8], bags = [], show3d = null, busy = 0;
let displayedBowler = null, bagPhotoIndex = -1, bagPhotoReady = false;
function requestBagPhoto(i) {
  if (bagPhotoIndex === i) return;
  bagPhotoIndex = i; bagPhotoReady = !ballFiles[i];
  if (!bagPhotoReady) void preloadBallPhoto(i).then(() => { if (bagPhotoIndex === i) bagPhotoReady = true; });
}
const MENU = [['CPU와 대결', 'cpu'], ['한 노트북에서 둘이 대결', 'two'], ['혼자 연습', 'solo'], ['온라인 1:1', 'online']];
const need = () => (game.kind === 'two') ? 2 : 1; // UI.5: the CPU opponent is drawn, never picked
const playerCount = () => (game.kind === 'solo' || game.kind === 'spare') ? 1 : 2; // match participants, unlike need()'s pick steps
function show(s, k = 0) { if (busy && ['title', 'char', 'bag', 'setup', 'online'].includes(s)) { loadAttempt++; busy = 0; loading?.matchDone(); } Nav.save(); Sound.screen(s); s2err(''); ui = {s, i: 0, k, sel: []}; st.mode = 'menu'; document.body.classList.add('menu'); closeFx(); if (s === 'char') { ui.i = pick[k]; displayedBowler = show3d?.index ?? null; void preloadBallPhotos(); } if (s === 'bag') { ui.sel = [...(bags[k] || [])]; ui.i = ui.sel[0] ?? BALL_ORDER[0]; requestBagPhoto(ui.i); } if (s === 'setup') ui.i = rows().length; if (s === 'challenge') ui.i = Progress.nextChallengeIndex(); view(); Nav.record(s); }
// S5.3: entering the hub's challenge roster fixes the opponent/level/pattern for that stage of the
// ladder (MODES.md#challenge) - start() reads these three via game.kind === 'challenge'.
function enterChallenge() {
  game.kind = 'challenge'; game.challengeIndex = Progress.nextChallengeIndex(); game.lv = CHALLENGE_LEVEL(game.challengeIndex); game.N = 10; show('challenge');
  // S6.5 item 3: the ladder's next opponent, unlike 'cpu's drawn opponent, has no reveal animation
  // to preload behind - start it now, while the player is still looking at the challenge screen.
  getModel(game.challengeIndex).then(warmModel).catch(() => {});
}
function enterSpare() { game.kind = 'spare'; game.N = 10; start(); }
const rows = () => [...(game.kind === 'cpu' ? [['CPU 실력', 'lv']] : []), ['프레임 수', 'N']];

const BAG_SLOTS = 2;
const validBag = bag => bag.length === BAG_SLOTS && new Set(bag).size === BAG_SLOTS;
const navSnapshot = () => ({kind: game.kind, N: game.N, lv: game.lv, pick: [...pick], bags: bags.map(b => b ? [...b] : null), k: ui.k, i: ui.i, sel: [...(ui.sel || [])]});
const navScreen = () => st.mode !== 'menu' ? 'match' : ['pause', 'end'].includes(ui.s) || ui.s === 'settings' && ui.k === 1 ? 'match' : ui.s;
const matchContext = () => st.mode !== 'menu' && st.mode !== 'load' || ['pause', 'end'].includes(ui.s) || ui.s === 'settings' && ui.k === 1 || keysOpen;
function matchBack() {
  if (keysOpen || $('fxstage').style.display === 'block') { closeFx(); return; }
  if (st.mode === 'menu' && ui.s === 'settings' && ui.k === 1) { show('pause'); return; }
  if (st.mode === 'menu' && ui.s === 'pause') { resume(); return; }
  if (st.mode === 'menu' && ui.s === 'end') { if (onl.rematchOpen || onl.forfeit) { onl.rematchOpen = false; onl.forfeit = null; view(); updateOnlineLayer(); } return; }
  pause();
}
function restoreNav(entry) {
  const d = entry.data || {}, wasOnline = game.kind === 'online' && onl.status !== 'idle';
  if (d.kind) game.kind = d.kind;
  if (d.pick) pick = [...d.pick];
  if (d.bags) bags = d.bags.map(b => b ? [...b] : null);
  if (d.N) game.N = d.N;
  if (d.lv != null) game.lv = d.lv;
  if (entry.screen === 'title' && wasOnline) { leaveOnline(); return; }
  if (entry.screen === 'online') { if (onl.status === 'idle') enterOnline(d.N || 10); else show('online'); return; }
  if (entry.screen === 'match') { show('setup'); start(); return; }
  show(entry.screen, d.k || 0);
  if (d.i != null) ui.i = d.i;
  if (d.sel) ui.sel = [...d.sel];
  view();
}
let stage2el = window.__earlyStage;
const getStage2 = () => stage2el ??= mountStage($('stage2'));
const s2err = msg => { const e = $('s2msg'); if (e) e.textContent = msg; };
// #fxstage: a second always-mounted stage above the live 3D scene, for the in-match overlays
// (screens 10/12/13 - result band, strike/spare, key list) that have to sit over gameplay rather
// than replace it, the way #stage2 does for menus. fxToken guards against a delayed say()/
// sayCelebrate() timeout clearing an overlay that showKeys() has since replaced.
let fxstageEl, fxToken = 0, keysOpen = false, scoreCutOpen = false, patternNoticeOpen = false, skipPatternNotice = null, skipTieNotice = null;
const getFxStage = () => fxstageEl ??= mountStage($('fxstage'));
function fxShow(render) {
  oilM.visible = false; oilM.material.opacity = 1; if ($('mh-pins')) $('mh-pins').style.opacity = 1; if ($('first-move-hint')) $('first-move-hint').style.opacity = 1; patternNoticeOpen = false; skipPatternNotice = null; // whatever opens next replaces the oil notice
  const token = ++fxToken, fx = getFxStage(); fx.replaceChildren();
  render(fx);
  $('fxstage').style.display = 'block';
  return token;
}
function closeFx() { clearTimeout(say.t); fxToken++; keysOpen = false; scoreCutOpen = false; patternNoticeOpen = false; skipPatternNotice = null; skipTieNotice = null; oilM.visible = false; oilM.material.opacity = 1; if ($('mh-pins')) $('mh-pins').style.opacity = 1; if ($('first-move-hint')) $('first-move-hint').style.opacity = 1; if (fxstageEl) { fxstageEl.replaceChildren(); $('fxstage').style.display = 'none'; } }
function showKeys() { cancelHold(); st.held_ = 0; closeFx(); keysOpen = true; fxShow(fx => renderKeyList(fx, {close: hideKeys, online: game.kind === 'online'})); hideHandles(); }
function hideKeys() { closeFx(); }
function saveSetup(key, index) {
  if (key === 'lv') game.lv = index;
  else game.N = index === 0 ? 5 : 10;
  try { localStorage.bowl = JSON.stringify({N: game.N, lv: game.lv}); } catch {}
  view();
}
// UI.2/UI.4: every ui.s screen (including 'pause'/'end') now paints on #stage2 - new design,
// mouse + keyboard, no help bars, no plain-template #ui fallback.
function view() {
  const s = ui.s;
  const st2 = getStage2(); $('stage2').style.display = 'block';
  // Only full-art screens fill the whole window. Player, ball, pause and end show the live 3D scene.
  $('stage2').style.background = !['title', 'setup', 'settings'].includes(s) ? '' : 'linear-gradient(#1537b4 50%, #0a1036 50%)';
  if (s === 'settings') {
    renderSettings(st2, {quality: Q, setQuality: q => { setQ(q); Qsaved = q; },
      close: back, logout: () => { if (game.kind === 'online') leaveOnline(); }});
    return;
  }
  if (s === 'online') {
    const session = onl;
    if (Object.hasOwn(roomReasons, onl.error)) {
      showClosedRoom(st2, onl.error, newOnlineMatch, leaveOnline);
      return;
    }
    renderOnline(st2, {...onl, photo: onl.status === 'created-waiting' ? 'james' : PEOPLE[pick[0]].id}, {
      back, retry: () => enterOnline(onl.N),
      logout: () => { if (onl === session && game.kind === 'online') leaveOnline(); }
    });
    return;
  }
  // Online forfeit/rematch own their own modal over #online-layer, not this stage2 end screen - an
  // empty but still-visible stage2 would otherwise sit on top of it and swallow its clicks.
  if (s === 'end' && game.kind === 'online' && (onl.forfeit || onl.rematchOpen)) {
    st2.replaceChildren(); $('stage2').style.display = 'none';
    updateOnlineLayer();
    return;
  }
  const active = document.activeElement;
  const label = st2.contains(active) && active.matches(':focus-visible') ? active.getAttribute('aria-label') : null;
  st2.replaceChildren();
  if (s === 'title') {
    renderTitle(st2, ui.i, index => { ui.i = index; audio(); enter(); }, () => show('settings'), () => show('hub'), index => { if (ui.i !== index) { ui.i = index; view(); } });
    checkForNewVersion();
  } else if (s === 'hub') {
    renderHub(st2, {current: ui.i, back, go: key => { if (key === 'challenge') enterChallenge(); else if (key === 'spare') enterSpare(); else show('records'); }, highlight: index => { if (ui.i !== index) { ui.i = index; view(); } }});
    want(pick[0]);
  } else if (s === 'challenge') {
    renderChallenge(st2, {current: ui.i, back, busy, start});
  } else if (s === 'records') {
    renderRecords(st2, {back, records: Progress.loadRecords(), challenge: Progress.loadChallenge()});
    want(pick[0]);
  } else if (s === 'char') {
    renderPlayer(st2, {current: ui.i, hero: displayedBowler, back, advance: enter,
      select: index => { ui.i = index; audio(); view(); }});
    want(ui.i, ui.k === 1 && pick[0] === ui.i);
  } else if (s === 'bag') {
    requestBagPhoto(ui.i);
    renderBag(st2, {current: ui.i, chosen: ui.sel, valid: validBag(ui.sel), bowlerId: PEOPLE[pick[ui.k]].id, nudge: bagNudge,
      back, advance: enter, select: index => { ui.i = index; audio(); toggle(); view(); }});
    bagNudge = false;
  } else if (s === 'setup') {
    renderSetup(st2, {kind: game.kind, player: pick[0], opponent: pick[1], level: game.lv,
      frames: game.N, current: ui.i, busy, back, start, change: saveSetup});
  } else if (s === 'pause') {
    renderPause(st2, {resume, keys: showKeys, settings: () => show('settings', 1),
      quit: () => { if (game.kind === 'online') leaveOnline(); else titleScreen(); }});
  } else if (s === 'end') {
    const rows = PL.map((p, i) => {
      const f = score(p.rolls, game.N);
      return {player: p.c, marks: f.map(x => x.m.join('') || ''), perFrame: f.map(x => x.s), final: totalOf(p), side: i, lead: i === st.winner};
    });
    const online = game.kind === 'online';
    const won = online ? st.winner === onl.you : !(['cpu', 'challenge'].includes(game.kind) && st.winner === 1);
    const reason = st.off2 && rows.length === 2 && rows[0].final === rows[1].final
      ? '정규 점수는 동점이며, 연장 투구로 승부가 결정됐습니다' : onl.endReason;
    renderEnd(st2, {rows, won, solo: PL.length === 1, reason, rechooseLabel: online ? '새 방' : '선수 고르기',
      restart: online ? requestRematch : start, rechoose: online ? newOnlineMatch : () => show('char', 0),
      titleScreen: online ? leaveOnline : titleScreen});
  }
  if (label) [...st2.querySelectorAll('button')].find(button => button.getAttribute('aria-label') === label)?.focus();
}
// Changing the bowler: the one on screen stays until the next one is ready, then they change places
// in a short slide. Nearby bowler files are prefetched while the menu is idle.
const SLIDE_S = .26; let slide = null, prefetched = new Set();
function placeBowler(m) {
  if (m === show3d) return;
  if (slide?.out) slide.out.G.visible = false;
  const dir = want.dir || 1; slide = show3d && !reduced ? {out: show3d, t: 0, dir} : null;
  show3d = m; m.turn0 = st.clock;
  R.shadowMap.needsUpdate = true;
}
async function prefetchBowlers(first = 0) {
  if (prefetched.has(first)) return; prefetched.add(first);
  const stillBrowsing = () => !document.hidden && !document.body.classList.contains('loading-match') && st.mode === 'menu' && ui.s === 'char' && ui.i === first;
  const order = [...Array(PEOPLE.length).keys()].sort((a, b) => ring(a, first) - ring(b, first)).slice(1, 4);
  for (const i of order) {
    await new Promise(r => (window.requestIdleCallback || (cb => setTimeout(cb, 30)))(r));
    if (!stillBrowsing()) { prefetched.delete(first); break; }
    for (const ext of ['json', 'jpg']) {
      const link = document.createElement('link'); link.rel = 'prefetch'; link.href = `char/${PEOPLE[i].id}.${ext}`; document.head.append(link);
    }
    const model = await getModel(i).catch(() => null);
    if (!stillBrowsing()) { prefetched.delete(first); break; }
    if (model) await warmModel(model);
  }
}
const ring = (a, b) => Math.min(Math.abs(a - b), PEOPLE.length - Math.abs(a - b));
function want(i, alt) { const id = i + (alt ? 'b' : ''), was = parseInt(want.id ?? i); want.dir = i === was ? 1 : Math.sign(i - was) * (Math.abs(i - was) > PEOPLE.length / 2 ? -1 : 1); want.id = id; if (ui.s !== 'char' && ui.s !== 'records' && ui.s !== 'hub') { show3d = null; slide = null; } getModel(i, alt).then(async m => { await new Promise(r => (window.requestIdleCallback || (cb => setTimeout(cb, 30)))(r)); if (want.id !== id || !['char', 'records', 'hub'].includes(ui.s)) return; await warmModel(m); if (want.id === id && (ui.s === 'char' || ui.s === 'records' || ui.s === 'hub')) { placeBowler(m); if (ui.s === 'char' && displayedBowler !== i) { displayedBowler = i; view(); } } if (ui.s === 'char' && ui.i === i) void prefetchBowlers(i); }).catch(() => { if (want.id === id) s2err('이 캐릭터 모형을 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 다시 골라 주세요.'); }); }
// UI.28: a full bag no longer swaps the oldest ball out on its own - the two slots just nudge, so
// the player always chooses what leaves. Picking a ball already in the bag takes it back out.
let bagNudge = false;
function toggle() { const i = ui.i, k = ui.sel.indexOf(i); if (k >= 0) ui.sel.splice(k, 1); else if (ui.sel.length < BAG_SLOTS) ui.sel.push(i); else bagNudge = true; }
function change(d) {
  const key = rows()[ui.i][1];
  saveSetup(key, key === 'lv' ? (game.lv + d + 3) % 3 : (game.N === 10 ? 0 : 1));
}
function enter() {
  const s = ui.s, i = ui.i, k = ui.k; click();
  if (s === 'title') { game.kind = MENU[i][1]; if (game.kind === 'cpu') void preloadDrawFaces(); if (game.kind === 'online') enterOnline(); else show('char', 0); }
  else if (s === 'hub') { if (i === 0) enterChallenge(); else if (i === 1) enterSpare(); else show('records'); }
  else if (s === 'challenge') start();
  else if (s === 'char') { if (pick[k] !== i) bags[k] = null; pick[k] = i; if (k + 1 < need()) show('char', k + 1); else show('bag', 0); }
  else if (s === 'bag') {
    if (!validBag(ui.sel)) return;
    bags[k] = [...ui.sel];
    if (game.kind === 'two' && k === 0) show('bag', 1);
    else if (game.kind === 'online') { Net.send({t: 'pick', charIdx: pick[0], bag: bags[0]}); Net.send({t: 'ready'}); onl.status = 'waiting-start'; show('online'); }
    else show('setup');
  }
  else if (s === 'setup') { if (i < rows().length) change(1); else start(); }
  else if (s === 'end') {
    if (game.kind === 'online') {
      if (i === 0) requestRematch();
      else if (i === 1) newOnlineMatch();
      else leaveOnline();
    } else if (game.kind === 'challenge') {
      if (i === 0) start();
      else if (i === 1) show('challenge');
      else titleScreen();
    } else if (i === 0) start();
    else if (i === 1) show('char', 0);
    else titleScreen();
  }
  else if (s === 'pause') {
    if (i === 0) resume();
    else if (i === 1) showKeys();
    else if (i === 2) show('settings', 1);
    else if (game.kind === 'online') leaveOnline();
    else titleScreen();
  }
}
function back() { if (Nav.back()) return; backLegacy(); }
function backLegacy() {
  const s = ui.s, k = ui.k;
  if (s === 'char' && game.kind === 'online') leaveOnline();
  else if (s === 'char') k ? show('char', 0) : show('title');
  else if (s === 'bag') k ? show('bag', 0) : show('char', need() - 1);
  else if (s === 'setup') show('bag', game.kind === 'two' ? 1 : 0);
  else if (s === 'pause') resume();
  else if (s === 'settings') show(ui.k ? 'pause' : 'title');
  else if (s === 'online') leaveOnline();
  else if (s === 'hub') show('title');
  else if (s === 'challenge' || s === 'records') show('hub');
}
function newOnlineMatch() {
  const frames = onl.N;
  leaveOnline(false);
  enterOnline(frames);
}
function leaveOnline(resetHistory = true) {
  if (Net.roomCodeFromPath()) history.replaceState(history.state, '', '/' + location.search + location.hash);
  stopReconnect(); Net.send({t: 'leave'}); Net.close(1000); Net.clearSession();
  onl = {status: 'idle', code: null, token: null, you: 0, opponentName: null, error: null, lastResult: null, endReason: null};
  PL = []; resetPins();
  if (resetHistory) Nav.toTitle(() => show('title')); else Nav.silent(() => show('title'));
  updateOnlineLayer();
}
// Challenge/spare borrow game.N/game.lv for the duration of their own match (cpuThink/score read
// them generically); restore the player's own saved CPU setup choice here so a later normal match's
// setup screen doesn't show the challenge ladder's level/frame count instead.
function titleScreen() {
  try { const saved = JSON.parse(localStorage.bowl || '{}'); if (saved.N) game.N = saved.N; if (saved.lv != null) game.lv = saved.lv; } catch {}
  Nav.toTitle(() => { PL = []; resetPins(); show('title'); });
}
function pause() { if (st.mode === 'menu' || st.mode === 'load') return; st.held = st.mode; st.heldT = st.t; show('pause'); }
function resume() {
  closeFx();
  document.body.classList.remove('menu'); getStage2().replaceChildren(); $('stage2').style.display = 'none';
  st.mode = st.held; st.t = st.heldT; Sound.resumeMusic();
  // QA fix 5: pause (stage()) now hides the ball/its shadow, same as every other menu screen - undo
  // that on the way back out. Harmless even for roll/deck/clear, whose own per-frame code re-derives
  // the real visibility (off the lane edge, mid-sweep, ...) from the ball's actual position anyway.
  A.ball.visible = A.blob.visible = true;
  if (game.kind === 'online' && st.mode === 'aim' && !playQueuedThrow() && me().human) Net.send({t: 'aimReady'});
  hud();
}
let loadAttempt = 0, lastOpponent = null, lastPatternKey = null, facesReady;
function preloadDrawFaces() {
  return facesReady ??= Promise.all(PEOPLE.map(c => new Promise(resolve => {
    const img = new Image(), timer = setTimeout(resolve, 10000);
    img.onload = img.onerror = () => { clearTimeout(timer); resolve(); };
    img.src = `/char/${c.id}_p.jpg`;
  })));
}
// Screen 18 (design.js#18): ~1.2s reveal, Space/click/뒤로 skip it, reduced motion shows the result
// at once. Model loading itself is the existing matchBegin/boot overlay's job (never an empty lane),
// not this screen's - by the time it resolves, pick[1] is already final for start()'s own loading.
// UI.28: the faces run past, slow to a stop on the real opponent (drawOpponent already decided it
// above - this is cosmetic only, never re-rolled), then the name appears. Space/Enter/a click jumps
// straight to the landed, named result.
function revealOpponent(player, opponent, isCurrent = () => true) {
  const st2 = getStage2(); $('stage2').style.display = 'block'; // renderOpponentDraw clears st2 itself
  if (reduced) { renderOpponentDraw(st2, {player, opponent}); return new Promise(resolve => setTimeout(resolve, 1000)); }
  return new Promise(resolve => {
    let done = false, stepTimer = null, nameTimer = null;
    const land = () => renderOpponentDraw(st2, {player, opponent});
    const finish = () => { if (done) return; done = true; clearTimeout(stepTimer); clearTimeout(nameTimer); removeEventListener('keydown', onKey); if (isCurrent()) land(); resolve(); };
    const onKey = e => { if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); finish(); } };
    st2.addEventListener('pointerdown', finish, {once: true});
    addEventListener('keydown', onKey);
    const others = PEOPLE.map((_, i) => i).filter(i => i !== player);
    const STEPS = 15, MIN_MS = 45, MAX_MS = 230;
    let step = 0;
    (function tick() {
      if (!isCurrent()) { finish(); return; }
      const last = step === STEPS;
      renderOpponentDraw(st2, {player, opponent: last ? opponent : others[Math.floor(Math.random() * others.length)], spinning: !last});
      Sound.uiClick();
      step++;
      if (last) { nameTimer = setTimeout(finish, 1000); return; }
      const u = (step / STEPS) ** 2; // quadratic ease: ticks slow down toward the stop
      stepTimer = setTimeout(tick, MIN_MS + (MAX_MS - MIN_MS) * u);
    })();
  });
}
async function start() {
  if (busy) return; const attempt = ++loadAttempt; Nav.save(); Nav.record('match'); busy = 1; if (ui.s === 'setup') view();
  // UI.5: the CPU bowler is drawn uniformly from the nine the player did not pick, never chosen by
  // him, and a rematch never repeats the last one (docs/plan/MODES.md#cpu).
  if (game.kind === 'cpu') {
    pick[1] = lastOpponent = drawOpponent(pick[0], lastOpponent);
    // S6.5 item 3: the opponent is never browsed on the char screen like the player's own pick is,
    // so its model (and its own first-time shadow compile) would otherwise only start loading
    // after this reveal - start it now, in parallel with the reveal's own ~1.5-2.5s animation,
    // so it is usually already warm by the time the real Promise.all below reaches it. Never
    // awaited: a slow/failed load here must not hold up the reveal or the menu.
    getModel(pick[1]).then(warmModel).catch(() => {});
    await preloadDrawFaces();
    if (attempt !== loadAttempt) return;
    await revealOpponent(pick[0], pick[1], () => attempt === loadAttempt);
    if (attempt !== loadAttempt) return;
  } else if (game.kind === 'challenge') pick[1] = game.challengeIndex;
  const n = playerCount();
  const players = Array.from({length: n}, (_, k) => ({id: PEOPLE[pick[k]].id, name: PEOPLE[pick[k]].n,
    role: (game.kind === 'cpu' || game.kind === 'challenge') ? 'CPU' : '상대'}));
  loading?.matchBegin(players, () => { if (attempt === loadAttempt) { loadAttempt++; busy = 0; show('setup'); } }, () => start(), game.kind === 'cpu');
  try {
    let ready = 0;
    const ms = await Promise.all(Array.from({length: n}, (_, k) => getModel(pick[k], k === 1 && pick[0] === pick[1])
      .then(async m => { await warmModel(m); if (attempt === loadAttempt) loading?.matchStep(++ready, n); return m; })));
    if (attempt !== loadAttempt) return;
    hideAll(); await Promise.resolve();
    if (attempt !== loadAttempt) return;
    game.seed = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0; game.rng = makeRng(game.seed);
    // S2.1 (in progress): one pattern drawn uniformly at match start, never the last match's
    // (rematch); practice mode lets the player choose instead (game.pattern set from #setup).
    const patternKey = game.kind === 'challenge' ? CHALLENGE_PATTERN(game.challengeIndex)
      : game.kind === 'spare' ? SPARE_PATTERN
      : game.kind === 'solo' && game.pattern ? practicePattern(game.pattern)
      : drawPattern(game.rng, lastPatternKey);
    if (game.kind !== 'challenge' && game.kind !== 'spare') lastPatternKey = patternKey;
    game.patternKey = patternKey;
    const cpuSeat = game.kind === 'cpu' || game.kind === 'challenge'; // seat 1 only, never seat 0
    PL = ms.map((m, k) => {
      const c = pick[k], bag = cpuSeat && k === 1 ? bestBag(c) : [...(bags[k] || bestBag(c))], nm = PEOPLE[c].n;
      return {c, m, bag, b: 0, human: !(cpuSeat && k === 1), name: cpuSeat ? (k ? `CPU ${nm}` : nm) : (pick[0] === pick[1] && n > 1 ? `${nm} ${k + 1}` : nm), rolls: [], fresh: game.kind !== 'spare', oil: newOil(patternKey), aim: {board: 20, ang: 0}, u: 0, extra: null, throws: 0, pocketLog: []};
    });
    PL.forEach(p => p.bag.forEach(mat));
    coachAllowed = false; st.cur = 0; st.off2 = false; st.win = 0; st.cutw = 0; st.after = null; st.waitingStand = null; st.deck?.free(); st.deck = null; st.rep = 0; resetPins(); document.body.classList.remove('menu'); $('stage2').style.display = 'none';
    if (game.kind === 'spare') { st.spareStage = 0; st.spareTries = 0; st.pins = spareRack(SPARE_STAGES[0]); syncPinsVisual(st.pins); }
    turn(0); Sound.match();
    loading?.matchDone();
    queueMicrotask(() => announcePattern(patternKey));
    if (game.kind === 'solo') setTimeout(() => {
      // UI.28: the oil notice has no timer of its own now - don't silently replace it (fxShow()
      // always clears patternNoticeOpen) with this unrelated hint if the player is still reading it.
      if (st.mode !== 'aim' || PL[0]?.rolls.length || patternNoticeOpen) return;
      clearTimeout(say.t);
      const token = fxShow(renderPracticeBand);
      say.t = setTimeout(() => { if (token === fxToken) closeFx(); }, 3400);
    }, 3100);
  } catch (e) {
    if (attempt === loadAttempt) {
      console.error(e);
      loading?.matchFail(() => start());
      s2err('캐릭터를 불러오지 못했습니다. 인터넷 연결을 확인하고 경기 시작을 다시 눌러 주세요.');
    }
  }
  if (attempt === loadAttempt) { busy = 0; if (st.mode === 'menu' && ui.s === 'setup') view(); }
}
// -- online 1:1: the server owns turn order, frame, score and oil state (server/rooms.js runs the
// exact same shared/physics.js + shared/rules.js code). This client only sends the thrower's inputs
// and replays whatever the network tells it; see client/src/net.js for the transport.
const RECONNECT_DELAYS = [500, 1000, 2000, 4000];
let reconnecting = false, reconnectN = 0, reconnectTimer = null;
let onlineLayer, overlayKey = '';
function networkBlocksAim() {
  return game.kind === 'online' && (reconnecting || onl.waiting?.length || onl.submitting);
}
let lastAimSentAt = -Infinity, aimTimer;
function queueOnlineAim() {
  if (aimTimer || networkBlocksAim()) return;
  const send = () => {
    aimTimer = null;
    const p = me();
    if (game.kind !== 'online' || st.mode !== 'aim' || !p?.human || networkBlocksAim()) return;
    const {board, ang} = aimOf(p);
    Net.send({t: 'aim', turn: onl.turnId, board, ang, power: CPU_POWER, ballSlot: p.b});
    lastAimSentAt = performance.now();
  };
  const delay = lastAimSentAt + 200 - performance.now();
  if (delay > 0) aimTimer = setTimeout(send, delay);
  else send();
}
function requestRematch() {
  onl.rematchOpen = true;
  if (!Net.send({t: 'rematch'})) onl.rematchRefused = true;
  view();
}
function updateOnlineLayer() {
  const root = $('online-layer');
  const seconds = deadline => Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
  const clock = game.kind === 'online' && onl.clock;
  const waiting = game.kind === 'online' && onl.waiting?.find(p => p.by !== onl.you);
  const result = game.kind === 'online' && st.mode === 'menu' && ui.s === 'end';
  let key = '', shade = 0, modal = false, paint;
  if (result && onl.rematchOpen && PL.length === 2) {
    key = 'rematch:' + JSON.stringify([onl.rematchWanted, onl.rematchRefused]);
    shade = .35; modal = true;
    paint = stage => showRematch(stage, {players: PL, me: onl.you, wanted: onl.rematchWanted || [false, false],
      refused: onl.rematchRefused, fresh: newOnlineMatch, exit: leaveOnline});
  } else if (result && onl.forfeit) {
    key = 'forfeit:' + onl.forfeit + ':' + st.winner; modal = true;
    paint = stage => showForfeit(stage, {opponent: PL[1 - onl.you], won: st.winner === onl.you, reason: onl.forfeit,
      fresh: newOnlineMatch, exit: leaveOnline});
  } else if (game.kind === 'online' && (reconnecting || waiting)) {
    const left = reconnecting ? null : seconds(waiting.deadline);
    key = 'connection:' + left; shade = .60; modal = true;
    paint = stage => showConnection(stage, left);
  } else if (clock && !result && $('mh-score')) { // the clock can arrive before the match is rebuilt after a reload
    const left = seconds(clock.deadline);
    key = 'clock:' + clock.by + ':' + left;
    const scale = Math.min(innerWidth / 1440, innerHeight / 810);
    const stageLeft = (innerWidth - 1440 * scale) / 2;
    const scoreboardLeft = ($('mh-score').getBoundingClientRect().left - stageLeft) / scale;
    paint = stage => showClock(stage, {seconds: left, mine: clock.by === onl.you, scoreboardLeft});
  }
  if (overlayKey === key) return;
  overlayKey = key;
  root.style.display = key ? 'block' : 'none';
  root.toggleAttribute('data-modal', modal);
  if (!paint) return;
  onlineLayer ??= mountStage(root);
  root.style.display = 'block';
  root.firstElementChild.style.background = 'rgba(5,7,12,' + shade + ')';
  onlineLayer.replaceChildren();
  paint(onlineLayer);
  if (result) onlineLayer.querySelector('button')?.focus();
}
function setClock(clock) {
  onl.clock = clock && {...clock, deadline: performance.now() + clock.remainingMs};
  // UI.28: the oil notice has no timer of its own online either - but once a turn's clock starts
  // counting, it closes on its own so it never costs the local player time without them noticing,
  // and never holds up the other side.
  if (clock && patternNoticeOpen) skipPatternNotice?.();
  updateOnlineLayer();
}
function setWaiting(waiting) {
  onl.waiting = waiting.map(player => ({...player, deadline: performance.now() + player.remainingMs}));
  if (onl.waiting.length) {
    onl.submitting = false;
    cancelHold();
    st.held_ = 0;
  } else if (st.mode === 'aim' && me()?.human) Net.send({t: 'aimReady'});
  updateOnlineLayer();
}
function stopReconnect() { reconnecting = false; clearTimeout(reconnectTimer); reconnectTimer = null; }
function giveUpReconnect(code) {
  stopReconnect(); Net.clearSession();
  onl.clock = null; onl.waiting = []; onl.status = 'error'; onl.error = code;
  show('online'); updateOnlineLayer();
}
async function tryResume() {
  if (!reconnecting) return;
  const session = Net.loadSession();
  if (!session) { giveUpReconnect('room_not_found'); return; }
  try {
    if (!Net.isOpen()) await Net.connect();
    if (reconnecting) Net.send({t: 'resume', code: session.code, token: session.token, protocol: PROTOCOL});
  } catch {}
  if (!reconnecting) return;
  reconnectTimer = setTimeout(tryResume, RECONNECT_DELAYS[reconnectN++] ?? 5000);
}
function startReconnect() {
  if (reconnecting) return;
  reconnecting = true; reconnectN = 0; onl.submitting = false;
  cancelHold(); st.held_ = 0; updateOnlineLayer();
  reconnectTimer = setTimeout(tryResume, RECONNECT_DELAYS[0]);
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
    onl.submitting = false;
    if (reconnecting && (m.code === 'bad_token' || Object.hasOwn(roomReasons, m.code))) {
      giveUpReconnect(m.code === 'bad_token' ? 'room_closed' : m.code);
      return;
    }
    if (ui.s === 'online') view();
  });
  Net.on('start', onNetStart);
  Net.on('throwInput', onNetThrowInput);
  Net.on('result', m => { onl.lastResult = m; if (st.waitingStand) { const stand = st.waitingStand; st.waitingStand = null; finish(stand); } });
  Net.on('end', onNetEnd);
  Net.on('resync', onNetResync);
  Net.on('message', m => say(m.text, '', 2600));
  Net.on('clock', message => { onl.turnId = message.turn; setClock(message.clock); });
  Net.on('connection', message => setWaiting(message.waiting));
  Net.on('rematchState', message => { onl.rematchWanted = message.wanted; updateOnlineLayer(); });
  Net.on('rematchRefused', () => {
    onl.rematchRefused = true;
    if (onl.forfeit) return;
    onl.rematchOpen = true;
    if (ui.s === 'end') view();
  });
  Net.on('_close', ev => {
    if (game.kind !== 'online' || !PL.length) return;
    if (st.mode === 'menu' && ui.s === 'end') {
      if (onl.forfeit) return;
      onl.rematchOpen = true; onl.rematchRefused = true; view();
      return;
    }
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
  stopReconnect(); onl.endReason = null; onl.forfeit = null; onl.waiting = []; onl.clock = null;
  onl.submitting = false; onl.rematchOpen = false; onl.rematchRefused = false; onl.rematchWanted = [false, false];
  updateOnlineLayer();
  const ms = await Promise.all(m.players.map((pl, i) => getModel(pl.charIdx, m.players[0].charIdx === m.players[1].charIdx && i === 1)));
  await Promise.all(ms.map(warmModel));
  if (onl !== session) return;
  hideAll(); await Promise.resolve();
  const patternKey = m.pattern; game.patternKey = patternKey; game.seed = m.seed;
  PL = m.players.map((pl, i) => ({
    c: pl.charIdx, m: ms[i], bag: pl.bag, b: 0, human: i === onl.you, net: i !== onl.you, name: pl.name,
    rolls: [], fresh: true, oil: newOil(patternKey), aim: {board: 20, ang: 0}, u: 0, extra: null, throws: 0
  }));
  PL.forEach(p => p.bag.forEach(mat));
  coachAllowed = false; game.N = m.N; st.off2 = false; st.win = 0; st.cutw = 0; st.after = null; st.deck?.free(); st.deck = null; st.rep = 0; pendingThrows = [];
  resetPins(); document.body.classList.remove('menu'); $('stage2').style.display = 'none';
  turn(m.cur);
  announcePattern(patternKey);
}
// Queue of opponent throws received before we were ready to animate them (real network latency
// can land a 'throwInput' while this client is still mid-animation on the previous throw).
let pendingThrows = [];
function applyNetThrow(p, m) {
  cancelHold(); st.held_ = 0; onl.submitting = false;
  p.b = m.ballSlot; st.power = m.power;
  Object.assign(aimOf(p), {board: m.board, ang: m.ang});
  st.mode = 'swing'; st.t = 0; throwView(p, 0); cut(); hud();
}
function playQueuedThrow() {
  if (pendingThrows[0]?.by !== st.cur) return false;
  applyNetThrow(me(), pendingThrows.shift());
  return true;
}
function onNetThrowInput(m) {
  if (!PL.length) { pendingThrows.push(m); return; }
  if (st.mode === 'aim' && st.cur === m.by && !pendingThrows.length) applyNetThrow(PL[m.by], m);
  else pendingThrows.push(m);
}
function onNetEnd(m, resync = false) {
  setClock(null); onl.waiting = []; onl.submitting = false;
  if (!m.forfeit && !resync) return; // let the deciding throw finish locally
  cancelHold(); stopReconnect();
  if (m.winner == null) { giveUpReconnect('room_closed'); return; }
  onl.forfeit = m.forfeit ? m.reason : null;
  if (onl.forfeit) onl.rematchOpen = false;
  st.winner = m.winner; show('end'); updateOnlineLayer();
}
async function onNetResync(m) {
  const session = onl;
  stopReconnect(); onl.endReason = null;
  onl.you = m.you; onl.code = m.code; game.kind = 'online'; game.N = m.N; game.patternKey = m.pattern; game.seed = m.seed;
  onl.turnId = m.turn;
  onl.rematchWanted = m.rematch; onl.rematchRefused = m.rematchRefused;
  onl.submitting = false;
  setClock(m.clock);
  setWaiting(m.waiting);
  if (m.phase === 'lobby') {
    onl.opponentName = m.players[1 - m.you].name;
    if (onl.opponentName) show('char', 0);
    else { onl.status = 'created-waiting'; show('online'); }
    return;
  }
  // A snapshot requested by a returning tab can arrive while an already received throw is
  // still animating. Its result has the authoritative rolls, so let that animation finish.
  // Rebuild only when the snapshot contains a result this client has not received.
  if (m.phase !== 'over' && ['swing', 'roll', 'deck', 'wait-result', 'clear'].includes(st.mode)
    && onl.lastResult && m.players.every((player, i) =>
      JSON.stringify(player.rolls) === JSON.stringify(onl.lastResult.rolls[i]))) {
    updateOnlineLayer();
    return;
  }
  const ms = await Promise.all(m.players.map((pl, i) => getModel(pl.charIdx, m.players[0].charIdx === m.players[1].charIdx && i === 1)));
  await Promise.all(ms.map(warmModel));
  if (onl !== session) return;
  hideAll(); await Promise.resolve();
  PL = m.players.map((pl, i) => ({
    c: pl.charIdx, m: ms[i], bag: pl.bag, b: pl.fresh ? 0 : 1, human: i === onl.you, net: i !== onl.you, name: pl.name,
    rolls: pl.rolls, fresh: pl.fresh, oil: new Float32Array(pl.oil), aim: {board: 20, ang: 0}, u: 0, extra: null, throws: pl.rolls.length
  }));
  PL.forEach(p => p.bag.forEach(mat));
  st.off2 = m.phase === 'off2' || !!(m.end && !m.end.forfeit && m.end.totals[0] === m.end.totals[1]);
  st.win = 0; st.cutw = 0; st.after = null; st.deck?.free(); st.deck = null; st.rep = 0; pendingThrows = [];
  st.pins = m.pins; syncPinsVisual(st.pins); document.body.classList.remove('menu'); $('stage2').style.display = 'none';
  if (m.end) onNetEnd(m.end, true);
  else turn(m.cur);
}

// -- background 3D behind the menu
let shown = null;
function stage(dt) {
  const s = ui.s, t = st.clock; A.aim.visible = false;
  // QA fix 5: pause used to return before the ball/blob reset below, so whatever the held ball's
  // shadow (A.blob) was doing the instant Escape was pressed - most often sitting mid-air at the
  // foul line during 'aim' - stayed frozen and visible behind the pause panel. No screen under the
  // 'menu' body class shows a ball, pause included.
  if (s === 'pause') { A.ball.visible = A.blob.visible = false; return; }
  const m = s === 'char' || s === 'records' || s === 'hub' ? show3d : s === 'end' ? PL[st.winner].m : null; if (shown && shown !== m && shown !== slide?.out) shown.G.visible = false; if (s !== 'end') PL.forEach(p => p.m.G.visible = false); else PL.forEach(p => { if (p.m !== m) p.m.G.visible = false; }); shown = m; A.ball.visible = A.blob.visible = false;
  // The ball lies on the dark approach floor in one pool of light, seen from above: no lane lines,
  // signs or strips run behind the words of the ball screen (renderBag).
  if (s === 'bag') {
    A.ball.visible = A.blob.visible = bagPhotoReady; A.ball.material = mat(ui.i); A.ball.position.set(.42, .108, 2.2); A.ball.rotation.set(-.15, 2 + (reduced ? 0 : t * .35), 0); A.blob.position.set(.42, .004, 2.2);
    tp.set(.345, .72, 3.15); tl.set(.345, .005, 2.2); fov = 26;
    A.follow.position.set(-.08, 2.2, 2.8); A.follow.target.position.set(.42, 0, 2.15);
  }
  else if (m) {
    m.G.visible = true; m.G.position.set(s === 'end' ? .55 : s === 'records' || s === 'hub' ? .75 : -.12, 0, 1.5); m.G.rotation.y = s === 'end' ? -.2 : Math.sin((t - (m.turn0 ?? 0)) * .45) * .55; const bl = s === 'char' || s === 'records' || s === 'hub'; pose(m.R, 0, {idle: 1, t, ball: bl, win: s === 'end' ? 1 : 0, yaw: bl ? -m.G.rotation.y * .55 : 0});
    if (bl && slide) {
      slide.t += dt; const u = Math.min(1, slide.t / SLIDE_S), e = 1 - (1 - u) ** 3, far = 3.4 * slide.dir;
      m.G.position.x += far * (1 - e); slide.out.G.position.x = -.12 - far * e; slide.out.G.visible = u < 1;
      if (u >= 1) slide = null;
    }
    if (bl) { A.ball.visible = true; A.ball.material = mat(bestBag(m.index)[0]); A.ball.position.copy(m.R.ball).applyAxisAngle(new T.Vector3(0, 1, 0), m.G.rotation.y).add(m.G.position); gripBall(m, PEOPLE[m.index]); }
    m.P.eyes.forEach(e => { e.parent.updateWorldMatrix(true, false); e.lookAt(cam.position); });
    // Frame the entire bowler between the header and the portrait strip.
    if (s === 'char') { tp.set(-.12, 1.38, 5.95); tl.set(-.12, 1.06, 1.5); fov = 36; }
    else { tp.set(-.12, 1.28, 5.7); tl.set(-.12, 1.0, 1.5); fov = 40; }
    A.follow.position.set(1.3, 2.7, 4.4); A.follow.target.position.set(0, 1.15, 1.5);
  }
  // UI.23: 'online' (login/sign-up/waiting) shows the live hall behind a right-side navy panel
  // (clear-14's shade rule) - shifted left so the lane stays clear of the form/invite text.
  else if (s === 'online') { tp.set(-1.6 + Math.sin(t * .12) * .25, 1.2, 4.2); tl.set(-1.6, .75, -10); fov = 32; }
  else { tp.set(Math.sin(t * .12) * 1.1, 1.15 + Math.sin(t * .09) * .2, 3.4); tl.set(0, .5, -10); fov = 34; }
}
// -- keyboard: reads key position (event.code), not the character, so it works regardless of 한/영 state
// UI.39: open tabs left sitting on the title screen pick up a newly deployed build on their own -
// never mid-match, mid-menu, in an online room or while typing (the title-only check below already
// covers all of those at once, since none of them leaves ui.s at 'title'). At most once per 5
// minutes, reloads at most once per version (sessionStorage guards against a reload loop if a stale
// cache keeps reporting the old commit after reloading).
const BUILD_COMMIT = typeof __HOOKLINE_VERSION__ === 'string' ? __HOOKLINE_VERSION__ : 'dev';
let lastVersionCheck = 0;
async function checkForNewVersion() {
  if (st.mode !== 'menu' || ui.s !== 'title') return;
  if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
  const now = Date.now();
  if (now - lastVersionCheck < 5 * 60 * 1000) return;
  lastVersionCheck = now;
  let data;
  try {
    const res = await fetch('/version.json', {cache: 'no-store'});
    if (!res.ok) return;
    data = await res.json();
  } catch { return; }
  const commit = typeof data?.commit === 'string' ? data.commit.slice(0, 12) : null;
  if (!commit || commit === BUILD_COMMIT) return;
  const key = 'hookline-reload-' + commit;
  try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch { return; }
  location.reload();
}
addEventListener('visibilitychange', () => { if (!document.hidden) checkForNewVersion(); });
addEventListener('pointerdown', () => { skipTieNotice?.(); });
addEventListener('keydown', e => {
  // UI.28: only the X button, Enter or Escape close this - Escape also opens pause; every other
  // key (including Space) is swallowed here so nothing throws or aims behind it.
  if (patternNoticeOpen) { if (['Enter', 'NumpadEnter', 'Escape'].includes(e.code) && !e.repeat) { e.preventDefault(); skipPatternNotice?.(); if (e.code === 'Escape') back(); } return; }
  if (skipTieNotice) { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); skipTieNotice(); } return; }
  if (scoreCutOpen) { if (!e.repeat) closeFx(); return; }
  if (keysOpen) { if (e.code === 'Escape' && !e.repeat) hideKeys(); return; }
  if (st.mode === 'menu' && ui.s === 'online') { if (e.code === 'Escape') back(); return; }
  if (st.mode === 'menu' && ui.s === 'settings') { if (e.code === 'Escape') back(); return; }
  const c = e.code;
  if (e.target.matches?.('#online-layer button, #stage2 .menu-action') && ['Enter', 'NumpadEnter', 'Space'].includes(c)) return;
  if (game.kind === 'online' && (reconnecting || onl.waiting?.length)) return;
  if (st.mode === 'menu' && ui.s === 'end' && game.kind === 'online' && (onl.forfeit || onl.rematchOpen)) {
    if (c === 'Escape') back();
    return;
  }
  if (/^(Space|Arrow|Enter|Tab)/.test(c) && c !== 'Tab') e.preventDefault(); if (st.mode === 'load') return; audio();
  if (c === 'KeyG' && !e.repeat) { nextQ(); return; }
  if (st.mode === 'menu') {
    const s = ui.s, n = {title: MENU.length, char: PEOPLE.length, bag: BALLS.length, setup: rows().length + 1, hub: 3, challenge: 1, end: 3, pause: 4}[s];
    if (c === 'Enter' || c === 'NumpadEnter' || (c === 'Space' && s !== 'bag')) { if (!e.repeat) enter(); return; }
    if (c === 'Escape') { back(); return; }
    if (s === 'bag' && c === 'Space') { toggle(); click(); view(); return; }
    if (!n) return;
    const charJump = Math.ceil(PEOPLE.length / 2);
    let d = 0; if (s === 'char') d = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -charJump, ArrowDown: charJump}[c] || 0; else if (s === 'title' || s === 'bag') d = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1}[c] || 0;
    else d = {ArrowUp: -1, ArrowDown: 1}[c] || 0;
    if (s === 'setup' && (c === 'ArrowLeft' || c === 'ArrowRight') && ui.i < rows().length) { change(c === 'ArrowRight' ? 1 : -1); return; }
    if (d && s === 'bag') { ui.i = ballOrderStep(ui.i, d); click(); view(); }
    else if (d) { ui.i = (ui.i + d + n) % n; click(); view(); }
    return;
  }
  if (c === 'Escape') { if (st.holding) cancelHold(); else back(); return; }
  if (c === 'Slash' && !e.repeat) { openHelp(); return; }
  if (c === 'ShiftLeft' || c === 'ShiftRight') st.shiftHeld = true; // UI.14: zooms to the aim spot
  if (c === 'Tab') { e.preventDefault(); if (!e.repeat) { st.tabHeld = true; if (st.mode === 'aim') showLaneState(); if (st.mode === 'clear') hud(); } return; }
  const p = me();
  if (c === 'Space' && !e.repeat && strayPress()) return;
  if (!p.human || st.mode !== 'aim' || inputLocked()) return;
  if (st.holding) return; // ignore any aim/ball change and key repeat while the gauge is filling
  if (c === 'ArrowLeft' || c === 'ArrowRight') { if (!e.repeat) { st.held_ = c; st.shift = e.shiftKey; st.ht = 0; move(c === 'ArrowRight' ? 1 : -1, e.shiftKey); if (!e.shiftKey && coachStep() === 0) { markMovedOnce(); setCoachStep(1); hud(); } else if (e.shiftKey && coachStep() === 1) { setCoachStep(2); hud(); } } return; }
  if (e.repeat) return;
  if (c === 'KeyQ') { p.b = (p.b + 1) % 2; A.ball.material = mat(p.bag[p.b]); }
  else if (c === 'Space') { startHold(); return; }
  else return;
  hud();
});
// Absolute setters (used by both keyboard deltas and dragging the on-lane handles) - moving the
// stance keeps aiming at the same spot (recomputes the throwing angle), same as it always has.
// UI.14 point 3: boards 3-37 for both, at most 20 boards apart; at a limit the move simply stops -
// it must never push the other value along or change the angle, so the far side is held fixed and
// only the moving side gets re-clamped against it.
const STANCE_MIN = 3, STANCE_MAX = 37, SPOT_MIN = 3, SPOT_MAX = 37, SPAN_MAX = 20;
function setStance(v) {
  const p = me(), a = aimOf(p), t = target(p, a);
  const board = clamp(Math.round(v * 2) / 2, STANCE_MIN, STANCE_MAX);
  a.board = clamp(board, t - SPAN_MAX, t + SPAN_MAX);
  a.ang = clamp(Math.atan((a.board - t) * BOARD / ARW) * 180 / Math.PI, -8, 8); hud();
}
function setSpot(v) {
  const p = me(), a = aimOf(p);
  const spot = clamp(Math.round(v * 4) / 4, SPOT_MIN, SPOT_MAX);
  const t = clamp(spot, a.board - SPAN_MAX, a.board + SPAN_MAX);
  a.ang = clamp(Math.atan((a.board - t) * BOARD / ARW) * 180 / Math.PI, -8, 8); hud();
}
// At their own limit, or at the 20-board span from the other handle - greys that handle's arrow.
function limitState(p) {
  const a = aimOf(p), t = target(p, a), e = .01;
  return {
    stanceLo: a.board <= Math.max(STANCE_MIN, t - SPAN_MAX) + e, stanceHi: a.board >= Math.min(STANCE_MAX, t + SPAN_MAX) - e,
    spotLo: t <= Math.max(SPOT_MIN, a.board - SPAN_MAX) + e, spotHi: t >= Math.min(SPOT_MAX, a.board + SPAN_MAX) - e
  };
}
function move(d, shift) {
  const p = me(), a = aimOf(p), h = C(p).hand, s = d * h;
  if (shift) setSpot(target(p, a) - s * .25); else setStance(a.board - s * .5);
}
function nudge(dt) { if (!st.held_ || st.mode !== 'aim' || st.holding) return; st.ht += dt; while (st.ht > .26) { st.ht -= .035; move(st.held_ === 'ArrowRight' ? 1 : -1, st.shift); } }

// -- UI.14 handles on the lane (docs/plan/UI.md#aim point 4): a red dot at the foul line (where the
// ball leaves), a yellow ring at the aim spot, the line between them, outward limit arrows, and a
// foot guide on the floor (stance view only). Built once (persistent DOM, so drag listeners are
// never torn off); drawHandles() only ever repositions/restyles the same elements every frame.
const HAND_NAMES = {dot: '공 놓는 곳', ring: '에임 스팟', feet: '서는 위치'};
let handlesBuilt = false;
function project(x, y, z) {
  // cam.matrixWorldInverse is otherwise only refreshed by the renderer's own render() call, one
  // frame stale here (harmless for the actual draw, but wrong for drawHandles()'s own frame).
  cam.updateMatrixWorld();
  const v = new T.Vector3(x, y, z).project(cam);
  return {x: (v.x * .5 + .5) * innerWidth, y: (1 - (v.y * .5 + .5)) * innerHeight, behind: v.z > 1};
}
// Inverse of project(), at a known world z (the foul line or the aim-spot distance) - casts a ray
// from the mouse through the current camera and reads off where it crosses that depth.
function unprojectBoardAt(ex, ey, z, hand) {
  cam.updateMatrixWorld();
  const ndc = new T.Vector2((ex / innerWidth) * 2 - 1, -(ey / innerHeight) * 2 + 1);
  const origin = cam.position.clone(), dir = new T.Vector3(ndc.x, ndc.y, .5).unproject(cam).sub(origin).normalize();
  const t = (z - origin.z) / dir.z, x = origin.x + dir.x * t;
  return 20 - hand * x / BOARD;
}
function initHandles() {
  if (handlesBuilt) return; handlesBuilt = true;
  const root = $('aimhandles');
  const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; root.appendChild(e); return e; };
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'ah-line'); svg.innerHTML = '<defs><linearGradient id="ah-beam" gradientUnits="userSpaceOnUse"><stop stop-color="#ffb52e" stop-opacity=".14"/><stop offset="1" stop-color="#ffb52e" stop-opacity=".62"/></linearGradient></defs><path id="ah-line" fill="url(#ah-beam)"/><path id="ah-glow" fill="#ffb52e" fill-opacity=".5"/><path id="ah-spot" fill="#ffb52e" fill-opacity=".9"/>';
  root.appendChild(svg);
  // UI.16 (owner override): no text on the lane - the aria-label alone names each handle for
  // screen readers; limit arrows stay in the DOM but are hidden by CSS except on hover/drag.
  const handle = (id, name, cls) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ah-handle ' + cls; b.id = id; b.setAttribute('aria-label', name);
    b.innerHTML = `<i class="ah-l"></i><i class="ah-r"></i>`;
    root.appendChild(b); return b;
  };
  const dot = handle('ah-dot', HAND_NAMES.dot, 'ah-dot'), ring = handle('ah-ring', HAND_NAMES.ring, 'ah-ring');
  const feet = el('div', 'ah-feet'); feet.id = 'ah-feet';
  for (let i = 0; i < 9; i++) feet.appendChild(Object.assign(document.createElement('i'), {className: 'ah-foot'}));
  feet.appendChild(Object.assign(document.createElement('i'), {className: 'ah-foot-tri'}));
  const dragOf = handleId => e => {
    if (st.holding || inputLocked()) return;
    const p = me(); if (!p?.human || st.mode !== 'aim') return;
    if (handleId === 'ring') st.ringDragging = true;
    e.target.setPointerCapture(e.pointerId);
    const move = ev => {
      const h = C(p).hand;
      if (handleId === 'dot') setStance(unprojectBoardAt(ev.clientX, ev.clientY, 0, h));
      else setSpot(unprojectBoardAt(ev.clientX, ev.clientY, -ARW, h));
    };
    move(e);
    const up = () => { st.ringDragging = false; root.removeEventListener('pointermove', move); root.removeEventListener('pointerup', up); root.removeEventListener('pointercancel', up); };
    root.addEventListener('pointermove', move); root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  };
  dot.onpointerdown = dragOf('dot'); ring.onpointerdown = dragOf('ring');
}
function hideHandles() { if (!handlesBuilt) return; const root = $('aimhandles'); root.style.opacity = 0; root.style.visibility = keysOpen || oilM.visible || patternNoticeOpen ? 'hidden' : ''; }
function drawHandles(p) {
  initHandles();
  const root = $('aimhandles'); root.style.opacity = 1; root.style.visibility = '';
  const a = aimOf(p), h = C(p).hand, t = target(p, a);
  const dotW = project(h * (20 - a.board) * BOARD, .05, 0), ringW = project(h * (20 - t) * BOARD, .05, -ARW);
  const place = (el, pt) => { el.style.left = pt.x + 'px'; el.style.top = pt.y + 'px'; };
  place($('ah-dot'), dotW); place($('ah-ring'), ringW);
  const lim = limitState(p);
  const arrow = (btn, lo, hi) => { const [l, r] = btn.children; l.classList.toggle('ah-off', h > 0 ? hi : lo); r.classList.toggle('ah-off', h > 0 ? lo : hi); };
  arrow($('ah-dot'), lim.stanceLo, lim.stanceHi); arrow($('ah-ring'), lim.spotLo, lim.spotHi);
  // A band of light lying on the lane, brighter towards the aim spot. It still ends at the spot -
  // no path, hook or hint beyond it.
  const x0 = h * (20 - a.board) * BOARD, x1 = h * (20 - t) * BOARD;
  const lay = pts => 'M' + pts.map(([x, z]) => { const q = project(x, .005, z); return q.x.toFixed(1) + ' ' + q.y.toFixed(1); }).join('L') + 'Z';
  const disc = r => lay(Array.from({length: 28}, (_, i) => [x1 + r * Math.cos(i * Math.PI / 14), -ARW + r * Math.sin(i * Math.PI / 14)]));
  $('ah-line').setAttribute('d', lay([[x0 - .05, 0], [x0 + .05, 0], [x1 + .05, -ARW], [x1 - .05, -ARW]]));
  $('ah-glow').setAttribute('d', disc(.12)); $('ah-spot').setAttribute('d', disc(.085));
  const beam = $('ah-beam'), from = project(x0, .005, 0), to = project(x1, .005, -ARW);
  for (const [k, v] of [['x1', from.x], ['y1', from.y], ['x2', to.x], ['y2', to.y]]) beam.setAttribute(k, v);
  // Foot guide: only in the stance view (fades out as the aim-spot zoom takes over).
  const feetOpacity = clamp(1 - (st.zoomT ?? 0) * 2, 0, 1);
  const feet = $('ah-feet');
  feet.style.opacity = feetOpacity;
  const standZ = (p.m.R.rel.z + .06), dots = feet.querySelectorAll('.ah-foot'), tri = feet.querySelector('.ah-foot-tri');
  for (let n = 0, b = 0; b <= 40; b += 5, n++) { const pt = project(h * (20 - b) * BOARD, .01, standZ); place(dots[n], pt); }
  const triPt = project(p.standX ?? h * (20 - a.board) * BOARD, .01, standZ); place(tri, triPt);
}
addEventListener('keyup', e => { if (e.code === st.held_) st.held_ = 0; if (e.code === 'Space') releaseHold(); if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') st.shiftHeld = false; if (e.code === 'Tab') { st.tabHeld = false; hideLaneState(); if (st.mode === 'clear') hud(); } });
addEventListener('blur', () => { st.held_ = 0; if (st.holding) cancelHold(); });
// Safety net: any mouse-up that isn't on the throw button itself cancels a hold (releasing outside
// the button must never throw - UI.md#match).
addEventListener('pointerup', e => { if (st.holding && e.target.id !== 'throwBtn') cancelHold(); });

// -- quality
let fr = [], lastT = 0, lastDropT = -Infinity, lastRaiseT = -Infinity, raiseBlocked = false, goodSince = null;
const visible3D = () => st.mode !== 'menu' || !['title', 'setup', 'settings'].includes(ui.s);
function size() { const w = innerWidth, h = innerHeight, p = Math.min(devicePixelRatio || 1, [.85, 1.25, 2][Q], Math.sqrt([.8e6, 1.4e6, 2.2e6][Q] / (w * h))); R.setPixelRatio(p); R.setSize(w, h, false); comp.setPixelRatio(p); comp.setSize(w, h); cam.aspect = w / h; A.setQuality(Q, w * p, h * p); fxaa.material.uniforms.resolution.value.set(1 / (w * p), 1 / (h * p)); }
const nextQ = () => setQ((Q + 1) % 3);
// Prompt 8 item 4 (hookline-design-qa/FIX-PROMPTS.md): the neon strips' stair-step edges, under
// 0.5ms on the owner's laptop size - only at 보통/높음, same as the bloom pass they come from.
function setQ(q) { Q = q; bloom.enabled = fxaa.enabled = q > 0; size(); R.shadowMap.needsUpdate = true; hud(); }
// The player's own saved/chosen quality (or the default, if nothing is saved) - S6.6 item 6's
// automatic raise must never cross above this, only the existing automatic drop may go below it.
let Qsaved = Q;
// S6.6 items 1+2+4: on a still screen (menu or aim, nothing held) with the camera settled and no
// slide/shake animation running, there is nothing new to see - tick() still runs at the real rate
// (game time and the gauge never slow down), but the 3D canvas itself redraws at 30fps, shadows
// skip their recompute, and the mirror (already its own separate render, scene.js#reflect) renders
// every second frame - all three wake back up the instant something moves again, checked fresh
// every real frame rather than cached, so a camera that starts easing mid-throttle is never stale.
let lastDraw3D = -Infinity, mirrorFrame = 0, lastInputT = -Infinity;
addEventListener('keydown', () => lastInputT = performance.now(), {capture: true});
addEventListener('pointerdown', () => lastInputT = performance.now(), {capture: true});
addEventListener('pointermove', () => lastInputT = performance.now(), {capture: true});
addEventListener('wheel', () => lastInputT = performance.now(), {capture: true});
const lastBall = new T.Vector3(NaN, NaN, NaN);
function sceneMoving() {
  const e = .0006;
  if (Math.abs(cp.x - tp.x) > e || Math.abs(cp.y - tp.y) > e || Math.abs(cp.z - tp.z) > e) return true;
  if (Math.abs(cl.x - tl.x) > e || Math.abs(cl.y - tl.y) > e || Math.abs(cl.z - tl.z) > e) return true;
  if (Math.abs(cam.fov - fov) > .02) return true;
  if (slide && slide.t < SLIDE_S) return true;
  return st.shake > .001;
}
// QA fix 5: scene.js's reflect() hides the ball shadow for its own mirror-camera pass but always
// turns it back on afterward (it restores aim.visible to what it actually was, but hardcodes blob
// back to true) - so any screen that just told A.blob.visible = false (pause, title, bag, ...) had
// it silently flipped back on before the frame that mattered ever painted. Re-applying our own
// intended value here, after reflect() but before the real render, is cheaper than reaching into a
// locked file for a one-line symmetry fix.
function draw() {
  if (!visible3D() || document.hidden) return;
  const now = performance.now();
  const stillScreen = (st.mode === 'menu' || (st.mode === 'aim' && !st.holding)) && !sceneMoving() && now - lastInputT > 120;
  if (stillScreen) {
    if (now - lastDraw3D < 1000 / 30 - 2) return; // tick() already ran this frame regardless
  } else R.shadowMap.needsUpdate = true;
  lastDraw3D = now;
  const ballStill = Math.abs(A.ball.position.x - lastBall.x) < 1e-4 && Math.abs(A.ball.position.y - lastBall.y) < 1e-4 && Math.abs(A.ball.position.z - lastBall.z) < 1e-4;
  lastBall.copy(A.ball.position);
  const wantBlob = A.blob.visible;
  if (!stillScreen || !ballStill || (mirrorFrame++ & 1) === 0) A.reflect(cam);
  A.blob.visible = wantBlob; comp.render();
}
// S6.5 item 2: three.js compiles a material's GPU program, and uploads each geometry/texture,
// lazily on the object's first real render - normally that whole one-time cost lands in a single
// frame wherever the camera first looks at the full scene, which measured as an 840ms stall in
// the 'clear' phase (confirmed by logging R.info.programs/memory.geometries/memory.textures
// per frame through one full throw: every new program/geometry/texture realizes on exactly one
// frame, not spread out, and that frame's tick+draw cost was otherwise unremarkable). Paying it
// here, off screen - the #boot overlay still fully covers the canvas at this point in loading -
// from both the normal aim-side view and the close 'clear'-replay view (the one angle that can
// bring previously camera-culled geometry, like the far lanes' pin deck, into view for the first
// time) avoids that stall ever landing mid-match. A.reflect() is included since it is its own
// full scene render, into its own target, with its own glossy-material shader variant.
function warmRender() {
  // The lane-state panel, the two own-lane overlays and the floor-text banner are all created
  // lazily (on first real use) rather than in scene.js's build() - without forcing them visible
  // here too, their own geometry/material/texture would still realize for the first time mid-match.
  if (!floorMesh) floorTextInit();
  const hidden = [oilM, ownA.m, ownB.m, floorMesh], was = hidden.map(o => o.visible);
  hidden.forEach(o => o.visible = true);
  const pos = cam.position.clone(), quat = cam.quaternion.clone(), savedFov = cam.fov;
  for (const [p, look, fv] of [[[-.12, 1.28, 5.7], [-.12, 1.0, 1.5], 40], [[-.62, .62, -(LANE - 1.05)], [.05, .12, -(LANE + .5)], 46]]) {
    cam.position.set(...p); cam.fov = fv; cam.lookAt(...look); cam.updateProjectionMatrix();
    const wantBlob = A.blob.visible; A.reflect(cam); A.blob.visible = wantBlob; comp.render();
  }
  hidden.forEach((o, i) => o.visible = was[i]);
  // Each of the 12 balls gets its own material and swirl texture (client/src/scene.js#ballMat),
  // only ever built the first time that ball is actually picked - toAim() assigns it to the real
  // A.ball right as 'aim' starts, which is exactly the frame that paid for it before this loop.
  const ballWas = A.ball.material;
  cam.position.set(-.12, 1.28, 5.7); cam.fov = 40; cam.lookAt(-.12, 1.0, 1.5); cam.updateProjectionMatrix();
  for (let i = 0; i < BALLS.length; i++) { A.ball.material = mat(i); const wantBlob = A.blob.visible; A.reflect(cam); A.blob.visible = wantBlob; comp.render(); }
  A.ball.material = ballWas;
  cam.position.copy(pos); cam.quaternion.copy(quat); cam.fov = savedFov; cam.updateProjectionMatrix();
}
// S6.6 item 6: the existing drop rule is untouched. A raise is the mirror image, guarded three
// ways - never above the player's own saved choice, only between throws (never mid-swing/roll/
// deck/clear, never while the gauge is held), and only once: a drop within a minute of a raise
// means this session keeps oscillating near that quality, so no further raise is attempted after.
function sampleFrame(ms) {
  if (ms >= 500 || document.hidden || !visible3D()) { fr = []; return; }
  fr.push(ms);
  if (fr.length > 90) {
    fr.sort((a, b) => a - b);
    const med = fr[45], now = performance.now();
    if (med > 24 && Q > 0) {
      setQ(Q - 1);
      if (now - lastRaiseT < 60000) raiseBlocked = true;
      lastDropT = now; goodSince = null;
    } else if (med < 12) {
      goodSince ??= now;
      const betweenThrows = (st.mode === 'aim' || st.mode === 'menu') && !st.holding;
      if (!raiseBlocked && Q < Qsaved && betweenThrows && now - goodSince >= 10000) { setQ(Q + 1); lastRaiseT = now; goodSince = null; }
    } else goodSince = null;
    fr = [];
  }
}
function loop(t) { requestAnimationFrame(loop); const dt = Math.min(.05, (t - lastT) / 1000 || .016); if (lastT) sampleFrame(t - lastT); lastT = t; tick(dt); draw(); }
await ready; loading?.progress(70); A = build(R); performance.mark('game-scene-built'); warmDeck(); loading?.progress(95); guideInit(); ownLaneInit(); resetPins();
// S6.6 item 3: 2 samples is the same 8x8 seed every quality level now builds on - enlarged
// before/after captures of the neon edge strips and the pins (docs/shots/S6.6/msaa-4x.png vs
// msaa-2x.png) showed no visible difference against the previous 4x, FXAA already doing most of
// the real smoothing on top of either.
{ const rt = new T.WebGLRenderTarget(8, 8, {type: T.HalfFloatType, samples: 2}); comp = new EffectComposer(R, rt); comp.addPass(new RenderPass(A.S, cam)); bloom = new UnrealBloomPass(new T.Vector2(512, 256), .26, .5, 1.15); comp.addPass(bloom); comp.addPass(new OutputPass()); fxaa = new ShaderPass(FXAAShader); comp.addPass(fxaa); }
// Apply a saved quality before allocating the first full-size render targets.
try { const saved = localStorage.getItem('hookline-quality'), savedQ = Number(saved); if (saved !== null && Number.isInteger(savedQ) && savedQ >= 0 && savedQ <= 2) {
  Q = savedQ; bloom.enabled = fxaa.enabled = Q > 0;
} } catch {}
size(); warmRender(); addEventListener('resize', size);
addEventListener('resize', () => {
  if (!overlayKey.startsWith('clock:')) return;
  overlayKey = '';
  updateOnlineLayer();
});
Nav.init({snapshot: navSnapshot, currentScreen: navScreen, matchContext, matchBack, restore: restoreNav});
if (Net.loadSession() || Net.roomCodeFromPath()) enterOnline(); else if (!Nav.restoreOnLoad()) show('title');
const earlyAction = window.__earlyAction;
if (earlyAction) {
  window.__earlyAction = null;
  show('title');
  if (earlyAction.type === 'mode') { ui.i = earlyAction.index; enter(); }
  else show(earlyAction.type);
}
loading?.complete();
if (test) window.__g = {
  renderPlayer,
  st, tick, draw, R, cam, cut, setQ, sampleFrame, get Q() { return Q; }, hud, A, game, get PL() { return PL; }, get ui() { return ui; }, get show3d() { return show3d; }, pick, show, start, enter, launch, view, aimOf,
  opponentDraw: (player, opponent) => renderOpponentDraw(getStage2(), {player, opponent, back}),
  total: totalOf, model, Net, Sound, get onl() { return onl; }, enterOnline, hashOilOf: p => hashOil(p.oil), T,
  say, sayCelebrate, showKeys, hideKeys, turnBanner,
  project, hand: p => C(p).hand, // UI.14: lets tests find the on-screen handle position for a board
  floorText, hideFloorText, get fxaa() { return fxaa; }
};
else requestAnimationFrame(loop);
