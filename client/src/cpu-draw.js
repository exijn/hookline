// UI.5: random CPU opponent (docs/plan/MODES.md#cpu). Not part of the deterministic simulation
// (shared/), so Math.random is fine - rng is injectable so tests can drive and replay the draw.
import {PEOPLE} from '../../shared/data.js';
export function drawOpponent(player, exclude, rng = Math.random) {
  const pool = [];
  for (let i = 0; i < PEOPLE.length; i++) if (i !== player && i !== exclude) pool.push(i);
  return pool[Math.floor(rng() * pool.length)];
}
