// Pure game rules shared by the client (rendering), the CPU-tuning simulator, and (phase 3) the server.
// No DOM, no three.js: only shared/physics.js + shared/data.js + shared/rng.js.
import {LaneBall, Deck, solve, score, LANE, BOARD, SPOTS, GAUGE_SWEET_BOX, GAUGE_GROUP, GAUGE_FREE_BOXES, GAUGE_PULL_DEG} from './physics.js';
import {PEOPLE, BALLS, LINES} from './data.js';
import {CPU_LINES} from './cpu-lines.js';
import {rngSigned} from './rng.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Per-level CPU aim-read error (degrees of standard deviation). Tuned with scripts/simulate.mjs
// against the target average scores in handoff/KICKOFF.md (10-frame games, 30+ sims/level):
// easy 110-130, normal 150-170, hard 190-215.
export const CPU_AIM_ERROR_DEG = [1.5, 1.0, 0.34];
// Each release reacts differently to a degree of aim error. These measured widths keep the
// three difficulty levels comparable without changing lane physics or adding score rules.
export const CPU_AIM_ERROR_BY_BOWLER = [
  [1.5, .85, .28], // Tom
  [1.55, 1.0, .3], // James
  [1.75, 1.15, .34], // Victor
  [1.55, 1.0, .34], // Emma
  [1.5, 1.0, .3], // Grace
  [1.5, .85, .15], // Otto
  [1.5, .9, .44], // Ryan
  [1.5, .8, .4], // Chloe
  [1.6, .65, .2], // Max
  [1.55, .85, .4], // Tyler
  // PPL.1: round 1, from the untuned (generic-default) baseline (scripts/simulate.mjs 30 games/level,
  // mainstreet): henry 129.4/158.9/183.2 all already in target (110-145/-/180-210) with the plain
  // default, so his row repeats it unchanged. The other four ran a little hot almost everywhere and
  // maya's hard level badly so (253.3, ~45-70 over) - raised error most where the overshoot was worst.
  [1.6, 1.1, .37], // Sofia (148.5/177.1/212.1 untuned - a little over on both ends)
  [1.5, 1.0, .34], // Henry (129.4/158.9/183.2 untuned - already in target, unchanged)
  [1.65, 1.15, .65], // Maya (150.7/171.8/253.3 untuned - hard badly over, biggest correction)
  [1.5, 1.0, .40], // Leo (136.4/166.1/221.6 untuned - hard a bit over)
  [1.5, 1.0, .40]  // Lucy (142.0/164.1/221.6 untuned - hard a bit over)
];
export const CPU_SPARE_BREADTH = [2, 5, 7]; // how many extra candidate lines the CPU tries on a spare

export function frameNow(rolls, N = 10) {
  let i = 0;
  for (let f = 0; f < N - 1; f++) {
    if (rolls[i] == null) return f;
    if (rolls[i] === 10) i++;
    else {
      if (rolls[i + 1] == null) return f;
      i += 2;
    }
  }
  return N - 1;
}

export function total(rolls, N = 10) {
  return score(rolls, N).reduce((a, f) => f.s ?? a, 0);
}

// Score-so-far, treating unplayed rolls as 0 (used for a live in-progress total).
export function live(rolls, N = 10) {
  return score([...rolls, ...Array(24).fill(0)], N)[N - 1].s ?? 0;
}

// S5.1 (MODES.md#moments, screen 36): one line before a throw in the last two frames, only when
// it is actually true - tries every result with the real scoring code above, never a score-gap
// guess. The caller is responsible for only calling this in the last two frames.
export function clutchLine(myRolls, oppRolls, fresh, standing, N = 10) {
  const myLive = live(myRolls, N), oppLive = live(oppRolls, N);
  if (fresh) {
    // 10 always scores at least as much as 8 in any bonus chain, so whenever the 8-pin tie is
    // reachable a strike would also reverse it - checked first since it is the tighter, more
    // specific target (exactly enough, not "at least enough").
    if (myLive !== oppLive && live([...myRolls, 8], N) === oppLive) return '8핀이면 동점!';
    if (myLive < oppLive && live([...myRolls, 10], N) > oppLive) return '스트라이크면 역전!';
  } else if (live([...myRolls, standing], N) > oppLive) return '스페어면 승리!';
  return null;
}

export function lineFor(charIdx, ballIdx) {
  return LINES[charIdx]?.[ballIdx] || [20, 0, 0, 0];
}

export function freshRack() {
  return SPOTS.map(p => [...p]);
}

// Advances one frame's bookkeeping given the pins knocked down (down) and pins still
// standing (left) on this roll. fresh = this roll was thrown at a full fresh rack.
// Returns whether the frame counter moved on (fd) and whether the NEXT throw should
// see a fresh rack (nr) - for frames 1-9 these are the same, but the 10th frame can
// need a fresh rack (after a strike/spare) before scoring is actually "done".
// Small deterministic checksum of an oil grid, so two ends of a network connection can confirm
// they agree on lane state without sending the whole grid every throw.
export function hashOil(oil) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < oil.length; i++) {
    h ^= Math.round(oil[i] * 65535) & 0xffff;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function frameAdvance(rolls, down, left, fresh, N = 10) {
  const fr = frameNow(rolls, N);
  const nextRolls = [...rolls, down];
  const done = score(nextRolls, N)[N - 1].s != null;
  const clean = left === 0;
  const fd = fr < N - 1 ? (fresh ? down === 10 : true) : done;
  const nr = fd || clean;
  return {rolls: nextRolls, fd, nr, clean, done};
}

// Build LaneBall constructor params from a character row, an {board,ang} aim, speed fraction (0..1)
// and a fractional revs factor (-1..1, continuous - UI.md#match's one power gauge replaces the old
// 3-step discrete revs). At exactly -1, 0 and 1 this is identical to the old [lo,1,hi] lookup, so
// golden and the CPU (which always throws at rev 0) do not move.
export function par(c, aim, pow = .5, rev = 0) {
  const h = c.hand;
  return {
    x: h * (20 - aim.board) * BOARD,
    v: c.v / 3.6 * (.88 + .24 * pow),
    rpm: c.rpm * (rev < 0 ? 1 + (1 - c.lo) * rev : 1 + (c.hi - 1) * rev),
    rot: c.rot * h,
    tilt: c.tilt * h,
    ang: h * aim.ang,
    lb: c.lb
  };
}

// One power gauge, 9 boxes (UI.md#match): box i (0..8) sets speed and revs together. The middle box
// (4) is today's old default (pow .5, rev 0) - the CPU always throws at this box.
export const GAUGE_BOXES = 9, GAUGE_STEP_S = .14, CPU_POWER = 4, PROTOCOL = 11; // PPL.2: lucy one-handed (data.js two:1 removed, motion.js BODY.lucy reworked)
export function powerOf(i) { return {pow: i / 8, rev: i / 4 - 1}; }
// Pure function of elapsed hold time alone (not frame count), so it is identical at any frame rate.
export function boxFromHold(t) { return Math.min(GAUGE_BOXES - 1, Math.max(0, Math.floor(t / GAUGE_STEP_S))); }
// S2.9b (docs/plan/PHYSICS.md#sweet-box): missing a bowler's own gauge tolerance pulls the aim off by
// a few degrees - in the bowler's own reference frame (same sign convention as aim.ang), so par()'s
// existing h*aim.ang hand-mirroring already points it the right way for a left-hander. Deterministic:
// a pure function of the bowler and the box actually released, no randomness.
export function gaugeAimPull(charIdx, box) {
  const group = GAUGE_GROUP[charIdx], free = GAUGE_FREE_BOXES[group], deg = GAUGE_PULL_DEG[charIdx];
  const dist = box - GAUGE_SWEET_BOX, excess = Math.sign(dist) * Math.max(0, Math.abs(dist) - free);
  return excess * deg;
}

// Furthest-back standing pin (classic spare-targeting heuristic).
export function keyPin(pins) {
  return pins.filter(Boolean).reduce((a, p) => (!a || p[1] > a[1] + .01 ? p : a), null);
}

export function spareAim(c, ball, x, oil) {
  const h = c.hand;
  const bd = clamp(Math.round((20 + h * x * .55 / BOARD) * 2) / 2, 6, 34);
  const o = par(c, {board: bd, ang: 0});
  return {board: bd, ang: Math.round(solve(o, ball, oil, x, 0) * h * 20) / 20};
}

export function bestBag(charIdx) {
  const c = PEOPLE[charIdx];
  const q = i => lineFor(charIdx, i)[3] || 0;
  const s = [...BALLS.keys()].sort((a, b) => q(b) - q(a));
  const my = s.filter(i => !BALLS[i].hard);
  // A low-rev release needs a smooth cover; the top-hook ball can repeat a pocket forever.
  const first = c.rpm <= 180 ? 2 : my[0], spare = c.rpm >= 450 ? 1 : 0;
  return [first, spare];
}

// CPU shot planner: same physics every player uses, searched ahead to pick a line.
// level: 0 (easy) .. 2 (hard) controls search breadth and how accurately the aim is executed.
// Returns {board, ang, ballSlot} where 0 is the strike ball and 1 the straighter spare ball.
export function* cpuThink({charIdx, bag, fresh, pins, oil, level, rng, aimError}) {
  const c = PEOPLE[charIdx];
  const errDeg = aimError ?? CPU_AIM_ERROR_BY_BOWLER[charIdx]?.[level] ?? CPU_AIM_ERROR_DEG[level] ?? CPU_AIM_ERROR_DEG[0];
  if (fresh) {
    const line = CPU_LINES[oil?.patternKey]?.[charIdx];
    const [slot, b, a, x] = line || [0, ...lineFor(charIdx, bag[0])];
    let ang = a;
    if (level > 0) ang = solve(par(c, {board: b, ang: 0}), BALLS[bag[slot]], oil, x, a * c.hand) * c.hand;
    if (level === 2 && line) {
      // Read the current worn lane. Search the same real pin physics that resolves a player shot.
      // The seeded execution error below still decides whether the chosen line carries.
      const boards = [...new Set([b, b - 6, b + 6, 20, 14, 26, 32])].filter(v => v >= 6 && v <= 34);
      let found = false;
      for (const board of boards) {
        for (const target of [x, x + c.hand * .025, x - c.hand * .025]) {
          const candidate = solve(par(c, {board, ang: 0}), BALLS[bag[slot]], oil, target, 0) * c.hand;
          if (Math.abs(candidate) > 8) continue;
          const L = new LaneBall(par(c, {board, ang: candidate}), BALLS[bag[slot]], oil);
          while (L.d < LANE - .3 && !L.gutter) L.step();
          yield;
          if (L.gutter) continue;
          const D = new Deck(pins, L, c.mass, CPU_POWER, charIdx);
          let n = 0; while (!D.step() && n++ < 2000);
          const strike = D.standing().filter(Boolean).length === 0;
          D.free();
          yield;
          if (strike) { ang = candidate; found = board; break; }
        }
        if (found !== false) break;
      }
      if (found !== false) return {board: found, ang: ang + rngSigned(rng) * errDeg, ballSlot: slot};
    }
    ang = clamp(ang, a - 1.5, a + 1.5) + rngSigned(rng) * errDeg;
    return {board: b, ang, ballSlot: slot};
  }
  const B = BALLS[bag[1]], liveP = pins.filter(Boolean), kp = keyPin(pins);
  let best = null;
  const xs = [];
  for (const d of [0, .045, -.045, .09, -.09, .13, -.13]) xs.push(kp[0] + d);
  const breadth = CPU_SPARE_BREADTH[level] ?? CPU_SPARE_BREADTH[0];
  if (level > 0) {
    let n = 0;
    for (const q of liveP) if (q !== kp && Math.abs(q[0] - kp[0]) > .2 && n++ < breadth) xs.push((q[0] + kp[0]) / 2);
  }
  for (const x of xs) {
    if (Math.abs(x) > .5) continue;
    const a = spareAim(c, B, x, oil), L = new LaneBall(par(c, a), B, oil);
    while (L.d < LANE - .3 && !L.gutter) L.step();
    yield;
    if (L.gutter) continue;
    const D = new Deck(pins, L, c.mass, CPU_POWER, charIdx);
    let i = 0, n;
    while (i < 480) { for (let k = 0; k < 12; k++, i++) D.step(); yield; }
    n = liveP.length - D.standing().filter(Boolean).length;
    D.free();
    if (!best || n > best.n) best = {...a, n};
    if (n === liveP.length || (level === 0 && xs.indexOf(x) > 1)) break;
  }
  const chosen = best || spareAim(c, B, kp[0], oil);
  return {board: chosen.board, ang: chosen.ang + rngSigned(rng) * errDeg, ballSlot: 1};
}
