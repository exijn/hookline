// node scripts/aim-baseline.mjs [games]
// Confirms a player who never adjusts the aim (always throws at the neutral board 20 / ang 0 aim
// spot, same ball every time, never touching Q/arrows - "just presses Space") scores below the easy
// CPU. Uses the same character (james) and game length (10 frames) as scripts/simulate.mjs's easy-CPU
// number, so the two are directly comparable.
import {ready, LaneBall, Deck, LANE} from '../shared/physics.js';
import {newOil, wear} from '../shared/oil.js';
import {PEOPLE, BALLS} from '../shared/data.js';
import {bestBag, par, frameAdvance, freshRack, total} from '../shared/rules.js';

await ready;

const NEUTRAL = {board: 20, ang: 0};

function playNeutralGame(charIdx, N = 10) {
  const char = PEOPLE[charIdx];
  const bag = bestBag(charIdx); // same ball the whole game - a no-adjustment player never presses Q either
  let oil = newOil('mainstreet');
  let rolls = [];
  let fresh = true;
  let pins = freshRack();
  for (;;) {
    const ball = BALLS[bag[0]];
    const o = par(char, NEUTRAL, .5, 0); // speed step 2/4 (default), revs 0 - also never touched
    const L = new LaneBall(o, ball, oil);
    while (L.d < LANE - .3 && !L.gutter) L.step();
    let standing;
    if (!L.gutter) {
      const D = new Deck(pins, L, char.mass, 4, charIdx);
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
const CHAR = PEOPLE.findIndex(c => c.id === 'james');
const EASY_CPU_AVG = 128.4; // scripts/simulate.mjs, 30 games, same character

const scores = [];
for (let g = 0; g < GAMES; g++) scores.push(playNeutralGame(CHAR));
const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
const min = Math.min(...scores), max = Math.max(...scores);
console.log(`never-adjust player (board 20, ang 0, same ball, every throw): avg=${avg.toFixed(1)} min=${min} max=${max} over ${GAMES} games`);
console.log(`easy CPU average (reference, scripts/simulate.mjs): ${EASY_CPU_AVG}`);
console.log(avg < EASY_CPU_AVG ? `PASS: never-adjust average (${avg.toFixed(1)}) is below easy CPU (${EASY_CPU_AVG})` : `FAIL: never-adjust average (${avg.toFixed(1)}) is NOT below easy CPU (${EASY_CPU_AVG})`);
process.exit(avg < EASY_CPU_AVG ? 0 : 1);
