import {test} from 'node:test';
import assert from 'node:assert/strict';
import {matchStats, rate} from '../client/src/stats.js';

test('perfect game: 12 strike opportunities, 12 strikes, no spares', () => {
  const s = matchStats(Array(12).fill(10), 10);
  assert.deepEqual(s, {strikes: 12, strikeOpp: 12, spares: 0, spareOpp: 0, pocketHits: 0, pocketOpp: 0});
});

test('all-5 spares: 11 strike opportunities, 10 spare opportunities, all 10 spares made', () => {
  const s = matchStats(Array(21).fill(5), 10);
  assert.equal(s.strikeOpp, 11); assert.equal(s.strikes, 0);
  assert.equal(s.spareOpp, 10); assert.equal(s.spares, 10);
});

test('9-then-miss every frame: 10 first balls, 10 second balls, nothing converted', () => {
  const s = matchStats(Array(10).fill([9, 0]).flat(), 10);
  assert.deepEqual(s, {strikes: 0, strikeOpp: 10, spares: 0, spareOpp: 0 + 10, pocketHits: 0, pocketOpp: 0});
});

test('gutter game: 10 first balls, 10 second balls, nothing converted', () => {
  const s = matchStats(Array(20).fill(0), 10);
  assert.equal(s.strikeOpp, 10); assert.equal(s.spareOpp, 10); assert.equal(s.strikes, 0); assert.equal(s.spares, 0);
});

test('10th frame strike then two bonus balls counts both as fresh opportunities', () => {
  const rolls = [...Array(18).fill(0), 10, 7, 3];
  const s = matchStats(rolls, 10);
  // frames 1-9: 9 first balls (misses, strikeOpp) each also open a spare attempt (spareOpp), all
  // missed too. 10th: ball1 (X, fresh), ball2 (7, ALSO fresh - a bonus ball after a strike is thrown
  // at a fresh rack), ball3 (3, NOT fresh - scored against ball2's leftover rack: 7+3=10, a spare).
  assert.equal(s.strikeOpp, 9 + 2); assert.equal(s.strikes, 1);
  assert.equal(s.spareOpp, 9 + 1); assert.equal(s.spares, 1);
});

test('pocket rate from a pocket log', () => {
  const s = matchStats([10], 10, [true, false, true, true]);
  assert.equal(s.pocketHits, 3); assert.equal(s.pocketOpp, 4); assert.equal(rate(s.pocketHits, s.pocketOpp), 75);
});

test('rate() guards a zero denominator', () => {
  assert.equal(rate(0, 0), 0);
});
