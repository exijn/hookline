// node tests/ui2.mjs
// docs/plan/UI.md#menu, UI.2 accept: a match can be started with the mouse alone and with the
// keyboard alone; captures of 01-04 beside the approved picture (docs/plan/design/screens.jpg).
import {chromium} from 'playwright-core';
import fs from 'fs';

const base = process.env.URL || 'http://localhost:5173';
const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const SHOTS = process.env.SHOTS === '1';

const results = [];
function check(name, cond, detail = '') { results.push({name, pass: !!cond, detail}); console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (detail ? ` (${detail})` : '')); }

const b = await chromium.launch({executablePath: chrome, args: process.platform === 'linux' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] : ['--ignore-gpu-blocklist']});
const errors = [];

async function newPage() {
  const p = await b.newPage({viewport: {width: 1440, height: 900}});
  p.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p.goto(base + '/');
  await p.waitForSelector('#stage2 [data-i]', {timeout: 30000});
  return p;
}
const inMenu = p => p.evaluate(() => document.body.classList.contains('menu'));
async function waitMatchStarted(p) { for (let i = 0; i < 200; i++) { if (!(await inMenu(p))) return true; await p.waitForTimeout(200); } return false; }

// -- mouse-only: title (CPU) -> char x2 -> bag -> setup -> start, every step a click
{
  const p = await newPage();
  if (SHOTS) { await fs.promises.mkdir('docs/shots/ui2', {recursive: true}); await p.screenshot({path: 'docs/shots/ui2/01-title.jpg', type: 'jpeg', quality: 90}); }
  await p.click('#stage2 [data-i="0"]'); // CPU와 대결
  await p.waitForSelector('#s2next', {timeout: 15000});
  if (SHOTS) await p.screenshot({path: 'docs/shots/ui2/02-player.jpg', type: 'jpeg', quality: 90});
  await p.click('#stage2 .s2-roster button[data-i="0"]'); // 톰
  await p.click('#s2next');
  await p.waitForSelector('#s2next', {timeout: 15000}); // CPU's character
  await p.click('#stage2 .s2-roster button[data-i="1"]');
  await p.click('#s2next');
  await p.waitForSelector('#s2next', {timeout: 15000}); // ball bag
  if (SHOTS) await p.screenshot({path: 'docs/shots/ui2/03-ball.jpg', type: 'jpeg', quality: 90});
  await p.click('#s2next');
  await p.waitForSelector('#s2start', {timeout: 15000}); // setup
  if (SHOTS) await p.screenshot({path: 'docs/shots/ui2/04-setup.jpg', type: 'jpeg', quality: 90});
  await p.click('#s2start');
  check('mouse-only: match starts (menu HUD goes away)', await waitMatchStarted(p));
  await p.close();
}

// -- keyboard-only: same flow, Enter only (every screen's default selection is already valid)
{
  const p = await newPage();
  for (let i = 0; i < 5; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  check('keyboard-only: match starts (menu HUD goes away)', await waitMatchStarted(p));
  await p.close();
}

// -- all four sizes: title screen fits without horizontal/vertical overflow (UI.1#hud scaling)
for (const [w, h] of [[1280, 720], [1366, 768], [1440, 900], [1920, 1080]]) {
  const p = await b.newPage({viewport: {width: w, height: h}});
  p.on('pageerror', e => errors.push(`pageerror ${w}x${h}: ` + e.message));
  await p.goto(base + '/');
  await p.waitForSelector('#stage2 [data-i]', {timeout: 30000});
  const fits = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.documentElement.scrollHeight <= innerHeight + 1);
  check(`${w}x${h}: title screen has no overflow`, fits);
  await p.close();
}

check('no console/page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
await b.close();
const fail = results.filter(r => !r.pass);
console.log(`\n${results.length - fail.length}/${results.length} passed`);
process.exit(fail.length ? 1 : 0);
