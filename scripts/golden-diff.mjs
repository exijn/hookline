// Compare the current golden throws with the previous committed baseline.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const old = JSON.parse(execFileSync('git', ['show', `${process.argv[2] || 'HEAD'}:tests/golden.json`], {encoding: 'utf8'}));
const now = JSON.parse(fs.readFileSync('tests/golden.json', 'utf8'));
let path = 0, pins = 0, both = 0;
for (let i = 0; i < Math.min(old.length, now.length); i++) {
  const moved = ['x', 'vx', 'vz'].some(k => Math.abs(now[i][k] - old[i][k]) > 1e-5);
  const changedPins = now[i].pins !== old[i].pins;
  path += +moved; pins += +changedPins; both += +(moved && changedPins);
}
console.log(`golden ${old.length} -> ${now.length}: moved paths ${path}, changed pin counts ${pins}, both ${both}`);
