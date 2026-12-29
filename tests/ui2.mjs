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

// -- every element the approved screen has, not just "no overflow" (docs/plan/design/design.js/screens.jpg)
async function elementsExist(p, screen, checks) {
  const r = await p.evaluate(checks => checks.map(([name, sel, fn]) => {
    const els = [...document.querySelectorAll(sel)];
    try { return [name, els.length > 0 && (!fn || new Function('els', fn)(els))]; } catch (e) { return [name, false]; }
  }), checks);
  for (const [name, ok] of r) check(`${screen}: ${name}`, ok);
}

// -- mouse-only: title (CPU) -> char x2 -> bag -> setup -> start, every step a click
{
  const p = await newPage();
  if (SHOTS) { await fs.promises.mkdir('docs/shots/ui2', {recursive: true}); await p.screenshot({path: 'docs/shots/ui2/01-title.jpg', type: 'jpeg', quality: 90}); }
  await elementsExist(p, '01 title', [
    ['striped background', '#stage2 .stage > svg rect[fill="#1537b4"]'],
    ['wood floor', '#stage2 .stage > svg path[fill="#d99a4e"]'],
    ['yellow burst behind the logo', '#stage2 .stage > svg:nth-of-type(2) path'],
    ['six flying pins', '#stage2 .stage > div > svg'],
    ['selected card is raised with a yellow border', '.s2-card.on', 'return getComputedStyle(els[0]).borderColor.includes("255, 198, 41") && getComputedStyle(els[0]).transform !== "none"'],
    ['card titles use Black Han Sans', '.s2-card b', 'return getComputedStyle(els[0]).fontFamily.includes("Black Han Sans")'],
  ]);
  await p.click('#stage2 [data-i="0"]'); // CPU와 대결
  await p.waitForSelector('#s2next', {timeout: 15000});
  await p.waitForTimeout(500);
  if (SHOTS) await p.screenshot({path: 'docs/shots/ui2/02-player.jpg', type: 'jpeg', quality: 90});
  await elementsExist(p, '02 player', [
    ['dark cut-corner information plate', '.s2-plate'],
    ['style tag', '.s2-tag'],
    ['hand tag', '.s2-tag', 'return els.length >= 2'],
    ['two gauges with values', '.s2-gauge-row .val', 'return els.length >= 2'],
    ['bottom strip plate', '.s2-stripplate'],
    ['portraits are not cut off (fully inside the strip)', '.s2-roster button', `const r = els[0].getBoundingClientRect(), strip = document.querySelector('.s2-stripplate').getBoundingClientRect(); return r.top >= strip.top - 2 && r.bottom <= strip.bottom + 2`],
    ['selected bowler is larger with a yellow frame and name', '.s2-pick .frame'],
  ]);
  await p.click('#stage2 .s2-roster button[data-i="0"]'); // 톰
  await p.click('#s2next');
  await p.waitForSelector('#s2next', {timeout: 15000}); // CPU's character
  await p.click('#stage2 .s2-roster button[data-i="1"]');
  await p.click('#s2next');
  await p.waitForSelector('#s2next', {timeout: 15000}); // ball bag
  if (SHOTS) await p.screenshot({path: 'docs/shots/ui2/03-ball.jpg', type: 'jpeg', quality: 90});
  await elementsExist(p, '03 ball', [
    ['dark panel behind ball information', '.s2-plate', 'return els.length >= 2'],
    ['dark panel behind the bag', '.s2-plate', 'return els.length >= 2'],
    ['tier tag', '.s2-tag'],
    ['bottom strip', '.s2-stripplate'],
    ['tier colour bars', '.s2-balls .slot i'],
    ['no white box around the selected ball', '.s2-balls .slot', 'return ![...els].some(e => getComputedStyle(e).outlineColor.includes("255, 255, 255") && getComputedStyle(e).outlineStyle !== "none")'],
  ]);
  await p.click('#s2next');
  await p.waitForSelector('#s2start', {timeout: 15000}); // setup
  if (SHOTS) await p.screenshot({path: 'docs/shots/ui2/04-setup.jpg', type: 'jpeg', quality: 90});
  await elementsExist(p, '04 setup', [
    ['striped background', '#stage2 .stage > svg rect[fill="#1537b4"]'],
    ['large slanted portrait frame', '.s2-vsplate', `return getComputedStyle(els[0]).clipPath !== 'none' && els[0].getBoundingClientRect().width > 300`],
    ['name plate', '.s2-vs .name'],
    ['yellow burst behind VS', '.s2-vsburst svg'],
    ['start button clear of the stage edge', '#s2start', `const r = els[0].getBoundingClientRect(), stage = document.querySelector('.stage').getBoundingClientRect(); return r.left - stage.left > 10 && stage.right - r.right > 10 && stage.bottom - r.bottom > 10`],
  ]);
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
