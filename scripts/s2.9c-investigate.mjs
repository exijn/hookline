// node scripts/s2.9c-investigate.mjs [n]
// S2.9c: why does the exact-box reward do nothing for max/chloe/tyler? 100 skilled-tier fresh-rack
// throws each, same methodology as scripts/player-sim.mjs (cpuThink level 1 zero-error line + normal
// execution noise), logging entry angle, pocket offset, box/box error and pins - compared with ryan.
import {ready, LaneBall, Deck, LANE, GAUGE_SWEET_BOX, BOARD, FT} from '../shared/physics.js';
import {newOil} from '../shared/oil.js';
import {PEOPLE, BALLS} from '../shared/data.js';
import {bestBag, par, cpuThink, gaugeAimPull, powerOf, GAUGE_BOXES} from '../shared/rules.js';
import {makeRng} from '../shared/rng.js';
import {freshRack} from '../shared/rules.js';

await ready;
const normal = rng => { let u = 0; while (!u) u = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng()); };
const SKILLED = {deg: .14, box: .25};
const N = +(process.argv[2] || 100);
const PATTERN = process.argv[3] || 'mainstreet';

function throwOnce(charIdx, bag, oil, rng) {
  const c = PEOPLE[charIdx], pins = freshRack();
  const gen = cpuThink({charIdx, bag, fresh: true, pins, oil, level: 1, rng: () => .5, aimError: 0});
  let r = gen.next(); while (!r.done) r = gen.next();
  const {board, ang, ballSlot} = r.value;
  const box = Math.min(GAUGE_BOXES - 1, Math.max(0, Math.round(GAUGE_SWEET_BOX + normal(rng) * SKILLED.box)));
  const execAng = ang + normal(rng) * SKILLED.deg + gaugeAimPull(charIdx, box);
  const {pow, rev} = powerOf(box);
  const ball = BALLS[bag[ballSlot]];
  const L = new LaneBall(par(c, {board, ang: execAng}, pow, rev), ball, oil);
  while (L.d < LANE - .3 && !L.gutter) L.step();
  if (L.gutter) return {board, box, boxErr: box - GAUGE_SWEET_BOX, ea: null, u: null, pins: 0, gutter: true, material: ball.hard ? 'hard' : ball.g === '우레탄' ? 'ure' : 'reactive', ballName: ball.n};
  const s = Math.sign(c.rot) * c.hand; // matches game.js's pk(p) exactly
  const x = L.x + L.vx / -L.vz * .2, u = x * s;
  const ea = Math.abs(Math.atan2(L.vx, -L.vz)) * 180 / Math.PI;
  const D = new Deck(pins, L, c.mass, box, charIdx);
  let n = 0; while (!D.step() && n++ < 2000);
  const down = 10 - D.standing().filter(Boolean).length;
  D.free();
  return {board, box, boxErr: box - GAUGE_SWEET_BOX, ea, u, pins: down, gutter: false, material: ball.hard ? 'hard' : ball.g === '우레탄' ? 'ure' : 'reactive', ballName: ball.n};
}

function summarize(id) {
  const charIdx = PEOPLE.findIndex(p => p.id === id), bag = bestBag(charIdx), oil = newOil(PATTERN), rng = makeRng(2000 + charIdx);
  const rows = [];
  for (let i = 0; i < N; i++) rows.push(throwOnce(charIdx, bag, oil, rng));
  const clean = rows.filter(r => !r.gutter);
  const avg = arr => arr.reduce((a, b) => a + b, 0) / (arr.length || 1);
  const sd = arr => { const m = avg(arr); return Math.sqrt(avg(arr.map(v => (v - m) ** 2))); };
  const onBox = clean.filter(r => r.boxErr === 0);
  const offBox = clean.filter(r => r.boxErr !== 0);
  console.log(`\n=== ${id} (bag ${bag.map(b => BALLS[b].n).join('/')}) ===`);
  console.log(`gutters: ${rows.length - clean.length}/${rows.length}`);
  console.log(`avg pins: ${avg(clean.map(r => r.pins)).toFixed(2)}  strikes: ${clean.filter(r => r.pins === 10).length}/${clean.length}`);
  console.log(`avg entry angle: ${avg(clean.map(r => r.ea)).toFixed(2)} deg  (on-box n=${onBox.length} avg ea=${avg(onBox.map(r => r.ea)).toFixed(2)}, off-box n=${offBox.length} avg ea=${avg(offBox.map(r => r.ea)).toFixed(2)})`);
  console.log(`avg pocket offset u: ${avg(clean.map(r => r.u)).toFixed(4)}  (on-box ${avg(onBox.map(r => r.u)).toFixed(4)} sd=${sd(onBox.map(r => r.u)).toFixed(4)}, off-box ${avg(offBox.map(r => r.u)).toFixed(4)})`);
  console.log(`on-box u range: [${Math.min(...onBox.map(r => r.u)).toFixed(4)}, ${Math.max(...onBox.map(r => r.u)).toFixed(4)}] (pocket band .028-.098)`);
  console.log(`on-box strike rate: ${onBox.length ? (onBox.filter(r => r.pins === 10).length / onBox.length * 100).toFixed(1) : 'n/a'}%  off-box strike rate: ${offBox.length ? (offBox.filter(r => r.pins === 10).length / offBox.length * 100).toFixed(1) : 'n/a'}%`);
  console.log(`board spread: min=${Math.min(...clean.map(r => r.board))} max=${Math.max(...clean.map(r => r.board))}`);
  return {id, charIdx, rows, clean};
}

for (const id of ['ryan', 'chloe', 'max', 'tyler']) summarize(id);
