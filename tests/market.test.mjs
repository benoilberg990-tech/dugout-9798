// Transfers, contract talks, budgets and the inbox rules.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { startCareer, advance } from '../js/core/season.js';
import { negotiate, offerResp, topUp, topDown, tbFree, bidCounter, release, pending } from '../js/core/market.js';
import { me, bill, squad, willing, msg, demand, yrsPref, askOf, setC } from '../js/core/model.js';

let cid;
beforeEach(() => {
  genWorld(42);
  cid = S.cl.filter(c => c.d === 1).sort((a, b) => a.rep - b.rep)[0].id;
  startCareer(cid, 'Test');
});
const freeAgent = want => S.pl.filter(p => p.c < 0 && willing(p, me()) === want).sort((a, b) => b.r - a.r)[0];

test('moving money into wages and back is exact', () => {
  me().tb = 1e6;
  const { tb, wb } = me();
  assert.equal(topUp(1000), true);
  assert.equal(me().tb, tb - 52000);
  assert.equal(me().wb, wb + 1000);
  assert.equal(topDown(1000), true);
  assert.deepEqual([me().tb, me().wb], [tb, wb]);
  assert.equal(topUp(1e9), false, 'cannot spend more than the transfer budget');
});

test('an agreed fee is protected from being moved into wages', () => {
  me().tb = 100000;
  S.ng = { pid: 1, fee: 90000, k: 'buy', tries: 0 };
  assert.equal(tbFree(), 10000);
  assert.equal(topUp(500), false);
});

test('the board blocks wages over budget, and a top-up unblocks it', () => {
  const p = freeAgent(true);
  me().tb = 5e6;
  const w = me().wb - bill(cid) + 4000;
  S.ng = { pid: p.id, fee: 0, k: 'free', tries: 0 };
  const r = negotiate(w, yrsPref(p));
  assert.equal(r.k, 'board');
  assert.equal(r.need % 250, 0);
  assert.equal(r.cost, r.need * 52);
  assert.equal(topUp(r.need), true);
  const r2 = negotiate(w, yrsPref(p));
  assert.equal(r2.k, 'signed', 'a wage above his demand signs him');
  assert.equal(p.c, cid);
  assert.equal(p.h.at(-1).to, me().nm);
  assert.match(S.msg[0].t, / signs$/);
});

test('insulting offers end the talks for the season', () => {
  const p = freeAgent(true);
  S.ng = { pid: p.id, fee: 0, k: 'free', tries: 0 };
  assert.equal(negotiate(50, yrsPref(p)).k, 'counter');
  assert.equal(negotiate(50, yrsPref(p)).k, 'walk');
  assert.equal(p.nx, S.yr);
  assert.equal(S.ng, null);
});

test('a player who rates himself too highly refuses to talk', () => {
  const p = S.pl.filter(x => x.c >= 0 && x.c !== cid && !willing(x, me())).sort((a, b) => b.r - a.r)[0];
  S.ng = { pid: p.id, fee: 1e6, k: 'buy', tries: 0 };
  assert.equal(negotiate(demand(p, me()), yrsPref(p)).k, 'nodeal');
});

test('clubs accept, counter or reject bids', () => {
  me().tb = 50e6;
  const p = S.pl.filter(x => S.cl[x.c] && x.c !== cid && S.cl[x.c].d === 1 && willing(x, me()) && S.pl.filter(y => y.c === x.c).length > 16)[0];
  const need = askOf(p);
  assert.equal(offerResp(p, need).k, 'yes');
  const ctr = offerResp(p, Math.round(need * 0.76));
  assert.equal(ctr.k, 'ctr');
  assert.ok(ctr.v >= need);
  assert.equal(offerResp(p, Math.round(need * 0.3)).k, 'no');
  me().tb = 0;
  assert.equal(offerResp(p, need).k, 'no', 'no bids beyond the budget');
});

test('incoming bids: counter within their limit is accepted, far above it they walk', () => {
  const [p, q] = squad(cid);
  const buyer = S.cl.find(c => c.id !== cid);
  buyer.tb = 10e6;
  msg('Bid', 'Test bid', { k: 'bid', pid: p.id, cid: buyer.id, fee: 100000, mx: 150000, exp: S.wk + 2 });
  const m = S.msg[0];
  const bal = me().bal, tb = me().tb;
  bidCounter(m, 140000);
  assert.equal(p.c, buyer.id);
  assert.equal(me().bal, bal + 140000);
  assert.equal(me().tb, tb + 105000, 'you keep 75% of the fee for transfers');
  msg('Bid', 'Test bid', { k: 'bid', pid: q.id, cid: buyer.id, fee: 100000, mx: 150000, exp: S.wk + 2 });
  bidCounter(S.msg[0], 500000);
  assert.match(S.msg[0].act.done, /walked away/);
  assert.equal(q.c, cid);
});

test('offers must be answered before the week moves on', () => {
  const p = squad(cid)[0];
  msg('Bid', 'Test bid', { k: 'bid', pid: p.id, cid: S.cl.find(c => c.id !== cid).id, fee: 100000, mx: 150000, exp: S.wk + 2 });
  const wk = S.wk;
  const r = advance();
  assert.equal(r.why, 'offers');
  assert.equal(S.wk, wk);
  S.msg[0].act.done = 'Rejected.';
  assert.equal(advance().ok, true);
  assert.equal(S.wk, wk + 1);
});

test('offers for players who have gone are cleared automatically', () => {
  const p = squad(cid)[0];
  msg('Bid', 'Test bid', { k: 'bid', pid: p.id, cid: S.cl.find(c => c.id !== cid).id, fee: 100000, mx: 150000, exp: 9 });
  release(p);
  assert.equal(pending().length, 0);
  assert.match(S.msg[1].act.done, /no longer your player/);
});

test('releasing a player pays off half his contract', () => {
  const p = squad(cid).sort((a, b) => b.w - a.w)[0];
  const bal = me().bal;
  release(p);
  assert.ok(me().bal < bal);
  assert.equal((bal - me().bal) % 100, 0);
  assert.equal(p.c, -1);
  assert.equal(p.h.at(-1).w, 'rel');
});

test('a squad below 13 cannot play', () => {
  for (const p of squad(cid).slice(12)) setC(p, -1);
  assert.equal(advance().why, 'squad');
});
