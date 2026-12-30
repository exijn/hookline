// S5.4 (MODES.md#spares, screen 39): the fixed stage list for the spare challenge - single pins,
// then pairs, then washouts, then splits. pins are 1-based pin numbers (as shown to the player);
// callers convert to the 0-based pins[] index (pin N is index N-1).
import {SPOTS} from './physics.js';

export const SPARE_STAGES = [
  {key: 'p10', label: '10번 핀', pins: [10]},
  {key: 'p7', label: '7번 핀', pins: [7]},
  {key: 'p24', label: '2-4번 핀', pins: [2, 4]},
  {key: 'p56', label: '5-6번 핀', pins: [5, 6]},
  {key: 'w1210', label: '1-2-10번 핀', pins: [1, 2, 10]},
  {key: 'w12410', label: '1-2-4-10번 핀', pins: [1, 2, 4, 10]},
  {key: 's27', label: '2-7번 핀', pins: [2, 7]},
  {key: 's310', label: '3-10번 핀', pins: [3, 10]}
];
export const SPARE_TRIES = 3;
export const SPARE_PATTERN = 'mainstreet'; // fresh lane every time - trains aiming only, not oil reading
export const spareRack = stage => { const u = new Set(stage.pins); return SPOTS.map((p, i) => u.has(i + 1) ? [...p] : null); };
