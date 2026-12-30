// In-memory room/match state. The server is authoritative: every throw is re-simulated here with
// the exact same shared/physics.js + shared/rules.js code the client uses, from the thrower's
// inputs alone - pin counts, score and the oil grid are never trusted from a client.
import {ready, LaneBall, Deck, score, LANE} from '../shared/physics.js';
import {wear} from '../shared/oil.js';
import {PEOPLE, BALLS} from '../shared/data.js';
import {par, powerOf, frameAdvance, freshRack, total, hashOil} from '../shared/rules.js';
import {randomBytes} from 'node:crypto';

await ready;

export const TURN_SECONDS = 20;
export const RECONNECT_SECONDS = 60;
export const IDLE_ROOM_MS = 10 * 60 * 1000;
export const MAX_ROOMS_PER_IP = 20;
export const MAX_MSG_BYTES = 4096;
// Legitimate play alone can be ~5 'aim' messages/sec while a human aims (client throttles to one
// every 200ms) plus throws/pings - that's already up to 50/10s, so the cap needs real headroom
// above normal traffic, not just above a single throw exchange.
export const MAX_MSGS_PER_10S = 150;

const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I/O, less confusable when shared as a link
const rooms = new Map(); // code -> Room
const roomsByIp = new Map(); // ip -> Set<code>

function randCode(len = 4) {
  let s = '';
  for (let i = 0; i < len; i++) s += CODE_LETTERS[(Math.random() * CODE_LETTERS.length) | 0];
  return s;
}
function randToken() {
  return randomBytes(24).toString('base64url');
}

function emptyPlayer() {
  return {
    ws: null, token: null, ip: null, accountId: null, name: '', connected: false,
    charIdx: null, bag: null, oil: null, rolls: [], fresh: true, extra: null, throws: 0,
    lastAim: null, // {board, ang, power, ballSlot} - used for the current turn?s auto-throw
    disconnectTimer: null, disconnectedUntil: null, misses: 0, rematchWanted: false, left: false
  };
}

export class Room {
  constructor(code, ip) {
    this.code = code;
    this.ip = ip;
    this.players = [emptyPlayer(), emptyPlayer()];
    this.N = 10;
    this.cur = 0;
    this.pins = freshRack();
    this.phase = 'lobby'; // lobby -> playing -> (off2 ->) over
    this.off2 = false;
    this.turnTimer = null;
    this.clock = null;
    this.turnId = 0;
    this.end = null;
    this.createdAt = Date.now();
    this.lastActivity = Date.now();
    this.patternKey = null; this.lastPatternKey = null; // S2.1 (in progress): drawn once per match, never repeated on a rematch
  }
  touch() { this.lastActivity = Date.now(); }
  other(i) { return 1 - i; }
  bothConnected() { return this.players[0].connected && this.players[1].connected; }
  bothPicked() { return this.players.every(p => int(p.charIdx, 0, PEOPLE.length - 1) && legalBag(p.bag)); }
  send(i, msg) {
    const p = this.players[i];
    if (p.ws && p.ws.readyState === 1) { try { p.ws.send(JSON.stringify(msg)); } catch {} }
  }
  broadcast(msg) { this.send(0, msg); this.send(1, msg); }
}

export function createRoom(ip) {
  const count = roomsByIp.get(ip)?.size || 0;
  if (count >= MAX_ROOMS_PER_IP) return {error: 'too_many_rooms'};
  let code; do { code = randCode(); } while (rooms.has(code));
  const room = new Room(code, ip);
  rooms.set(code, room);
  if (!roomsByIp.has(ip)) roomsByIp.set(ip, new Set());
  roomsByIp.get(ip).add(code);
  return {room};
}
export function getRoom(code) { return rooms.get(String(code || '').toUpperCase()); }
export function roomCount() { return rooms.size; }
export function hasActiveMatch(id) {
  for (const room of rooms.values()) {
    if ((room.phase === 'playing' || room.phase === 'off2') && room.players.some(player => player.accountId === id)) return true;
  }
  return false;
}
// A finished match no longer counts against its creator's concurrent-room cap (it's just a
// completed in-memory record now, not an active match consuming a slot).
export function releaseIpSlot(room) { roomsByIp.get(room.ip)?.delete(room.code); }

export function sweepIdleRooms(now = Date.now()) {
  const removed = [];
  for (const [code, room] of rooms) {
    if (now - room.lastActivity > IDLE_ROOM_MS) {
      for (const p of room.players) p.ws?.close(1000, 'idle');
      clearTimeout(room.turnTimer);
      room.players.forEach(p => clearTimeout(p.disconnectTimer));
      rooms.delete(code);
      roomsByIp.get(room.ip)?.delete(code);
      removed.push(code);
    }
  }
  return removed;
}

// -- validation -------------------------------------------------------------
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
// A legal bag is exactly 2 non-hard (my) balls + 1 hard ball, no duplicates - same rule the client UI enforces.
function legalBag(bag) {
  if (!Array.isArray(bag) || bag.length !== 3) return false;
  if (!bag.every(b => int(b, 0, BALLS.length - 1))) return false;
  if (new Set(bag).size !== 3) return false;
  return bag.filter(b => BALLS[b].hard).length === 1;
}

export function validateThrow(m) {
  return m && num(m.board, 2, 37) && num(m.ang, -8, 8) && int(m.power, 0, 8) && int(m.ballSlot, 0, 2);
}
export function validatePick(m) {
  return m && int(m.charIdx, 0, PEOPLE.length - 1) && legalBag(m.bag);
}

// -- authoritative throw resolution -----------------------------------------
// Re-simulates the throw server-side from inputs alone (never trusts a client-reported result).
export function resolveThrow(room, playerIdx, aim) {
  const p = room.players[playerIdx];
  const char = PEOPLE[p.charIdx], ball = BALLS[p.bag[aim.ballSlot]];
  const {pow, rev} = powerOf(aim.power);
  const o = par(char, {board: aim.board, ang: aim.ang}, pow, rev);
  const L = new LaneBall(o, ball, p.oil);
  while (L.d < LANE - .3 && !L.gutter) L.step();
  const before = room.pins.filter(Boolean).length;
  let standing;
  if (!L.gutter) {
    const D = new Deck(room.pins, L, char.mass, aim.power);
    let n = 0; while (!D.step() && n++ < 2000);
    standing = D.standing(); D.free();
  } else standing = room.pins;
  wear(p.oil, L.path);
  const left = standing.filter(Boolean).length, down = before - left;

  let frameInfo = null, offResult = null;
  if (room.off2) {
    p.extra = down;
    const o2 = room.players[room.other(playerIdx)];
    if (o2.extra == null) { /* wait for the other player's extra throw */ }
    else if (o2.extra === p.extra) { room.players.forEach(q => q.extra = null); offResult = 'tie-again'; }
    else offResult = p.extra > o2.extra ? playerIdx : room.other(playerIdx);
    room.pins = freshRack();
  } else {
    const left0 = left, fr0 = p.rolls.length;
    frameInfo = frameAdvance(p.rolls, down, left0, p.fresh, room.N);
    p.rolls = frameInfo.rolls;
    p.fresh = frameInfo.nr;
    room.pins = frameInfo.nr ? freshRack() : standing;
  }
  p.throws++;
  return {down, left, standing, gutter: !!L.gutter, path: L.path, frameInfo, offResult, oilHash: hashOil(p.oil)};
}

export function matchOver(room) {
  return room.phase === 'playing' && room.players.every(p => score(p.rolls, room.N)[room.N - 1]?.s != null);
}
export function totals(room) { return room.players.map(p => total(p.rolls, room.N)); }
export { randToken };
