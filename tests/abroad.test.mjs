// Transfers from abroad: the European cups' foreign clubs sell to England at a premium, their
// players want more to move, a foreign club keeps a squad, a new arrival settles in, and AI
// clubs in the Premier Division buy abroad a few times a season.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ABR, BG, END } from '../js/core/data.js';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { abN, complete, noDeal, offerResp } from '../js/core/market.js';
import { abroad, ask, askOf, club, demand, isEu, me, priceWhy, settle, squad } from '../js/core/model.js';
import { noLoan } from '../js/core/loan.js';
import { bgWeek } from '../js/core/bg.js';

const ORIG = { ...ABR };
const euPl = () => S.pl.filter(p => abroad(p));
let cid;
beforeEach(() => {
  Object.assign(ABR, ORIG);
  genWorld(11);
  cid = S.cl.filter(c => c.d === 0).sort((a, b) => b.rep - a.rep || a.id - b.id)[0].id;
  startCareer(cid, 'Test', 'club');
});
// The same figure with ABR's premiums switched off.
const without = f => {
  const keep = { ...ABR };
  ABR.prem = 0;
  ABR.wage = 0;
  const v = f();
  Object.assign(ABR, keep);
  return v;
};

test('a foreign club charges a quarter more, and its player wants more to move', () => {
  const ps = euPl().filter(p => !noDeal(p));
  assert.ok(ps.length > 100, `${ps.length} you could try for`);
  assert.ok(ps.filter(p => without(() => ask(p)) >= 1e6).length >= 10, 'enough £1m players to check');
  for (const p of ps) {
    const a0 = without(() => ask(p)),
      d0 = without(() => demand(p, me()));
    // roundFee steps are coarse below £1m (£187k shows as £200k) and £100k above it, so check the ratio from £1m, to 10%.
    if (a0 >= 1e6) assert.ok(Math.abs(ask(p) / a0 - (1 + ABR.prem)) < 0.1, `ask ${ask(p)} against ${a0}`);
    else assert.ok(ask(p) >= a0, `ask ${ask(p)} against ${a0}`);
    // Wages round to £50 (r50), both with and without the premium: allow for that at small wages.
    assert.ok(
      Math.abs(demand(p, me()) - d0 * (1 + ABR.wage)) <= Math.max(60, d0 * 0.05),
      `wage ${demand(p, me())} against ${d0}`
    );
    assert.ok(priceWhy(p).some(x => /clubs abroad charge more/.test(x)));
  }
  // Not the background leagues: Scotland's players cost what they did.
  const sco = S.pl.find(p => p.c >= 0 && club(p.c).lg === 'SCO');
  assert.equal(
    ask(sco),
    without(() => ask(sco))
  );
  assert.ok(!priceWhy(sco).some(x => /abroad/.test(x)));
});

test('you can buy one: a bid at the asking price, then he settles in', () => {
  const p = euPl().find(x => !noDeal(x) && askOf(x) <= me().tb);
  assert.ok(p, 'someone affordable and willing');
  assert.ok(noLoan(p), 'still no loans from abroad');
  me().tb = Math.max(me().tb, askOf(p));
  assert.equal(offerResp(p, askOf(p)).k, 'yes');
  const from = p.c,
    n = squad(from).length;
  complete(p, cid, askOf(p), demand(p, me()), 3);
  assert.equal(p.c, cid);
  assert.equal(squad(from).length, n - 1);
  assert.equal(p.js, S.yr);
  if (p.a[0] < 12 && !['ENG', 'SCO', 'IRL', 'WAL'].includes(p.n)) assert.ok(settle(p) > 0, 'settling in');
  // The club tops its squad back up that week.
  bgWeek(-1);
  assert.ok(squad(from).length >= Math.min(n, BG.n));
});

test('a foreign club keeps a squad: no bids once it is down to ABR.keep', () => {
  const p = euPl().find(x => !noDeal(x));
  assert.ok(p);
  const n = squad(p.c).length;
  assert.ok(n > ABR.keep, `${n} in the squad`);
  ABR.keep = n;
  assert.match(noDeal(p), /can't afford to lose any more players/);
  ABR.keep = n - 1;
  assert.equal(noDeal(p), null);
});

test('AI clubs buy abroad: only Premier clubs, and no more than ABR.ai a season', () => {
  const names = new Set(S.bg.filter(isEu).map(c => c.nm)),
    arrivals = () =>
      S.pl.filter(
        p => p.c >= 0 && p.c !== cid && !club(p.c).lg && (p.h || []).some(h => names.has(h.f) && h.fee > 0)
      );
  while (S.wk < END) {
    for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
    S.conf = 100;
    assert.equal(advance().ok, true);
  }
  const got = arrivals();
  assert.ok(abN() <= ABR.ai, `${abN()} signed from abroad`);
  assert.equal(got.length, abN());
  assert.ok(
    got.every(p => club(p.c).d === 0),
    'Premier clubs only'
  );
});
