// Summarize parallel scripts/simulate.mjs outputs in .harness/sim-<pattern>.txt.
import fs from 'node:fs';
import {PATTERNS} from '../shared/oil.js';
import {PEOPLE} from '../shared/data.js';

const groups = new Map();
const prefix = process.argv[2] || 'sim';
for (const pattern of PATTERNS) {
  const sources = prefix === 'final-tuned' ? ['final', 'trial-easy65', 'trial-normal11', 'trial-ryan95'] : [prefix];
  for (const source of sources) {
    const path = `.harness/${source}-${pattern.key}.txt`;
    if (!fs.existsSync(path)) continue;
    const bytes = fs.readFileSync(path);
    const contents = (bytes[0] === 0xff && bytes[1] === 0xfe ? bytes.toString('utf16le') : bytes.toString('utf8')).replace(/^\uFEFF/, '');
    for (const line of contents.split(/\r?\n/)) {
      const m = line.match(/^([^,]+),([^,]+),.*\(level (\d)\): avg=([\d.]+).*over (\d+) games/);
      if (m) groups.set(`${m[1]}/${m[2]}/${m[3]}`, {pattern: m[1], bowler: m[2], level: +m[3], avg: +m[4], games: +m[5]});
    }
  }
}
const mean = rows => rows.reduce((sum, row) => sum + row.avg, 0) / rows.length;
for (let level = 0; level < 3; level++) {
  const rows = [...groups.values()].filter(row => row.level === level);
  const [lo, hi] = [[110, 130], [150, 170], [190, 215]][level];
  console.log(`level ${level}: ${rows.length}/100 pairs, mean=${rows.length ? mean(rows).toFixed(1) : '-'}, range=${rows.length ? `${Math.min(...rows.map(r => r.avg)).toFixed(1)}-${Math.max(...rows.map(r => r.avg)).toFixed(1)}` : '-'}, in-target=${rows.filter(r => r.avg >= lo && r.avg <= hi).length}/${rows.length}`);
  for (const c of PEOPLE) {
    const pick = rows.filter(row => row.bowler === c.id);
    console.log(`  ${c.id}: ${pick.length}/10 patterns, mean=${pick.length ? mean(pick).toFixed(1) : '-'}`);
  }
  for (const pattern of PATTERNS) {
    const pick = rows.filter(row => row.pattern === pattern.key);
    console.log(`  ${pattern.key}: ${pick.length}/10 bowlers, mean=${pick.length ? mean(pick).toFixed(1) : '-'}`);
  }
}
