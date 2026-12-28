// Phase 5 only (feature/oil-system branch, never merged to main): 4 oil patterns, wear and
// carry-down, ported from the working sketch in handoff/tools/oil-experiment.mjs. Builds on the
// locked shared/physics.js (LaneBall is subclassed, never edited) because the production oil grid
// is capped at 40ft+4ft of transition, and "long 45ft" needs oil past that.
//
// Grid convention here (different from the production grid in physics.js, same as the prototype's
// oil-experiment.mjs): 39 boards x 61 one-foot nodes covering the full 60ft lane, value = oil AMOUNT
// (1 = fully oiled, 0 = dry) - the inverse of physics.js's 39x41 "dryness" grid.
import {LaneBall, Deck, BOARD, LANE, FT} from './physics.js';
import {PEOPLE, BALLS} from './data.js';
import {rngSigned} from './rng.js';

export const PATTERNS = {
  house: {label: '하우스 40피트', lengthFt: 40, side: .35},
  short: {label: '짧은 35피트', lengthFt: 35, side: .5},
  long: {label: '긴 45피트', lengthFt: 45, side: .6},
  flat: {label: '평평한 41피트', lengthFt: 41, side: .95}
};
export const PATTERN_ORDER = ['house', 'short', 'long', 'flat'];

export function makeOilGrid(lengthFt, side) {
  const o = new Float32Array(39 * 61);
  for (let d = 0; d < 60; d++) for (let b = 0; b < 39; b++) {
    const e = Math.min(b, 38 - b);
    const across = side + (1 - side) * Math.min(1, Math.max(0, (e - 4) / 6));
    const along = d < lengthFt - 8 ? 1 : d < lengthFt ? (lengthFt - d) / 8 * .8 + .2 : 0;
    o[d * 39 + b] = across * along;
  }
  return o;
}
export const gridFor = key => makeOilGrid(PATTERNS[key].lengthFt, PATTERNS[key].side);

// Same ball/pin physics as the base game (LaneBall, Deck) - only how friction reads the oil grid differs.
export class OiledLaneBall extends LaneBall {
  mu(d) {
    const c = this.b, f = Math.max(0, Math.min(37.99, 19 - this.x / BOARD)), i = f | 0;
    const r = Math.min(59, d / FT | 0) * 39 + i;
    const w = this.oil[r] + (this.oil[r + 1] - this.oil[r]) * (f - i);
    return c.muD + (c.muO - c.muD) * w;
  }
}

export function entryOil(o, ball, oilGrid) {
  const L = new OiledLaneBall(o, ball, oilGrid);
  while (L.d < LANE - .3 && !L.gutter) L.step();
  if (L.gutter) return L.gutter * 9;
  return L.x + L.vx / -L.vz * .2;
}
export function solveOil(o, ball, oilGrid, x, a0) {
  let lo = a0 - 7, hi = a0 + 7;
  for (let i = 0; i < 13; i++) {
    const m = (lo + hi) / 2;
    if (entryOil({...o, ang: m}, ball, oilGrid) > x) hi = m; else lo = m;
  }
  return (lo + hi) / 2;
}
// Wear: the oil under the ball's path thins a little every throw, and some of what it picks up
// (carry-down) is redeposited further down the lane past the pattern's end.
// k tuned (scripts/oil-simulate.mjs) so repeating the exact same aim on any of the 4 patterns
// first misses a strike within 3-6 throws, per KICKOFF's Phase 5 check; the sketch in
// handoff/tools/oil-experiment.mjs used .02, which wore out a strike line within 1-2 throws here.
export function wearOil(oilGrid, path, k = .004, carry = .35) {
  let last = -1, hold = 0;
  for (const [x, d] of path) {
    const r = d / FT | 0; if (r === last || r > 59) continue; last = r;
    const f = 19 - x / BOARD;
    for (let b = 0; b < 39; b++) {
      const q = 1 - Math.abs(b - f) / 2.5; if (q <= 0) continue;
      const i = r * 39 + b;
      if (r < 38) { const t = oilGrid[i] * k * q * 1.6; oilGrid[i] -= t; hold += t * carry; }
      else { const t = hold * .06 * q; oilGrid[i] = Math.min(1, oilGrid[i] + t); hold -= t; }
    }
  }
}

function parOil(c, aim, pow = .5, rev = 0) {
  const h = c.hand;
  return {x: h * (20 - aim.board) * BOARD, v: c.v / 3.6 * (.88 + .24 * pow), rpm: c.rpm * [c.lo, 1, c.hi][rev + 1], rot: c.rot * h, tilt: c.tilt * h, ang: h * aim.ang};
}
function keyPinOf(pins) { return pins.filter(Boolean).reduce((a, p) => (!a || p[1] > a[1] + .01 ? p : a), null); }
export function spareAimOil(c, ball, x, oilGrid) {
  const h = c.hand;
  const bd = Math.min(34, Math.max(6, Math.round((20 + h * x * .55 / BOARD) * 2) / 2));
  const o = parOil(c, {board: bd, ang: 0});
  return {board: bd, ang: Math.round(solveOil(o, ball, oilGrid, x, 0) * h * 20) / 20};
}

// Mirrors shared/rules.js#cpuThink but reads the Phase 5 pattern grid instead of the base game's.
export const CPU_AIM_ERROR_DEG = [1.5, 1.0, 0.34]; // same tuned values as the base game (shared/rules.js)
export function* cpuThinkOil({charIdx, bag, fresh, pins, oilGrid, level, rng, defaultLine}) {
  const c = PEOPLE[charIdx];
  const errDeg = CPU_AIM_ERROR_DEG[level] ?? CPU_AIM_ERROR_DEG[0];
  if (fresh) {
    const [b, a, x] = defaultLine;
    let ang = a;
    if (level > 0) ang = solveOil(parOil(c, {board: b, ang: 0}), BALLS[bag[0]], oilGrid, x, a * c.hand) * c.hand;
    ang = Math.min(a + 1.5, Math.max(a - 1.5, ang)) + rngSigned(rng) * errDeg;
    return {board: b, ang, ballSlot: 0};
  }
  const B = BALLS[bag[2]], liveP = pins.filter(Boolean), kp = keyPinOf(pins);
  let best = null;
  const xs = [];
  for (const d of [0, .045, -.045, .09, -.09, .13, -.13]) xs.push(kp[0] + d);
  if (level > 0) for (const q of liveP) if (q !== kp && Math.abs(q[0] - kp[0]) > .2) xs.push((q[0] + kp[0]) / 2);
  for (const x of xs) {
    if (Math.abs(x) > .5) continue;
    const a = spareAimOil(c, B, x, oilGrid), L = new OiledLaneBall(parOil(c, a), B, oilGrid);
    while (L.d < LANE - .3 && !L.gutter) L.step();
    yield;
    if (L.gutter) continue;
    const D = new Deck(pins, L, c.mass);
    let i = 0, n;
    while (i < 480) { for (let k = 0; k < 12; k++, i++) D.step(); yield; }
    n = liveP.length - D.standing().filter(Boolean).length;
    D.free();
    if (!best || n > best.n) best = {...a, n};
    if (n === liveP.length) break;
  }
  const chosen = best || spareAimOil(c, B, kp[0], oilGrid);
  return {board: chosen.board, ang: chosen.ang + rngSigned(rng) * errDeg, ballSlot: 2};
}
