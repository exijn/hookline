import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {credentials} from './account-fixture.mjs';

async function capture(page, number) {
  const dir = process.env.HOOKLINE_LOGIN_CAPTURES;
  if (!dir) return;
  await fs.mkdir(dir, {recursive: true});
  await page.evaluate(async () => { document.activeElement?.blur(); await document.fonts.ready; });
  await page.screenshot({path: path.join(dir, number + '.png')});
}

async function fillPassword(input, value) {
  // Keep passwords out of Playwright's action logs even if a test fails.
  await input.evaluate((element, secret) => {
    element.value = secret;
    element.dispatchEvent(new Event('input', {bubbles: true}));
  }, value);
}

async function fill(page, user) {
  await page.getByLabel('아이디', {exact: true}).fill(user.id);
  await fillPassword(page.getByLabel('비밀번호', {exact: true}), user.password);
}

export async function openAccountMatch(browser, base) {
  const a = credentials(), b = credentials();
  a.id = 'strike7';
  const pA = await browser.newPage({viewport: {width: 1440, height: 810}});
  const pB = await browser.newPage({viewport: {width: 1440, height: 810}});
  const errors = [];
  for (const p of [pA, pB]) p.on('pageerror', () => errors.push('Unexpected browser error'));
  const title = pA.getByRole('button', {name: /온라인 대결/});
  const waiting = pA.getByRole('button', {name: '복사', exact: true});
  const password = pA.getByLabel('비밀번호', {exact: true});
  await pA.goto(base + '/#test');
  await pA.getByRole('button', {name: /혼자 연습/}).click();
  await pA.waitForFunction(() => __g.ui.s === 'char');
  assert.equal(await pA.getByLabel('비밀번호', {exact: true}).count(), 0);
  await pA.getByRole('button', {name: '뒤로'}).click();
  await title.click();
  await pA.getByRole('button', {name: '회원가입', exact: true}).click();
  await fill(pA, a);
  if (process.env.HOOKLINE_LOGIN_CAPTURES) {
    await fillPassword(password, a.password.slice(0, 8));
    await capture(pA, '17-signup');
    await fillPassword(password, a.password);
  }
  await password.press('Enter');
  await waiting.waitFor();
  assert.ok(await pA.getByText(a.id, {exact: true}).isVisible());

  // A guest joining while logout is pending must not take the host back into online play.
  const firstCode = await pA.evaluate(() => __g.onl.code);
  const logoutRoute = '**/api/logout';
  let finishLogout;
  const logoutGate = new Promise(resolve => { finishLogout = resolve; });
  await pA.route(logoutRoute, async route => { await logoutGate; await route.continue(); });
  try {
    await pA.getByRole('button', {name: '로그아웃'}).click();
    await pB.goto(base + '/r/' + firstCode + '#test');
    await pB.getByRole('button', {name: '회원가입', exact: true}).click();
    await fill(pB, b);
    await pB.getByLabel('비밀번호', {exact: true}).press('Enter');
    await pB.waitForFunction(() => __g.ui.s === 'char');
    await pA.waitForFunction(() => __g.ui.s === 'char');
  } finally {
    finishLogout();
  }
  await title.waitFor();
  await pA.unroute(logoutRoute);
  await pB.getByRole('button', {name: '뒤로'}).click();
  await pB.getByRole('button', {name: /온라인 대결/}).waitFor();
  await pB.context().clearCookies();
  await title.click();
  await fill(pA, {id: a.id, password: b.password});
  await pA.getByRole('button', {name: '보기'}).click();
  assert.equal(await password.getAttribute('type'), 'text');
  await pA.getByRole('button', {name: '숨기기'}).click();
  assert.equal(await password.getAttribute('type'), 'password');
  if (process.env.HOOKLINE_LOGIN_CAPTURES) {
    await fillPassword(password, b.password.slice(0, 8));
    await capture(pA, '16-login');
    await fillPassword(password, b.password);
  }
  await password.press('Enter');
  await pA.getByText('아이디 또는 비밀번호가 맞지 않습니다.', {exact: true}).waitFor();
  assert.ok((await password.inputValue()) === b.password,
    'The rejected password stays in the field');
  assert.equal(await pA.getByLabel('아이디', {exact: true}).inputValue(), a.id);
  await fillPassword(password, a.password);
  await password.press('Enter');
  await waiting.waitFor();
  const code = await pA.evaluate(() => __g.onl.code);
  await pA.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  if (process.env.HOOKLINE_LOGIN_CAPTURES) {
    const sample = (link, digits) => pA.evaluate(({link, digits}) => {
      document.querySelector('.login-link').textContent = link;
      document.querySelectorAll('.login-code').forEach((e, i) => { e.textContent = digits[i]; });
    }, {link, digits});
    await sample('hookline.exijn.com/r/QLTS', 'QLTS');
    await capture(pA, '05-waiting');
    await sample(new URL(base).host + '/r/' + code, code);
  }
  await waiting.click();
  await pA.getByText('복사했습니다.', {exact: true}).waitFor();
  assert.ok((await pA.evaluate(() => navigator.clipboard.readText())) === base + '/r/' + code,
    'Copy places the full invite URL on the clipboard');

  await pB.goto(base + '/r/' + code + '#test');
  await pB.getByRole('button', {name: '회원가입', exact: true}).waitFor();
  await fill(pB, b);
  await pB.getByLabel('비밀번호', {exact: true}).press('Enter');
  for (const [p, char] of [[pA, 1], [pB, 6]]) {
    await p.waitForFunction(() => __g.ui.s === 'char');
    await p.evaluate(c => { __g.ui.i = c; __g.enter(); }, char);
    await p.evaluate(() => __g.enter());
    if (p === pA) {
      await p.getByText(a.id, {exact: true}).waitFor();
      await p.getByText(b.id, {exact: true}).waitFor();
    }
  }
  for (const p of [pA, pB]) {
    await p.waitForFunction(() => __g.st.mode === 'aim');
    assert.equal(await p.locator('.login-screen').isVisible(), false);
    assert.deepEqual(await p.evaluate(() => __g.PL.map(player => player.name)), [a.id, b.id]);
  }
  return {pA, pB, errors};
}
