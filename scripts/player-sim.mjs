// node scripts/player-sim.mjs [gamesPerPattern] [bowler|all] [skill|all]
// S2.9b item 6 (docs/plan/PHYSICS.md#sweet-box): tunes the gauge-box groups with a PLAYER model, not
// the CPU table. The first ball (and every spare ball) starts from cpuThink's zero-error best line
// (level 1, aimError 0 - the stored/solved line re-read against the current worn oil, not a CPU
// read-error guess; level 2's exhaustive per-throw board search is the CPU's own "hard" read and is
// far too slow to run per throw of a player-model game), then a seeded normal execution error is
// added: a degrees error on the aim and a boxes error on the gauge release, centered on the sweet box
// (4). gaugeAimPull() then converts whatever box was actually released into the same degrees-of-pull
// the real game applies. At least 200 ten-frame games per bowler per skill, spread over all ten oil
// patterns, to land on docs/plan/PHYSICS.md's steady/middle/expert targets.
import {ready, LaneBall, Deck, LANE, GAUGE_SWEET_BOX} from '../shared/physics.js';
import {newOil, wear, PATTERNS} from '../shared/oil.js';
import {PEOPLE, BALLS} from '../shared/data.js';
import {bestBag, par, cpuThink, gaugeAimPull, powerOf, frameAdvance, freshRack, total, GAUGE_BOXES} from '../shared/rules.js';
import {makeRng} from '../shared/rng.js';
import {pathToFileURL} from 'url';

await ready;

export const SKILLS = {
  beginner: {deg: 1.05, box: 1.2},
  average: {deg: .55, box: .7},
  skilled: {deg: .14, box: .25}
};

// Box-Muller: the deg/box figures in SKILLS are standard deviations of a NORMAL error, not
// rngSigned()'s triangular one (std .41, far tighter) - rngSigned stays as-is, the CPU still uses it.
const normal = rng => { let u = 0; while (!u) u = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng()); };

function playerAim(charIdx, bag, fresh, pins, oil, rng, skill) {
  const gen = cpuThink({charIdx, bag, fresh, pins, oil, level: 1, rng: () => .5, aimError: 0});
  let r = gen.next();
  while (!r.done) r = gen.next();
  const {board, ang, ballSlot} = r.value;
  const box = Math.min(GAUGE_BOXES - 1, Math.max(0, Math.round(GAUGE_SWEET_BOX + normal(rng) * skill.box)));
  const execAng = ang + normal(rng) * skill.deg + gaugeAimPull(charIdx, box);
  return {board, ang: execAng, ballSlot, box};
}

export function playGame(charIdx, skill, rng, pattern, N = 10) {
  const c = PEOPLE[charIdx], bag = bestBag(charIdx);
  const oil = newOil(pattern);
  let rolls = [], fresh = true, pins = freshRack();
  for (;;) {
    const aim = playerAim(charIdx, bag, fresh, pins, oil, rng, skill);
    const {pow, rev} = powerOf(aim.box);
    const ball = BALLS[bag[aim.ballSlot]];
    const L = new LaneBall(par(c, aim, pow, rev), ball, oil);
    while (L.d < LANE - .3 && !L.gutter) L.step();
    let standing;
    if (!L.gutter) {
      const D = new Deck(pins, L, c.mass, aim.box, charIdx);
      let n = 0;
      while (!D.step() && n++ < 2000);
      standing = D.standing();
      D.free();
    } else standing = pins;
    wear(oil, L.path);
    const before = pins.filter(Boolean).length, left = standing.filter(Boolean).length, down = before - left;
    const adv = frameAdvance(rolls, down, left, fresh, N);
    rolls = adv.rolls;
    pins = adv.nr ? freshRack() : standing;
    fresh = adv.nr;
    if (adv.done) break;
  }
  return total(rolls, N);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const GAMES = +(process.argv[2] || 20);
  const CHARS = !process.argv[3] || process.argv[3] === 'all' ? PEOPLE.map((_, i) => i) : process.argv[3].split(',').map(id => PEOPLE.findIndex(c => c.id === id));
  const SKILL_KEYS = !process.argv[4] || process.argv[4] === 'all' ? Object.keys(SKILLS) : process.argv[4].split(',');
  // PATTERNS_SLICE lets a long run be split into several process-friendly chunks ("0-4", "5-9") that
  // each cover a disjoint set of oil patterns - still "over all ten oil patterns" once every slice has
  // run, with no seed collision between slices (the per-pattern seed already varies by pattern index).
  const [sliceLo, sliceHi] = (process.env.PATTERNS_SLICE || `0-${PATTERNS.length - 1}`).split('-').map(Number);
  if (CHARS.some(i => i < 0) || SKILL_KEYS.some(k => !SKILLS[k])) throw Error('usage: node scripts/player-sim.mjs [gamesPerPattern] [bowler|all] [beginner|average|skilled|all]');
  const t0 = Date.now();
  for (const ci of CHARS) {
    for (const sk of SKILL_KEYS) {
      const skill = SKILLS[sk];
      const scores = [];
      PATTERNS.forEach((p, pi) => {
        if (pi < sliceLo || pi > sliceHi) return;
        const rng = makeRng(1000 + ci * 37 + pi * 7 + sk.length);
        for (let g = 0; g < GAMES; g++) scores.push(playGame(ci, skill, rng, p.key));
      });
      const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
      const min = Math.min(...scores), max = Math.max(...scores);
      console.log(`${PEOPLE[ci].id},${sk}: avg=${avg.toFixed(1)} min=${min} max=${max} n=${scores.length}`);
    }
  }
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
