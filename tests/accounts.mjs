import assert from 'node:assert/strict';
import {createHash, randomBytes} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import WebSocket from 'ws';
import {credentials, fixture, withTimeout} from './account-fixture.mjs';
import {openStore} from '../server/account-store.js';
import {hashPassword} from '../server/accounts.js';

const sockets = new Set();
function connect(base, cookie, origin = base) {
  const ws = new WebSocket(base.replace(/^http/, 'ws') + '/ws', {origin, headers: cookie ? {cookie} : {}});
  sockets.add(ws);
  ws.once('close', () => sockets.delete(ws));
  return withTimeout(new Promise((resolve, reject) => {
    ws.once('open', () => resolve(ws));
    ws.on('error', () => reject(Error('WebSocket test connection failed')));
    ws.once('unexpected-response', (_req, res) => { res.resume(); resolve(res.statusCode); ws.terminate(); });
  }));
}
function waitFor(ws, type) {
  let listener;
  return withTimeout(new Promise(resolve => {
    listener = raw => { const message = JSON.parse(raw); if (message.t === type) resolve(message); };
    ws.on('message', listener);
  })).finally(() => ws.off('message', listener));
}
const send = (ws, message) => ws.send(JSON.stringify(message));
function request(ws, message, type) {
  const reply = waitFor(ws, type);
  send(ws, message);
  return reply;
}

for (const mode of ['json', 'sqlite']) {
  const f = await fixture(mode);
  const a = credentials(), b = credentials();
  const privateValues = [a.password, b.password];
  const bodies = [];
  let base;
  async function api(endpoint, input, headers = {}, raw = false) {
    const res = await fetch(base + '/api/' + endpoint, {
      method: input === undefined ? 'GET' : 'POST',
      headers: {origin: base, 'content-type': 'application/json', ...headers},
      body: raw ? input : JSON.stringify(input)
    });
    const body = await res.text();
    assert.equal(res.headers.get('cache-control'), 'no-store');
    bodies.push(body);
    const set = res.headers.get('set-cookie');
    return {status: res.status, body: JSON.parse(body), set, cookie: set?.split(';')[0]};
  }
  const status = (res, expected, code) => {
    assert.equal(res.status, expected);
    if (code) assert.equal(res.body.error, code);
  };
  function session(res) {
    assert.ok(Boolean(res.set?.includes('HttpOnly') && res.set.includes('SameSite=Lax') && res.set.includes('Path=/') && res.set.includes('Max-Age=2592000')), 'session flags');
    const token = res.cookie?.split('=')[1];
    assert.ok(Boolean(token && Buffer.from(token, 'base64url').length === 32), 'session token size');
    privateValues.push(token);
    return res.cookie;
  }
  try {
    base = await f.start();
    const created = await api('signup', {...a, id: a.id.toUpperCase()});
    status(created, 201);
    assert.equal(created.body.id, a.id);
    const old = session(created);
    status(await api('signup', a), 409, 'id_taken');
    status(await api('signup', {...a, id: '1abc'}), 400, 'bad_id');
    status(await api('signup', {...a, id: {}}), 400, 'bad_id');
    status(await api('signup', {...a, password: 'short'}), 400, 'bad_password');
    status(await api('signup', {...a, password: 'x'.repeat(65)}), 400, 'bad_password');
    status(await api('signup', 'x'.repeat(1025), {}, true), 413, 'body_too_large');
    status(await api('signup', '[]', {}, true), 400, 'bad_json');
    status(await api('signup', a, {'content-type': 'text/plain'}), 415, 'json_required');
    status(await api('login', a, {origin: 'https://example.invalid'}), 403, 'bad_origin');
    status(await api('me', undefined, {origin: 'https://example.invalid'}), 403, 'bad_origin');
    const wrong = await api('login', {...a, password: credentials().password});
    const missing = await api('login', credentials());
    status(wrong, 401, 'invalid_credentials');
    assert.ok(JSON.stringify(wrong.body) === JSON.stringify(missing.body), 'unknown ID and wrong password return the same answer');
    const login = await api('login', a);
    status(login, 200);
    const cookie = session(login);
    assert.ok(cookie !== old, 'new login issues a fresh cookie');
    status(await api('me', undefined, {cookie}), 200);
    status(await api('logout', {}, {cookie: old}), 200);
    status(await api('me', undefined, {cookie: old}), 401, 'login_required');
    const invalid = 'hookline_session=' + randomBytes(32).toString('base64url');
    status(await api('me', undefined, {cookie: invalid}), 401, 'login_required');
    assert.ok(await connect(base, invalid) === 401, 'invalid cookie rejected');
    assert.ok(await connect(base, cookie, 'https://example.invalid') === 403, 'foreign origin rejected');
    const other = session(await api('signup', b));
    const wa = await connect(base, cookie), wb = await connect(base, other);
    const room = await request(wa, {t: 'create', name: 'ignored'}, 'room');
    const same = await connect(base, cookie);
    assert.equal((await request(same, {t: 'join', code: room.code}, 'error')).code, 'same_account');
    assert.deepEqual((await request(wb, {t: 'join', code: room.code}, 'room')).names, [a.id, b.id]);
    assert.equal((await request(same, {t: 'resume', code: room.code}, 'error')).code, 'bad_token');
    const started = waitFor(wa, 'start');
    for (const [idx, ws] of [[0, wa], [1, wb]]) {
      send(ws, {t: 'pick', charIdx: idx, bag: [2, 3, 0]});
      send(ws, {t: 'ready'});
    }
    assert.deepEqual((await started).players.map(p => p.name), [a.id, b.id]);
    const unknown = credentials();
    const flood = Promise.all(Array.from({length: 18}, () => api('login', unknown, {'x-real-ip': '192.0.2.1'})));
    const result = await request(wa, {t: 'throw', board: 20, ang: 0, speed: 2, rev: 0, power: 4, ballSlot: 0}, 'result');
    assert.equal(typeof result.down, 'number');
    const statuses = (await flood).map(r => r.status);
    assert.equal(statuses.filter(s => s === 401).length, 10);
    assert.equal(statuses.filter(s => s === 429).length, 8);
    status(await api('login', unknown, {'x-real-ip': '192.0.2.1', 'x-forwarded-for': '192.0.2.2'}), 429, 'login_limit');
    for (let i = 0; i < 5; i++) status(await api('signup', credentials(), {'x-real-ip': '192.0.2.2'}), 201);
    status(await api('signup', credentials(), {'x-real-ip': '192.0.2.2'}), 429, 'signup_limit');

    await f.stop();
    base = await f.start();
    status(await api('me', undefined, {cookie}), 200);
    const after = await connect(base, cookie);
    assert.equal((await request(after, {t: 'resume', code: room.code, token: room.token}, 'error')).code, 'room_not_found');
    await f.stop();

    const tokenHash = createHash('sha256').update(cookie.split('=')[1]).digest('hex');
    const file = path.join(f.dir, 'accounts.' + mode);
    if (mode === 'json') {
      const db = JSON.parse(await fs.readFile(file, 'utf8'));
      db.sessions[tokenHash].expires = 1;
      await fs.writeFile(file, JSON.stringify(db));
      privateValues.push(db.users[a.id].hash, db.users[a.id].salt);
    } else {
      const {DatabaseSync} = await import('node:sqlite');
      const db = new DatabaseSync(file);
      db.prepare('UPDATE sessions SET expires=1 WHERE hash=?').run(tokenHash);
      const user = db.prepare('SELECT hash,salt FROM users WHERE id=?').get(a.id);
      privateValues.push(user.hash, user.salt);
      db.close();
    }
    base = await f.start();
    status(await api('me', undefined, {cookie}), 401, 'login_required');
    assert.ok(await connect(base, cookie) === 401, 'expired cookie rejected');
    const beforeReset = session(await api('login', a));
    await f.stop();

    const updated = credentials().password;
    privateValues.push(updated);
    const store = await openStore(f.dir, mode);
    try {
      assert.ok(store.setUser({id: a.id, ...await hashPassword(updated)}));
      assert.ok(store.deleteUser(b.id));
      for (let i = 1; i <= 9; i++) {
        await fs.copyFile(file, path.join(f.dir, `accounts-2000-01-${String(i).padStart(2, '0')}.${mode}`));
      }
      store.backup();
      assert.equal((await fs.readdir(f.dir)).filter(n => /^accounts-/.test(n)).length, 7);
    } finally { store.close?.(); }
    base = await f.start();
    status(await api('me', undefined, {cookie: beforeReset}), 401, 'login_required');
    status(await api('me', undefined, {cookie: other}), 401, 'login_required');
    status(await api('login', a), 401, 'invalid_credentials');
    status(await api('login', {...a, password: updated}), 200);
    await f.stop();

    await fs.chmod(file, 0o400);
    base = await f.start();
    status(await api('me'), 503, 'unavailable');
    assert.equal((await fetch(base + '/')).status, 200);
    await f.stop();
    await fs.chmod(file, 0o600);
    await fs.writeFile(file, 'damaged');
    base = await f.start();
    status(await api('me'), 503, 'unavailable');
    assert.equal((await fetch(base + '/healthz')).status, 200);
    assert.ok(privateValues.every(value => !f.log().includes(value) && bodies.every(body => !body.includes(value))), 'account secrets stay out of response bodies and logs');
    console.log('PASS accounts / ' + mode);
  } finally {
    for (const ws of sockets) ws.terminate();
    await f.close();
  }
}
