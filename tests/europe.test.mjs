// The European Cup: the clubs, who qualifies, the seeded draw, two legs and away goals, the
// final, money, the calendar, an older save's upgrade, and that foreign players stay out of the
// English market.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BG, CW, END, EU } from '../js/core/data.js';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, rollover, startCareer } from '../js/core/season.js';
import { CUP } from '../js/core/cup.js';
import { FIN, aggOf, decide, euClubs, euOn, natOf } from '../js/core/europe.js';
import { club, isEu, me, moved, squad } from '../js/core/model.js';
import { noLoan } from '../js/core/loan.js';
import { estR } from '../js/core/knowledge.js';
import { standings } from '../js/core/match.js';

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
const euPl = () => S.pl.filter(p => p.c >= 0 && isEu(club(p.c)));
const ORIG = { ...EU },
  ORIGW = { ...CW };
let cid;
// Your club: the strongest Premier club, which a new world puts in the European Cup.
beforeEach(() => {
  Object.assign(EU, ORIG);
  Object.assign(CW, ORIGW);
  genWorld(11);
  cid = S.cl.filter(c => c.d === 0).sort((a, b) => b.rep - a.rep || a.id - b.id)[0].id;
  startCareer(cid, 'Test', 'club');
});

test('one club for each of 28 nations, with squads, and 32 entrants with England and the leagues', () => {
  const E = euClubs().filter(c => !c.cw); // the champions (c.cw: the Cup Winners' Cup's clubs)
  assert.equal(E.length, EU.na.length);
  assert.equal(new Set(E.map(c => c.n)).size, E.length, 'one a nation');
  assert.ok(E.every(c => squad(c.id).length >= 18));
  assert.ok(euOn());
  assert.equal(S.eu.q.length, EU.n);
  assert.ok(S.eu.q.includes(cid));
  for (const lg of ['SCO', 'SWE', 'NOR'])
    assert.ok(
      S.eu.q.some(id => club(id).lg === lg),
      lg
    );
  assert.equal(new Set(S.eu.q.map(id => natOf(club(id)))).size, EU.n, 'one club a nation');
  // The first round is seeded: every tie a top-16 club against one from the other half.
  const top = new Set(S.eu.q.slice(0, 16));
  assert.equal(S.eu.rd[0].length, 16);
  for (const t of S.eu.rd[0]) assert.equal(top.has(t.h) + top.has(t.a), 1);
  // Big nations are stronger than small ones.
  const rep = k => E.find(c => c.n === k).rep;
  assert.ok(rep('ITA') > rep('ISL') + 5);
  // You're told, and you have the entry money.
  assert.ok(S.msg.some(m => m.t === 'The European Cup'));
  assert.equal(S.f.eu, EU.pz);
});

test('foreign players are unknown and not for loan (buying them: abroad.test.mjs)', () => {
  const ps = euPl();
  assert.ok(ps.length > 500);
  assert.ok(ps.every(p => noLoan(p)));
  const known = ps.filter(p => estR(p) != null).length;
  assert.ok(known / ps.length < 0.05, `${known} of ${ps.length} known`);
});

test('the calendar: European weeks are clear of both cups and their replays', () => {
  const busy = new Set([...CUP.l.w7, ...CUP.c.w7, ...CUP.c.w7.slice(0, -1).map(w => w + 1)]);
  assert.equal(EU.wk.length, 9);
  for (const w of EU.wk) assert.ok(!busy.has(w), `week ${w}`);
  assert.equal(EU.wk[8], END);
});

test('two legs: aggregate, then away goals, then the second leg goes to extra time and penalties', () => {
  const t = { h: 1, a: 2, r: [{ h: 1, hg: 2, ag: 1 }] };
  t.r.push({ h: 2, hg: 1, ag: 0 });
  assert.equal(decide(t), 2, '2-2 on aggregate, one away goal each: through on away goals');
  t.r[1] = { h: 2, hg: 3, ag: 2 };
  assert.equal(decide(t), 1, '4-4, two away goals to one');
  t.r[1] = { h: 2, hg: 1, ag: 3 };
  assert.equal(decide(t), 1, 'on aggregate');
  t.r[0] = { h: 1, hg: 1, ag: 1 };
  t.r[1] = { h: 2, hg: 1, ag: 1, et: 1, pen: [3, 4] };
  assert.equal(decide(t), 1, 'level on both: the second leg penalties (away side won them)');
  assert.deepEqual(aggOf(t).g, { 1: 2, 2: 2 });
  const f = { h: 5, a: 6, r: [{ h: 5, hg: 0, ag: 0, et: 1, pen: [5, 4] }] };
  assert.equal(decide(f, true), 5);
});

test('a season: every round on time, a winner in May, no foreign player listed or freed, moved only to England', () => {
  const ids = new Set(euPl().map(p => p.id)),
    where = new Map(euPl().map(p => [p.id, p.c])),
    bal = euClubs().map(c => c.bal);
  toWeek(END);
  const E = S.eu;
  assert.deepEqual(
    E.rd.map(r => r.length),
    [16, 8, 4, 2, 1]
  );
  E.rd.forEach((r, i) => {
    for (const t of r) {
      assert.ok(t.w === t.h || t.w === t.a);
      assert.equal(t.r.length, i === FIN ? 1 : 2);
      t.r.forEach((x, j) => assert.equal(x.wk, EU.wk[i === FIN ? 8 : 2 * i + j]));
      if (i < FIN) assert.equal(t.r[1].h, t.a, 'the second leg is at the other ground');
    }
  });
  assert.ok(E.w != null && E.w === E.rd[FIN][0].w);
  for (const p of S.pl.filter(x => ids.has(x.id))) {
    // Premier AI clubs buy a few from abroad (abroad.test.mjs); nobody else moves.
    if (p.c !== where.get(p.id)) assert.ok(!club(p.c).lg && club(p.c).d === 0, 'bought by a Premier club');
    assert.ok(!p.ls && !p.lo && !p.pre, 'not listed, loaned or pre-signed');
  }
  assert.ok(!S.pl.some(p => p.c < 0 && ids.has(p.id)), 'no foreign free agents');
  assert.deepEqual(
    euClubs().map(c => c.bal),
    bal,
    'foreign clubs have no money here'
  );
  // History keeps the final.
  clearBids();
  const h = S.hi.find(x => x.yr === S.yr);
  assert.ok(h.cu.e && h.cu.e.w === E.w);
  // The summer: the new season's draw has this season's English champions and the holders.
  const champ = standings(0)[0].id;
  assert.equal(advance().rollover, true);
  assert.equal(S.eu.yr, S.yr);
  assert.ok(S.eu.q.includes(champ));
  assert.ok(S.eu.q.includes(E.w), 'the holders defend it');
  assert.equal(S.eu.q.length, EU.n);
  assert.ok(!S.pl.some(p => p.c < 0 && ids.has(p.id)), 'still none after the summer');
});

test('your money: entry, a round won, and the home club keeps the whole gate', () => {
  let won = 0,
    gate = 0;
  toWeek(EU.wk[1]);
  const t = S.eu.rd[0].find(x => x.h === cid || x.a === cid);
  for (const r of t.r) if (r.h === cid) gate += r.g;
  if (t.w === cid) won = EU.rd;
  assert.ok(gate > 0, 'a home leg in England takes a gate');
  assert.equal(S.f.eu, EU.pz + won + gate);
  const away = t.r.find(r => r.h !== cid);
  assert.equal(away.g, 0, 'nothing from the away leg');
});

test('replaced clubs: a nation can have a new champion; its old players retire', () => {
  EU.new = 1;
  CW.new = 1;
  const old = new Set(euPl().map(p => p.id)),
    n = euClubs().length,
    ids = euClubs().map(c => c.id);
  S.wk = END;
  rollover();
  assert.equal(euClubs().length, n);
  assert.deepEqual(
    euClubs().map(c => c.id),
    ids,
    'same slots'
  );
  assert.ok(!S.pl.some(p => old.has(p.id)), 'none left, none free');
  assert.ok(euClubs().every(c => squad(c.id).length >= 18));
});

test('an older save gains the European Cup at its next summer', () => {
  const out = new Set(euClubs().map(c => c.id));
  S.pl = S.pl.filter(p => !out.has(p.c));
  S.bg = S.bg.filter(c => !isEu(c));
  delete S.eu;
  delete S.cw;
  moved();
  assert.ok(!euOn());
  toWeek(END);
  clearBids();
  assert.equal(advance().rollover, true);
  assert.equal(euClubs().length, EU.na.length + CW.na);
  assert.ok(
    euClubs().every(c => c.id >= BG.base + 68),
    'after the background leagues'
  );
  assert.ok(euOn() && S.eu.q.length === EU.n);
  assert.ok(S.msg.some(m => /The European Cup: the champions of England/.test(m.b)));
  assert.equal(me().id, cid);
});
