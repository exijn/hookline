// Every Hangul letter used on screen must exist in the shipped fonts (KS X 1001, 2350 letters).
// A letter outside that set falls back to another font and looks broken, as 된, 옵, 옮 once did.
import {readFileSync, readdirSync} from 'node:fs';
const euc = new TextDecoder('euc-kr'), have = new Set();
for (let a = 0xb0; a < 0xc9; a++) for (let b = 0xa1; b < 0xff; b++) have.add(euc.decode(new Uint8Array([a, b])));
const files = ['client/index.html', ...readdirSync('client/src').filter(f => f.endsWith('.js')).map(f => 'client/src/' + f), 'shared/data.js'];
const bad = files.flatMap(f => [...new Set(readFileSync(f, 'utf8').match(/[가-힣]/g) || [])].filter(c => !have.has(c)).map(c => `${f}: ${c}`));
if (bad.length) { console.error('Letters missing from the fonts:\n' + bad.join('\n')); process.exit(1); }
console.log('glyphs ok');
