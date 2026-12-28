// Node server: serves the built client and a WebSocket on the same port. In-memory rooms only,
// no database, no accounts. Run `npm run build` first; PORT defaults to 8787.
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
import {freshRack} from '../shared/rules.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(here, '..', 'dist');
const PORT = +(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0'; // production systemd unit sets HOST=127.0.0.1; nginx reverse-proxies to it
const MIME = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.css': 'text/css'};

function serveStatic(req, res) {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/healthz') { res.writeHead(200, {'content-type': 'application/json'}); res.end(JSON.stringify({ok: true, rooms: roomCount()})); return; }
  const p = decodeURIComponent(url.pathname);
  if (p.includes('..')) { res.writeHead(400); res.end('bad path'); return; }
  let file = path.join(DIST, p);
  if (p === '/' || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, {'content-type': MIME[path.extname(file)] || 'application/octet-stream'});
    res.end(data);
  });
}

const server = http.createServer(serveStatic);
const wss = new WebSocketServer({server, path: '/ws'});

function ip(req) { return (req.headers['x-forwarded-for']?.split(',')[0] || req.socket.remoteAddress || '').trim(); }
const num = v => typeof v === 'number' && Number.isFinite(v);
const int4 = v => Number.isInteger(v);
function send(ws, msg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); }

function scheduleTurnTimer(room) {
  clearTimeout(room.turnTimer);
  if (room.phase !== 'playing' && room.phase !== 'off2') return;
  room.turnTimer = setTimeout(() => autoThrow(room), TURN_SECONDS * 1000);
}
function defaultAim(room, idx) {
  const p = room.players[idx];
  return p.lastAim || {board: 20, ang: 0, speed: 2, rev: 0, ballSlot: p.fresh ? 0 : 2};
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
  scheduleTurnTimer(room);
}
function endMatch(room, winner) {
  room.phase = 'over';
  clearTimeout(room.turnTimer);
  room.players.forEach(p => p.rematchWanted = false);
  releaseIpSlot(room);
  room.broadcast({t: 'end', winner, totals: totals(room)});
}
function startMatch(room) {
  room.phase = 'playing'; room.off2 = false; room.cur = 0; room.pins = freshRack();
  room.players.forEach(p => { p.oil = newOil(); p.rolls = []; p.fresh = true; p.extra = null; p.throws = 0; p.lastAim = null; p.ready = false; });
  room.touch();
  room.broadcast({t: 'start', N: room.N, players: room.players.map(p => ({name: p.name, charIdx: p.charIdx, bag: p.bag})), cur: room.cur, pins: room.pins});
  scheduleTurnTimer(room);
}

function rateOk(meta) {
  const now = Date.now();
  meta.times = meta.times.filter(t => now - t < 10000);
  meta.times.push(now);
  return meta.times.length <= MAX_MSGS_PER_10S;
}

wss.on('connection', (ws, req) => {
  const meta = {room: null, idx: null, ip: ip(req), times: []};
  ws.on('message', raw => {
    if (raw.length > MAX_MSG_BYTES) { ws.close(1009, 'too large'); return; }
    if (!rateOk(meta)) { ws.close(1008, 'rate limit'); return; }
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    handle(ws, meta, m);
  });
  ws.on('close', () => {
    if (!meta.room) return;
    const room = meta.room, idx = meta.idx, p = room.players[idx];
    p.connected = false; p.ws = null;
    if (room.phase === 'over') return;
    clearTimeout(p.disconnectTimer);
    p.disconnectTimer = setTimeout(() => {
      if (p.connected || room.phase === 'over') return;
      clearTimeout(room.turnTimer);
      room.phase = 'over';
      releaseIpSlot(room);
      room.send(room.other(idx), {t: 'end', winner: room.other(idx), forfeit: true});
    }, RECONNECT_SECONDS * 1000);
  });
});

function handle(ws, meta, m) {
  const {t} = m;
  if (t === 'create') {
    const {room, error} = createRoom(meta.ip);
    if (error) return send(ws, {t: 'error', code: error});
    const idx = 0, token = randToken();
    Object.assign(room.players[idx], {ws, token, ip: meta.ip, name: String(m.name || '선수1').slice(0, 20), connected: true});
    meta.room = room; meta.idx = idx;
    room.N = m.N === 5 ? 5 : 10;
    send(ws, {t: 'room', code: room.code, you: idx, token});
    return;
  }
  if (t === 'join') {
    const room = getRoom(m.code);
    if (!room) return send(ws, {t: 'error', code: 'room_not_found'});
    const idx = room.players.findIndex(p => !p.token);
    if (idx < 0) return send(ws, {t: 'error', code: 'room_full'});
    const token = randToken();
    Object.assign(room.players[idx], {ws, token, ip: meta.ip, name: String(m.name || '선수2').slice(0, 20), connected: true});
    meta.room = room; meta.idx = idx;
    send(ws, {t: 'room', code: room.code, you: idx, token});
    room.send(room.other(idx), {t: 'opponentJoined', name: room.players[idx].name});
    room.touch();
    return;
  }
  if (t === 'resume') {
    const room = getRoom(m.code);
    if (!room) return send(ws, {t: 'error', code: 'room_not_found'});
    const idx = room.players.findIndex(p => p.token === m.token);
    if (idx < 0) return send(ws, {t: 'error', code: 'bad_token'});
    const p = room.players[idx];
    clearTimeout(p.disconnectTimer); p.ws = ws; p.connected = true;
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
    if (int4(m.speed) && int4(m.rev) && int4(m.ballSlot) && num(m.board) && num(m.ang)) room.players[idx].lastAim = {board: m.board, ang: m.ang, speed: m.speed, rev: m.rev, ballSlot: m.ballSlot};
    return;
  }
  if (t === 'throw') {
    if ((room.phase !== 'playing' && room.phase !== 'off2') || room.cur !== idx) return send(ws, {t: 'error', code: 'not_your_turn'});
    if (!validateThrow(m)) return send(ws, {t: 'error', code: 'bad_throw'});
    room.players[idx].lastAim = {board: m.board, ang: m.ang, speed: m.speed, rev: m.rev, ballSlot: m.ballSlot};
    applyThrow(room, idx, room.players[idx].lastAim);
    return;
  }
  if (t === 'rematch') {
    room.players[idx].rematchWanted = true;
    room.send(room.other(idx), {t: 'opponentRematch'});
    if (room.players.every(p => p.rematchWanted)) startMatch(room);
    return;
  }
  if (t === 'ping') { send(ws, {t: 'pong'}); return; }
}

setInterval(() => sweepIdleRooms(), 60000).unref();

server.listen(PORT, HOST, () => console.log(`hookline server listening on ${HOST}:${PORT}`));
