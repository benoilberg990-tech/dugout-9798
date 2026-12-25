// Asking the board for money: transfer funds from spare cash, wages up to what the club can
// afford, only when confidence is high enough, once every ASK.every weeks for each budget.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { startCareer } from '../js/core/season.js';
import { ASK, afford, askBoard, askWait, boardView, estCrowd } from '../js/core/finance.js';
import { bill, me } from '../js/core/model.js';

beforeEach(() => {
  genWorld(11);
  startCareer(S.cl.filter(c => c.d === 1)[5].id, 'Test', 'club');
});

test('confidence too low: no, a little confidence lost, and no asking again for a while', () => {
  S.conf = ASK.conf - 1;
  const tb = me().tb,
    v = askBoard('t');
  assert.ok(v.why);
  assert.equal(me().tb, tb);
  assert.equal(S.conf, ASK.conf - 1 - ASK.cost);
  assert.equal(askWait('t'), ASK.every);
  assert.equal(askBoard('t'), null, 'asked too soon');
  assert.equal(askWait('w'), 0, 'the other budget is separate');
  assert.match(S.msg[0].b, /said no/);
});

test('transfer funds come from cash not already in the budget', () => {
  S.conf = 70;
  const c = me();
  c.bal = c.tb + 2e6;
  const tb = c.tb,
    v = askBoard('t');
  assert.equal(v.add, 5e5);
  assert.equal(c.tb, tb + 5e5);
  assert.equal(S.conf, 70, 'a yes costs nothing');
  c.bal = c.tb; // everything already in the budget
  S.ba.t = -99;
  assert.ok(boardView('t').why);
});

test('wages rise by a tenth at most, never past what the club can afford, and only when needed', () => {
  S.conf = 70;
  const c = me();
  c.wb = bill(c.id) / ASK.near + 1e4;
  assert.match(boardView('w').why, /already have room/);
  c.wb = bill(c.id);
  const ok = afford(c, estCrowd(c), c.tp),
    v = boardView('w');
  if (ok > c.wb) {
    assert.ok(v.n > c.wb && v.n <= c.wb * (1 + ASK.wb) + 50 && v.n <= ok + 50, `${v.n} ${c.wb} ${ok}`);
    askBoard('w');
    assert.equal(c.wb, v.n);
  } else assert.match(v.why, /can't afford/);
  c.wb = Math.max(bill(c.id), ok + 1e4);
  S.ba = {};
  assert.match(boardView('w').why, /can't afford|room/);
});
