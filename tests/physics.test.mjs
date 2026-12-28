import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ready, LaneBall, newOil, LANE, BOARD} from '../shared/physics.js';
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
    const L = throwOf(1, 7, newOil()); // james / synapse
    results.push({x: L.x, vx: L.vx, vz: L.vz, t: L.t});
  }
  const first = JSON.stringify(results[0]);
  for (const r of results) assert.equal(JSON.stringify(r), first);
});

test('a fresh (all-zero) oil grid reproduces the pre-oil-grid friction exactly', () => {
  for (const charIdx of [0, 1, 6, 8]) {
    for (const ballIdx of [0, 2, 7, 9]) {
      const withOil = throwOf(charIdx, ballIdx, newOil());
      const withoutOil = throwOf(charIdx, ballIdx, null);
      assert.ok(Math.abs(withOil.x - withoutOil.x) < 1e-9, `x mismatch for char ${charIdx} ball ${ballIdx}`);
      assert.ok(Math.abs(withOil.vx - withoutOil.vx) < 1e-9, `vx mismatch for char ${charIdx} ball ${ballIdx}`);
      assert.ok(Math.abs(withOil.vz - withoutOil.vz) < 1e-9, `vz mismatch for char ${charIdx} ball ${ballIdx}`);
    }
  }
});

test('a worn oil grid (after wear()) changes the result - the grid is actually read', async () => {
  const {wear} = await import('../shared/physics.js');
  const oil = newOil();
  const before = throwOf(1, 7, oil);
  // simulate 20 throws down roughly the same path to dry it out, like a real game would
  for (let i = 0; i < 20; i++) wear(oil, before.path);
  const after = throwOf(1, 7, oil);
  assert.ok(Math.abs(after.x - before.x) > 0.01, 'expected the dried lane to change where the ball ends up');
});
