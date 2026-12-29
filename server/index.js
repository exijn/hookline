// Node server: serves the built client and a WebSocket on the same port.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {WebSocketServer} from 'ws';
import {
  createRoom, getRoom, sweepIdleRooms, roomCount, validateThrow, validatePick, resolveThrow, matchOver, totals,
  randToken, releaseIpSlot, TURN_SECONDS, RECONNECT_SECONDS, MAX_MSG_BYTES, MAX_MSGS_PER_10S
} from './rooms.js';
import {newOil} from '../shared/physics.js';
import {freshRack, PROTOCOL, CPU_POWER} from '../shared/rules.js';
import {createAccounts, clientIp} from './accounts.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(here, '..', 'dist');
const PORT = +(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0'; // production systemd unit sets HOST=127.0.0.1; nginx reverse-proxies to it
const MIME = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.css': 'text/css'};
const accounts = await createAccounts();

async function serveStatic(req, res) {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/healthz') { res.writeHead(200, {'content-type': 'application/json'}); res.end(JSON.stringify({ok: true, rooms: roomCount()})); return; }
    if (await accounts.handle(req, res, url.pathname)) return;
    let p;
    try { p = decodeURIComponent(url.pathname); } catch { res.writeHead(400); res.end('bad url'); return; }
    if (p.includes('..')) { res.writeHead(400); res.end('bad path'); return; }
    let file = path.join(DIST, p);
    if (p === '/' || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, {'content-type': MIME[path.extname(file)] || 'application/octet-stream'});
      res.end(data);
    });
  } catch (e) {
    console.error('request error:', e);
    try { if (!res.headersSent) res.writeHead(400); res.end('bad request'); } catch {}
  }
}

const server = http.createServer(serveStatic);
const wss = new WebSocketServer({server, path: '/ws', verifyClient(info, done) {
  if (!accounts.originAllowed(info.req)) return done(false, 403);
  const a = accounts.auth(info.req);
  if (!a) return done(false, accounts.isAvailable() ? 401 : 503);
  info.req.account = a; done(true);
}});

const num = v => typeof v === 'number' && Number.isFinite(v);
const int4 = v => Number.isInteger(v);
function send(ws, msg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); }
// One bad message, request, or timer firing must never take down the whole process (and every
// other room with it) - every entry point that runs on untrusted or delayed input goes through this.
function safe(label, fn) {
  try { fn(); } catch (e) { console.error(`${label} error:`, e); }
}

function scheduleTurnTimer(room) {
  clearTimeout(room.turnTimer);
  if (room.phase !== 'playing' && room.phase !== 'off2') return;
  room.turnTimer = setTimeout(() => safe('auto-throw', () => autoThrow(room)), TURN_SECONDS * 1000);
}
// The 40s clock is meant to be "40s to aim", not "40s including the few seconds of roll/deck/clear
// animation the client is still showing for the previous throw". The real countdown only starts once
// the current player's own client signals it has reached its 'aim' state (the 'aimReady' message).
// AIM_READY_GRACE_MS is the safe upper limit: if that signal never arrives (old client, lost
// message, bug), the real countdown starts anyway so nobody can stall the match indefinitely.
const AIM_READY_GRACE_MS = 8000;
function armTurnTimer(room) {
  clearTimeout(room.turnTimer);
  if (room.phase !== 'playing' && room.phase !== 'off2') return;
  room.turnTimer = setTimeout(() => safe('turn-timer-fallback', () => scheduleTurnTimer(room)), AIM_READY_GRACE_MS);
}
function defaultAim(room, idx) {
  const p = room.players[idx];
  return p.lastAim || {board: 20, ang: 0, power: CPU_POWER, ballSlot: p.fresh ? 0 : 2};
}
function autoThrow(room) {
  const idx = room.cur;
  if (!room.players[idx]) return;
  applyThrow(room, idx, defaultAim(room, idx), true);
}
function applyThrow(room, idx, aim, auto = false) {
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
  armTurnTimer(room);
}
function endMatch(room, winner) {
  room.phase = 'over';
  clearTimeout(room.turnTimer);
  room.players.forEach(p => p.rematchWanted = false);
  releaseIpSlot(room);
  room.broadcast({t: 'end', winner, totals: totals(room)});
}
function startMatch(room) {
  if (!room.bothPicked()) return; // defensive: never start without two valid, legal picks
  room.phase = 'playing'; room.off2 = false; room.cur = 0; room.pins = freshRack();
  room.players.forEach(p => { p.oil = newOil(); p.rolls = []; p.fresh = true; p.extra = null; p.throws = 0; p.lastAim = null; p.ready = false; });
  room.touch();
  room.broadcast({t: 'start', N: room.N, players: room.players.map(p => ({name: p.name, charIdx: p.charIdx, bag: p.bag})), cur: room.cur, pins: room.pins});
  armTurnTimer(room);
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
    if (room.phase === 'over') return;
    clearTimeout(p.disconnectTimer);
    p.disconnectTimer = setTimeout(() => safe('disconnect-timeout', () => {
      if (p.connected || room.phase === 'over') return;
      clearTimeout(room.turnTimer);
      room.phase = 'over';
      releaseIpSlot(room);
      room.send(room.other(idx), {t: 'end', winner: room.other(idx), forfeit: true});
    }), RECONNECT_SECONDS * 1000);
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
    clearTimeout(p.disconnectTimer); p.ws = ws; p.connected = true;
    if (previous && previous !== ws) previous.close(1008, 'connection replaced');
    meta.room = room; meta.idx = idx;
    send(ws, {
      t: 'resync', code: room.code, you: idx, phase: room.phase, N: room.N, cur: room.cur, pins: room.pins,
      players: room.players.map(q => ({name: q.name, charIdx: q.charIdx, bag: q.bag, rolls: q.rolls, connected: q.connected, fresh: q.fresh, oil: q.oil ? Array.from(q.oil) : null}))
    });
    room.send(room.other(idx), {t: 'opponentReconnected'});
    room.touch();
    return;
  }
  if (!meta.room) return;
  const room = meta.room, idx = meta.idx;
  if (room.players[idx].ws !== ws) return;
  if (t === 'pick') {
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
  if (t === 'aim') {
    if (int4(m.power) && int4(m.ballSlot) && num(m.board) && num(m.ang)) room.players[idx].lastAim = {board: m.board, ang: m.ang, power: m.power, ballSlot: m.ballSlot};
    return;
  }
  if (t === 'throw') {
    if ((room.phase !== 'playing' && room.phase !== 'off2') || room.cur !== idx) return send(ws, {t: 'error', code: 'not_your_turn'});
    if (!validateThrow(m)) return send(ws, {t: 'error', code: 'bad_throw'});
    room.players[idx].lastAim = {board: m.board, ang: m.ang, power: m.power, ballSlot: m.ballSlot};
    applyThrow(room, idx, room.players[idx].lastAim);
    return;
  }
  if (t === 'rematch') {
    if (room.phase !== 'over') return send(ws, {t: 'error', code: 'not_over'});
    room.players[idx].rematchWanted = true;
    room.send(room.other(idx), {t: 'opponentRematch'});
    if (room.players.every(p => p.rematchWanted)) startMatch(room);
    return;
  }
  if (t === 'aimReady') {
    // The current player's client has reached its own 'aim' state - start the real 40s clock now
    // instead of the moment the result was sent (while they may still be watching the previous
    // throw's animation). Ignored if it's not actually their turn (stale/late message).
    if (room.cur === idx && (room.phase === 'playing' || room.phase === 'off2')) scheduleTurnTimer(room);
    return;
  }
  if (t === 'ping') { send(ws, {t: 'pong'}); return; }
}

setInterval(() => sweepIdleRooms(), 60000).unref();

server.listen(PORT, HOST, () => console.log(`hookline server listening on ${HOST}:${server.address().port}`));
