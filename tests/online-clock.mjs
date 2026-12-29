import assert from 'node:assert/strict';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import WebSocket from 'ws';
import {fixture, signup, withTimeout} from './account-fixture.mjs';
import {PROTOCOL, CPU_POWER} from '../shared/rules.js';
import {TURN_SECONDS, RECONNECT_SECONDS} from '../server/rooms.js';

assert.equal(TURN_SECONDS, 20);
assert.equal(RECONNECT_SECONDS, 60);
process.env.HOOKLINE_TEST_TURN_MS = '400';
process.env.HOOKLINE_TEST_RECONNECT_MS = '1200';
const server = await fixture();
const sockets = [];
try {
  const base = await server.start();
  const accounts = [await signup(base), await signup(base), await signup(base)];
  async function socket(account) {
    const ws = new WebSocket(base.replace('http:', 'ws:') + '/ws', {origin: base, headers: {cookie: account.cookie}});
    sockets.push(ws);
    const inbox = [];
    let notify;
    ws.on('message', raw => { inbox.push(JSON.parse(raw)); notify?.(); });
    await withTimeout(once(ws, 'open'));
    return {
      send: message => ws.send(JSON.stringify(message)),
      close: async () => { if (ws.readyState === WebSocket.OPEN) { ws.close(); await once(ws, 'close'); } },
      async next(type, match = () => true, limit = 4000) {
        const end = Date.now() + limit;
        let index;
        while ((index = inbox.findIndex(m => m.t === type && match(m))) === -1) {
          const remaining = end - Date.now();
          assert.ok(remaining > 0, 'Missing ' + type);
          await withTimeout(new Promise(resolve => { notify = resolve; }), remaining)
            .catch(() => assert.fail('Missing ' + type));
          notify = null;
        }
        return inbox.splice(index, 1)[0];
      }
    };
  }
  const aim = {board: 20, ang: 8, power: CPU_POWER, ballSlot: 0};
  const startPacket = {protocol: PROTOCOL};
  async function match() {
    const a = await socket(accounts[0]), b = await socket(accounts[1]);
    a.send({t: 'create', N: 5, ...startPacket});
    const seat = await a.next('room');
    b.send({t: 'join', code: seat.code, ...startPacket});
    const second = await b.next('room');
    for (const [index, p] of [a, b].entries()) {
      p.send({t: 'pick', charIdx: index, bag: [2, 3, 0]});
      p.send({t: 'ready'});
    }
    await Promise.all([a.next('start'), b.next('start')]);
    return {players: [a, b], seats: [seat, second], a, b, seat};
  }
  async function manual(game, turn, overrides = {}) {
    game.players[turn].send({t: 'throw', ...aim, ...overrides});
    const result = await game.a.next('result');
    assert.equal(result.by, turn);
    return result.cur;
  }
  async function auto(game, turn, firstAim) {
    const active = game.players[turn];
    if (firstAim) active.send({t: 'aim', ...firstAim});
    active.send({t: 'aimReady'});
    const clock = (await game.a.next('clock', m => m.clock?.by === turn)).clock;
    assert.ok(clock.remainingMs > 0 && clock.remainingMs <= 400);
    const input = await game.a.next('throwInput', m => m.by === turn && m.auto);
    const result = await game.a.next('result');
    if (firstAim) assert.deepEqual([input.board, input.ang, input.ballSlot], [firstAim.board, firstAim.ang, firstAim.ballSlot]);
    else assert.deepEqual([input.board, input.ang], [20, 0]);
    return result.cur;
  }
  async function moveTo(game, turn, by) {
    for (let count = 0; turn !== by && count < 3; count++) turn = await manual(game, turn);
    assert.equal(turn, by);
    return turn;
  }

  const game = await match();
  let turn = await auto(game, 0, aim);
  turn = await moveTo(game, turn, 0);
  turn = await auto(game, 0);
  turn = await moveTo(game, turn, 0);
  turn = await manual(game, turn);
  turn = await moveTo(game, turn, 0);
  turn = await auto(game, 0);
  turn = await moveTo(game, turn, 0);
  turn = await auto(game, 0);
  turn = await moveTo(game, turn, 0);
  game.a.send({t: 'aimReady'});
  assert.equal((await game.a.next('end')).reason, 'missed');
  assert.equal((await game.b.next('end')).winner, 1);
  console.log('PASS automatic aim, neutral reset, manual reset, third consecutive miss forfeits');

  game.a.send({t: 'rematch'});
  assert.deepEqual((await game.b.next('rematchState')).wanted, [true, false]);
  game.b.send({t: 'rematch'});
  await Promise.all([game.a.next('start'), game.b.next('start')]);
  game.a.send({t: 'leave'});
  assert.equal((await game.b.next('end')).reason, 'left');
  game.b.send({t: 'rematch'});
  await game.b.next('rematchRefused');
  const outsider = await socket(accounts[2]);
  outsider.send({t: 'join', ...startPacket, code: game.seat.code});
  assert.equal((await outsider.next('error')).code, 'room_closed');
  outsider.send({t: 'join', ...startPacket, code: '_'});
  assert.equal((await outsider.next('error')).code, 'room_not_found');
  console.log('PASS rematch requires both, explicit departure, refused rematch, closed and missing rooms');

  const connected = await match();
  outsider.send({t: 'join', ...startPacket, code: connected.seat.code});
  assert.equal((await outsider.next('error')).code, 'room_full');
  connected.a.send({t: 'aimReady'});
  await connected.a.next('clock', m => m.clock);
  await connected.b.close();
  const waiting = await connected.a.next('connection', m => m.waiting.length > 0);
  assert.equal(waiting.waiting[0].by, 1);
  assert.ok(waiting.waiting[0].remainingMs > 0 && waiting.waiting[0].remainingMs <= 1200);
  await delay(550); // More than an entire turn; the paused clock still has time.
  const resumed = await socket(accounts[1]);
  resumed.send({t: 'resume', ...startPacket, code: connected.seats[1].code, token: connected.seats[1].token});
  const sync = await resumed.next('resync');
  assert.equal(sync.phase, 'playing');
  assert.deepEqual(sync.players.map(p => p.rolls), [[], []]);
  assert.ok(sync.clock.remainingMs > 0 && sync.clock.remainingMs <= 400);
  await resumed.close();
  const lost = await connected.a.next('end');
  assert.equal(lost.reason, 'timeout');
  assert.equal(lost.winner, 0);
  console.log('PASS full room, paused turn, return, and disconnect loss');
} finally {
  await Promise.all(sockets.map(ws => ws.terminate()));
  await server.close();
}
