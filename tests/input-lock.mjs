// Nothing behind an open panel can be operated, and tapping Space through the pin clearing never throws.
import {chromium} from 'playwright-core';
import fs from 'node:fs';
const chrome = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(fs.existsSync);
const browser = await chromium.launch({executablePath: chrome, args: process.platform === 'linux' ? ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : []});
const page = await browser.newPage(), errors = [];
page.on('pageerror', e => errors.push(e.message));
const ok = (name, value) => { if (!value) throw Error('FAIL ' + name); console.log('PASS ' + name); };
const T = n => page.evaluate(n => { for (let i = 0; i < n; i++) __g.tick(1 / 60); }, n);
const S = () => page.evaluate(() => { const g = __g, p = g.PL[0], a = g.aimOf(p); return {mode: g.st.mode, hold: !!g.st.holding, aim: JSON.stringify([a.board, a.ang, p.b]), throws: p.rolls.length}; });
const rest = () => page.waitForTimeout(700);
await page.goto((process.env.URL || 'http://127.0.0.1:5173') + '/#test');
await page.waitForFunction(() => window.__g?.ui.s === 'title', null, {timeout: 60000});
await page.evaluate(() => { __g.game.N = 5; });
await page.keyboard.press('Enter'); await page.waitForFunction(() => __g.ui.s === 'char');
await page.keyboard.press('Enter'); await page.waitForFunction(() => __g.ui.s === 'bag');
// UI.28: the bag starts empty - pick two balls before Enter can reach setup.
await page.keyboard.press('Space'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Space');
await page.keyboard.press('Enter'); await page.waitForFunction(() => __g.ui.s === 'setup');
await page.evaluate(() => { __g.game.kind = 'solo'; });
await page.locator('#s2start').click(); await page.waitForFunction(() => __g.st.mode === 'aim', null, {timeout: 60000}); await T(240);
const poke = async () => { for (const k of ['ArrowLeft', 'ArrowRight', 'ArrowRight', 'KeyQ', 'Space']) { await page.keyboard.press(k); await T(3); } };
for (const [name, open, close] of [['lane panel', () => page.keyboard.down('Tab'), () => page.keyboard.up('Tab')], ['key list', () => page.keyboard.press('Slash'), () => page.keyboard.press('Escape')], ['lane panel closed by Esc', () => page.locator('#th-lane').click(), () => page.keyboard.press('Escape')]]) {
  await rest(); const before = await S(); await open(); await poke(); const during = await S(); await close(); await T(3);
  ok(name + ' blocks aiming, ball change and throwing', during.mode === 'aim' && !during.hold && during.aim === before.aim);
  await page.keyboard.press('ArrowRight'); await T(3); ok(name + ' closed: aiming works again', (await S()).aim !== before.aim);
}
await rest(); await page.keyboard.down('Space'); await T(20); await page.keyboard.up('Space');
let aimed = false, frames = 0;
for (let i = 0; i < 400 && !aimed; i++) { await page.keyboard.press('Space'); await T(5); frames += 5; const s = await S(); if (s.mode === 'aim') aimed = true; }
ok('next throw reached at normal speed', aimed); const before = await S();
for (let i = 0; i < 8; i++) { await page.keyboard.press('Space'); await T(3); await page.waitForTimeout(120); }
const after = await S(); ok('mashing Space never starts the next throw', after.mode === 'aim' && !after.hold && after.throws === before.throws);
await rest(); await page.keyboard.down('Space'); await T(5); ok('Space works again after a short pause', (await S()).hold);
ok('no page errors', !errors.length); console.log('frames from throw to next aim', frames); await browser.close();
