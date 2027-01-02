// AI clubs: listing surplus players, selling the listed, prices that fall, keeping the wage bill
// in check, and the money sink at rich Premier clubs.
import test, { beforeEach } from 'node:test';
import { END } from '../js/core/data.js';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, rollover, startCareer } from '../js/core/season.js';
import {
  LIST,
  RICH,
  ask,
  askOf,
  bill,
  club,
  listedWks,
  priceWhy,
  rich,
  squad,
  wkAbs
} from '../js/core/model.js';
import { SELL, aiFree, aiSurplus, aiWeek, listAt, overW } from '../js/core/market.js';
import { afford, estCrowd } from '../js/core/finance.js';
import { key, xi } from '../js/core/team.js';

const clearBids = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
};
const step = () => {
  clearBids();
  S.conf = 100;
  return advance();
};
const toWeek = w => {
  while (S.wk < w) assert.equal(step().ok, true);
};
const ai = () => S.cl.filter(c => c.id !== S.hc);
const near = (a, b) => Math.abs(a - b) <= Math.max(5000, b * 0.05); // fees are rounded
let cid;
beforeEach(() => {
  genWorld(31);
  cid = S.cl.filter(c => c.d === 2).sort((a, b) => a.rep - b.rep)[0].id;
  startCareer(cid, 'Test');
});

test('surplus players are listed down to 22; the eleven and the bench are kept', () => {
  const c = ai().find(x => squad(x.id).length >= 25) || ai()[0];
  for (const p of squad(c.id)) p.ls = false;
  const n = squad(c.id).length,
    inXI = new Set(xi(c.id).xi.map(s => s.p.id));
  const k = aiSurplus(c);
  assert.equal(k, Math.max(0, n - SELL.keep));
  const ls = squad(c.id).filter(p => p.ls);
  assert.ok(
    ls.every(p => !inXI.has(p.id)),
    'no first-team regular listed'
  );
  assert.ok(
    ls.every(p => p.lw === wkAbs()),
    'the week he was listed is kept'
  );
  assert.equal(aiSurplus(c), 0, 'listing again adds nobody');
});

test('a listed player gets cheaper after eight weeks; discounts stop at 35%', () => {
  // Worth £500k or more, where fee rounding is small against the discount.
  const p = S.pl.find(x => x.c >= 0 && x.c !== S.hc && !key(x) && !x.ls && club(x.c).bal > 0 && ask(x) >= 5e5);
  const full = ask(p);
  listAt(p);
  assert.equal(listedWks(p), 0);
  assert.ok(near(ask(p), full * (1 - LIST.early)));
  p.lw -= LIST.wks;
  assert.ok(near(ask(p), full * (1 - LIST.late)));
  assert.ok(priceWhy(p).some(t => /nobody has bought him in 8 weeks/.test(t)));
  const c = club(p.c),
    bal = c.bal;
  c.bal = -1;
  assert.ok(near(ask(p), full * (1 - LIST.cap)), 'debt on top: capped at 35%');
  assert.ok(priceWhy(p).some(t => /capped at 35%/.test(t)));
  c.bal = bal;
  // What you're asked is the same price (offerResp answers against askOf).
  assert.equal(askOf(p), ask(p));
});

test('an older save with a listed player and no listing week starts counting now', () => {
  const p = S.pl.find(x => x.c >= 0 && x.c !== S.hc && !x.ls);
  p.ls = true;
  delete p.lw;
  assert.equal(listedWks(p), 0);
  aiWeek(false);
  assert.ok(p.lw != null || !p.ls || p.c < 0, 'counting from now');
});

test('most listed players are sold within a season, to clubs with room for them', () => {
  // Two worlds pooled, so one unlucky season can't decide it (across four worlds about 46% sell).
  let ns = 0,
    nl = 0;
  for (const seed of [31, 32]) {
    if (seed !== 31) {
      genWorld(seed);
      startCareer(S.cl.filter(c => c.d === 2).sort((a, b) => a.rep - b.rep)[0].id, 'Test');
    }
    const seen = new Set(),
      sold = new Set();
    const own = new Map();
    for (let w = 0; w < 41; w++) {
      for (const p of S.pl)
        if (p.ls && p.c >= 0 && p.c !== S.hc && !p.lo) {
          seen.add(p.id);
          own.set(p.id, p.c);
        }
      step();
      for (const id of seen) {
        const p = S.pl.find(x => x.id === id);
        if (p && p.c >= 0 && p.c !== own.get(id) && !p.lo) sold.add(id);
      }
    }
    assert.ok(seen.size > 50, `${seen.size} listed`);
    ns += sold.size;
    nl += seen.size;
    for (const c of S.cl) assert.ok(squad(c.id).length <= 32);
  }
  // Seasons vary: measured 0.39-0.48 across seeds 31-36 (team instructions, December 2026);
  // 0.32-0.40 (pooled 0.36) before in-match reshaping and 0.28-0.39 (pooled 0.34) after, in
  // January 2027, a difference within the spread between seeds. This pool of two was 0.353 before.
  assert.ok(ns / nl >= 0.3, `${ns} of ${nl} sold`);
});

test('a club over its wage bill lists its big earners and gets back under it', () => {
  toWeek(4);
  const c = ai().find(x => x.d === 2);
  // Push its wages up until it is over what it can afford (by 30% or more).
  for (let k = 0; k < 5 && (k < 1 || !overW(c)); k++)
    for (const p of squad(c.id)) p.w = Math.round(p.w * 1.3);
  assert.equal(overW(c), true);
  const start = bill(c.id) / afford(c, estCrowd(c), c.tp);
  let rel = 0;
  const n0 = squad(c.id).length;
  for (let w = 0; w < 30 && S.wk < 41; w++) {
    const before = new Set(squad(c.id).map(p => p.id));
    step();
    rel += [...before].filter(id => {
      const p = S.pl.find(x => x.id === id);
      return p && p.c < 0;
    }).length;
  }
  const end = bill(c.id) / afford(c, estCrowd(c), c.tp);
  assert.ok(end < start, `bill ${start.toFixed(2)} -> ${end.toFixed(2)} of what it can afford`);
  assert.ok(rel <= 4 + 1, `${rel} released`);
  assert.ok(squad(c.id).length >= Math.min(n0, 16));
});

test('free agents are signed within the wage budget unless the squad is thin', () => {
  const c = ai().find(x => x.d === 2);
  c.wb = bill(c.id) - 1000; // no room
  const n = squad(c.id).length;
  aiFree(c);
  assert.equal(squad(c.id).length, n, 'no room, enough players: nobody signed');
});

test('players at a rich Premier club get a summer pay rise; nobody else does', () => {
  const c = S.cl.filter(x => x.d === 0).sort((a, b) => b.rep - a.rep)[0];
  assert.equal(rich(club(S.hc)), 0);
  assert.equal(rich(S.cl.find(x => x.d === 1)), 0);
  c.bal = RICH.from + RICH.per; // well past the threshold
  assert.equal(rich(c), RICH.max);
  toWeek(END);
  c.bal = RICH.from + RICH.per;
  const w0 = new Map(squad(c.id).map(p => [p.id, p.w]));
  const other = S.cl.find(x => x.d === 0 && x.id !== c.id && x.bal < RICH.from);
  const o0 = other ? new Map(squad(other.id).map(p => [p.id, p.w])) : null;
  clearBids();
  assert.equal(advance().rollover, true);
  const kept = squad(c.id).filter(p => w0.has(p.id));
  assert.ok(kept.length > 10);
  assert.ok(kept.filter(p => p.w > w0.get(p.id)).length >= kept.length * 0.8, 'most got a rise');
  if (other) {
    const ok = squad(other.id).filter(p => o0.has(p.id));
    assert.ok(
      ok.filter(p => p.w > o0.get(p.id)).length < ok.length * 0.5,
      'a club that is not rich: few rises'
    );
  }
});
