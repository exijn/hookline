import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright-core';
import {fixture, signup} from './account-fixture.mjs';

const shotDir = process.env.SHOTS;
const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
process.env.HOOKLINE_TEST_TURN_MS = shotDir ? '18000' : '6500';
process.env.HOOKLINE_TEST_RECONNECT_MS = '15000';
const server = await fixture();
let browser;

try {
  const base = await server.start();
  browser = await chromium.launch({executablePath: chrome,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox']});
  const errors = [];
  async function open(path = '/') {
    const account = await signup(base);
    const page = await browser.newPage({viewport: {width: 1440, height: 810}});
    page.on('pageerror', error => errors.push(error.message));
    await page.context().addCookies([{name: 'hookline_session', value: account.cookie.split('=')[1], url: base, httpOnly: true}]);
    await page.goto(base + path + '#test');
    await page.waitForFunction(() => window.__g, null, {timeout: 20000});
    return page;
  }
  async function stage(page, name, selector = '#online-layer') {
    const layer = page.locator(selector);
    await layer.waitFor({state: 'visible'});
    if (shotDir) {
      await page.evaluate(async () => {
        await document.fonts.ready;
        for (let frame = 0; frame < 24; frame++) __g.tick(.016);
        __g.draw();
      });
      await page.screenshot({path: `${shotDir}/${name}.png`});
    }
    for (const [width, height] of [[1280, 720], [1366, 768], [1440, 810]]) {
      await page.setViewportSize({width, height});
      await page.waitForFunction(selector => {
        const stage = document.querySelector(selector + ' .stage').getBoundingClientRect();
        return stage.left >= -1 && stage.top >= -1 && stage.right <= innerWidth + 1 && stage.bottom <= innerHeight + 1;
      }, selector);
      const failures = await layer.locator('button').evaluateAll(buttons => buttons.flatMap(button => {
        const r = button.getBoundingClientRect();
        const visible = r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth &&
          button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        return visible ? [] : [button.getAttribute('aria-label')];
      }));
      assert.deepEqual(failures, [], `Covered control on screen ${name} at ${width}x${height}`);
      const gap = await page.evaluate(() => {
        const clock = document.querySelector('#online-layer [data-part="남은 시간"]');
        return clock ? document.getElementById('sheet').getBoundingClientRect().left - clock.getBoundingClientRect().right : null;
      });
      assert.ok(gap == null || gap >= 0, `Clock overlaps scoreboard at ${width}x${height}`);
    }
  }
  if (shotDir) fs.mkdirSync(shotDir, {recursive: true});
  const a = await open();
  await a.evaluate(() => __g.enterOnline(5));
  await a.waitForFunction(() => __g.onl.code);
  const code = await a.evaluate(() => __g.onl.code);
  const b = await open('/r/' + code);
  for (const [page, index] of [[a, 1], [b, 8]]) {
    await page.waitForFunction(() => __g.ui.s === 'char');
    // UI.28: the bag starts empty - pick two balls before the second enter() can leave it.
    await page.evaluate(index => { __g.ui.i = index; __g.enter(); __g.ui.sel = [0, 1]; __g.enter(); }, index);
  }
  await a.waitForFunction(() => __g.st.mode === 'aim' && __g.onl.clock);
  await b.waitForFunction(() => __g.st.mode === 'aim' && __g.onl.clock);
  // UI.28: the oil notice closes on its own once the turn clock starts counting (already awaited
  // above), but close it by hand too in case it hasn't yet - only its X button or Enter do that now.
  for (const page of [a, b]) {
    if (await page.locator('#fxstage').evaluate(el => el.style.display === 'block')) await page.keyboard.press('Enter');
  }
  await a.keyboard.press('ArrowRight');
  if (shotDir) {
    const actualDeadline = await a.evaluate(() => {
      document.getElementById('turnwash').style.opacity = '0';
      __g.hideFloorText();
      return __g.onl.clock.deadline;
    });
    await a.evaluate(() => { __g.onl.clock.deadline = performance.now() + 14000; __g.tick(.016); });
    await stage(a, '27');
    await a.evaluate(() => { __g.onl.clock.deadline = performance.now() + 4990; __g.tick(.016); });
    await a.getByText('곧 자동으로 던집니다').waitFor();
    await stage(a, '28');
    await a.evaluate(deadline => { __g.onl.clock.deadline = deadline; }, actualDeadline);
  }
  await a.keyboard.down('Space');
  assert.equal(await a.evaluate(() => __g.st.holding), true, JSON.stringify(await a.evaluate(() => ({mode: __g.st.mode, cur: __g.st.cur, you: __g.onl.you, clock: __g.onl.clock, now: performance.now()}))));
  await a.waitForFunction(() => Math.ceil((__g.onl.clock?.deadline - performance.now()) / 1000) <= 5);
  await a.evaluate(() => __g.tick(.016));
  await a.getByText('곧 자동으로 던집니다').waitFor();
  await b.evaluate(() => __g.tick(.016));
  assert.equal(await b.getByText('곧 자동으로 던집니다').count(), 0);
  await a.waitForFunction(() => __g.st.mode === 'swing' && !__g.st.holding, null, {timeout: 15000});
  await a.keyboard.up('Space');
  assert.equal(await a.evaluate(() => __g.st.mode), 'swing');
  console.log('PASS online clock on both sides; auto-throw cancels a real Space hold');

  // A socket loss keeps the live scene and scoreboard under each connection screen.
  await b.evaluate(() => __g.Net.close(4000, 'test connection loss'));
  await b.getByText('인터넷 연결이 끊겼습니다').waitFor();
  await b.context().setOffline(true);
  await a.getByText('상대의 연결이 끊겼습니다').waitFor();
  await stage(a, '29');
  await stage(b, '30');
  assert.equal(await b.getByText('시간 안에 돌아오지 않으면 내가 이깁니다').count(), 0);
  await b.context().setOffline(false);
  await b.waitForFunction(() => __g.Net.isOpen() && __g.onl.waiting?.length === 0, null, {timeout: 10000});
  await a.waitForFunction(() => __g.onl.waiting?.length === 0);

  const missing = await open('/r/ZZZZ');
  const reasons = [['room_closed', '이미 끝난 방입니다'], ['room_full', '방이 가득 찼습니다'], ['room_not_found', '없는 방입니다']];
  await missing.getByText('없는 방입니다').waitFor({timeout: 90000});
  await missing.waitForFunction(() => { const boot = document.getElementById('boot'); return !boot || getComputedStyle(boot).display === 'none' || !boot.childElementCount || getComputedStyle(boot).pointerEvents === 'none'; });
  for (const [code, words] of reasons) {
    await missing.evaluate(code => { __g.onl.error = code; __g.view(); }, code);
    await missing.getByText(words).waitFor();
    if (code === 'room_closed') await stage(missing, '31', '#stage2');
  }
  await b.evaluate(() => __g.Net.send({t: 'leave'}));
  await a.getByText('상대가 경기를 나갔습니다').waitFor();
  await a.getByText('기권승!', {exact: true}).last().waitFor();
  await stage(a, '32');
  const endings = [['timeout', '상대가 돌아오지 않았습니다', '시간 안에 돌아오지 못했습니다'],
    ['missed', '상대가 3번 연속 던지지 못했습니다', '3번 연속 던지지 못했습니다'],
    ['left', '상대가 경기를 나갔습니다', '경기를 나가 기권했습니다']];
  for (const [reason, win, loss] of endings) {
    for (const [winner, words] of [[0, win], [1, loss]]) {
      await a.evaluate(({reason, winner}) => { __g.onl.forfeit = reason; __g.onl.rematchOpen = false; __g.st.winner = winner; __g.view(); }, {reason, winner});
      await a.getByText(words, {exact: true}).waitFor();
    }
  }
  // The protocol test exercises both rematch responses; render the waiting panel on the live result scene.
  await a.evaluate(() => {
    __g.st.winner = 0; __g.onl.forfeit = null; __g.onl.rematchOpen = true;
    __g.onl.rematchRefused = false; __g.onl.rematchWanted = [true, false]; __g.view();
  });
  await a.getByText('상대의 대답을 기다리고 있습니다').waitFor();
  await stage(a, '33');
  await a.evaluate(() => { __g.onl.rematchRefused = true; __g.view(); });
  assert.equal(await a.getByRole('button', {name: '새 방'}).count(), 1);
  assert.deepEqual(errors, []);
  console.log('PASS screens 27–33, all reason wording, and control layout at three sizes');
} finally {
  await browser?.close();
  await server.close();
}
