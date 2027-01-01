// node scripts/lines-fit.mjs
// PPL.1: fresh-lane baseline aim (shared/data.js LINES, board/angle/x/quality) for the 5 new
// bowlers x all 17 balls. Same fresh-rack strike search cpu-lines.mjs uses (mainstreet oil,
// verified by an actual Deck simulation, not just solve()), plus a noisy skilled-tier sweep for
// the quality score - same technique and noise model as scripts/s2.9c-ballsweep.mjs, which is how
// LINES's 4th number is actually consumed (bestBag sorts balls by it).
import {ready, LaneBall, Deck, LANE, SPOTS, solve, GAUGE_SWEET_BOX} from '../shared/physics.js';
import {newOil} from '../shared/oil.js';
import {PEOPLE, BALLS} from '../shared/data.js';
import {par, gaugeAimPull, powerOf, GAUGE_BOXES, freshRack} from '../shared/rules.js';
import {makeRng} from '../shared/rng.js';

await ready;
const oil = newOil('mainstreet');

function strike(ci, bi, aim) {
  const c = PEOPLE[ci], L = new LaneBall(par(c, aim), BALLS[bi], oil);
  while (L.d < LANE - .3 && !L.gutter) L.step();
  if (L.gutter) return false;
  const D = new Deck(SPOTS, L, c.mass, 4, ci);
  let n = 0; while (!D.step() && n++ < 2000);
  const yes = D.standing().filter(Boolean).length === 0;
  D.free();
  return yes;
}
function find(ci, bi) {
  const c = PEOPLE[ci];
  const boards = [20, 14, 26, 12, 32, 17, 23, 29, 10, 34];
  for (const board of boards) for (const x of [.065, .04, .09, -.04, -.065]) {
    const ang = solve(par(c, {board, ang: 0}), BALLS[bi], oil, c.hand * x, 0) * c.hand;
    if (Math.abs(ang) > 8) continue;
    if (strike(ci, bi, {board, ang})) return [board, +ang.toFixed(6), +(c.hand * x).toFixed(6)];
  }
  return null;
}
const normal = rng => { let u = 0; while (!u) u = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng()); };
const SKILLED = {deg: .14, box: .25};
function quality(ci, bi, board, a0, x) {
  const c = PEOPLE[ci], rng = makeRng(9000 + ci * 17 + bi);
  let sum = 0, n = 60;
  for (let i = 0; i < n; i++) {
    const ang0 = solve(par(c, {board, ang: 0}), BALLS[bi], oil, x, a0 * c.hand) * c.hand;
    const box = Math.min(GAUGE_BOXES - 1, Math.max(0, Math.round(GAUGE_SWEET_BOX + normal(rng) * SKILLED.box)));
    const execAng = ang0 + normal(rng) * SKILLED.deg + gaugeAimPull(ci, box);
    const {pow, rev} = powerOf(box);
    const L = new LaneBall(par(c, {board, ang: execAng}, pow, rev), BALLS[bi], oil);
    while (L.d < LANE - .3 && !L.gutter) L.step();
    if (L.gutter) continue;
    const D = new Deck(freshRack(), L, c.mass, box, ci);
    let k = 0; while (!D.step() && k++ < 2000);
    sum += 10 - D.standing().filter(Boolean).length;
    D.free();
  }
  return +(sum / n * 10).toFixed(2);
}

const rows = [];
for (let ci = 10; ci < PEOPLE.length; ci++) {
  const lineRow = [];
  for (let bi = 0; bi < BALLS.length; bi++) {
    const f = find(ci, bi);
    if (!f) { lineRow.push([20, 0, 0, 0]); console.log(PEOPLE[ci].id, BALLS[bi].n, 'NO STRIKE FOUND - fallback [20,0,0,0]'); continue; }
    const [board, ang, x] = f;
    const q = quality(ci, bi, board, ang, x);
    lineRow.push([board, ang, x, q]);
    console.log(PEOPLE[ci].id, BALLS[bi].n, board, ang.toFixed(3), x, q);
  }
  rows.push(lineRow);
}
console.log('===ROWS-JSON===');
console.log(JSON.stringify(rows));
