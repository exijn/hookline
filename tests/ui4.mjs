// node tests/ui4.mjs
// UI.4: result band, strike/spare celebration, key list, pause, end (screens 10, 12, 13, 14, 15).
// Checks that every control is on-stage and uncovered, that the key list opens/closes from both the
// live HUD and the pause menu, and (with SHOTS set) captures each screen at 1440x810 for a side-by-
// side comparison against the approved design.js render.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright-core';

const base = process.env.URL || 'http://localhost:5173';
const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const shots = process.env.SHOTS;
const browser = await chromium.launch({executablePath: chrome,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox']});
const errors = [];

async function open() {
  const page = await browser.newPage({viewport: {width: 1440, height: 810}});
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(base + '/#test');
  await page.waitForFunction(() => window.__g);
  return page;
}
async function geometry(page, selector, name) {
  const failures = await page.locator(selector).evaluateAll((buttons, sel) => buttons.flatMap(button => {
    const host = button.closest('.stage') || document.body, stage = host.getBoundingClientRect();
    const r = button.getBoundingClientRect(), label = button.getAttribute('aria-label');
    if (r.left < stage.left - 1 || r.right > stage.right + 1 || r.top < stage.top - 1 || r.bottom > stage.bottom + 1) return [label + ' leaves its stage'];
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return button.contains(hit) ? [] : [label + ' is covered'];
  }), selector);
  assert.deepEqual(failures, [], name);
}
async function capture(page, name) {
  if (!shots) return;
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({path: `${shots}/${name}.png`});
}
async function startMatch(page) {
  await page.evaluate(() => { Object.assign(window.__g.game, {kind: 'cpu', N: 5, lv: 1}); window.__g.pick[0] = 1; window.__g.pick[1] = 8; window.__g.start(); });
  await page.waitForFunction(() => window.__g.st.mode === 'aim', null, {timeout: 90000});
}

try {
  if (shots) fs.mkdirSync(shots, {recursive: true});

  // 10: result band - a plain non-strike result with pins left and the spare-hint line.
  {
    const page = await open();
    await startMatch(page);
    await page.evaluate(() => window.__g.say('1핀', '9개 남음', 999999, {spareHint: true, standing: [false, true, true, true, true, true, true, true, true, true]}));
    const shown = await page.evaluate(() => document.getElementById('fxstage').style.display === 'block');
    assert.ok(shown, 'say() shows the result band on #fxstage');
    await capture(page, '10');
    await page.close();
  }

  // 12: strike celebration - the only variant design.js actually draws (spare reuses it verbatim).
  {
    const page = await open();
    await startMatch(page);
    await page.evaluate(() => window.__g.sayCelebrate(false, 999999));
    const text = await page.evaluate(() => [...document.querySelectorAll('#fxstage span')].some(e => e.textContent === '스트라이크!'));
    assert.ok(text, 'sayCelebrate(false) shows "스트라이크!"');
    await capture(page, '12');
    await page.close();
  }

  // 13: key list - opened from the live HUD, closes on Escape and on its own button.
  {
    const page = await open();
    await startMatch(page);
    const stage = page.locator('#fxstage');
    await page.evaluate(() => window.__g.showKeys());
    await geometry(page, '#fxstage .menu-action', '13: close button on-stage and uncovered');
    await capture(page, '13');
    await page.keyboard.press('Escape');
    const closedByEscape = await page.evaluate(() => document.getElementById('fxstage').style.display !== 'block');
    assert.ok(closedByEscape, 'Escape closes the key list');
    await page.evaluate(() => window.__g.showKeys());
    await stage.getByRole('button', {name: '닫기'}).click();
    const closedByButton = await page.evaluate(() => document.getElementById('fxstage').style.display !== 'block');
    assert.ok(closedByButton, '닫기 button closes the key list');
    await page.close();
  }

  // 14: pause - 4 buttons (계속하기/조작법/그래픽/처음 화면으로), all on-stage and uncovered; its
  // own 조작법 button opens the key list over the panel.
  {
    const page = await open();
    await startMatch(page);
    await page.evaluate(() => window.__g.show('pause'));
    await geometry(page, '#stage2 .menu-action', '14: pause buttons on-stage and uncovered');
    await capture(page, '14');
    const stage2 = page.locator('#stage2');
    await stage2.getByRole('button', {name: '조작법'}).click();
    const keysOverPause = await page.evaluate(() => document.getElementById('fxstage').style.display === 'block' && window.__g.ui.s === 'pause');
    assert.ok(keysOverPause, '조작법 opens the key list without leaving pause');
    await page.close();
  }

  // 22/23: full-screen settings retain keyboard volume control and safe deletion focus.
  {
    const page = await open();
    await page.route('**/api/me', route => route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({ok: true, id: 'strike7', record: {wins: 1, losses: 0, best: 180}})}));
    await page.evaluate(() => window.__g.show('settings'));
    await page.waitForSelector('.settings-account:not([hidden])');
    assert.equal(await page.locator('.settings-choice').count(), 3, 'graphics offers three plain choices');
    assert.deepEqual(await page.locator('.settings-volume-track').evaluateAll(tracks => tracks.map(track => track.querySelectorAll('span').length)), [10, 10], 'each volume row has ten steps');
    const effects = page.locator('.settings-level input').first();
    const before = Number(await effects.inputValue());
    await effects.focus();
    await effects.press('ArrowLeft');
    assert.equal(Number(await effects.inputValue()), before - 1, 'keyboard changes effect volume');
    await page.locator('.settings-leave').click();
    assert.equal(await page.evaluate(() => document.activeElement?.textContent?.trim()), '취소', 'cancel receives focus before deletion');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.settings-confirm').count(), 0, 'Escape cancels deletion');
    await page.close();
  }

  // 15: end - a finished 5-frame game (a perfect game vs. an all-gutter game), 3 buttons.
  {
    const page = await open();
    await startMatch(page);
    await page.evaluate(() => {
      const g = window.__g;
      g.PL[0].rolls = [10, 10, 10, 10, 10, 10, 10];
      g.PL[1].rolls = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      g.st.winner = 0;
      g.show('end');
    });
    await geometry(page, '#stage2 .menu-action', '15: end buttons on-stage and uncovered');
    await capture(page, '15');
    await page.close();
  }

  console.log('PASS UI.4: result band, strike celebration, key list (HUD + pause), pause and end screens');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
