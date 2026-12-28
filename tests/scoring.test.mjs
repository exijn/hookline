import {test} from 'node:test';
import assert from 'node:assert/strict';
import {score} from '../shared/physics.js';

test('perfect game scores 300', () => {
  const f = score(Array(12).fill(10));
  assert.equal(f[9].s, 300);
});

test('all spares with 5 scores 150', () => {
  const f = score(Array(21).fill(5));
  assert.equal(f[9].s, 150);
});

test('nine then miss every frame scores 90', () => {
  const f = score(Array(10).fill([9, 0]).flat());
  assert.equal(f[9].s, 90);
});

test('gutter game scores 0', () => {
  const f = score(Array(20).fill(0));
  assert.equal(f[9].s, 0);
});

test('10th frame strike then two more rolls counts all three', () => {
  const rolls = [...Array(18).fill(0), 10, 7, 3];
  const f = score(rolls);
  assert.equal(f[9].s, 20);
  assert.deepEqual(f[9].m, ['X', 7, '/']);
});

test('10th frame spare then one more roll counts all three', () => {
  const rolls = [...Array(18).fill(0), 6, 4, 9];
  const f = score(rolls);
  assert.equal(f[9].s, 19);
  assert.deepEqual(f[9].m, [6, '/', 9]);
});
