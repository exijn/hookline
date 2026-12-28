// node scripts/oil-charts.mjs
// Renders the Phase 5 charts (repeat-aim pin counts, pattern heatmaps) to PNG images for the report,
// using headless Chrome the same way scripts/capture.mjs does.
import {chromium} from 'playwright-core';
import fs from 'fs';
import path from 'path';
import {ready} from '../shared/physics.js';
import {PATTERNS, PATTERN_ORDER, gridFor} from '../shared/oil.js';

await ready;
const out = path.resolve('docs/shots-phase5');
fs.mkdirSync(out, {recursive: true});
const repeat = JSON.parse(fs.readFileSync(path.resolve('scripts/out/oil-repeat.json')));

const COLORS = {house: '#f0b35e', short: '#58b4ff', long: '#ff6a6a', flat: '#6adf8f'};

function gridToDataURLScript(key) {
  const g = gridFor(key);
  return `drawHeat('heat-${key}', ${JSON.stringify(Array.from(g))});`;
}

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;background:#0b0d12;color:#f4f1ea;font:15px/1.4 "Malgun Gothic",sans-serif;padding:24px}
h2{margin:0 0 14px}
.row{display:flex;gap:18px;flex-wrap:wrap;margin-bottom:24px}
.card{background:#161a22;padding:12px 14px;border-radius:8px}
canvas{display:block;border-radius:4px}
.legend{display:flex;gap:16px;margin-top:10px;font-size:13px}
.legend i{display:inline-block;width:12px;height:12px;border-radius:2px;margin-right:6px;vertical-align:-1px}
</style></head><body>
<h2>같은 조준 반복 20회 - 쪽수 변화 (제임스 / 시냅스)</h2>
<canvas id="repeat" width="760" height="320"></canvas>
<div class="legend">${PATTERN_ORDER.map(k => `<span><i style="background:${COLORS[k]}"></i>${PATTERNS[k].label}</span>`).join('')}</div>
<h2 style="margin-top:32px">패턴별 오일 분포 (보드 x 거리, 진할수록 오일)</h2>
<div class="row">${PATTERN_ORDER.map(k => `<div class="card"><b>${PATTERNS[k].label}</b><canvas id="heat-${k}" width="180" height="280"></canvas></div>`).join('')}</div>
<script>
function drawRepeat(data){
  const c=document.getElementById('repeat'),ctx=c.getContext('2d'),w=c.width,h=c.height,pad=40;
  ctx.fillStyle='#0b0d12';ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#ffffff22';ctx.lineWidth=1;
  for(let y=0;y<=10;y+=2){const py=h-pad-(y/10)*(h-pad*1.5);ctx.beginPath();ctx.moveTo(pad,py);ctx.lineTo(w-10,py);ctx.stroke();ctx.fillStyle='#b9bdc6';ctx.font='12px sans-serif';ctx.fillText(y,10,py+4)}
  const n=20;
  for(const [key,colors] of Object.entries(data)){
    const pins=colors.pins,color=colors.color;ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.beginPath();
    pins.forEach((v,i)=>{const px=pad+(i/(n-1))*(w-pad-20),py=h-pad-(v/10)*(h-pad*1.5);if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py)});
    ctx.stroke();
    pins.forEach((v,i)=>{const px=pad+(i/(n-1))*(w-pad-20),py=h-pad-(v/10)*(h-pad*1.5);ctx.fillStyle=color;ctx.beginPath();ctx.arc(px,py,3,0,7);ctx.fill()});
  }
  ctx.fillStyle='#b9bdc6';ctx.font='12px sans-serif';ctx.fillText('던진 횟수 (1~20) ->',pad,h-8);
}
function drawHeat(id,grid){
  const c=document.getElementById(id),ctx=c.getContext('2d'),w=c.width,h=c.height;
  const im=ctx.createImageData(w,h);
  for(let y=0;y<h;y++){const d=Math.min(59,Math.floor(y/h*60));for(let x=0;x<w;x++){const b=Math.min(38,Math.floor(x/w*39));const amt=Math.max(0,Math.min(1,grid[d*39+b]));const i=(y*w+x)*4;im.data[i]=20+160*(1-amt);im.data[i+1]=90+40*amt;im.data[i+2]=40+215*amt;im.data[i+3]=255}}
  ctx.putImageData(im,0,0);
}
window.__ready = true;
</script></body></html>`;

const tmp = path.resolve('scripts/out/oil-charts.html');
fs.writeFileSync(tmp, html);

const chrome = ['/usr/bin/google-chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const b = await chromium.launch({executablePath: chrome, args: ['--ignore-gpu-blocklist']});
const p = await b.newPage({viewport: {width: 900, height: 900}});
await p.goto('file:///' + tmp.replace(/\\/g, '/'));
await p.waitForFunction(() => window.__ready);

await p.evaluate(data => drawRepeat(data), Object.fromEntries(PATTERN_ORDER.map(k => [k, {pins: repeat[k].pins, color: COLORS[k]}])));
for (const k of PATTERN_ORDER) await p.evaluate(`drawHeat('heat-${k}', ${JSON.stringify(Array.from(gridFor(k)))})`);
await p.waitForTimeout(200);
await p.screenshot({path: path.join(out, 'phase5-charts.jpg'), type: 'jpeg', quality: 92, fullPage: true});
console.log('wrote', path.join(out, 'phase5-charts.jpg'));
await b.close();
