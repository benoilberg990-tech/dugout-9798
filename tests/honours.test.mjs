// The promotion and trophy bonus by club standing (honP, CT.hon), the forecast's summer bonuses
// (honCost in fcast) and extras on a pre-contract (p.px, from 1 July).
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { CT, END } from '../js/core/data.js';
import { bonusWk, clauseFee, honCost, honP, insists } from '../js/core/contract.js';
import { fcast } from '../js/core/finance.js';
import { negotiate } from '../js/core/market.js';
import { club, demand, expOf, kr, me, squad, willing, yrsPref } from '../js/core/model.js';
import { starMid } from '../js/core/team.js';

const byRank = d => S.cl.filter(c => c.d === d).sort((a, b) => b.rep - a.rep || a.id - b.id);

test('a club expects honours by its reputation rank: more at the top, almost none at the bottom', () => {
  genWorld(11);
  const top = byRank(1)[0];
  startCareer(top.id, 'T', 'club');
  assert.equal(expOf(me(), S.cl.filter(c => c.d === 1)), 1);
  const hi = honP();
  assert.equal(hi, CT.hon[0][2]);
  const p = squad(S.hc)[0];
  assert.ok(Math.abs(bonusWk(p, 0, 0, 52000) - hi * 1000) < 1e-9, 'a lump sum at honP a season');
  genWorld(11);
  startCareer(byRank(0)[19].id, 'T', 'club');
  assert.equal(honP(), CT.hon[CT.hon.length - 1][1]);
  assert.ok(honP() < hi / 10);
  // Out of work: the average.
  const hc = S.hc;
  S.hc = -2;
  assert.equal(honP(), CT.pbP);
  S.hc = hc;
});

test('the forecast pays the summer bonuses: expected in the season, the real honours once it ends', () => {
  genWorld(12);
  startCareer(byRank(1)[0].id, 'T', 'club');
  assert.equal(honCost(), 0, 'no bonuses, nothing');
  const f0 = fcast(),
    ps = squad(S.hc).slice(0, 4);
  for (const p of ps) p.pb = 10000;
  assert.equal(honCost(), Math.round(40000 * honP()));
  assert.equal(f0 - fcast(), honCost());
  (S.hi ||= []).push({ yr: S.yr, d: [], cu: null, me: { c: S.hc, hon: ['Promoted', 'Cup winners'] } });
  assert.equal(honCost(), 80000, 'two honours won');
  S.hi[S.hi.length - 1].me.hon = ['Relegated'];
  assert.equal(honCost(), 0);
  S.hi.pop();
});

test('a pre-contract takes extras (no signing-on fee) and they start when he arrives', () => {
  genWorld(13);
  startCareer(byRank(2)[10].id, 'T', 'club');
  const c = me();
  c.wb = 1e7;
  const p = S.pl.find(
    x => x.c >= 0 && x.c < 1000 && x.c !== S.hc && club(x.c).d === 2 && !insists(x) && willing(x, c)
  );
  assert.ok(p, 'a player for a pre-contract');
  p.ce = S.yr + 1;
  S.ng = { pid: p.id, fee: 0, k: 'pre', tries: 0 };
  const tb = c.tb,
    dm = demand(p, c);
  assert.equal(negotiate(dm * 2, yrsPref(p), { sf: 50000, ab: 200, rc: 2 }).k, 'signed');
  assert.equal(c.tb, tb, 'no signing-on fee taken');
  assert.equal(p.pre, S.hc);
  assert.deepEqual(p.px, { sf: 0, ab: 200, rc: 2 });
  assert.equal(p.ab, undefined, 'not yet: he is still at his old club');
  // The summer: he arrives with his extras.
  S.wk = END;
  for (const m of S.msg) if (m.act) m.act.done = 'x';
  advance();
  assert.equal(p.c, S.hc);
  assert.equal(p.ab, 200);
  assert.equal(p.rcl, clauseFee(p, 2));
  assert.equal(p.px, undefined);
  assert.equal(p.pre, undefined);
});

test('a star insists on a release clause on a pre-contract too', () => {
  genWorld(14);
  startCareer(byRank(2)[10].id, 'T', 'club');
  const c = me();
  c.wb = 1e8;
  const p = S.pl.find(
    x => x.c >= 0 && x.c < 1000 && club(x.c).d < c.d && kr(x) >= starMid(c.d) + CT.ins + 0.5 && willing(x, c)
  );
  assert.ok(p);
  S.ng = { pid: p.id, fee: 0, k: 'pre', tries: 0 };
  assert.equal(negotiate(demand(p, c) * 2, yrsPref(p)).k, 'insist');
  assert.equal(negotiate(demand(p, c) * 2, yrsPref(p), { cc: 'r:1' }).k, 'signed');
  assert.equal(p.px.cc, 'r:1');
});
