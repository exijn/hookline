// node scripts/spares.mjs
// Proves every S5.4 spare-challenge stage (shared/spares.js) can be converted by every one of the
// ten players, with their own 2-ball bag, on a fresh mainstreet lane. One zero-error candidate line
// from shared/rules.js#cpuThink (level 2, rng fixed at .5 so rngSigned() adds 0), then re-simulated
// end to end with the same LaneBall/Deck physics the real game throws through - not just cpuThink's
// own internal best-n bookkeeping.
import {ready, LaneBall, Deck, LANE} from '../shared/physics.js';
import {newOil} from '../shared/oil.js';
import {PEOPLE, BALLS} from '../shared/data.js';
import {par, cpuThink, bestBag, CPU_POWER} from '../shared/rules.js';
import {SPARE_STAGES, SPARE_PATTERN, spareRack} from '../shared/spares.js';

await ready;
const RNG0 = () => .5; // rngSigned(RNG0) === 0: the candidate line itself, no CPU read-error

function throwAt(charIdx, bag, pins, oil, aim, ballSlot) {
  const c = PEOPLE[charIdx], o = par(c, aim);
  const L = new LaneBall(o, BALLS[bag[ballSlot]], oil);
  while (L.d < LANE - .3 && !L.gutter) L.step();
  if (L.gutter) return pins;
  const D = new Deck(pins, L, c.mass, CPU_POWER, charIdx);
  let n = 0; while (!D.step() && n++ < 2000);
  const standing = D.standing(); D.free();
  return standing;
}

const fails = [];
for (let ci = 0; ci < PEOPLE.length; ci++) {
  const bag = bestBag(ci);
  for (const stage of SPARE_STAGES) {
    const pins = spareRack(stage), oil = newOil(SPARE_PATTERN);
    const gen = cpuThink({charIdx: ci, bag, fresh: false, pins, oil, level: 2, rng: RNG0});
    let r = gen.next(); while (!r.done) r = gen.next();
    const {board, ang, ballSlot} = r.value;
    const standing = throwAt(ci, bag, pins.map(p => p && [...p]), oil, {board, ang}, ballSlot);
    const left = standing.filter(Boolean).length;
    if (left > 0) fails.push(`${PEOPLE[ci].n} / ${stage.label}: ${left}개 남음 (board ${board.toFixed(1)}, ang ${ang.toFixed(2)})`);
  }
}
if (fails.length) { console.error('FAIL\n' + fails.join('\n')); process.exit(1); }
console.log(`PASS: ${PEOPLE.length} players x ${SPARE_STAGES.length} stages all solvable with their own bag`);
