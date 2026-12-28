// node scripts/oil-simulate.mjs
// Phase 5 required checks:
// 1) repeating the exact same aim on a fresh pattern fails (drops below a strike) within 3-6 throws
// 2) (see scripts/oil-lines.mjs output) every pattern has a strike line for every character with
//    at least 3 different balls - already run and saved to scripts/out/oil-lines-<pattern>.json
// Writes scripts/out/oil-repeat-<pattern>.json (per-throw pin counts) for the chart renderer.
import fs from 'fs';
import path from 'path';
import {ready, Deck, LANE, BOARD, SPOTS} from '../shared/physics.js';
import {PEOPLE, BALLS} from '../shared/data.js';
import {PATTERNS, PATTERN_ORDER, gridFor, OiledLaneBall, wearOil} from '../shared/oil.js';

await ready;
function parOil(c, bd, a) { return {x: c.hand * (20 - bd) * BOARD, v: c.v / 3.6, rpm: c.rpm, rot: c.rot * c.hand, tilt: c.tilt * c.hand, ang: a * c.hand}; }

const CHAR = 1, BALL = 7; // james / synapse, same reference pair as PLAN.ko.md's oil validation
const REPEATS = 20;
const refLines = JSON.parse(fs.readFileSync(path.resolve('scripts/out/oil-refline.json')));
const results = {};
for (const key of PATTERN_ORDER) {
  const line = refLines[key];
  if (!line) { console.log(`${key}: no line on file for the reference char/ball, skipping`); continue; }
  const c = PEOPLE[CHAR], B = BALLS[BALL];
  const oil = gridFor(key);
  const pins = [];
  let firstMiss = null;
  for (let i = 0; i < REPEATS; i++) {
    const o = parOil(c, line.board, line.ang);
    const L = new OiledLaneBall(o, B, oil);
    while (L.d < LANE - .3 && !L.gutter) L.step();
    let down = 0;
    if (!L.gutter) {
      const D = new Deck(SPOTS, L, c.mass);
      let n = 0; while (!D.step() && n++ < 2000);
      down = 10 - D.standing().filter(Boolean).length;
      D.free();
    }
    pins.push(down);
    if (firstMiss == null && down < 10) firstMiss = i + 1;
    wearOil(oil, L.path);
  }
  results[key] = {label: PATTERNS[key].label, pins, firstMiss};
  console.log(`${PATTERNS[key].label}: ${pins.join(',')}  (first miss at throw ${firstMiss ?? '>' + REPEATS})`);
}
fs.mkdirSync(path.resolve('scripts/out'), {recursive: true});
fs.writeFileSync(path.resolve('scripts/out/oil-repeat.json'), JSON.stringify(results, null, 2));

const inRange = Object.values(results).filter(r => r.firstMiss != null && r.firstMiss >= 3 && r.firstMiss <= 6).length;
console.log(`\n${inRange}/${Object.keys(results).length} patterns first miss within 3-6 throws (target: all)`);
