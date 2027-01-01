// node tests/golden.mjs check
// Keep the original twelve-ball throws in their original order; append new-ball throws after them.
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const {PEOPLE, BALLS, LINES} = await import('../shared/data.js');
const {ready, LaneBall, Deck, score, LANE, BOARD, SPOTS} = await import('../shared/physics.js');
const {newOil, PATTERNS} = await import('../shared/oil.js');
await ready;

const out = [];
for (const [first, last] of [[0, 12], [12, BALLS.length]]) PEOPLE.forEach((c, ci) => BALLS.slice(first, last).forEach((B, offset) => {
  const bi = first + offset;
  const [bd, a] = LINES[ci][bi];
  const pattern = PATTERNS[(ci * (bi < 12 ? 12 : BALLS.length) + bi) % PATTERNS.length].key;
  const L = new LaneBall({x: c.hand * (20 - bd) * BOARD, v: c.v / 3.6, rpm: c.rpm, rot: c.rot * c.hand, tilt: c.tilt * c.hand, ang: a * c.hand, lb: c.lb}, B, newOil(pattern));
  while (L.d < LANE - .3 && !L.gutter) L.step();
  const r = {who: c.id, ball: B.n, pattern, x: +L.x.toFixed(6), vx: +L.vx.toFixed(6), vz: +L.vz.toFixed(6), t: +L.t.toFixed(4)};
  const D = new Deck(SPOTS, L, c.mass, 4, ci);
  let n = 0;
  while (!D.step() && n++ < 2000);
  r.pins = 10 - D.standing().filter(Boolean).length;
  D.free();
  out.push(r);
}));

const scores = [[Array(12).fill(10), 300], [Array(21).fill(5), 150], [Array(10).fill([9, 0]).flat(), 90], [Array(20).fill(0), 0]].map(([r, s]) => [score(r)[9].s, s]);

// The handoff file stays as history. `node tests/golden.mjs save` writes a new baseline: only together
// with a physics change the owner asked for.
const f = path.join(here, 'golden.json');
if (process.argv[2] === 'save') { fs.writeFileSync(f, JSON.stringify(out, null, 0).replaceAll('},{', '},\n{') + '\n'); console.log('saved ' + out.length); process.exit(0); }
const G = JSON.parse(fs.readFileSync(f));
if (G.length !== out.length) { console.log(`FAILED: expected ${out.length} throws, found ${G.length}`); process.exit(1); }
let bad = 0;
out.forEach((r, i) => {
  const g = G[i];
  if (r.pattern !== g.pattern || ['x', 'vx', 'vz'].some(k => Math.abs(r[k] - g[k]) > 1e-5) || r.pins !== g.pins) {
    bad++;
    console.log('DIFF', JSON.stringify(g), '->', JSON.stringify(r));
  }
});
for (const [a, b] of scores) if (a !== b) {
  bad++;
  console.log('SCORE', a, 'expected', b);
}
console.log(bad ? `FAILED: ${bad}` : `OK: ${out.length} throws and ${scores.length} score cards match`);
process.exit(bad ? 1 : 0);
