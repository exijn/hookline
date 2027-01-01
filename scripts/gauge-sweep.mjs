// Deterministic S2.9 pocket sweep: 60 evenly spaced entry targets per bowler and gauge box.
import {PEOPLE, BALLS, LINES} from '../shared/data.js';
import {LaneBall, Deck, LANE, SPOTS, solve, ready} from '../shared/physics.js';
import {newOil} from '../shared/oil.js';
import {bestBag, par, powerOf} from '../shared/rules.js';

const count = Math.max(60, Number(process.env.THROWS) || 60);
await ready;
const chosen = process.env.BOWLERS?.split(',');
const boxes = process.env.BOXES?.split(',').map(Number) ?? [0, 2, 4, 6, 8];
const overrides = Object.fromEntries((process.env.BALLS || 'emma:9,grace:2,chloe:4,tyler:10').split(',').map(x => x.split(':')).filter(x => x.length === 2).map(([id,bi]) => [id,Number(bi)]));
const oil = newOil('mainstreet');
console.log(`Main Street fresh oil; ${count} evenly spaced pocket targets per box; new rack each throw`);
console.log('bowler,ball,box,board,strike%,average pins');
for (let ci = 0; ci < PEOPLE.length; ci++) {
  const c = PEOPLE[ci];
  if (chosen && !chosen.includes(c.id)) continue;
  const bi = overrides[c.id] ?? bestBag(ci)[0], ball = BALLS[bi], nominal = LINES[ci][bi][0];
  for (const box of boxes) {
    const {pow, rev} = powerOf(box);
    const board = [...Array(29)].map((_, n) => n + 6).sort((a,b) => Math.abs(a-nominal)-Math.abs(b-nominal)).find(board => {
      const base = par(c, {board, ang: 0}, pow, rev);
      return [.02, .065, .11].every(target => {
        const x = c.hand * target, ang = solve(base, ball, oil, x, 0), L = new LaneBall({...base, ang}, ball, oil);
        while (L.d < LANE - .3 && !L.gutter) L.step();
        return !L.gutter && Math.abs(L.x - x) < .025;
      });
    });
    if (board == null) throw new Error(`${c.id} box ${box}: no pocket sweep board`);
    const base = par(c, {board, ang: 0}, pow, rev);
    let strikes = 0, pins = 0;
    for (let n = 0; n < count; n++) {
      const x = c.hand * (.02 + .09 * n / (count - 1));
      const ang = solve(base, ball, oil, x, 0);
      const L = new LaneBall({...base, ang}, ball, oil);
      while (L.d < LANE - .3 && !L.gutter) L.step();
      if (L.gutter) continue;
      const D = new Deck(SPOTS, L, c.mass, box, ci);
      let step = 0;
      while (!D.step() && step++ < 1200);
      const down = 10 - D.standing().filter(Boolean).length;
      D.free();
      pins += down;
      strikes += +(down === 10);
    }
    console.log(`${c.id},${ball.n},${box},${board},${(100 * strikes / count).toFixed(1)},${(pins / count).toFixed(2)}`);
  }
}
