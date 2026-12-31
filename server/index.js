// Node server: serves the built client and a WebSocket on the same port.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomInt} from 'node:crypto';
import {createHash} from 'node:crypto';
import {brotliCompress, constants as zlibConstants, gzip} from 'node:zlib';
import {promisify} from 'node:util';
import {WebSocketServer} from 'ws';
import {
  createRoom, getRoom, sweepIdleRooms, roomCount, validateThrow, validatePick, resolveThrow, matchOver, totals,
  randToken, releaseIpSlot, hasActiveMatch, TURN_SECONDS, RECONNECT_SECONDS, MAX_MSG_BYTES, MAX_MSGS_PER_10S
} from './rooms.js';
import {newOil, drawPattern} from '../shared/oil.js';
import {makeRng} from '../shared/rng.js';
import {freshRack, PROTOCOL, CPU_POWER} from '../shared/rules.js';
import {createAccounts, clientIp} from './accounts.js';
import {handleClientError} from './client-errors.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(here, '..', 'dist');
const PORT = +(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0'; // production systemd unit sets HOST=127.0.0.1; nginx reverse-proxies to it
const MIME = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.css': 'text/css', '.opus': 'audio/ogg', '.mp3': 'audio/mpeg', '.webp': 'image/webp'};
const compressed = new Map();
const brotli = promisify(brotliCompress), zip = promisify(gzip);
const compressible = /\.(?:js|mjs|css|json|svg|html)$/i;
const hashed = /\/[\w.-]+-[A-Za-z0-9_-]{8,}\.[\w]+$/;
const etag = data => '"' + createHash('sha256').update(data).digest('hex').slice(0, 24) + '"';
const cacheControl = p => hashed.test(p) ? 'public, max-age=31536000, immutable' : 'public, no-cache';
function staticEntry(file) {
  if (!compressed.has(file)) compressed.set(file, fs.promises.readFile(file).then(async raw => {
    const [br, gzip] = await Promise.all([brotli(raw, {params: {[zlibConstants.BROTLI_PARAM_QUALITY]: 4}}), zip(raw)]);
    return {raw, br, gzip, tags: {raw: etag(raw), br: etag(br), gzip: etag(gzip)}};
  }).catch(e => { compressed.delete(file); throw e; }));
  return compressed.get(file);
}
function notModified(req, tag) { return req.headers['if-none-match']?.split(',').some(value => value.trim() === tag || value.trim() === 'W/' + tag || value.trim() === '*'); }
const accounts = await createAccounts({isPlaying: hasActiveMatch});

async function serveStatic(req, res) {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/healthz') { res.writeHead(200, {'content-type': 'application/json'}); res.end(JSON.stringify({ok: true, rooms: roomCount()})); return; }
    if (url.pathname === '/api/client-error') { handleClientError(req, res); return; }
    if (await accounts.handle(req, res, url.pathname)) return;
    let p;
    try { p = decodeURIComponent(url.pathname); } catch { res.writeHead(400); res.end('bad url'); return; }
    if (p.includes('..')) { res.writeHead(400); res.end('bad path'); return; }
    let file = path.join(DIST, p);
    if (p === '/' || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
    const type = MIME[path.extname(file)] || 'application/octet-stream';
    const headers = {'content-type': type, 'cache-control': cacheControl(p)};
    if (compressible.test(file)) {
      const entry = await staticEntry(file);
      const accept = req.headers['accept-encoding'] || '';
      const encoding = /\bbr\b/.test(accept) ? 'br' : /\bgzip\b/.test(accept) ? 'gzip' : 'raw';
      const data = entry[encoding];
      headers.vary = 'Accept-Encoding';
      if (encoding !== 'raw') headers['content-encoding'] = encoding;
      headers.etag = entry.tags[encoding];
      if (notModified(req, headers.etag)) { res.writeHead(304, headers); res.end(); return; }
      headers['content-length'] = data.length;
      res.writeHead(200, headers); res.end(req.method === 'HEAD' ? undefined : data);
      return;
    }
    const stat = await fs.promises.stat(file);
    const tag = `W/"${stat.size.toString(16)}-${Math.trunc(stat.mtimeMs).toString(16)}"`;
    headers.etag = tag;
    if (notModified(req, tag)) { res.writeHead(304, headers); res.end(); return; }
    const range = /\.(?:opus|mp3)$/i.test(file) && req.headers.range;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      let start = match?.[1] ? Number(match[1]) : 0;
      let end = match?.[2] ? Number(match[2]) : stat.size - 1;
      if (match && !match[1] && match[2]) start = Math.max(0, stat.size - Number(match[2]));
      if (!match || start > end || start >= stat.size || !Number.isSafeInteger(start) || !Number.isSafeInteger(end)) {
        res.writeHead(416, {...headers, 'content-range': `bytes */${stat.size}`}); res.end(); return;
      }
      end = Math.min(end, stat.size - 1);
      res.writeHead(206, {...headers, 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${stat.size}`, 'content-length': end - start + 1});
      if (req.method === 'HEAD') res.end(); else fs.createReadStream(file, {start, end}).pipe(res);
      return;
    }
    res.writeHead(200, {...headers, ...(type.startsWith('audio/') ? {'accept-ranges': 'bytes'} : {}), 'content-length': stat.size});
    if (req.method === 'HEAD') res.end(); else fs.createReadStream(file).pipe(res);
  } catch (e) {
    console.error('request error:', e);
    try { if (!res.headersSent) res.writeHead(e.code === 'ENOENT' ? 404 : 400); res.end(e.code === 'ENOENT' ? 'not found' : 'bad request'); } catch {}
  }
}

const server = http.createServer(serveStatic);
const wss = new WebSocketServer({server, path: '/ws', verifyClient(info, done) {
  if (!accounts.originAllowed(info.req)) return done(false, 403);
  const a = accounts.auth(info.req);
  if (!a) return done(false, accounts.isAvailable() ? 401 : 503);
  info.req.account = a; done(true);
}});

function send(ws, msg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); }
// One bad message, request, or timer firing must never take down the whole process (and every
// other room with it) - every entry point that runs on untrusted or delayed input goes through this.
function safe(label, fn) {
  try { fn(); } catch (e) { console.error(`${label} error:`, e); }
}

// Local integration tests can shorten delays without changing production clock rules.
function duration(name, fallback) {
  const value = Number(process.env[name]);
  return process.env.NODE_ENV === 'test' && Number.isFinite(value) && value > 0 ? value : fallback;
}
const TURN_MS = duration('HOOKLINE_TEST_TURN_MS', TURN_SECONDS * 1000);
const RECONNECT_MS = duration('HOOKLINE_TEST_RECONNECT_MS', RECONNECT_SECONDS * 1000);
const AIM_READY_GRACE_MS = 8000;
const playing = room => room.phase === 'playing' || room.phase === 'off2';

function clockInfo(room) {
  const c = room.clock;
  if (!c || c.phase !== 'throw' || !c.endsAt) return null;
  return {by: room.cur, remainingMs: Math.max(0, c.endsAt - Date.now())};
}

function waitingInfo(room) {
  return room.players.flatMap((p, by) => p.disconnectedUntil ?
    [{by, remainingMs: Math.max(0, p.disconnectedUntil - Date.now())}] : []);
}

function resyncInfo(room, idx) {
  return {
    t: 'resync', turn: room.turnId, clock: clockInfo(room), waiting: waitingInfo(room), end: room.end,
    rematch: room.players.map(q => q.rematchWanted), rematchRefused: room.players.some(q => q.left), code: room.code, you: idx, phase: room.phase, N: room.N, cur: room.cur, pins: room.pins, pattern: room.patternKey, seed: room.matchSeed,
    players: room.players.map(q => ({name: q.name, charIdx: q.charIdx, bag: q.bag, rolls: q.rolls, connected: q.connected, fresh: q.fresh, oil: q.oil ? Array.from(q.oil) : null}))
  };
}

function scheduleClock(room, phase, remaining) {
  clearTimeout(room.turnTimer);
  const running = playing(room) && room.bothConnected();
  const clock = {phase, endsAt: running ? Date.now() + remaining : null, remaining};
  room.clock = clock;
  if (running) room.turnTimer = setTimeout(() => safe('turn deadline', () => {
    if (room.clock !== clock) return;
    if (phase === 'ready') scheduleClock(room, 'throw', TURN_MS);
    else autoThrow(room);
  }), remaining);
  room.broadcast({t: 'clock', clock: clockInfo(room), turn: room.turnId});
}

function armTurn(room) {
  room.turnId++;
  scheduleClock(room, 'ready', AIM_READY_GRACE_MS);
}
function pauseClock(room) {
  const c = room.clock;
  if (c?.endsAt) scheduleClock(room, c.phase, Math.max(0, c.endsAt - Date.now()));
}
function defaultAim(room, idx) {
  const p = room.players[idx];
  return p.lastAim || {board: 20, ang: 0, power: CPU_POWER, ballSlot: p.fresh ? 0 : 1};
}
function autoThrow(room) {
  const idx = room.cur;
  if (!playing(room) || !room.bothConnected()) return;
  if (++room.players[idx].misses >= 3) {
    endMatch(room, room.other(idx), 'missed');
    return;
  }
  applyThrow(room, idx, defaultAim(room, idx), true);
}
function applyThrow(room, idx, aim, auto = false) {
  if (!auto) room.players[idx].misses = 0;
  room.players[idx].lastAim = null;
  const result = resolveThrow(room, idx, aim);
  room.touch();
  room.broadcast({t: 'throwInput', by: idx, ...aim, auto});

  let note = null, winner = null;
  if (room.off2) {
    if (result.offResult === 'tie-again') { note = '또 동점, 한 번 더 던집니다'; room.cur = 0; }
    else if (typeof result.offResult === 'number') winner = result.offResult;
    else room.cur = room.other(idx);
  } else if (matchOver(room)) {
    const ts = totals(room);
    if (ts[0] === ts[1]) {
      room.off2 = true; room.phase = 'off2'; room.players.forEach(p => { p.extra = null; p.fresh = true; });
      note = '동점, 한 번씩 더 던져 승부를 가립니다'; room.cur = 0;
    } else winner = ts[0] > ts[1] ? 0 : 1;
  } else if (result.frameInfo.fd) room.cur = room.other(idx);

  room.broadcast({
    t: 'result', by: idx, down: result.down, standing: result.standing, gutter: result.gutter,
    oilHash: result.oilHash, rolls: room.players.map(p => p.rolls), pins: room.pins, cur: room.cur, note
  });
  if (winner != null) { endMatch(room, winner); return; }
  armTurn(room);
}
function endMatch(room, winner, reason = null) {
  if (room.phase === 'over') return;
  room.phase = 'over';
  clearTimeout(room.turnTimer);
  room.clock = null;
  room.players.forEach(p => {
    p.rematchWanted = false;
    clearTimeout(p.disconnectTimer);
    p.disconnectedUntil = null;
  });
  releaseIpSlot(room);
  room.end = {t: 'end', winner, totals: totals(room), forfeit: !!reason, reason};
  const record = winner == null ? Promise.resolve() :
    accounts.recordMatch(room.matchId, room.players.map(p => p.accountId), winner, room.end.totals, !!reason)
      .catch(() => console.error('online record unavailable'));
  void record.then(() => room.broadcast(room.end));
}
function leaveRoom(room, idx) {
  const p = room.players[idx];
  p.left = true;
  p.connected = false;
  p.rematchWanted = false;
  if (playing(room)) endMatch(room, room.players[room.other(idx)].connected ? room.other(idx) : null, 'left');
  else if (room.phase === 'lobby') {
    room.phase = 'over';
    releaseIpSlot(room);
    room.send(room.other(idx), {t: 'error', code: 'room_closed'});
  } else room.broadcast({t: 'rematchRefused'});
}
function startMatch(room) {
  if (!room.bothPicked() || !room.bothConnected() || room.players.some(p => p.left)) return; // defensive: never start without two valid, legal picks
  room.end = null; room.matchId = randToken();
  room.phase = 'playing'; room.off2 = false; room.cur = 0; room.pins = freshRack();
  // The server owns the match seed and makes the one uniform pattern draw.
  room.matchSeed = randomInt(0x100000000);
  room.patternKey = drawPattern(makeRng(room.matchSeed), room.lastPatternKey); room.lastPatternKey = room.patternKey;
  room.players.forEach(p => { p.oil = newOil(room.patternKey); p.rolls = []; p.fresh = true; p.extra = null; p.throws = 0; p.lastAim = null; p.ready = false; p.misses = 0; p.rematchWanted = false; });
  room.touch();
  room.broadcast({t: 'start', N: room.N, seed: room.matchSeed, pattern: room.patternKey, players: room.players.map(p => ({name: p.name, charIdx: p.charIdx, bag: p.bag})), cur: room.cur, pins: room.pins});
  armTurn(room);
}

function rateOk(meta) {
  const now = Date.now();
  meta.times = meta.times.filter(t => now - t < 10000);
  meta.times.push(now);
  return meta.times.length <= MAX_MSGS_PER_10S;
}

wss.on('connection', (ws, req) => {
  const meta = {room: null, idx: null, ip: clientIp(req), accountId: req.account.id, times: []};
  ws.on('message', raw => safe('message', () => {
    if (accounts.auth(req)?.id !== meta.accountId) { ws.close(1008, 'login required'); return; }
    if (raw.length > MAX_MSG_BYTES) { ws.close(1009, 'too large'); return; }
    if (!rateOk(meta)) { ws.close(1008, 'rate limit'); return; }
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    handle(ws, meta, m);
  }));
  ws.on('close', () => safe('close', () => {
    if (!meta.room) return;
    const room = meta.room, idx = meta.idx, p = room.players[idx];
    if (p.ws !== ws) return;
    p.connected = false; p.ws = null;
    if (p.left) return;
    if (room.phase === 'over') {
      leaveRoom(room, idx);
      return;
    }
    p.disconnectedUntil = Date.now() + RECONNECT_MS;
    pauseClock(room);
    room.broadcast({t: 'connection', waiting: waitingInfo(room)});
    clearTimeout(p.disconnectTimer);
    p.disconnectTimer = setTimeout(() => safe('disconnect-timeout', () => {
      if (p.connected || room.phase === 'over') return;
      if (room.phase === 'lobby') leaveRoom(room, idx);
      else {
        const other = room.other(idx);
        p.left = true;
        endMatch(room, room.players[other].connected ? other : null, 'timeout');
      }
    }), RECONNECT_MS);

  }));
});

function handle(ws, meta, m) {
  const {t} = m;
  // An old open tab (stale bundle, pre-power-gauge protocol) must be told to reload rather than
  // send throws the server can no longer validate - see shared/rules.js#PROTOCOL.
  if ((t === 'create' || t === 'join' || t === 'resume') && m.protocol !== PROTOCOL) return send(ws, {t: 'error', code: 'stale_client'});
  if (t === 'create') {
    if (meta.room) return send(ws, {t: 'error', code: 'already_in_room'});
    const {room, error} = createRoom(meta.ip);
    if (error) return send(ws, {t: 'error', code: error});
    const idx = 0, token = randToken();
    Object.assign(room.players[idx], {ws, token, ip: meta.ip, accountId: meta.accountId, name: meta.accountId, connected: true});
    meta.room = room; meta.idx = idx;
    room.N = m.N === 5 ? 5 : 10;
    send(ws, {t: 'room', code: room.code, you: idx, token, names: room.players.map(p => p.name || null)});
    return;
  }
  if (t === 'join') {
    if (meta.room) return send(ws, {t: 'error', code: 'already_in_room'});
    const room = getRoom(m.code);
    if (!room) return send(ws, {t: 'error', code: 'room_not_found'});
    if (room.phase === 'over') return send(ws, {t: 'error', code: 'room_closed'});
    if (room.players.some(p => p.accountId === meta.accountId)) return send(ws, {t: 'error', code: 'same_account'});
    const idx = room.players.findIndex(p => !p.token);
    if (idx < 0) return send(ws, {t: 'error', code: 'room_full'});
    const token = randToken();
    Object.assign(room.players[idx], {ws, token, ip: meta.ip, accountId: meta.accountId, name: meta.accountId, connected: true});
    meta.room = room; meta.idx = idx;
    send(ws, {t: 'room', code: room.code, you: idx, token, names: room.players.map(p => p.name || null)});
    room.send(room.other(idx), {t: 'opponentJoined', name: room.players[idx].name});
    room.touch();
    return;
  }
  if (t === 'resume') {
    if (meta.room) return send(ws, {t: 'error', code: 'already_in_room'});
    const room = getRoom(m.code);
    if (!room) return send(ws, {t: 'error', code: 'room_not_found'});
    const idx = room.players.findIndex(p => p.token && p.token === m.token && p.accountId === meta.accountId);
    if (idx < 0) return send(ws, {t: 'error', code: 'bad_token'});
    const p = room.players[idx];
    const previous = p.ws;
    if (room.phase === 'over' && !room.end) return send(ws, {t: 'error', code: 'room_closed'});
    if (p.left && room.phase !== 'over') return send(ws, {t: 'error', code: 'room_closed'});
    clearTimeout(p.disconnectTimer);
    p.disconnectedUntil = null;
    p.ws = ws; p.connected = true;
    if (previous && previous !== ws) previous.close(1008, 'connection replaced');
    meta.room = room; meta.idx = idx;
    if (room.bothConnected() && room.clock && !room.clock.endsAt) {
      scheduleClock(room, room.clock.phase, room.clock.remaining);
    }
    send(ws, resyncInfo(room, idx));
    room.send(room.other(idx), {t: 'clock', clock: clockInfo(room), turn: room.turnId});
    room.send(room.other(idx), {t: 'connection', waiting: waitingInfo(room)});
    room.touch();
    return;
  }
  if (!meta.room) return;
  const room = meta.room, idx = meta.idx;
  if (room.players[idx].ws !== ws) return;
  if (t === 'snapshot') { send(ws, resyncInfo(room, idx)); return; }
  if (t === 'leave') {
    leaveRoom(room, idx);
    ws.close(1000, 'left');
    return;
  }
  if (t === 'pick') {
    if (room.phase !== 'lobby') return;
    if (!validatePick(m)) return send(ws, {t: 'error', code: 'bad_pick'});
    room.players[idx].charIdx = m.charIdx; room.players[idx].bag = m.bag;
    room.touch();
    room.send(room.other(idx), {t: 'opponentPicked', charIdx: m.charIdx, bag: m.bag});
    return;
  }
  if (t === 'ready') {
    room.players[idx].ready = true;
    if (room.phase === 'lobby' && room.bothPicked() && room.players.every(p => p.ready)) startMatch(room);
    return;
  }
  const currentTurn = m.turn == null || m.turn === room.turnId;
  if (t === 'aim') {
    if (currentTurn && playing(room) && room.bothConnected() && room.cur === idx && validateThrow(m)) room.players[idx].lastAim = {board: m.board, ang: m.ang, power: m.power, ballSlot: m.ballSlot};
    return;
  }
  if (t === 'throw') {
    if (!playing(room) || !room.bothConnected() || room.cur !== idx) return send(ws, {t: 'error', code: 'not_your_turn'});
    if (!currentTurn) return send(ws, {t: 'error', code: 'turn_expired'});
    if (!validateThrow(m)) return send(ws, {t: 'error', code: 'bad_throw'});
    if (room.clock?.phase === 'throw' && Date.now() >= room.clock.endsAt) {
      autoThrow(room);
      return;
    }
    room.players[idx].lastAim = {board: m.board, ang: m.ang, power: m.power, ballSlot: m.ballSlot};
    applyThrow(room, idx, room.players[idx].lastAim);
    return;
  }
  if (t === 'rematch') {
    if (room.phase !== 'over') return send(ws, {t: 'error', code: 'not_over'});
    if (!room.bothConnected() || room.players.some(p => p.left)) return send(ws, {t: 'rematchRefused'});
    room.players[idx].rematchWanted = true;
    room.broadcast({t: 'rematchState', wanted: room.players.map(p => p.rematchWanted)});
    if (room.players.every(p => p.rematchWanted)) startMatch(room);
    return;
  }
  if (t === 'aimReady') {
    if (currentTurn && room.cur === idx && playing(room) && room.bothConnected() && room.clock?.phase === 'ready') {
      scheduleClock(room, 'throw', TURN_MS);
    }
    return;
  }
  if (t === 'ping') { send(ws, {t: 'pong'}); return; }
}

setInterval(() => sweepIdleRooms(), 60000).unref();

server.listen(PORT, HOST, () => console.log(`hookline server listening on ${HOST}:${server.address().port}`));
