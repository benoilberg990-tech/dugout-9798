// Asking the board for money: twice a season (pre-season and January) for each budget, only with
// confidence high enough and, in January, the team on target; transfer funds from cash beyond a
// reserve, a share rising with confidence, not while the last lot is unspent; wages up to 95% of
// what the club can afford.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { startCareer } from '../js/core/season.js';
import { ASK, afford, askBoard, askWhen, askWin, boardView, estCrowd } from '../js/core/finance.js';
import { LW } from '../js/core/data.js';
import { bill, me } from '../js/core/model.js';
import { wkDate } from '../js/core/util.js';

beforeEach(() => {
  genWorld(11);
  startCareer(S.cl.filter(c => c.d === 1)[5].id, 'Test', 'club');
});
const jan = () => {
  for (let w = 4; w <= LW; w++) if (new Date(wkDate(S.yr, w)).getUTCMonth() === 0) return w;
};
const res = () => ASK.res * bill(me().id);

test('confidence too low: no, a little confidence lost, and no asking again this pre-season', () => {
  S.conf = ASK.conf - 1;
  const tb = me().tb,
    v = askBoard('t');
  assert.ok(v.why);
  assert.equal(me().tb, tb);
  assert.equal(S.conf, ASK.conf - 1 - ASK.cost);
  assert.match(askWhen('t'), /asked once this pre-season/);
  assert.equal(askBoard('t'), null, 'asked already');
  assert.equal(askWhen('w'), '', 'the other budget is separate');
  assert.match(S.msg[0].b, /said no/);
});

test('twice a season: pre-season and January, nowhere between', () => {
  assert.equal(askWin(), `${S.yr}.s`);
  S.wk = 10;
  assert.equal(askWin(), null);
  assert.match(askWhen('t'), /in January/);
  assert.equal(askBoard('t'), null);
  S.wk = jan();
  assert.ok(S.wk > 20 && S.wk < 32, `January is week ${S.wk}`);
  assert.equal(askWin(), `${S.yr}.j`);
  assert.equal(askWhen('t'), '');
  S.wk = jan() + 5;
  assert.match(askWhen('t'), /next pre-season/);
  // An older save's ask (a week number) doesn't count against a window.
  S.wk = 0;
  S.ba = { t: 103970, w: 103970 };
  assert.equal(askWhen('t'), '');
});

test('transfer funds: cash beyond three months of wages, a tenth to a quarter by confidence', () => {
  const c = me();
  c.bal = c.tb + res() + 2e6;
  S.conf = 50;
  assert.equal(boardView('t').add, 2e5, 'a tenth when Satisfied');
  S.conf = 100;
  const tb = c.tb,
    v = askBoard('t');
  assert.equal(v.add, 5e5, 'a quarter when Delighted');
  assert.equal(c.tb, tb + 5e5);
  assert.equal(S.conf, 100, 'a yes costs nothing');
  c.bal = c.tb + res(); // all that is left is the reserve
  S.bt = null;
  assert.match(boardView('t').why, /three months' wages/);
});

test('not while most of the last lot is unspent; in January only on target', () => {
  const c = me();
  S.conf = 100;
  c.bal = c.tb + res() + 4e6;
  const v = askBoard('t');
  assert.ok(v.add > 0);
  S.wk = jan();
  S.tgt = 20;
  assert.match(boardView('t').why, /Use what you have first/);
  c.tb -= v.add * 0.6; // spent most of it
  assert.ok(boardView('t').add > 0);
  S.tgt = 0; // a target nobody can meet
  assert.match(boardView('t').why, /below the target/);
  assert.match(boardView('w').why, /below the target/);
});

test('wages rise by a tenth at most, never past 95% of what the club can afford, and only when needed', () => {
  S.conf = 70;
  const c = me();
  c.wb = bill(c.id) / ASK.near + 1e4;
  assert.match(boardView('w').why, /already have room/);
  c.wb = bill(c.id);
  const ok = afford(c, estCrowd(c), c.tp) * ASK.cap,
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
