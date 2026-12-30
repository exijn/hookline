import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clutchLine} from '../shared/rules.js';

test('strike reverses the lead when behind by less than 10', () => {
  const my = Array(18).fill(0); // 9 frames, all gutters: live 0
  const opp = [...Array(16).fill(0), 0, 5]; // live 5
  assert.equal(clutchLine(my, opp, true, 10), '스트라이크면 역전!');
});

test('no line when a strike would not be enough to take the lead', () => {
  const my = Array(18).fill(0); // live 0
  const opp = [...Array(16).fill(0), 0, 10]; // live 10: a strike (live 10) only ties, not a reversal
  assert.equal(clutchLine(my, opp, true, 10), null);
});

test('exactly 8 pins ties, even though a strike would also reverse it', () => {
  // Frame 9 is a strike with its bonus still pending (live 10 before this throw). Appending 8
  // scores both frame 9's bonus and frame 10 itself (18 + 8 = 26), so opp needs live 26 exactly.
  const my = [...Array(16).fill(0), 10];
  const opp = [...Array(12).fill(0), 0, 9, 0, 9, 0, 8];
  assert.equal(clutchLine(my, opp, true, 10), '8핀이면 동점!');
});

test('converting the spare secures the win', () => {
  const my = [...Array(16).fill(0), 7]; // frame 9: 7 down, 3 standing, live 7
  const opp = [...Array(16).fill(0), 0, 9]; // live 9, just below the 10 a spare gives
  assert.equal(clutchLine(my, opp, false, 3), '스페어면 승리!');
});

test('no line when the spare would not be enough', () => {
  const my = [...Array(16).fill(0), 7];
  const opp = [...Array(14).fill(0), 0, 9, 0, 2]; // live 11, a spare (10) is not enough
  assert.equal(clutchLine(my, opp, false, 3), null);
});
