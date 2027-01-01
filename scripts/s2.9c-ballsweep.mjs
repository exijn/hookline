// node scripts/s2.9c-ballsweep.mjs <bowlerId>
// S2.9c: for one bowler, test every non-hard ball's own static line (shared/data.js LINES), with the
// same solve()-refinement cpuThink uses at level 1, to see which ball gives a gutter-safe, well-
// centered pocket offset under skilled-tier execution noise - independent of the current bag choice.
import {ready, LaneBall, Deck, LANE, GAUGE_SWEET_BOX} from '../shared/physics.js';
import {newOil} from '../shared/oil.js';
import {PEOPLE, BALLS} from '../shared/data.js';
import {par, gaugeAimPull, powerOf, GAUGE_BOXES, lineFor, freshRack} from '../shared/rules.js';
import {solve} from '../shared/physics.js';
import {makeRng} from '../shared/rng.js';

await ready;
const normal = rng => { let u = 0; while (!u) u = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng()); };
const SKILLED = {deg: .14, box: .25};
const N = +(process.argv[3] || 60);
const id = process.argv[2];
const charIdx = PEOPLE.findIndex(p => p.id === id), c = PEOPLE[charIdx];
const oil = newOil('mainstreet');

function throwOnce(ballIdx, rng) {
  const [board, a0] = lineFor(charIdx, ballIdx), x = lineFor(charIdx, ballIdx)[2];
  const ang0 = solve(par(c, {board, ang: 0}), BALLS[ballIdx], oil, x, a0 * c.hand) * c.hand;
  const box = Math.min(GAUGE_BOXES - 1, Math.max(0, Math.round(GAUGE_SWEET_BOX + normal(rng) * SKILLED.box)));
  const execAng = ang0 + normal(rng) * SKILLED.deg + gaugeAimPull(charIdx, box);
  const {pow, rev} = powerOf(box);
  const L = new LaneBall(par(c, {board, ang: execAng}, pow, rev), BALLS[ballIdx], oil);
  while (L.d < LANE - .3 && !L.gutter) L.step();
  if (L.gutter) return {gutter: true, pins: 0};
  const s = Math.sign(c.rot) * c.hand, xr = L.x + L.vx / -L.vz * .2, u = xr * s;
  const pins = freshRack();
  const D = new Deck(pins, L, c.mass, box, charIdx);
  let n = 0; while (!D.step() && n++ < 2000);
  const down = 10 - D.standing().filter(Boolean).length;
  D.free();
  return {gutter: false, u, pins: down};
}

const candidates = BALLS.map((b, i) => i).filter(i => !BALLS[i].hard);
for (const bi of candidates) {
  const rng = makeRng(3000 + charIdx * 17 + bi);
  const rows = []; for (let i = 0; i < N; i++) rows.push(throwOnce(bi, rng));
  const clean = rows.filter(r => !r.gutter);
  const avg = arr => arr.reduce((a, b) => a + b, 0) / (arr.length || 1);
  console.log(`${id} ball=${BALLS[bi].n}(${BALLS[bi].g||BALLS[bi].g}) gutter=${rows.length - clean.length}/${rows.length} avgU=${avg(clean.map(r=>r.u)).toFixed(4)} avgPins=${avg(clean.map(r=>r.pins)).toFixed(2)} strikes=${clean.filter(r=>r.pins===10).length}/${clean.length}`);
}
