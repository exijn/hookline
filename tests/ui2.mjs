import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright-core';
import {PEOPLE} from '../shared/data.js';

const base = process.env.URL || 'http://localhost:5173';
const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const shots = process.env.SHOTS;
const browser = await chromium.launch({executablePath: chrome,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox']});
const errors = [];
const fitDeclaration = fs.readFileSync(new URL('../client/src/menus.js', import.meta.url), 'utf8').match(/export const BALL_FIT\s*=\s*\{([^}]*)\}/);
assert(fitDeclaration, 'BALL_FIT declaration exists');
const fitIds = new Set([...fitDeclaration[1].matchAll(/\b([a-z]+)\s*:/g)].map(match => match[1]));
assert.deepEqual(PEOPLE.filter(player => !fitIds.has(player.id)).map(player => player.id), [], 'every bowler has a recommended ball fit');

async function open(width = 1440, height = 810) {
  const page = await browser.newPage({viewport: {width, height}});
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(base + '/#test');
  await page.waitForFunction(() => window.__g);
  await page.locator('#boot').waitFor({state: 'hidden', timeout: 90000});
  return page;
}

async function geometry(page, name) {
  // Check geometry after the selected thumbnail finishes its entrance animation.
  await page.waitForFunction(() => [...document.querySelectorAll('#stage2 .menu-action')]
    .every(button => button.getAnimations().every(animation => animation.playState !== 'running')), null, {timeout: 90000});
  const failures = await page.locator('#stage2 .menu-action').evaluateAll(buttons => {
    const stage = document.querySelector('#stage2 .stage').getBoundingClientRect();
    return buttons.flatMap(button => {
      const r = button.getBoundingClientRect();
      const label = button.getAttribute('aria-label');
      if (r.left < stage.left - 1 || r.right > stage.right + 1 ||
          r.top < stage.top - 1 || r.bottom > stage.bottom + 1) return [label + ' leaves stage'];
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return button.contains(hit) ? [] : [label + ' is covered'];
    });
  });
  assert.deepEqual(failures, [], name);
}

async function capture(page, name) {
  if (!shots) return;
  await page.evaluate(async () => {
    await document.fonts.ready;
    const g = window.__g;
    if (g.ui.s === 'char') {
      // Wait for the selected live model, then advance to a fixed point in the preview.
      const limit = performance.now() + 15000;
      while (performance.now() < limit) {
        g.tick(.016);
        if (g.A.ball.visible) break;
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      if (!g.A.ball.visible) throw Error('Missing player preview');
    }
    for (let i = 0; i < 65; i++) g.tick(.016);
    g.draw();
  });
  await page.screenshot({path: `${shots}/${name}.png`});
}

try {
  if (shots) fs.mkdirSync(shots, {recursive: true});
  for (const [width, height] of [[1440, 810], [1920, 1080]].filter(([w]) => !process.env.UI2_WIDTH || w === Number(process.env.UI2_WIDTH))) {
    const page = await open(width, height);
    const stage = page.locator('#stage2');
    const save = width === 1440 && height === 810;
    if (save) {
      const problems = await page.evaluate(count => {
        const errors = [];
        for (let i = 0; i < count; i++) {
          const scratch = document.createElement('div');
          __g.renderPlayer(scratch, {current: i, select() {}, back() {}, advance() {}});
          const points = scratch.querySelector('[data-part="구질"] polyline')?.getAttribute('points');
          if (!points || points.includes('NaN') || points.split(' ').some(pair => {
            const [x, y] = pair.split(',').map(Number);
            return !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 40 || y < 0 || y > 72;
          })) errors.push(`invalid style path: ${i}`);
        }
        return errors;
      }, PEOPLE.length);
      assert.deepEqual(problems, [], 'every bowler has a ball fit and an in-lane style path');
    }
    await geometry(page, '01 ' + width);
    if (save) await capture(page, '01');
    // The title card has a moving entrance; click its current center as a player does.
    const box = await page.evaluate(() => {
      const r = document.querySelector('#stage2 [data-i="0"]')?.getBoundingClientRect();
      return r && {x: r.x, y: r.y, width: r.width, height: r.height};
    });
    assert(box, 'CPU card is visible');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await stage.getByRole('button', {name: '제임스'}).click();
    await geometry(page, '02 ' + width);
    if (save) await capture(page, '02');
    await page.locator('#s2next').click();
    await page.waitForFunction(() => window.__g.ui.s === 'bag');
    // UI.28: the bag starts empty - pick two distinct balls (Tropical Surge, Rhino) before 다음
    // can be checked enabled.
    await stage.locator('[data-i="4"]').click();
    await stage.locator('[data-i="5"]').click();
    await geometry(page, '03 ' + width);
    assert.equal(await page.locator('#s2next').isDisabled(), false);
    if (save) await capture(page, '03');
    await page.locator('#s2next').click();
    await geometry(page, '04 ' + width);
    if (save) await capture(page, '04');
    await page.locator('#s2start').click();
    await page.waitForFunction(() => window.__g.st.mode === 'aim', null, {timeout: 90000});
    assert.equal(await stage.isVisible(), false, 'setup menu closes after match starts');
    await page.evaluate(() => {
      window.__g.show('title');
      window.__g.opponentDraw(1, 8);
    });
    await geometry(page, '18 ' + width);
    if (save) await capture(page, '18');
    await page.close();
    console.log(`PASS ${width}x${height}: five screens, no covered controls, mouse starts match`);
  }

  const page = await open();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  if (await page.getByRole('button', {name: '맥스'}).count()) await page.keyboard.press('Enter');
  // UI.28: the bag starts empty - pick two distinct balls before Enter can leave this screen.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__g.st.mode === 'aim', null, {timeout: 90000});
  assert.equal(await page.locator('#stage2').isVisible(), false, 'keyboard start closes setup menu');
  console.log('PASS keyboard starts match');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
