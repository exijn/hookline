// The one browser check every change gets: click through the real menus, start, and throw once.
// Runs against dist without a server. About half a minute.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {chromium} from 'playwright-core';

const dist = path.resolve('dist');
const type = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.svg': 'image/svg+xml'};
const files = http.createServer((req, res) => {
  const file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!file.startsWith(dist) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, {'Content-Type': type[path.extname(file)] || 'application/octet-stream'});
  fs.createReadStream(file).pipe(res);
});
await new Promise(ok => files.listen(0, '127.0.0.1', ok));
const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const browser = await chromium.launch({executablePath: chrome, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox']});
try {
  for (const [index, name] of [[0, 'cpu'], [1, 'two'], [2, 'solo']]) {
    const page = await browser.newPage({viewport: {width: 1717, height: 873}}), errors = [];
    page.setDefaultTimeout(60000);
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${files.address().port}/#test`);
    await page.waitForFunction(() => window.__g);
    await page.locator('#boot').waitFor({state: 'hidden', timeout: 90000});
    await page.waitForFunction(() => window.__g.ui.s === 'title' && document.querySelector('#stage2 [data-i="0"]'), null, {timeout: 90000});
    await page.locator(`#stage2 [data-i="${index}"]`).first().click();
    for (let i = 0; i < 8 && !(await page.locator('#s2start').count()); i++) {
      // UI.28: the bag starts empty - pick two distinct balls before 다음 can leave this screen.
      if (await page.evaluate(() => window.__g.ui.s === 'bag')) {
        await page.locator('#stage2 [data-i]').nth(0).click();
        await page.locator('#stage2 [data-i]').nth(1).click();
      }
      await page.locator('#s2next').click();
    }
    await page.locator('#s2start').click();
    await page.waitForFunction(() => window.__g.st.mode === 'aim');
    await page.waitForTimeout(300);
    // UI.28: the oil notice at match start blocks aim/throw input until its X button or Enter
    // closes it - no timer.
    if (await page.evaluate(() => document.querySelector('#fxstage').style.display === 'block')) {
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.querySelector('#fxstage').style.display === 'none');
    }
    // No menu may cover the match: what the player clicks at the throw button must be the throw button.
    const top = await page.evaluate(() => {
      const r = document.querySelector('#throwBtn').getBoundingClientRect();
      return {id: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('#throwBtn')?.id, menu: getComputedStyle(document.querySelector('#stage2')).display};
    });
    assert.deepEqual(top, {id: 'throwBtn', menu: 'none'}, `${name}: the menu still covers the match`);
    await page.evaluate(() => { for (let i = 0; i < 200; i++) window.__g.tick(1 / 60); });
    await page.keyboard.down('Space');
    await page.evaluate(() => { for (let i = 0; i < 40; i++) window.__g.tick(1 / 60); });
    await page.keyboard.up('Space');
    await page.evaluate(() => { for (let i = 0; i < 2400 && !window.__g.PL[0].rolls.length; i++) window.__g.tick(1 / 60); });
    assert.equal(await page.evaluate(() => window.__g.PL[0].rolls.length), 1, `${name}: the throw was not scored`);
    // Pause and come back by button and by Esc: the match must be free again both times.
    for (const back of ['button', 'Escape']) {
      await page.evaluate(() => { for (let i = 0; i < 4000 && !(window.__g.st.mode === 'aim' && window.__g.PL[window.__g.st.cur].human); i++) window.__g.tick(1 / 60); });
      // Back first closes a visible match overlay; the next Back pauses.
      if (await page.locator('#fxstage').evaluate(el => el.style.display === 'block')) {
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => document.querySelector('#fxstage').style.display === 'none');
      }
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => window.__g.st.mode === 'menu');
      if (back === 'button') await page.getByRole('button', {name: '계속하기'}).click(); else await page.keyboard.press('Escape');
      await page.waitForFunction(() => window.__g.st.mode !== 'menu');
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#stage2')).display), 'none', `${name}: pause stays open after ${back}`);
    }
    assert.deepEqual(errors, [], name);
    if (name === 'two') {
      const timing = await page.evaluate(() => {
        __g.draw(); // The test disables animation frames; prime the lane before measuring the bowler.
        const samples = [], programs = __g.R.info.programs.length;
        for (const seat of [1, 0, 1, 0, 1]) {
          __g.st.cur = seat;
          const start = performance.now(); __g.tick(1 / 60); __g.draw();
          samples.push(Math.round(performance.now() - start));
        }
        return {samples, newPrograms: __g.R.info.programs.length - programs};
      });
      console.log(`Two-player bowler switches: ${timing.samples.join(',')} ms; new GPU programs ${timing.newPrograms}`);
    }
    console.log(`PASS ${name}: menu, start, one throw scored, pause and resume`);
    await page.close();
  }
} finally { await browser.close(); files.close(); }
