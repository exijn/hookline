// Ten oil patterns share shared/physics.js's one LaneBall/mu()/wear path.
// Grid convention: 39 boards x 61 one-foot nodes covering the full 60ft lane, value = oil amount
// (1 = fully oiled, 0 = dry) - replaces the old 39x41 wear-only "dryness" grid.
import {BOARD, FT, HALF} from './physics.js';
import {LOAD_TABLES} from './oil-loads.js';

const W = 39, H = 61;

// Length/volume/ratio from the published sheets linked in docs/plan/PHYSICS.md#oil.
// Route 66's PDF is image-only, so its grid is explicitly an approximation.
export const PATTERNS = [
  {key: 'mainstreet', label: 'Kegel Main Street V2', lengthFt: 41, volumeMl: 24.35, ratio: 12.5, approximated: false},
  {key: 'seniors', label: 'USBC Senior Championships 2026', lengthFt: 42, volumeMl: 25.95, ratio: 7.19, approximated: false},
  {key: 'womens', label: "USBC Women's Open Championships 2026", lengthFt: 38, volumeMl: 27.045, ratio: 5.05, approximated: false},
  {key: 'route66', label: 'Kegel Route 66', lengthFt: 45, volumeMl: 23.3, ratio: 3.45, approximated: true}, // ratio varies along the pattern (4.3 at 22ft, 2.6 at 43ft in the source) - averaged here
  {key: 'scorpion', label: 'PBA Scorpion 43', lengthFt: 43, volumeMl: 27.06, ratio: 3.10, approximated: false},
  {key: 'viper', label: 'PBA Viper 37', lengthFt: 37, volumeMl: 25.555, ratio: 2.65, approximated: false},
  {key: 'shark', label: 'PBA Shark 48', lengthFt: 48, volumeMl: 32.435, ratio: 2.51, approximated: false},
  {key: 'chameleon', label: 'PBA Chameleon 39', lengthFt: 39, volumeMl: 32.935, ratio: 2.46, approximated: false},
  {key: 'bear', label: 'PBA Bear 38', lengthFt: 38, volumeMl: 29.58, ratio: 2.01, approximated: false},
  {key: 'cheetah', label: 'PBA Cheetah 35', lengthFt: 35, volumeMl: 28.785, ratio: 1.56, approximated: false}
];
export const PATTERN_KEYS = PATTERNS.map(p => p.key);
const byKey = Object.fromEntries(PATTERNS.map(p => [p.key, p]));

// Each load distributes its listed microlitres over its board range and travel distance.
// This is a simple playable model of the published machine program, not a lane-machine simulation.
// A zero-load buffer pass extends the final loaded profile to the stated pattern length.
function boardIndex(label) {
  const n = Number(label.slice(0, -1));
  return label.endsWith('L') ? n - 1 : W - n;
}
function loadGrid(key, lengthFt) {
  const density = new Float32Array(W * H);
  let lastLoaded = 0;
  for (const pass of LOAD_TABLES[key]) for (const [start, stop, loads, mics, from, to] of pass) {
    const lo = Math.min(from, to), hi = Math.max(from, to);
    lastLoaded = Math.max(lastLoaded, hi || 1);
    const left = Math.min(boardIndex(start), boardIndex(stop));
    const right = Math.max(boardIndex(start), boardIndex(stop));
    const perFoot = loads * mics / Math.max(1, hi - lo);
    for (let d = lo; d < Math.max(lo + 1, hi); d++)
      for (let b = left; b <= right; b++) density[d * W + b] += perFoot;
  }
  const g = new Float32Array(W * H);
  for (let d = 0; d < H; d++) for (let b = 0; b < W; b++) {
    const sourceD = Math.min(d, lastLoaded - 1);
    const tail = d < lastLoaded ? 1 : Math.max(0, (lengthFt - d) / Math.max(1, lengthFt - lastLoaded + 1));
    g[d * W + b] = 1 - Math.exp(-density[sourceD * W + b] * tail / 18);
  }
  return g;
}

// Approximated patterns: taper the width from "ratio" (a higher ratio pattern is flatter/wider,
// easier - a lower one is narrower/flared, harder) and the length from "lengthFt"; "volumeMl"
// scales how much oil is actually there (and so how fast it wears - see wear() below).
function approximatedGrid(lengthFt, volumeMl, ratio) {
  const g = new Float32Array(W * H);
  const halfWidth = Math.max(3, Math.min(16, 19 / Math.sqrt(ratio)));
  const volumeScale = Math.min(1.3, Math.max(.7, volumeMl / 24.35));
  for (let d = 0; d < H; d++) {
    const along = d < lengthFt - 6 ? 1 : d < lengthFt ? (lengthFt - d) / 6 : 0;
    for (let b = 0; b < W; b++) {
      const e = Math.abs(b - 19.5);
      const across = Math.max(0, 1 - Math.max(0, e - halfWidth) / 6);
      g[d * W + b] = Math.min(1, along * across * volumeScale);
    }
  }
  return g;
}

const cache = {};
function patternGrid(key) {
  const p = byKey[key]; if (!p) throw new Error('unknown oil pattern: ' + key);
  return cache[key] ??= LOAD_TABLES[key] ? loadGrid(key, p.lengthFt) : approximatedGrid(p.lengthFt, p.volumeMl, p.ratio);
}
// A fresh copy of the pattern's own grid - each player wears his own copy independently (own lanes,
// docs/plan/PHYSICS.md#shared-lane), both starting from the same drawn pattern.
export function newOil(key) { const grid = Float32Array.from(patternGrid(key)); Object.defineProperty(grid, 'patternKey', {value: key}); return grid; }

// One pattern drawn uniformly at match start from the match seed (server draws it online); a
// rematch never repeats the previous one.
export function drawPattern(rng, excludeKey) {
  const pool = excludeKey ? PATTERN_KEYS.filter(k => k !== excludeKey) : PATTERN_KEYS;
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

// Practice setup can store this validated key; its picker screen is a later UI task.
export function practicePattern(key) {
  if (!byKey[key]) throw new Error('unknown oil pattern: ' + key);
  return key;
}

// Wear: the oil under the ball's path thins a little every throw; part of what it picks up (carry-
// down) is redeposited further down the lane, past where the ball last touched down heavily.
// A small deterministic pickup per throw makes a repeated strike line move by the middle frames.
export function wear(oil, path, k = .005, carry = .35) {
  let last = -1, hold = 0, lastF = 19.5;
  for (const [x, d] of path) {
    if (Math.abs(x) > HALF) break; // a ball in the gutter no longer touches lane oil
    const r = d / FT | 0;
    if (r === last || r >= H - 1 || r < 0) continue; last = r;
    const f = lastF = 19 - x / BOARD;
    for (let b = 0; b < W; b++) {
      const q = 1 - Math.abs(b - f) / 2.5; if (q <= 0) continue;
      const i = r * W + b;
      const t = oil[i] * k * q * 1.6; oil[i] -= t; hold += t * carry;
    }
  }
  // Redeposit what the ball picked up a little further down the lane than it last touched.
  for (let r2 = last + 1; r2 < Math.min(H, last + 6) && hold > 0; r2++) {
    const t = hold / 5;
    for (let b = 0; b < W; b++) { const q = 1 - Math.abs(b - lastF) / 3; if (q > 0) oil[r2 * W + b] = Math.min(1, oil[r2 * W + b] + t * q); }
  }
}
