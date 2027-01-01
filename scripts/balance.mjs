// Deterministic ten-pattern balance audit. Usage: node scripts/balance.mjs [streak|core|coverage|all] [pattern]
import {ready, LaneBall, Deck, LANE, SPOTS, solve} from '../shared/physics.js';
import {newOil, wear, PATTERNS} from '../shared/oil.js';
import {PEOPLE, BALLS} from '../shared/data.js';
import {bestBag, keyPin, lineFor, par, powerOf, spareAim, frameAdvance, freshRack, total} from '../shared/rules.js';

await ready;
const mode = process.argv[2] || 'all';
const patterns = PATTERNS.filter(p => !process.argv[3] || p.key === process.argv[3]);
const wearK = Number(process.env.WEAR_K || .005);
if (!['streak', 'core', 'coverage', 'all'].includes(mode) || !patterns.length) throw Error('usage: node scripts/balance.mjs [streak|core|coverage|all] [pattern]');
const run = (ci, bi, oil, aim, box = 4, pins = SPOTS) => {
  const c = PEOPLE[ci], {pow, rev} = powerOf(box);
  const L = new LaneBall(par(c, aim, pow, rev), BALLS[bi], oil);
  while (L.d < LANE - .3 && !L.gutter) L.step();
  let standing = pins;
  if (!L.gutter) {
    const D = new Deck(pins, L, c.mass, box, ci);
    let n = 0; while (!D.step() && n++ < 2000);
    standing = D.standing(); D.free();
  }
  return {down: pins.filter(Boolean).length - standing.filter(Boolean).length, standing, path: L.path, gutter: !!L.gutter};
};
function findStrike(ci, bi, oil, box = 4, around = lineFor(ci, bi)[0], narrow = false) {
  const c = PEOPLE[ci], {pow, rev} = powerOf(box), boards = [...new Set(narrow ? [around] : [around, around - 6, around + 6, 20, 14, 26, 32])].filter(b => b >= 6 && b <= 34);
  for (const board of boards) for (const x of [.065, .04, .09]) {
    const base = par(c, {board, ang: 0}, pow, rev);
    const ang = solve(base, BALLS[bi], oil, c.hand * x, 0) * c.hand;
    if (Math.abs(ang) > 8) continue;
    const aim = {board, ang};
    if (run(ci, bi, oil, aim, box).down === 10) return aim;
  }
  return null;
}
function repeat(ci, bi, pattern, aim) {
  const oil = newOil(pattern); let firstMiss = 13;
  for (let n = 1; n <= 12; n++) {
    const shot = run(ci, bi, oil, aim);
    if (process.env.VERBOSE) console.log(`    repeat ${n}: pins=${shot.down} end-x=${shot.path.at(-1)?.[0].toFixed(4)}`);
    wear(oil, shot.path, wearK);
    if (shot.down < 10) { firstMiss = n; break; }
  }
  return firstMiss;
}
function fixedGame(ci, bag, pattern, aim, firstSlot) {
  const oil = newOil(pattern); let rolls = [], fresh = true, pins = freshRack();
  for (let i = 0; i < 30; i++) {
    const slot = fresh ? firstSlot : 1 - firstSlot;
    const a = fresh ? aim : spareAim(PEOPLE[ci], BALLS[bag[slot]], keyPin(pins)[0], oil);
    const shot = run(ci, bag[slot], oil, a, 4, pins);
    if (process.env.VERBOSE) console.log(`    throw ${i + 1} ${fresh ? 'fresh' : 'spare'}: ${shot.down}`);
    wear(oil, shot.path, wearK);
    const left = shot.standing.filter(Boolean).length;
    const next = frameAdvance(rolls, shot.down, left, fresh);
    rolls = next.rolls; pins = next.nr ? freshRack() : shot.standing; fresh = next.nr;
    if (next.done) return total(rolls);
  }
  throw Error('fixed game did not finish');
}
function reaim(ci, bag, pattern, initialBoard, preferredSlot = 0) {
  const oil = newOil(pattern); let made = 0, last = initialBoard;
  for (let n = 0; n < 12; n++) {
    const first = findStrike(ci, bag[preferredSlot], oil, 4, last, true) || findStrike(ci, bag[preferredSlot], oil);
    const aim = first || findStrike(ci, bag[1 - preferredSlot], oil, 4, last, true) || findStrike(ci, bag[1 - preferredSlot], oil);
    if (!aim) break;
    const slot = first ? preferredSlot : 1 - preferredSlot;
    const shot = run(ci, bag[slot], oil, aim);
    if (shot.down !== 10) break;
    made++; last = aim.board; wear(oil, shot.path, wearK);
  }
  return made;
}
const scores = Array.from({length: PEOPLE.length}, () => []);
for (const p of patterns) {
  if (mode !== 'coverage') {
    let missSum = 0, found = 0, reaimMin = 12;
    for (let ci = 0; ci < PEOPLE.length; ci++) {
      if (process.env.BOWLER && PEOPLE[ci].id !== process.env.BOWLER) { scores[ci].push(0); continue; }
      const bag = bestBag(ci);
      if (process.env.BALL_FIRST) bag[0] = Number(process.env.BALL_FIRST);
      const first = findStrike(ci, bag[0], newOil(p.key));
      const aim = first || findStrike(ci, bag[1], newOil(p.key));
      const firstSlot = first ? 0 : 1;
      if (!aim) { scores[ci].push(0); reaimMin = 0; continue; }
      if (process.env.VERBOSE) console.log(`  ${PEOPLE[ci].id}: ball=${bag[firstSlot]} aim=${aim.board}/${aim.ang.toFixed(3)}`);
      found++; const miss = repeat(ci, bag[firstSlot], p.key, aim); missSum += miss;
      if (mode === 'streak') { console.log(`  ${PEOPLE[ci].id}: first-miss=${miss}`); continue; }
      scores[ci].push(fixedGame(ci, bag, p.key, aim, firstSlot));
      const reaimCount = reaim(ci, bag, p.key, aim.board, firstSlot);
      reaimMin = Math.min(reaimMin, reaimCount);
      console.log(`  ${PEOPLE[ci].id}: first-miss=${miss} fixed=${scores[ci].at(-1)} reaim=${reaimCount}/12`);
    }
    if (mode === 'streak') console.log(`${p.key}: good=${found}/10 first-miss=${found ? (missSum / found).toFixed(2) : 'none'}`);
    else console.log(`${p.key}: good=${found}/10 first-miss=${found ? (missSum / found).toFixed(2) : 'none'} fixed-scores=${scores.map(s => s.at(-1)).join('/')} reaim-min=${reaimMin}/12`);
  }
  if (mode !== 'core' && mode !== 'streak') {
    let pass = 0; const misses = [];
    for (let ci = 0; ci < PEOPLE.length; ci++) for (let bi = 0; bi < BALLS.length; bi++) {
      if (process.env.BOWLER ? PEOPLE[ci].id !== process.env.BOWLER : ci !== 1) continue;
      if (process.env.BALL && bi !== Number(process.env.BALL)) continue;
      const boxes = [];
      for (const box of [4, 5, 6, 7, 8, 3, 2, 1, 0]) {
        if (boxes.length >= 3) break;
        if (findStrike(ci, bi, newOil(p.key), box)) boxes.push(box);
      }
      if (boxes.length >= 3) pass++; else misses.push(`${PEOPLE[ci].id}:${bi}=${boxes.join(',')}`);
      console.log(`  ${PEOPLE[ci].id}:${bi} boxes=${boxes.join(',') || 'none'}`);
    }
    const count = (process.env.BALL ? 1 : BALLS.length);
    console.log(`${p.key}: 3-box strike coverage=${pass}/${count}${misses.length ? `; misses ${misses.join(' ')}` : ''}`);
  }
}
if (mode !== 'coverage' && mode !== 'streak' && patterns.length === PATTERNS.length) {
  const avgs = scores.map(s => s.reduce((a, b) => a + b, 0) / s.length);
  console.log(`fixed-aim ten-pattern averages: ${PEOPLE.map((c, i) => `${c.id}=${avgs[i].toFixed(1)}`).join(' ')}; range=${(Math.max(...avgs) - Math.min(...avgs)).toFixed(1)}`);
}
