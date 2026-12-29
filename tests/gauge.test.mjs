import {test} from 'node:test';
import assert from 'node:assert/strict';
import {par, powerOf, boxFromHold, GAUGE_BOXES, GAUGE_STEP_S} from '../shared/rules.js';
import {PEOPLE} from '../shared/data.js';

test('par() at box 0/4/8 (powerOf -1/0/1) matches the old discrete lo/1/hi lookup exactly', () => {
  for (const c of PEOPLE) {
    for (const [box, old] of [[0, c.lo], [4, 1], [8, c.hi]]) {
      const {pow, rev} = powerOf(box);
      const o = par(c, {board: 20, ang: 0}, pow, rev);
      assert.equal(o.rpm, c.rpm * old);
    }
  }
});

test('powerOf gives the right pow and rev at the 9 boxes', () => {
  for (let i = 0; i < GAUGE_BOXES; i++) {
    const {pow, rev} = powerOf(i);
    assert.equal(pow, i / 8);
    assert.equal(rev, i / 4 - 1);
  }
});

test('boxFromHold is a pure function of elapsed time, identical at 30/60/144 fps', () => {
  for (const fps of [30, 60, 144]) {
    const dt = 1 / fps;
    let t = 0, box = 0;
    for (let f = 0; f < fps * 2; f++) { t += dt; box = boxFromHold(t); } // hold for 2 simulated seconds
    assert.equal(box, GAUGE_BOXES - 1, `fps=${fps}`); // 2s >> 9*.14s, gauge is full and stays full
  }
  for (const fps of [30, 60, 144]) {
    const dt = 1 / fps;
    let t = 0, box = 0;
    const target = .5; // simulate holding for exactly .5s - well short of full
    for (let f = 0; f < Math.round(target * fps); f++) { t += dt; box = boxFromHold(t); }
    assert.equal(box, Math.min(GAUGE_BOXES - 1, Math.floor(.5 / GAUGE_STEP_S)), `fps=${fps}`);
  }
});

test('a short tap (released immediately) still gives box 0, never fails', () => {
  assert.equal(boxFromHold(0), 0);
  assert.equal(boxFromHold(.001), 0);
});

test('the gauge never exceeds the last box however long it is held', () => {
  assert.equal(boxFromHold(100), GAUGE_BOXES - 1);
});
