// S2.1 (in progress, not finished - see docs/plan/PHYSICS.md#oil): ten real oil patterns sharing
// shared/physics.js's one LaneBall/mu()/wear path - no second copy of the physics or of cpuThink.
// Grid convention: 39 boards x 61 one-foot nodes covering the full 60ft lane, value = oil amount
// (1 = fully oiled, 0 = dry) - replaces the old 39x41 wear-only "dryness" grid.
import {BOARD, FT} from './physics.js';

const W = 39, H = 61;

// Length/volume/ratio sourced from bowling-stars.com and each pattern's own PBA/USBC/Kegel page
// (docs/plan/PHYSICS.md#oil). Only Main Street V2's full board-by-board load table was transcribed
// (the Kegel PDF was readable); the other nine are shaped from length/volume/ratio below and marked
// approximated - reading all nine remaining PDFs in full was not finished in this pass.
export const PATTERNS = [
  {key: 'mainstreet', label: 'Kegel Main Street V2', lengthFt: 41, volumeMl: 24.35, ratio: 12.5, approximated: false},
  {key: 'seniors', label: 'USBC Senior Championships 2026', lengthFt: 42, volumeMl: 25.95, ratio: 7.19, approximated: true},
  {key: 'womens', label: "USBC Women's Open Championships 2026", lengthFt: 38, volumeMl: 27.05, ratio: 5.05, approximated: true},
  {key: 'route66', label: 'Kegel Route 66', lengthFt: 45, volumeMl: 23.3, ratio: 3.45, approximated: true}, // ratio varies along the pattern (4.3 at 22ft, 2.6 at 43ft in the source) - averaged here
  {key: 'scorpion', label: 'PBA Scorpion 43', lengthFt: 43, volumeMl: 27.06, ratio: 3.10, approximated: true},
  {key: 'viper', label: 'PBA Viper 37', lengthFt: 37, volumeMl: 25.555, ratio: 2.65, approximated: true},
  {key: 'shark', label: 'PBA Shark 48', lengthFt: 48, volumeMl: 32.435, ratio: 2.51, approximated: true},
  {key: 'chameleon', label: 'PBA Chameleon 39', lengthFt: 39, volumeMl: 32.935, ratio: 2.46, approximated: true},
  {key: 'bear', label: 'PBA Bear 38', lengthFt: 38, volumeMl: 29.58, ratio: 2.01, approximated: true},
  {key: 'cheetah', label: 'PBA Cheetah 35', lengthFt: 35, volumeMl: 28.785, ratio: 1.56, approximated: true}
];
export const PATTERN_KEYS = PATTERNS.map(p => p.key);
const byKey = Object.fromEntries(PATTERNS.map(p => [p.key, p]));

// Main Street V2's own board-crossing table (docs/plan/PHYSICS.md#main-street-v2-full-load-table),
// boards counted outward from the centre (board 19.5). Forward and reverse widths are combined by
// simply taking the wider of the two at each foot - a simplification; the real pattern's forward
// and reverse passes actually add (487 total board-crossings), but combining by load would need the
// crossings-per-foot detail the source table doesn't give per-foot, only per-zone.
function mainStreetGrid() {
  const g = new Float32Array(W * H);
  const forward = [[0, 3, 2], [3, 10, 8], [10, 20, 10], [20, 30, 13], [30, 41, 2]];
  const reverse = [[41, 34, 2], [34, 31, 15], [31, 23, 14], [23, 16, 13], [16, 10, 11], [10, 6, 10], [6, 0, 2]];
  for (let d = 0; d < H; d++) {
    let width = 0;
    for (const [a, b, w] of forward) if (d >= Math.min(a, b) && d < Math.max(a, b)) width = Math.max(width, w);
    for (const [a, b, w] of reverse) if (d >= Math.min(a, b) && d < Math.max(a, b)) width = Math.max(width, w);
    for (let b = 0; b < W; b++) {
      const e = Math.abs(b - 19.5);
      g[d * W + b] = width > 0 ? Math.max(0, 1 - Math.max(0, e - width) / 6) : 0;
    }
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
  return cache[key] ??= (key === 'mainstreet' ? mainStreetGrid() : (() => {
    const p = byKey[key]; if (!p) throw new Error('unknown oil pattern: ' + key);
    return approximatedGrid(p.lengthFt, p.volumeMl, p.ratio);
  })());
}
// A fresh copy of the pattern's own grid - each player wears his own copy independently (own lanes,
// docs/plan/PHYSICS.md#shared-lane), both starting from the same drawn pattern.
export function newOil(key) { return Float32Array.from(patternGrid(key)); }

// One pattern drawn uniformly at match start from the match seed (server draws it online); a
// rematch never repeats the previous one.
export function drawPattern(rng, excludeKey) {
  const pool = excludeKey ? PATTERN_KEYS.filter(k => k !== excludeKey) : PATTERN_KEYS;
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

// Wear: the oil under the ball's path thins a little every throw; part of what it picks up (carry-
// down) is redeposited further down the lane, past where the ball last touched down heavily.
// k/carry taken from feature/oil-system (docs/plan/PHYSICS.md#oil): 0.004 (0.02 wore out a strike
// line within 1-2 throws there), carry-down 0.35.
export function wear(oil, path, k = .004, carry = .35) {
  let last = -1, hold = 0, lastF = 19.5;
  for (const [x, d] of path) {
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
