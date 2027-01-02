// Contract extras (contract.js): signing-on fee, bonuses, release and sell-on clauses.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { startCareer } from '../js/core/season.js';
import { CT } from '../js/core/data.js';
import { bonusBill, bonusWk, budB, clauseFee, clauses, extraW, soFee } from '../js/core/contract.js';
import { complete, negotiate } from '../js/core/market.js';
import { fcast } from '../js/core/finance.js';
import { play } from '../js/core/match.js';
import { bill, demand, kr, me, squad, yrsPref } from '../js/core/model.js';
import { xi } from '../js/core/team.js';

genWorld(5);
startCareer(S.cl.find(c => c.d === 1).id, 'T');
const talk = p => (S.ng = { pid: p.id, fee: 0, k: 'renew', tries: 0 });
const mine = () =>
  xi(S.hc)
    .xi.map(s => s.p)
    .filter(Boolean);

test('extras buy a lower wage, never more than half of his demand', () => {
  const c = me();
  c.wb = 1e7;
  c.tb = 1e8;
  const p = mine()[3],
    dm = demand(p, c),
    y = yrsPref(p),
    w = Math.round((dm * 0.6) / 50) * 50;
  talk(p);
  assert.notEqual(negotiate(w, y).k, 'signed', 'too low without extras');
  // A signing-on fee worth 45% of his demand over the contract.
  const sf = Math.round(dm * 0.45 * 52 * y);
  talk(p);
  const tb0 = c.tb,
    b0 = c.bal;
  assert.equal(negotiate(w, y, { sf }).k, 'signed');
  assert.equal(p.w, w);
  assert.equal(c.tb, tb0 - sf);
  assert.equal(c.bal, b0 - sf);
  assert.equal(S.f.sgn, sf);
  // However big the extras, they count for at most CT.max of his demand.
  const q = mine()[4],
    dq = demand(q, c);
  assert.ok(extraW(q, { sf: 1e9, ab: 1e5, rc: 1.5 }, 1, dq) <= dq * CT.max + 1e-9);
  talk(q);
  assert.notEqual(negotiate(Math.round((dq * 0.3) / 50) * 50, yrsPref(q), { sf: 5e6 }).k, 'signed');
  S.ng = null;
});

test('a release clause lowers the wage and sets the fee; a new deal replaces the extras', () => {
  const c = me(),
    p = mine()[5],
    dm = demand(p, c),
    y = yrsPref(p);
  assert.ok(extraW(p, { rc: 1.5 }, y, dm) > extraW(p, { rc: 2 }, y, dm));
  talk(p);
  assert.equal(negotiate(dm, y, { rc: 2, ab: 500, gb: 1000 }).k, 'signed');
  assert.equal(p.rcl, clauseFee(p, 2));
  assert.equal(p.ab, 500);
  assert.equal(p.gb, 1000);
  talk(p);
  assert.equal(negotiate(dm, y).k, 'signed');
  assert.equal(p.rcl, undefined);
  assert.equal(p.ab, undefined);
});

test('bonuses are paid for each appearance and goal, and the forecast counts them', () => {
  const c = me(),
    f0 = fcast();
  for (const p of squad(S.hc)) {
    p.ab = 1000;
    p.gb = 2000;
  }
  assert.ok(bonusBill() > 0);
  assert.ok(fcast() < f0, 'the forecast falls with bonuses to pay');
  const opp = S.cl.find(x => x.d === c.d && x.id !== S.hc).id;
  let paid = 0;
  for (let i = 0; i < 5; i++) {
    const b0 = S.f.bon || 0,
      sq = squad(S.hc),
      ca0 = sq.map(p => p.ca || 0),
      cg0 = sq.map(p => p.cg || 0);
    play(i % 2 ? opp : S.hc, i % 2 ? S.hc : opp, 0, 0, { f: 1 });
    // Cup appearances and goals (ca, cg) count the same matches the bonuses pay for.
    const apps = sq.filter((p, k) => (p.ca || 0) > ca0[k]).length,
      goals = sq.reduce((t, p, k) => t + (p.cg || 0) - cg0[k], 0);
    paid += S.f.bon - b0;
    assert.equal(S.f.bon - b0, apps * 1000 + goals * 2000, `match ${i}: ${apps} apps, ${goals} goals`);
  }
  assert.ok(paid >= 5 * 11 * 1000);
  for (const p of squad(S.hc)) (delete p.ab, delete p.gb);
});

test('a club that would start him triggers a release clause; you get the fee', () => {
  const c = me(),
    p = mine().sort((a, b) => kr(b) - kr(a))[0]; // your best starter, whom other clubs would start too
  delete p.jd;
  p.rcl = 50000; // a bargain any club would take
  const b0 = c.bal,
    s0 = S.f.sale;
  for (let i = 0; i < 150 && p.c === S.hc; i++) clauses();
  assert.notEqual(p.c, S.hc, 'sold through his clause');
  assert.equal(c.bal, b0 + 50000);
  assert.equal(S.f.sale - s0, 50000);
  assert.equal(p.rcl, undefined, 'the clause goes with your contract');
  assert.ok(S.msg.some(m => /release clause/.test(m.t)));
  // Not in his first six months at the club.
  const q = mine()[1];
  q.rcl = 50000;
  q.jd = Date.UTC(S.yr + 1, 0, 1);
  for (let i = 0; i < 40; i++) clauses();
  assert.equal(q.c, S.hc);
  delete q.rcl;
  delete q.jd;
});

test('a sell-on: the buyer pays less now, you get your share of his next fee', () => {
  assert.equal(soFee(1e6, 0.2), 900000);
  const c = me(),
    [a, b] = S.cl.filter(x => x.id !== S.hc && x.d === 0),
    p = squad(a.id)[0];
  p.so = { c: S.hc, pc: 0.2 };
  p.ab = 100; // extras never move with a player to an AI club
  const b0 = c.bal,
    sa = a.bal,
    tb0 = c.tb;
  complete(p, b.id, 1e6, p.w, 2);
  assert.equal(c.bal - b0, 200000);
  assert.equal(c.tb - tb0, 150000);
  assert.equal(a.bal - sa, 800000);
  assert.equal(S.f.son, 200000);
  assert.equal(p.so, undefined, 'paid once');
  assert.equal(p.ab, undefined);
});

test('expected bonuses count against the wage budget', () => {
  const c = me(),
    p = mine()[6],
    dm = demand(p, c),
    y = yrsPref(p);
  assert.equal(budB(), bill(S.hc), 'no bonuses: the bill alone');
  // Room for his wage, but not for big bonuses on top.
  c.wb = bill(S.hc) + 500;
  talk(p);
  const r = negotiate(dm, y, { ab: 5000, gb: 5000 });
  assert.equal(r.k, 'board');
  assert.ok(r.nb > c.wb);
  assert.equal(p.ab, undefined, 'not signed');
  // With the room, he signs, and the bonuses now count in the bill the board check.
  c.wb = 1e7;
  talk(p);
  assert.equal(negotiate(dm, y, { ab: 5000, gb: 5000 }).k, 'signed');
  assert.ok(Math.abs(budB() - bill(S.hc) - bonusWk(p)) <= 1);
  assert.ok(bonusWk(p) > 0);
  delete p.ab;
  delete p.gb;
  S.ng = null;
});
