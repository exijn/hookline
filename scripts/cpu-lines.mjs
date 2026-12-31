// Find a fresh-rack strike line for each CPU bowler's two-ball bag on one pattern.
// Run one process per pattern; output a JSON row for later assembly into shared/cpu-lines.js.
import fs from 'node:fs';
import {ready, LaneBall, Deck, LANE, SPOTS, solve} from '../shared/physics.js';
import {newOil, PATTERNS} from '../shared/oil.js';
import {PEOPLE, BALLS} from '../shared/data.js';
import {bestBag, lineFor, par} from '../shared/rules.js';

await ready;
const key = process.argv[2];
if (key === 'assemble') {
  const entries = PATTERNS.map(p => `${JSON.stringify(p.key)}:${fs.readFileSync(`.harness/cpu-lines/${p.key}.json`, 'utf8')}`);
  const allEntries = PATTERNS.map(p => `${JSON.stringify(p.key)}:${fs.readFileSync(`.harness/cpu-all/${p.key}.json`, 'utf8')}`);
  fs.writeFileSync('shared/cpu-lines.js', `// Fresh-rack CPU lines found with scripts/cpu-lines.mjs on each oil pattern.\n// Each bag row: [bag slot, stance board, angle in degrees, target x in metres].\nexport const CPU_LINES = {${entries.join(',\n')}};\n// Every bowler/ball/pattern line: [board, angle, target x], or null if no fresh strike was found.\nexport const CPU_BALL_LINES = {${allEntries.join(',\n')}};\n`);
  console.log(`assembled ${entries.length} patterns`);
  process.exit(0);
}
if (!PATTERNS.some(p => p.key === key)) throw Error('usage: node scripts/cpu-lines.mjs <pattern>');
const allBalls = process.argv[3] === 'all-balls';
const oil = newOil(key);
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
  const c = PEOPLE[ci], around = lineFor(ci, bi)[0];
  const boards = [...new Set([around, around - 6, around + 6, 20, 14, 26, 32])].filter(b => b >= 6 && b <= 34);
  for (const board of boards) for (const x of [.065, .04, .09]) {
    const ang = solve(par(c, {board, ang: 0}), BALLS[bi], oil, c.hand * x, 0) * c.hand;
    if (Math.abs(ang) > 8) continue;
    const aim = {board, ang};
    if (strike(ci, bi, aim)) return [board, +ang.toFixed(12), c.hand * x];
  }
  return null;
}
const rows = [];
if (allBalls) {
  for (let ci = 0; ci < PEOPLE.length; ci++) {
    const lines = BALLS.map((_, bi) => find(ci, bi));
    rows.push(lines);
    console.log(`${key},${PEOPLE[ci].id},${lines.filter(Boolean).length}/${BALLS.length}`);
  }
  fs.mkdirSync('.harness/cpu-all', {recursive: true});
  fs.writeFileSync(`.harness/cpu-all/${key}.json`, JSON.stringify(rows));
  process.exit(0);
}
for (let ci = 0; ci < PEOPLE.length; ci++) {
  const bag = bestBag(ci);
  const first = find(ci, bag[0]);
  const second = first ? null : find(ci, bag[1]);
  rows.push(first ? [0, ...first] : second ? [1, ...second] : null);
  console.log(`${key},${PEOPLE[ci].id},${JSON.stringify(rows.at(-1))}`);
}
fs.mkdirSync('.harness/cpu-lines', {recursive: true});
fs.writeFileSync(`.harness/cpu-lines/${key}.json`, JSON.stringify(rows));
