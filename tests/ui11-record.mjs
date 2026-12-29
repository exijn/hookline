import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import {fixture, signup, withTimeout} from './account-fixture.mjs';
import {openStore} from '../server/account-store.js';
import {PROTOCOL} from '../shared/rules.js';

const empty = {wins: 0, losses: 0, best: 0};
async function legacy(mode) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'hookline-record-migration-'));
  const users = ['oldone', 'oldtwo'];
  if (mode === 'json') {
    await fs.writeFile(path.join(dir, 'accounts.json'), JSON.stringify({users: Object.fromEntries(users.map(id => [id, {id, salt: 'old', hash: 'old', n: 32768, r: 8, p: 1, maxmem: 67108864}])), sessions: {}}));
  } else {
    const {DatabaseSync} = await import('node:sqlite');
    const db = new DatabaseSync(path.join(dir, 'accounts.sqlite'));
    db.exec('CREATE TABLE users (id TEXT PRIMARY KEY, salt TEXT NOT NULL, hash TEXT NOT NULL, n INTEGER NOT NULL, r INTEGER NOT NULL, p INTEGER NOT NULL, maxmem INTEGER NOT NULL); CREATE TABLE sessions (hash TEXT PRIMARY KEY, id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL)');
    for (const id of users) db.prepare('INSERT INTO users VALUES (?,?,?,?,?,?,?)').run(id, 'old', 'old', 32768, 8, 1, 67108864);
    db.close();
  }
  let store;
  try {
    store = await openStore(dir, mode);
    assert.ok(store.getUser(users[0]), 'old account survives migration');
    assert.deepEqual(store.getRecord(users[0]), empty);
    assert.equal(store.saveMatch('normal', users, 0, [180, 90], false), true);
    assert.equal(store.saveMatch('normal', users, 0, [180, 90], false), false, 'completed match is idempotent');
    assert.equal(store.saveMatch('forfeit', users, 1, [70, 80], true), true);
    assert.deepEqual(store.getRecord(users[0]), {wins: 1, losses: 1, best: 180});
    assert.deepEqual(store.getRecord(users[1]), {wins: 1, losses: 1, best: 90});
    store.close?.(); store = null;
    store = await openStore(dir, mode);
    assert.ok(store.getUser(users[0]));
    assert.deepEqual(store.getRecord(users[0]), {wins: 1, losses: 1, best: 180});
    assert.equal(store.deleteUser(users[0]), true);
    assert.equal(store.getRecord(users[0]), null);
    assert.ok(store.getUser(users[1]));
    store.close?.(); store = null;
  } finally { store?.close?.(); await fs.rm(dir, {recursive: true, force: true, maxRetries: 10, retryDelay: 50}); }
}

const waitFor = (ws, type) => withTimeout(new Promise(resolve => {
  const onMessage = raw => {
    const message = JSON.parse(raw);
    if (message.t === type) { ws.off('message', onMessage); resolve(message); }
  };
  ws.on('message', onMessage);
}));
async function connect(base, cookie) {
  const ws = new WebSocket(base.replace(/^http/, 'ws') + '/ws', {origin: base, headers: {cookie}});
  await withTimeout(new Promise((resolve, reject) => { ws.once('open', resolve); ws.once('error', reject); }));
  return ws;
}
const ask = (ws, message, type) => { const result = waitFor(ws, type); ws.send(JSON.stringify(message)); return result; };
async function api(base, cookie, method = 'GET', origin = base) {
  const response = await fetch(base + '/api/me', {method, headers: {origin, ...(cookie ? {cookie} : {})}});
  return {status: response.status, body: await response.json()};
}

for (const mode of ['json', 'sqlite']) {
  await legacy(mode);
  const f = await fixture(mode);
  let a, b;
  try {
    let base = await f.start();
    a = await signup(base); b = await signup(base);
    assert.deepEqual((await api(base, a.cookie)).body.record, empty);
    const wa = await connect(base, a.cookie), wb = await connect(base, b.cookie);
    const room = await ask(wa, {t: 'create', protocol: PROTOCOL}, 'room');
    await ask(wb, {t: 'join', protocol: PROTOCOL, code: room.code}, 'room');
    const start = waitFor(wa, 'start');
    for (const [index, ws] of [[0, wa], [1, wb]]) {
      ws.send(JSON.stringify({t: 'pick', charIdx: index, bag: [2, 3, 0]}));
      ws.send(JSON.stringify({t: 'ready'}));
    }
    await start;
    assert.equal((await api(base, a.cookie, 'DELETE')).status, 409, 'active account cannot be deleted');
    const end = waitFor(wa, 'end');
    wb.send(JSON.stringify({t: 'leave'}));
    assert.equal((await end).winner, 0);
    assert.deepEqual((await api(base, a.cookie)).body.record, {wins: 1, losses: 0, best: 0});
    assert.deepEqual((await api(base, b.cookie)).body.record, {wins: 0, losses: 1, best: 0});
    const resumed = await connect(base, a.cookie);
    const resync = await ask(resumed, {t: 'resume', protocol: PROTOCOL, code: room.code, token: room.token}, 'resync');
    assert.equal(resync.end.winner, 0);
    assert.deepEqual((await api(base, a.cookie)).body.record, {wins: 1, losses: 0, best: 0});
    assert.equal((await api(base, null, 'DELETE')).status, 401);
    assert.equal((await api(base, a.cookie, 'DELETE', 'https://example.invalid')).status, 403);
    assert.equal((await api(base, a.cookie, 'DELETE')).status, 200);
    assert.equal((await api(base, a.cookie)).status, 401);
    assert.deepEqual((await api(base, b.cookie)).body.record, {wins: 0, losses: 1, best: 0});
    wa.terminate(); wb.terminate(); resumed.terminate();
    await f.stop(); base = await f.start();
    assert.deepEqual((await api(base, b.cookie)).body.record, {wins: 0, losses: 1, best: 0});
    assert.equal((await api(base, a.cookie)).status, 401);
    console.log(`PASS UI.11 record, migration, delete: ${mode}`);
  } finally { await f.close(); }
}
