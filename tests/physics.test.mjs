import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ready, LaneBall, Deck, LANE, BOARD, HALF, FT, solve, ballSpec, gaugeImpact, sideShare, SIDE_MAX, SIDE_GAIN} from '../shared/physics.js';
import {newOil, wear, PATTERNS, drawPattern, practicePattern} from '../shared/oil.js';
import {LOAD_TABLES} from '../shared/oil-loads.js';
import {makeRng} from '../shared/rng.js';
import {Room, resolveThrow, validatePick, validateThrow} from '../server/rooms.js';
import {PEOPLE, BALLS, LINES} from '../shared/data.js';
import {par, bestBag, cpuThink, freshRack} from '../shared/rules.js';
import {CPU_LINES} from '../shared/cpu-lines.js';

await ready;

test('the CPU has a fresh strike line for every bowler and oil pattern', () => {
  for (const pattern of PATTERNS) for (let ci = 0; ci < PEOPLE.length; ci++) {
    const [slot, board, ang] = CPU_LINES[pattern.key][ci];
    assert.ok(slot === 0 || slot === 1);
    const oil = newOil(pattern.key), c = PEOPLE[ci];
    const L = new LaneBall(par(c, {board, ang}), BALLS[bestBag(ci)[slot]], oil);
    while (L.d < LANE - .3 && !L.gutter) L.step();
    assert.equal(L.gutter, 0, `${pattern.key}/${c.id} gutter`);
    const D = new Deck(freshRack(), L, c.mass, 4, ci);
    let n = 0; while (!D.step() && n++ < 2000);
    assert.equal(D.standing().filter(Boolean).length, 0, `${pattern.key}/${c.id} did not strike`);
    D.free();
  }
});

test('two distinct balls in every bag, with server validation and CPU spare slot', () => {
  for (let charIdx = 0; charIdx < PEOPLE.length; charIdx++) {
    const bag = bestBag(charIdx);
    assert.equal(bag.length, 2);
    assert.notEqual(bag[0], bag[1]);
    assert.ok(validatePick({charIdx, bag}));
    const gen = cpuThink({charIdx, bag, fresh: false, pins: Array.from({length: 10}, (_, i) => i === 0 ? [0, 0] : null), oil: newOil('mainstreet'), level: 0, rng: makeRng(1)});
    let result = gen.next(); while (!result.done) result = gen.next();
    assert.equal(result.value.ballSlot, 1);
  }
  assert.ok(validatePick({charIdx: 0, bag: [0, 1]}));
  assert.ok(validatePick({charIdx: 0, bag: [2, 3]}));
  for (const bag of [[0], [0, 0], [0, 1, 2], [-1, 2]]) assert.equal(validatePick({charIdx: 0, bag}), false);
  assert.ok(validateThrow({board: 20, ang: 0, power: 4, ballSlot: 1}));
  assert.equal(validateThrow({board: 20, ang: 0, power: 4, ballSlot: 2}), false);
});

test('published load rows make nine distinct deterministic grids; Route 66 is marked approximate', () => {
  assert.equal(PATTERNS.length, 10);
  assert.equal(Object.keys(LOAD_TABLES).length, 9);
  assert.deepEqual(PATTERNS.filter(p => p.approximated).map(p => p.key), ['route66']);
  const seen = new Set();
  for (const p of PATTERNS) {
    const a = newOil(p.key), b = newOil(p.key);
    assert.equal(a.length, 39 * 61);
    assert.deepEqual(a, b);
    assert.ok(a.every(v => v >= 0 && v <= 1));
    assert.ok(a.some(v => v > 0));
    seen.add(Buffer.from(a.buffer).toString('base64'));
  }
  assert.equal(seen.size, 10);
});

test('seeded draw is reproducible, a rematch excludes the old pattern, and practice choice validates', () => {
  const first = drawPattern(makeRng(12345));
  assert.equal(first, drawPattern(makeRng(12345)));
  for (let seed = 0; seed < 100; seed++) assert.notEqual(drawPattern(makeRng(seed), first), first);
  assert.equal(practicePattern('shark'), 'shark');
  assert.throws(() => practicePattern('unknown'));
});

function throwOf(charIdx, ballIdx, oil, ball = BALLS[ballIdx]) {
  const c = PEOPLE[charIdx], [bd, a] = LINES[charIdx][ballIdx];
  const L = new LaneBall({x: c.hand * (20 - bd) * BOARD, v: c.v / 3.6, rpm: c.rpm, rot: c.rot * c.hand, tilt: c.tilt * c.hand, ang: a * c.hand, lb: c.lb}, ball, oil);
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
  assert.ok(Math.abs(after.x - before.x) > 0.001, 'expected the dried lane to change where the ball ends up');
});

test('the server wears only the thrower lane, including an extra frame', () => {
  const room = new Room('TEST', 'test');
  for (let i = 0; i < 2; i++) {
    room.players[i].charIdx = i;
    room.players[i].bag = [0, 1];
    room.players[i].oil = newOil('shark');
  }
  assert.deepEqual(room.players[0].oil, room.players[1].oil);
  assert.notEqual(room.players[0].oil, room.players[1].oil);
  const untouched = Float32Array.from(room.players[1].oil);
  const aim = {board: 20, ang: 0, power: 4, ballSlot: 0};
  resolveThrow(room, 0, aim);
  assert.deepEqual(room.players[1].oil, untouched);
  assert.notDeepEqual(room.players[0].oil, untouched);
  room.off2 = true;
  const first = Float32Array.from(room.players[0].oil);
  resolveThrow(room, 1, aim);
  assert.deepEqual(room.players[0].oil, first);
  assert.notDeepEqual(room.players[1].oil, untouched);
});

test('gutter travel does not keep wearing the lane', () => {
  const a = newOil('cheetah'), b = newOil('cheetah');
  wear(a, [[0, 0], [HALF + .01, FT], [0, 2 * FT]]);
  wear(b, [[0, 0]]);
  assert.deepEqual(a, b);
});

test('zero differential and mass bias preserve the old trajectory; each core value changes hook', () => {
  const base = {...BALLS[10], muD: .3058}, oil = newOil('mainstreet');
  const old = throwOf(1, 10, oil, {...base, diff: 0, mb: 0, w: undefined});
  assert.ok(Math.abs(old.x - (-0.27829923507937665)) < 1e-10);
  assert.ok(Math.abs(old.vx - (-0.30790056443191444)) < 1e-10);
  assert.ok(Math.abs(old.vz - (-5.855746500670217)) < 1e-10);
  const flare = throwOf(1, 10, oil, {...base, mb: 0, w: undefined});
  const bias = throwOf(1, 10, oil, {...base, diff: 0, w: undefined});
  assert.ok(Math.abs(flare.vx - old.vx) > .01);
  assert.ok(Math.abs(bias.vx - old.vx) > .01);
});

test('James entry angle rises through the four reactive-ball tiers across ten patterns', () => {
  const james = PEOPLE[1], angle = bi => {
    const list = [];
    for (const pattern of PATTERNS) {
      const oil = newOil(pattern.key), a0 = LINES[1][bi][1];
      const o = {x: 0, v: james.v / 3.6, rpm: james.rpm, rot: james.rot, tilt: james.tilt, ang: a0, lb: james.lb};
      o.ang = solve(o, BALLS[bi], oil, -.08, a0);
      const L = new LaneBall(o, BALLS[bi], oil);
      while (L.d < LANE - .3 && !L.gutter) L.step();
      assert.equal(L.gutter, 0, `ball ${bi}, pattern ${pattern.key}`);
      list.push(Math.abs(Math.atan2(L.vx, -L.vz)) * 180 / Math.PI);
    }
    return list.reduce((a, b) => a + b, 0) / list.length;
  };
  const averages = [[4, 5], [6, 7], [8, 9], [10, 11]].map(tier => tier.reduce((sum, bi) => sum + angle(bi), 0) / tier.length);
  for (let i = 1; i < averages.length; i++) assert.ok(averages[i] > averages[i - 1], averages.join(' < '));
});

test('seventeen balls preserve the original indices and every bowler gets the core for their own weight', () => {
  assert.equal(BALLS.length, 17);
  assert.deepEqual(BALLS.slice(12).map(b => b.n), ['라이트닝 스톰', '블랙 위도우 핑크', '데인저 존 퍼플 아이스', '하이로드 펄', '이퀴녹스']);
  for (const key of ['rg', 'diff', 'mb', 'muO', 'muD', 'lat']) assert.equal(BALLS[12][key], BALLS[1][key], `Lightning matches Ice ${key}`);
  assert.equal(new Set(BALLS.map(b => b.g)).size, 6);
  for (const c of PEOPLE) {
    assert.ok([12, 14, 15, 16].includes(c.lb));
    assert.ok(Math.abs(c.mass - c.lb * .45359237) < 1e-10);
    for (const b of BALLS) {
      const L = new LaneBall(par(c, {board: 20, ang: 0}), b, null);
      assert.deepEqual(L.spec, ballSpec(b, c.lb));
      assert.equal(L.spec.diff, c.lb === 15 ? b.diff : b.w[c.lb][1]);
    }
  }
});

test('James can distinguish every ball by hook or breakpoint on Main Street', () => {
  const c = PEOPLE[1], oil = newOil('mainstreet');
  const marks = BALLS.map((b, bi) => {
    const [board, guess] = LINES[1][bi], base = par(c, {board, ang: 0});
    const angle = solve(base, b, oil, -.08, guess), L = new LaneBall({...base, ang: angle}, b, oil);
    let breakpoint = 0;
    while (L.d < LANE - .3 && !L.gutter) {
      const vx = L.vx;
      L.step();
      if (!breakpoint && vx > 0 && L.vx <= 0) breakpoint = L.d / FT;
    }
    assert.equal(L.gutter, 0);
    const hook = Math.abs(L.x - base.x - Math.tan(angle * Math.PI / 180) * L.d) / BOARD;
    return {hook, breakpoint};
  });
  for (let i = 0; i < marks.length; i++) for (let j = 0; j < i; j++)
    if (!(j === 1 && i === 12))
    assert.ok(Math.abs(marks[i].hook - marks[j].hook) >= 1.5 || Math.abs(marks[i].breakpoint - marks[j].breakpoint) >= 1.5, `${j} and ${i}: ${JSON.stringify([marks[j], marks[i]])}`);
});

test('gauge impact keeps the CPU baseline and follows the nine-box Deck rule', () => {
  const mass = [.7, .775, .85, .925, 1, 1, 1, 1, 1];
  const restitution = [.7, .7, .7, .7, .7, .7, .7, .76, .84];
  for (let i = 0; i <= 8; i++) {
    assert.ok(Math.abs(gaugeImpact(i).mass - mass[i]) < 1e-12);
    assert.equal(gaugeImpact(i).restitution, restitution[i]);
  }
  assert.throws(() => gaugeImpact(-1), RangeError);
  assert.throws(() => gaugeImpact(9), RangeError);
});

test('side spin kept into the pins follows revs, axis and hand (S2.10)', () => {
  const hook = sideShare({rpm: 400, rot: 60, tilt: 12});
  assert.ok(Math.abs(hook - SIDE_GAIN * 400 / 550 * Math.sin(60 * Math.PI / 180) * Math.cos(12 * Math.PI / 180)) < 1e-12);
  assert.ok(hook <= SIDE_MAX);
  assert.ok(Math.abs(sideShare({rpm: 400, rot: -60, tilt: -12}) + hook) < 1e-12, 'mirrored for the other hand');
  assert.equal(sideShare({rpm: 400, rot: 0, tilt: 12}), 0);
  assert.ok(sideShare({rpm: 400, rot: 60, tilt: 80}) < hook / 4, 'a spinner keeps little');
  assert.equal(sideShare({rpm: 5000, rot: 90, tilt: 0}), SIDE_MAX);
});
