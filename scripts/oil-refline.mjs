// node scripts/oil-refline.mjs
// Computes one robust (deep-pocket) strike line per pattern for the reference character/ball
// (james/synapse, matching PLAN.ko.md's own oil validation convention), used by oil-simulate.mjs's
// repeated-same-aim test. Separate from scripts/oil-lines.mjs's exhaustive existence check (which
// doesn't need the extra robustness scoring) to keep that one fast.
import fs from 'fs';
import path from 'path';
import {ready, Deck, LANE, BOARD, SPOTS} from '../shared/physics.js';
import {PEOPLE, BALLS} from '../shared/data.js';
import {PATTERN_ORDER, gridFor, OiledLaneBall, solveOil, entryOil} from '../shared/oil.js';

await ready;
const CHAR = 1, BALLIDX = 7; // james / synapse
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
function findRobustLine(c, B, oil) {
  const s = c.rot < 0 ? -1 : 1, sg = c.hand;
  const cand = [];
  for (let bd = (B.hard ? 18 : 12); bd <= 36; bd += (B.hard ? 4 : 3)) {
    const mb = s < 0 ? 40 - bd : bd;
    for (const e of [.04, .055, .07, .085]) {
      const tx = sg * s * e, o = parOil(c, mb, 0);
      const a = solveOil(o, B, oil, tx, 0);
      const an = Math.round(a * sg * 10) / 10;
      if (an > 6.9 || an < -6) continue;
      const o2 = parOil(c, mb, an);
      const x = entryOil(o2, B, oil);
      if (Math.abs(x - tx) > .03) continue;
      cand.push([mb, an, x]);
    }
  }
  let best = null;
  for (const [mb, an, x] of cand) {
    const r0 = deckResult(parOil(c, mb, an), B, oil, c.mass);
    let q = r0 * 2 - Math.abs(mb - 22) * .03;
    if (r0 === 10) { q += 20; for (const e of [.05, -.05, .1, -.1]) { const r = deckResult(parOil(c, mb, an + e), B, oil, c.mass); q += r + (r === 10 ? 10 : 0); } }
    if (!best || q > best.q) best = {q, board: mb, ang: an, x: +x.toFixed(4), strikes: r0 === 10};
  }
  return best;
}

const out = {};
for (const key of PATTERN_ORDER) {
  const oil = gridFor(key);
  const line = findRobustLine(PEOPLE[CHAR], BALLS[BALLIDX], oil);
  out[key] = line;
  console.log(key, JSON.stringify(line));
}
fs.mkdirSync(path.resolve('scripts/out'), {recursive: true});
fs.writeFileSync(path.resolve('scripts/out/oil-refline.json'), JSON.stringify(out, null, 2));
