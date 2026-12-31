// Browser history stays aligned with menu steps and never abandons an active match.
import {chromium} from 'playwright-core';
import fs from 'node:fs';

const chrome = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(fs.existsSync);
const browser = await chromium.launch({executablePath: chrome, args: process.platform === 'linux' ? ['--no-sandbox'] : []});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
const base = process.env.URL || 'http://127.0.0.1:5173';
const screen = async name => page.waitForFunction(name => window.__g?.ui.s === name, name, {timeout: 30000});
const state = () => page.evaluate(() => ({screen: __g.ui.s, step: history.state?.hooklineNav?.index, url: location.href}));
await page.goto(base + '/#test'); await screen('title');
const url = page.url();
await page.keyboard.press('Enter'); await screen('char');
await page.keyboard.press('Enter'); await screen('bag');
// UI.28: the bag starts empty - pick two balls before Enter can reach setup.
await page.keyboard.press('Space'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Space');
await page.keyboard.press('Enter'); await screen('setup');
let s = await state();
if (s.step !== 3 || s.url !== url) throw Error('Forward menu entries wrong: ' + JSON.stringify(s));
for (const name of ['bag', 'char', 'title']) { await page.goBack(); await screen(name); }
for (const name of ['char', 'bag', 'setup']) { await page.goForward(); await screen(name); }
await page.reload(); await screen('setup');
await page.keyboard.press('Alt+ArrowLeft'); await screen('bag');
await page.reload(); await screen('bag');
await page.keyboard.press('Escape'); await screen('char');
await page.reload(); await screen('char');
await page.goForward(); await screen('bag');
await page.goForward(); await screen('setup');
await page.keyboard.press('Enter');
await page.waitForFunction(() => __g.st.mode === 'aim', null, {timeout: 30000});
if ((await state()).step !== 4) throw Error('Match entry missing');
// UI.28: the oil-pattern notice only closes on its X button or Enter now; dismiss it before
// checking match Back.
if (await page.locator('#fxstage').evaluate(el => el.style.display === 'block')) await page.keyboard.press('Enter');
await page.goBack(); await screen('pause');
await page.goBack(); await page.waitForFunction(() => __g.st.mode === 'aim');
await page.keyboard.press('Escape'); await screen('pause');
await page.keyboard.press('Escape'); await page.waitForFunction(() => __g.st.mode === 'aim');
if (page.url() !== url || errors.length) throw Error('Match navigation error: ' + errors.join(' | '));
console.log('PASS three Backs, Forward, reload, Alt+Left, Escape, match pause/resume and same URL');
await browser.close();
