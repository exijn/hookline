import {test} from 'node:test';
import assert from 'node:assert/strict';
import {drawOpponent} from '../client/src/cpu-draw.js';

test('900 draws give each of the nine non-player bowlers between 70 and 130, never the player', () => {
  const player = 3, counts = new Array(10).fill(0);
  for (let i = 0; i < 900; i++) counts[drawOpponent(player, null, Math.random)]++;
  assert.equal(counts[player], 0);
  for (let i = 0; i < 10; i++) if (i !== player) assert.ok(counts[i] >= 70 && counts[i] <= 130, `bowler ${i} drawn ${counts[i]} times`);
});

test('100 rematches never repeat the previous opponent', () => {
  const player = 1;
  let opponent = drawOpponent(player, null, Math.random);
  for (let i = 0; i < 100; i++) {
    const next = drawOpponent(player, opponent, Math.random);
    assert.notEqual(next, opponent);
    assert.notEqual(next, player);
    opponent = next;
  }
});

test('the draw is a pure function of its rng - identical sequences replay identically', () => {
  const seq = [.1, .99, .5, .3, .87];
  let i = 0;
  const rng = () => seq[i++ % seq.length];
  const a = [0, 1, 2, 3, 4].map(() => drawOpponent(2, null, rng));
  i = 0;
  const b = [0, 1, 2, 3, 4].map(() => drawOpponent(2, null, rng));
  assert.deepEqual(a, b);
});
