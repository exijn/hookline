import assert from 'node:assert/strict';
import {createHash, randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import WebSocket from 'ws';
import {credentials, fixture, withTimeout} from './account-fixture.mjs';
import {PROTOCOL, CPU_POWER} from '../shared/rules.js';
import {openStore} from '../server/account-store.js';
import {hashPassword} from '../server/accounts.js';

const sockets = new Set();
async function holdSqliteLock(file) {
  const program = "const db=new (require('node:sqlite').DatabaseSync)(process.argv[1]); db.exec('BEGIN IMMEDIATE'); console.log('locked'); process.stdin.resume(); process.stdin.once('end',()=>{db.exec('ROLLBACK');db.close()})";
  const child = spawn(process.execPath, ['-e', program, file], {stdio: ['pipe', 'pipe', 'ignore']});
  const exited = once(child, 'exit');
  try {
    await withTimeout(Promise.race([once(child.stdout, 'data'), exited.then(() => { throw Error('Lock holder exited'); })]));
  } catch (error) {
    child.kill();
    await exited;
    throw error;
  }
  return async () => { child.stdin.end(); await withTimeout(exited); };
}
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
  const a = {...credentials(), password: '\uac01'.repeat(24) + credentials().password}, b = credentials();
  const decomposed = a.password.normalize('NFD');
  const privateValues = [a.password, decomposed, b.password];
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
    const login = await api('login', {...a, password: decomposed});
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
    assert.equal((await request(wa, {t: 'create'}, 'error')).code, 'stale_client');
    const room = await request(wa, {t: 'create', protocol: PROTOCOL, name: 'ignored'}, 'room');
    const same = await connect(base, cookie);
    assert.equal((await request(same, {t: 'join', protocol: PROTOCOL, code: room.code}, 'error')).code, 'same_account');
    assert.deepEqual((await request(wb, {t: 'join', protocol: PROTOCOL, code: room.code}, 'room')).names, [a.id, b.id]);
    assert.equal((await request(same, {t: 'resume', protocol: PROTOCOL, code: room.code}, 'error')).code, 'bad_token');
    const started = waitFor(wa, 'start');
    for (const [idx, ws] of [[0, wa], [1, wb]]) {
      send(ws, {t: 'pick', charIdx: idx, bag: [2, 3, 0]});
      send(ws, {t: 'ready'});
    }
    assert.deepEqual((await started).players.map(p => p.name), [a.id, b.id]);
    const unknown = credentials();
    const flood = Promise.all(Array.from({length: 18}, () => api('login', unknown, {'x-real-ip': '192.0.2.1'})));
    const result = await request(wa, {t: 'throw', board: 20, ang: 0, power: CPU_POWER, ballSlot: 0}, 'result');
    assert.equal(typeof result.down, 'number');
    const statuses = (await flood).map(r => r.status);
    assert.equal(statuses.filter(s => s === 401).length, 10);
    assert.equal(statuses.filter(s => s === 429).length, 8);
    status(await api('login', unknown, {'x-real-ip': '192.0.2.1', 'x-forwarded-for': '192.0.2.2'}), 429, 'login_limit');
    const perAddress = {'x-real-ip': '192.0.2.3'};
    for (let i = 0; i < 30; i++) {
      status(await api('login', credentials(), perAddress), 401, 'invalid_credentials');
      if (i === 14) status(await api('login', a, perAddress), 200);
    }
    status(await api('login', credentials(), perAddress), 429, 'login_limit');
    const parallel = await Promise.all(Array.from({length: 90}, () => api('login', credentials())));
    assert.ok(parallel.some(r => r.status === 429 && r.body.error === 'hash_busy'), 'hash queue is bounded');
    assert.ok(parallel.every(r => r.status === 401 || r.status === 429), 'load is rejected without disabling accounts');
    status(await api('login', a, {'x-real-ip': '192.0.2.4'}), 200);
    if (mode === 'sqlite') {
      const release = await holdSqliteLock(path.join(f.dir, 'accounts.sqlite'));
      try {
        const blocked = api('login', a, {'x-real-ip': '192.0.2.5'});
        await new Promise(resolve => setTimeout(resolve, 350));
        const pong = waitFor(wa, 'pong');
        send(wa, {t: 'ping'});
        await withTimeout(pong, 1000);
        status(await blocked, 503, 'unavailable');
      } finally { await release(); }
      status(await api('login', a, {'x-real-ip': '192.0.2.5'}), 200);

      const releaseShort = await holdSqliteLock(path.join(f.dir, 'accounts.sqlite'));
      const retrying = api('login', a, {'x-real-ip': '192.0.2.5'});
      try { await new Promise(resolve => setTimeout(resolve, 450)); }
      finally { await releaseShort(); }
      status(await retrying, 200);
    }
    for (let i = 0; i < 5; i++) status(await api('signup', credentials(), {'x-real-ip': '192.0.2.2'}), 201);
    status(await api('signup', credentials(), {'x-real-ip': '192.0.2.2'}), 429, 'signup_limit');

    await f.stop();
    base = await f.start();
    status(await api('me', undefined, {cookie}), 200);
    const after = await connect(base, cookie);
    assert.equal((await request(after, {t: 'resume', protocol: PROTOCOL, code: room.code, token: room.token}, 'error')).code, 'room_not_found');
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

    const updated = '\uac01'.repeat(24) + credentials().password;
    privateValues.push(updated, updated.normalize('NFD'));
    const store = await openStore(f.dir, mode);
    try {
      assert.ok(store.setUser({id: a.id, ...await hashPassword(updated.normalize('NFD'))}));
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
