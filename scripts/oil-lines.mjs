// node scripts/oil-lines.mjs [pattern]
// Finds a strike-capable line (board, angle) for every character x ball on a Phase 5 oil pattern,
// the same brute-force approach handoff/tools/compute-aim-lines.mjs used for the base game's
// default LINES table, adapted to read a pattern's full-length oil grid via shared/oil.js.
// Writes scripts/out/oil-lines-<pattern>.json: {[charIdx]: [{ball, board, ang, x, strikes} | null, ...]}
import fs from 'fs';
import path from 'path';
import {ready, LaneBall, Deck, LANE, BOARD, SPOTS} from '../shared/physics.js';
import {PEOPLE, BALLS} from '../shared/data.js';
import {PATTERNS, PATTERN_ORDER, gridFor, OiledLaneBall, solveOil, entryOil} from '../shared/oil.js';

await ready;

function parOil(c, bd, a) { return {x: c.hand * (20 - bd) * BOARD, v: c.v / 3.6, rpm: c.rpm, rot: c.rot * c.hand, tilt: c.tilt * c.hand, ang: a * c.hand}; }
function deckResult(o, B, oil, mass) {
  const L = new OiledLaneBall(o, B, oil);
  while (L.d < LANE - .3) { L.step(); if (L.gutter) return 0; }
  const D = new Deck(SPOTS, L, mass);
  for (let i = 0; i < 540 && !D.step(); i++) if (i % 60 === 59 && !D.standing().filter(Boolean).length) break;
  const n = 10 - D.standing().filter(Boolean).length;
  D.free();
  return n;
}

function findLine(c, B, oil) {
  const s = c.rot < 0 ? -1 : 1, sg = c.hand;
  const cand = [];
  for (let bd = (B.hard ? 18 : 12); bd <= 36; bd += (B.hard ? 5 : 4)) {
    const mb = s < 0 ? 40 - bd : bd;
    for (const e of [.04, .065, .09]) {
      const tx = sg * s * e, o = parOil(c, mb, 0);
      const a = solveOil(o, B, oil, tx, 0);
      const an = Math.round(a * sg * 10) / 10;
      if (an > 6.9 || an < -6) continue;
      const o2 = parOil(c, mb, an);
      const x = entryOil(o2, B, oil);
      if (Math.abs(x - tx) > .04) continue;
      cand.push([mb, an, x]);
    }
  }
  let best = null;
  for (const [mb, an, x] of cand) {
    const r0 = deckResult(parOil(c, mb, an), B, oil, c.mass);
    let q = r0 * 2 - Math.abs(mb - 22) * .03;
    if (!best || q > best.q) best = {q, board: mb, ang: an, x: +x.toFixed(4), strikes: r0 === 10};
  }
  return best;
}

const which = process.argv[2];
const patterns = which ? [which] : PATTERN_ORDER;
fs.mkdirSync(path.resolve('scripts/out'), {recursive: true});
for (const key of patterns) {
  const t0 = Date.now();
  const oil = gridFor(key);
  const out = {};
  for (let ci = 0; ci < 10; ci++) {
    const c = PEOPLE[ci];
    out[ci] = BALLS.map(B => findLine(c, B, oil));
    const strikeCount = out[ci].filter(l => l?.strikes).length;
    console.log(`${PATTERNS[key].label} / ${c.n}: ${strikeCount}/10 balls strike (${out[ci].map(l => l ? (l.strikes ? 'O' : '.') : 'x').join('')})`);
  }
  fs.writeFileSync(path.resolve(`scripts/out/oil-lines-${key}.json`), JSON.stringify(out));
  console.log(`${key} done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
