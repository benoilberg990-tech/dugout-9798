// Starting a career: the classic small-club start, and any club on its own money.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { START, END } from '../js/core/data.js';
import { genWorld } from '../js/core/world.js';
import { advance, classicTb, startCareer } from '../js/core/season.js';
import { bill, me, squad } from '../js/core/model.js';
import { r50 } from '../js/core/rng.js';
import { roundFee } from '../js/core/util.js';

const clearBids = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'Rejected in test.';
};

test('classic start: a small Division Two club with the original budget', () => {
  genWorld(21);
  const c = S.cl.filter(x => x.d === 2).sort((a, b) => a.rep - b.rep)[0],
    bal = c.bal;
  startCareer(c.id, 'Test');
  assert.equal(c.tb, roundFee(c.rep * START.classic.tbRep));
  assert.equal(c.tb, classicTb(c));
  assert.equal(c.bal, Math.max(bal, roundFee(c.tb * START.classic.balX)));
  assert.equal(c.wb, r50(bill(c.id) * START.wbX));
});

test('any club keeps the budget, balance and squad it was generated with', () => {
  genWorld(22);
  const c = S.cl.filter(x => x.d === 0).sort((a, b) => b.rep - a.rep)[0],
    { tb, bal } = c,
    ids = squad(c.id)
      .map(p => p.id)
      .join();
  startCareer(c.id, 'Test', 'club');
  assert.equal(me(), c);
  assert.equal(c.tb, tb);
  assert.equal(c.bal, bal);
  assert.equal(
    squad(c.id)
      .map(p => p.id)
      .join(),
    ids
  );
  assert.equal(c.wb, r50(bill(c.id) * START.wbX));
});

test('a tier 1 club gets a tier 1 budget and squad', () => {
  genWorld(23);
  const prem = S.cl.filter(x => x.d === 0),
    low = S.cl.filter(x => x.d === 2).sort((a, b) => a.rep - b.rep)[0],
    big = prem.sort((a, b) => b.rep - a.rep)[0];
  const lowTb = classicTb(low),
    lowWage = bill(low.id);
  startCareer(big.id, 'Test', 'club');
  assert.ok(big.tb > 20 * lowTb, `Premier budget ${big.tb} against a classic start's ${lowTb}`);
  assert.ok(bill(big.id) > 5 * lowWage, 'a Premier wage bill');
  assert.match(S.tgtT, /league|top|Finish/i);
  assert.ok(S.msg.some(m => /Welcome to/.test(m.t)));
});

test('a Premier career plays a whole season', () => {
  genWorld(24);
  const c = S.cl.filter(x => x.d === 0).sort((a, b) => b.rep - a.rep)[3];
  startCareer(c.id, 'Test', 'club');
  while (S.wk < END) {
    clearBids();
    S.conf = 100;
    assert.equal(advance().ok, true);
  }
  assert.equal(c.t[0], 38, 'played every league match');
  assert.ok(S.msg.some(m => /Season review/.test(m.t)));
});
