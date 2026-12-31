// Measure the built game in Chrome on this computer: node scripts/perf-laptop.mjs before|after
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {chromium} from 'playwright-core';

const label = process.argv[2] || 'run';
const dist = path.resolve('dist');
const mime = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.woff2': 'font/woff2'};
const server = http.createServer((req, res) => {
  const file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!file.startsWith(dist) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, {'content-type': mime[path.extname(file)] || 'application/octet-stream'});
  fs.createReadStream(file).pipe(res);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({executablePath: chrome, headless: process.env.HEADLESS === '1', args: ['--window-size=1440,810', '--disable-extensions', '--no-first-run', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling']});
const results = [];
try {
  const choices = {low: 0, normal: 1, high: 2};
  const order = (process.env.QUALITIES || (process.env.LOW_FIRST === '1' ? 'low,normal' : 'normal,low'))
    .split(',').map(name => [name, choices[name]]);
  const width = +(process.env.VIEWPORT_W || 1440), height = +(process.env.VIEWPORT_H || 810);
  const dpr = +(process.env.DPR || 1.25);
  for (const [name, quality] of order) {
    const context = await browser.newContext({viewport: {width, height}, deviceScaleFactor: dpr});
    const page = await context.newPage();
    await page.bringToFront();
    await page.addInitScript(q => {
      localStorage.setItem('hookline-quality', String(q));
      const original = requestAnimationFrame.bind(window);
      window.__frameTimes = [];
      window.__longTasks = [];
      new PerformanceObserver(list => window.__longTasks.push(...list.getEntries().map(e => ({at: Math.round(e.startTime), ms: Math.round(e.duration)})))).observe({type: 'longtask', buffered: true});
      let last = -1;
      window.requestAnimationFrame = fn => original(t => {
        if (t !== last) { window.__frameTimes.push(t); last = t; }
        fn(t);
      });
    }, quality);
    const url = `http://127.0.0.1:${server.address().port}/`;
    const t0 = Date.now();
    await page.goto(url, {waitUntil: 'domcontentloaded'});
    await page.waitForFunction(() => window.__loading?.mode === 'done', null, {timeout: 120000});
    const firstLoadMs = Date.now() - t0;
    const renderer = await page.evaluate(() => {
      const gl = document.getElementById('c').getContext('webgl2');
      const ext = gl?.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unavailable';
    });
    await page.locator('#stage2 [data-i="2"]').first().click();
    for (let i = 0; i < 6 && !(await page.locator('#s2start').count()); i++) await page.locator('#s2next').click();
    const matchStart = Date.now();
    await page.locator('#s2start').click();
    await page.waitForFunction(() => !document.body.classList.contains('loading-match') && getComputedStyle(document.querySelector('#stage2')).display === 'none', null, {timeout: 120000});
    const matchLoadMs = Date.now() - matchStart;
    const startup = await page.evaluate(() => performance.getEntriesByType('resource')
      .filter(e => e.name.includes('/assets/'))
      .sort((a, b) => b.duration - a.duration).slice(0, 5)
      .map(e => ({name: e.name.split('/').at(-1), ms: Math.round(e.duration), bytes: e.transferSize})));
    const longTasks = await page.evaluate(() => window.__longTasks.sort((a, b) => b.ms - a.ms).slice(0, 5));
    const marks = await page.evaluate(() => performance.getEntriesByType('mark').filter(e => e.name.startsWith('game-')).map(e => ({name: e.name, at: Math.round(e.startTime)})));
    await page.bringToFront();
    await page.waitForTimeout(2600);
    const frames = await page.evaluate(async () => {
      window.__frameTimes.length = 0;
      await new Promise(resolve => setTimeout(resolve, 10000));
      return window.__frameTimes;
    });
    const deltas = frames.slice(1).map((t, i) => t - frames[i]).filter(d => d > 0 && d < 500);
    const sorted = [...deltas].sort((a, b) => a - b);
    const seconds = (frames.at(-1) - frames[0]) / 1000;
    const fps = (frames.length - 1) / seconds;
    let minSecondFps = Infinity;
    for (let start = 0; start + 1000 <= frames.at(-1) - frames[0]; start += 1000) {
      const count = frames.filter(t => t >= frames[0] + start && t < frames[0] + start + 1000).length;
      minSecondFps = Math.min(minSecondFps, count);
    }
    const result = {quality: name, firstLoadMs, matchLoadMs, fps: +fps.toFixed(1), minSecondFps, p95FrameMs: +sorted[Math.floor(.95 * (sorted.length - 1))].toFixed(1), renderer, startup, longTasks, marks, samples: frames.length, renderPixels: await page.evaluate(() => { const c = document.querySelector('#c'); return c.width * c.height; }), dpr: await page.evaluate(() => devicePixelRatio), hidden: await page.evaluate(() => document.hidden)};
    results.push(result);
    console.log(JSON.stringify(result));
    await context.close();
  }
} finally { await browser.close(); server.close(); }
fs.mkdirSync('.harness', {recursive: true});
fs.writeFileSync(`.harness/perf-${label}.json`, JSON.stringify(results, null, 2));
