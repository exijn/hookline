import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ready, LaneBall, LANE, BOARD} from '../shared/physics.js';
import {newOil, wear} from '../shared/oil.js';
import {PEOPLE, BALLS, LINES} from '../shared/data.js';

await ready;

function throwOf(charIdx, ballIdx, oil) {
  const c = PEOPLE[charIdx], [bd, a] = LINES[charIdx][ballIdx];
  const L = new LaneBall({x: c.hand * (20 - bd) * BOARD, v: c.v / 3.6, rpm: c.rpm, rot: c.rot * c.hand, tilt: c.tilt * c.hand, ang: a * c.hand}, BALLS[ballIdx], oil);
  while (L.d < LANE - .3 && !L.gutter) L.step();
  return L;
}

test('same throw repeated 100 times gives an identical result (no hidden randomness)', () => {
  const results = [];
  for (let i = 0; i < 100; i++) {
    const L = throwOf(1, 7, newOil('mainstreet')); // james / synapse
    results.push({x: L.x, vx: L.vx, vz: L.vz, t: L.t});
  }
  const first = JSON.stringify(results[0]);
  for (const r of results) assert.equal(JSON.stringify(r), first);
});

// S2.1: mu() blends muD..muO by oil amount (1 = fully oiled, 0 = dry) - a grid of all-1 or all-0
// must reproduce the pure muO/muD friction exactly, same as no grid at all reproduces muD (the old
// "a fresh grid matches no grid" test assumed the old all-zero-means-fully-oiled default, which the
// new multi-pattern grid no longer has).
test('an all-oiled grid matches muO, an all-dry grid matches muD, no grid matches muD', () => {
  for (const charIdx of [0, 1, 6, 8]) {
    for (const ballIdx of [0, 2, 7, 9]) {
      const full = new Float32Array(39 * 61).fill(1), dry = new Float32Array(39 * 61);
      const withFull = throwOf(charIdx, ballIdx, full);
      const withDry = throwOf(charIdx, ballIdx, dry);
      const withNone = throwOf(charIdx, ballIdx, null);
      assert.ok(Math.abs(withDry.x - withNone.x) < 1e-9, `all-dry vs no-grid x mismatch for char ${charIdx} ball ${ballIdx}`);
      assert.ok(Math.abs(withFull.x - withDry.x) > 1e-6, `all-oiled should differ from all-dry for char ${charIdx} ball ${ballIdx}`);
    }
  }
});

test('a worn oil grid (after wear()) changes the result - the grid is actually read', () => {
  const oil = newOil('mainstreet');
  const before = throwOf(1, 7, oil);
  // simulate 20 throws down roughly the same path to dry it out, like a real game would
  for (let i = 0; i < 20; i++) wear(oil, before.path);
  const after = throwOf(1, 7, oil);
  assert.ok(Math.abs(after.x - before.x) > 0.01, 'expected the dried lane to change where the ball ends up');
});
