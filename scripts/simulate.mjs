// node scripts/simulate.mjs [games]
// Headless CPU-vs-lane simulation used to tune CPU_AIM_ERROR_DEG/CPU_SPARE_BREADTH in shared/rules.js
// against the target average 10-frame scores in handoff/KICKOFF.md:
//   easy 110-130, normal 150-170, hard 190-215 (30+ simulated games per level).
import {ready, LaneBall, Deck, LANE} from '../shared/physics.js';
import {newOil, wear, PATTERNS} from '../shared/oil.js';
import {PEOPLE, BALLS, LEVEL} from '../shared/data.js';
import {bestBag, par, cpuThink, frameAdvance, freshRack, total, CPU_AIM_ERROR_DEG} from '../shared/rules.js';
import {makeRng} from '../shared/rng.js';

await ready;

function playGame(charIdx, level, rng, pattern, N = 10) {
  const char = PEOPLE[charIdx];
  const bag = bestBag(charIdx);
  let oil = newOil(pattern);
  let rolls = [];
  let fresh = true;
  let pins = freshRack();
  for (;;) {
    const gen = cpuThink({charIdx, bag, fresh, pins, oil, level, rng});
    let r = gen.next();
    while (!r.done) r = gen.next();
    const aim = r.value;
    const ball = BALLS[bag[aim.ballSlot]];
    const o = par(char, aim, .5, 0);
    const L = new LaneBall(o, ball, oil);
    while (L.d < LANE - .3 && !L.gutter) L.step();
    let standing;
    if (!L.gutter) {
      const D = new Deck(pins, L, char.mass, 4);
      let n = 0;
      while (!D.step() && n++ < 2000);
      standing = D.standing();
      D.free();
    } else {
      standing = pins;
    }
    wear(oil, L.path);
    const before = pins.filter(Boolean).length;
    const left = standing.filter(Boolean).length;
    const down = before - left;
    const adv = frameAdvance(rolls, down, left, fresh, N);
    rolls = adv.rolls;
    pins = adv.nr ? freshRack() : standing;
    fresh = adv.nr;
    if (adv.done) break;
  }
  return total(rolls, N);
}

const GAMES = +(process.argv[2] || 30);
const CHARS = process.argv[3] === 'all' ? PEOPLE.map((_, i) => i) : [PEOPLE.findIndex(c => c.id === (process.argv[3] || 'james'))];
const PATTERN = process.argv[4] || 'mainstreet';
const LEVELS = process.argv[5] == null ? [0, 1, 2] : [Number(process.argv[5])];
if (process.env.CPU_ERR != null) for (const level of LEVELS) CPU_AIM_ERROR_DEG[level] = Number(process.env.CPU_ERR);
if (CHARS.some(i => i < 0) || !PATTERNS.some(p => p.key === PATTERN) || LEVELS.some(level => ![0, 1, 2].includes(level))) throw Error('usage: node scripts/simulate.mjs [games] [bowler|all] [pattern] [level]');
const t0 = Date.now();
for (const CHAR of CHARS) for (const level of LEVELS) {
  const rng = makeRng(1000 + level);
  const scores = [];
  for (let g = 0; g < GAMES; g++) scores.push(playGame(CHAR, level, rng, PATTERN));
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  const min = Math.min(...scores), max = Math.max(...scores);
  console.log(`${PATTERN},${PEOPLE[CHAR].id},${LEVEL[level + 1]} (level ${level}): avg=${avg.toFixed(1)} min=${min} max=${max} over ${GAMES} games`);
}
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
