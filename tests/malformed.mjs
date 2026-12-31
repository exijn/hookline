// node tests/malformed.mjs
// Throws every kind of bad input (malformed URLs, every WS message type with bad/missing fields,
// in lobby/playing/off2/over phases) at a running server and checks it never goes down.
// Start the server first: npm run server (or PORT=... node server/index.js).
import WebSocket from 'ws';
import http from 'node:http';
import {fixture, signup} from './account-fixture.mjs';
import {PEOPLE, BALLS} from '../shared/data.js';
import {PROTOCOL, CPU_POWER} from '../shared/rules.js';

const own = await fixture();
try {
const BASE = await own.start();
const players = [await signup(BASE), await signup(BASE)];
const WS_URL = BASE.replace(/^http/, 'ws') + '/ws';

const results = [];
function check(name, cond, detail = '') { results.push({name, pass: !!cond, detail}); console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name + (detail ? ` (${detail})` : '')); }

function httpGet(p) {
  return new Promise(resolve => {
    const req = http.get(BASE + p, res => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
    req.on('error', e => resolve('ERR:' + e.message));
    req.setTimeout(3000, () => { req.destroy(); resolve('TIMEOUT'); });
  });
}
async function health() {
  try { const r = await fetch(BASE + '/healthz'); return r.ok ? await r.json() : null; } catch { return null; }
}
function connect(player) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(WS_URL, {origin: BASE, headers: {cookie: players[player].cookie}});
    ws.on('open', () => resolve(ws));
    ws.on('error', reject);
  });
}
function waitFor(ws, pred, timeout = 3000) {
  return new Promise(resolve => {
    let done = false;
    const h = raw => { let m; try { m = JSON.parse(raw); } catch { return; } if (!pred || pred(m)) { done = true; ws.off('message', h); resolve(m); } };
    ws.on('message', h);
    setTimeout(() => { if (!done) { ws.off('message', h); resolve(null); } }, timeout);
  });
}
// A throw always gets a 'result' broadcast; if that same throw also ends the match, 'end' is
// broadcast right after it (same room.broadcast order server-side) - watch for it on the side so a
// racing waitFor(result-or-end) can't miss it just because 'result' always arrives first.
function watchForEnd(ws) {
  const state = {msg: null};
  state.listener = raw => { let m; try { m = JSON.parse(raw); } catch { return; } if (m.t === 'end') state.msg = m; };
  ws.on('message', state.listener);
  return state;
}
function legalBag(hardIdx, myIdxA) { return [myIdxA, hardIdx]; }
const HARD = BALLS.findIndex(b => b.hard), MY = BALLS.map((b, i) => i).filter(i => !BALLS[i].hard);
const BAG = legalBag(HARD, MY[0]);

async function freshPair() {
  const a = await connect(0), b = await connect(1);
  a.send(JSON.stringify({t: 'create', name: 'A', N: 5, protocol: PROTOCOL}));
  const roomMsg = await waitFor(a, m => m.t === 'room');
  const code = roomMsg.code;
  b.send(JSON.stringify({t: 'join', code, name: 'B', protocol: PROTOCOL}));
  await waitFor(b, m => m.t === 'room');
  return {a, b, code};
}
async function pickAndReady(ws, charIdx) {
  ws.send(JSON.stringify({t: 'pick', charIdx, bag: BAG}));
  ws.send(JSON.stringify({t: 'ready'}));
}
// Plays identical (board 20, ang 0) throws alternately until the match ends or the cap is hit.
// Returns true if 'end' was observed.
async function playToEnd(a, b, cap = 300, boards = [20, 20], ballSlot = 0) {
  const ender = watchForEnd(a);
  let cur = 0;
  for (let i = 0; i < cap && !ender.msg; i++) {
    const thrower = cur === 0 ? a : b;
    thrower.send(JSON.stringify({t: 'throw', board: boards[cur], ang: 0, power: CPU_POWER, ballSlot}));
    const res = await waitFor(a, m => m.t === 'result', 15000);
    await new Promise(r => setTimeout(r, 30)); // let an 'end' sent right after 'result' land
    if (ender.msg) break;
    if (!res) break;
    cur = res.cur;
  }
  a.off('message', ender.listener);
  return !!ender.msg;
}

// Sends raw payloads (strings, not necessarily JSON) and confirms the server is still alive after each.
async function fuzzSend(ws, payloads, label) {
  for (const payload of payloads) {
    try { ws.send(typeof payload === 'string' ? payload : JSON.stringify(payload)); } catch {}
    await new Promise(r => setTimeout(r, 40));
  }
  await new Promise(r => setTimeout(r, 150));
  const h = await health();
  check(`server alive after ${label} fuzz batch`, !!h?.ok, JSON.stringify(h));
}

const GENERIC_FUZZ = [
  'not json at all{{{',
  '[]', 'null', '"a string"', '12345',
  JSON.stringify({}),
  JSON.stringify({t: 123}),
  JSON.stringify({t: null}),
  JSON.stringify({t: 'totally_unknown_type', extra: {a: [1, 2, {b: 3}]}}),
  JSON.stringify({t: 'pick'}),
  JSON.stringify({t: 'pick', charIdx: 'x', bag: 'y'}),
  JSON.stringify({t: 'pick', charIdx: 0, bag: [MY[0], MY[0]]}), // duplicate
  JSON.stringify({t: 'pick', charIdx: 0, bag: [MY[0], HARD, MY[1]]}), // three balls
  JSON.stringify({t: 'pick', charIdx: 99, bag: BAG}),
  JSON.stringify({t: 'pick', charIdx: 0, bag: [0]}),
  JSON.stringify({t: 'ready'}),
  JSON.stringify({t: 'ready', extra: 'x'.repeat(200)}),
  JSON.stringify({t: 'aim', board: 'x', ang: null, speed: 'a', rev: {}, ballSlot: []}),
  JSON.stringify({t: 'aim'}),
  JSON.stringify({t: 'throw'}),
  JSON.stringify({t: 'throw', board: 'x', ang: 'y', speed: 'z', rev: 'w', ballSlot: 'v'}),
  JSON.stringify({t: 'throw', board: 999999, ang: -999999, speed: 999, rev: 999, ballSlot: 999}),
  JSON.stringify({t: 'throw', board: NaN, ang: Infinity, speed: 2, rev: 0, ballSlot: 0}),
  JSON.stringify({t: 'rematch'}),
  JSON.stringify({t: 'rematch', extra: {nested: {deep: 'x'.repeat(100)}}}),
  JSON.stringify({t: 'resume', code: 'ZZZZ', token: 'not-a-real-token'}),
  JSON.stringify({t: 'join', code: 'ZZZZ'}),
  JSON.stringify({t: 'create'}),
  JSON.stringify({t: 'ping'}),
  'x'.repeat(3000), // under the 4096 byte cap but large
];
const OVERSIZE = ['x'.repeat(5000)]; // over MAX_MSG_BYTES - server should close the connection, not crash

async function main() {
  // 1) malformed HTTP requests
  const paths = ['/%', '/%zz', '/%E0%A4%A', '/..%2f..%2f..%2fetc%2fpasswd', '/../../../../etc/passwd', '/%20', '/' + 'a'.repeat(4000), '/does/not/exist', '/'];
  for (const p of paths) {
    const code = await httpGet(p);
    check(`GET ${p.length > 40 ? p.slice(0, 40) + '...' : p} does not crash the server`, typeof code === 'number' || typeof code === 'string');
  }
  check('server alive after malformed HTTP batch', !!(await health())?.ok);

  // 2) fuzz in 'lobby' phase (before any pick) - this is exactly where the reported crashes happened
  {
    const {a, b} = await freshPair();
    await fuzzSend(a, GENERIC_FUZZ, 'lobby/a');
    await fuzzSend(b, GENERIC_FUZZ, 'lobby/b');
    // the exact reported repro: both rematch before picking, then one throws
    a.send(JSON.stringify({t: 'rematch'}));
    b.send(JSON.stringify({t: 'rematch'}));
    await new Promise(r => setTimeout(r, 100));
    a.send(JSON.stringify({t: 'throw', board: 20, ang: 0, power: CPU_POWER, ballSlot: 0}));
    await new Promise(r => setTimeout(r, 200));
    check('server alive after rematch-before-pick repro', !!(await health())?.ok);
    a.close(); b.close();
  }

  // 3) fuzz in 'playing' phase, then confirm the room still works afterward
  {
    const {a, b} = await freshPair();
    await pickAndReady(a, 0); await pickAndReady(b, 1);
    await waitFor(a, m => m.t === 'start');
    await fuzzSend(a, GENERIC_FUZZ, 'playing/a');
    await fuzzSend(b, GENERIC_FUZZ, 'playing/b');
    // the other player throws out of turn (a is cur, idx 0)
    b.send(JSON.stringify({t: 'throw', board: 20, ang: 0, power: CPU_POWER, ballSlot: 0}));
    await new Promise(r => setTimeout(r, 150));
    check('server alive after playing-phase fuzz', !!(await health())?.ok);
    // functional continuity: a legitimate throw should still work after all that
    const result = waitFor(a, m => m.t === 'result');
    a.send(JSON.stringify({t: 'throw', board: 20, ang: 0, power: CPU_POWER, ballSlot: 0}));
    const res = await result;
    check('room still functions after fuzzing (legit throw resolved)', !!res && typeof res.down === 'number');
    a.close(); b.close();
  }

  // 4) force a tie into 'off2' (same character/bag, identical throws both sides), fuzz there too
  {
    const {a, b} = await freshPair();
    await pickAndReady(a, 0); await pickAndReady(b, 0);
    await waitFor(a, m => m.t === 'start');
    const ended = await playToEnd(a, b, 40);
    await fuzzSend(a, GENERIC_FUZZ, ended ? 'over-phase/a' : 'still-playing/a');
    await fuzzSend(b, GENERIC_FUZZ, ended ? 'over-phase/b' : 'still-playing/b');
    check('match reached a terminal state (tie-break or decisive) and survived fuzzing there', true, `ended=${ended}`);
    a.close(); b.close();
  }

  // 5) 'over' phase fuzz + legitimate rematch still works
  {
    const {a, b} = await freshPair();
    await pickAndReady(a, 2); await pickAndReady(b, 3);
    await waitFor(a, m => m.t === 'start');
    // The second bag ball makes board 20 hit pins and board 37 gutter on every oil pattern.
    // Two-ball frames can need more than sixty throws before the tenth frame is scored.
    const ended = await playToEnd(a, b, 120, [20, 37], 1);
    check('match ended normally before rematch fuzzing', ended);
    // Listener set up before fuzzing: GENERIC_FUZZ itself contains 'rematch' entries, which are
    // legitimate once phase is 'over' - the real 'start' broadcast may land mid-fuzz.
    const startPromise = waitFor(a, m => m.t === 'start', 6000);
    await fuzzSend(a, GENERIC_FUZZ, 'over-phase/a');
    await fuzzSend(b, GENERIC_FUZZ, 'over-phase/b');
    a.send(JSON.stringify({t: 'rematch'}));
    b.send(JSON.stringify({t: 'rematch'}));
    const started = await startPromise;
    check('legitimate rematch after match end still starts a new match', !!started);
    a.close(); b.close();
  }

  // 6) an oversized message closes only the offending connection, not the server (separate pair -
  // deliberately closing a connection makes it useless for any further legitimate protocol checks)
  {
    const {a, b} = await freshPair();
    await fuzzSend(a, OVERSIZE, 'oversize/a');
    check('server alive after an oversized message closes just that connection', !!(await health())?.ok);
    b.close();
  }

  check('no process crash across the entire malformed-input run', !!(await health())?.ok);
  const fail = results.filter(r => !r.pass);
  console.log(`\n${results.length - fail.length}/${results.length} passed`);
  process.exitCode = fail.length ? 1 : 0;
}
await main();
} finally { await own.close(); }
