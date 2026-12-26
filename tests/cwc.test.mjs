// The Cup Winners' Cup: who qualifies (none of them in the European Cup), the 16 and their seeded
// draw, a season on the European Cup's weeks, money, history, an older save's upgrade; and the
// domestic finals at a neutral ground, the Cup final after the last league round.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BG, CW, END, EU, LW } from '../js/core/data.js';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, rollover, startCareer, upNext } from '../js/core/season.js';
import { CUP, KEYS, NF, fin, wkOf } from '../js/core/cup.js';
import { euClubs, euOn, natOf, startEu } from '../js/core/europe.js';
import { club, isEu, moved, squad } from '../js/core/model.js';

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
const cwClubs = () => euClubs().filter(c => c.cw);
const ORIG = { ...CW };
// The Premier clubs by reputation: a new world puts the first in the European Cup and the
// second in the Cup Winners' Cup.
const prem = () => S.cl.filter(c => c.d === 0).sort((a, b) => b.rep - a.rep || a.id - b.id);
let cid;
beforeEach(() => {
  Object.assign(CW, ORIG);
  genWorld(11);
  cid = prem()[1].id;
  startCareer(cid, 'Test', 'club');
});

test('sixteen cup winners, none in the European Cup, seeded and a nation apart', () => {
  const W = cwClubs();
  assert.equal(W.length, CW.na);
  assert.equal(new Set(W.map(c => c.n)).size, W.length, 'one a nation');
  assert.ok(W.every(c => isEu(c) && squad(c.id).length >= 18));
  assert.ok(euOn('w'));
  assert.equal(S.cw.q.length, CW.n);
  assert.ok(S.cw.q.includes(cid));
  assert.ok(!S.cw.q.some(id => S.eu.q.includes(id)), 'no club in both');
  for (const lg of ['SCO', 'SWE', 'NOR'])
    assert.ok(
      S.cw.q.some(id => club(id).lg === lg),
      lg
    );
  assert.equal(new Set(S.cw.q.map(id => natOf(club(id)))).size, CW.n, 'one club a nation');
  const top = new Set(S.cw.q.slice(0, 8));
  assert.equal(S.cw.rd[0].length, 8);
  for (const t of S.cw.rd[0]) assert.equal(top.has(t.h) + top.has(t.a), 1, 'seeded');
  // The cup winners are weaker than their nations' champions.
  const avg = cs => cs.reduce((t, c) => t + c.rep, 0) / cs.length,
    ch = euClubs().filter(c => !c.cw && W.some(w => w.n === c.n));
  assert.ok(avg(W) < avg(ch));
  // You're told, and you have the entry money.
  assert.ok(S.msg.some(m => m.t === "The Cup Winners' Cup"));
  assert.equal(S.f.eu, CW.pz);
});

test("England's place: the Cup winners, or the beaten finalists when the winners are champions", () => {
  const [a, b, c] = prem().map(x => x.id);
  startEu({ e: a, b: {}, b2: {}, c: [a, b] });
  assert.ok(S.eu.q.includes(a));
  assert.ok(S.cw.q.includes(b) && !S.cw.q.includes(a));
  startEu({ e: a, b: {}, b2: {}, c: [c, b] });
  assert.ok(S.cw.q.includes(c) && !S.cw.q.includes(b));
  // A Scottish club is never in both, even as the European Cup's holders.
  const sco = S.eu.q.find(id => club(id).lg === 'SCO');
  startEu({ e: a, b: {}, b2: { SCO: [sco] }, c: [c, b] });
  assert.ok(!S.cw.q.includes(sco));
  assert.ok(S.cw.q.some(id => club(id).lg === 'SCO'));
});

test('a season: on the European weeks, never beside a domestic tie, and a winner on record', () => {
  toWeek(END);
  assert.deepEqual(
    S.cw.rd.map(r => r.length),
    [8, 4, 2, 1]
  );
  assert.ok(S.cw.w != null);
  const legs = S.cw.rd.flat().flatMap(t => t.r);
  assert.equal(legs.length, 8 * 2 + 4 * 2 + 2 * 2 + 1);
  assert.ok(legs.every(r => CW.wk.includes(r.wk) && EU.wk.includes(r.wk)));
  // No club of the 16 plays a domestic tie in a Cup Winners' Cup week.
  const cwk = new Set(CW.wk);
  for (const k of KEYS)
    for (const t of S.cup[k].rd.flat())
      for (const r of t.r || []) assert.ok(!cwk.has(r.wk), `${CUP[k].n} in week ${r.wk}`);
  // The final at a neutral ground: no gate for an English club.
  assert.equal(S.cw.rd[3][0].r[0].g, 0);
  // History: the final on record; the winner first in the season's review.
  const h = S.hi.find(x => x.yr === S.yr);
  assert.equal(h.cu.w.w, S.cw.w);
  assert.ok(S.msg.some(m => /Cup Winners' Cup winners:/.test(m.b)));
  // The next season: the holders are back unless the Cup winners are already in.
  const hd = S.cw.w;
  clearBids();
  assert.equal(advance().rollover, true);
  assert.equal(S.cw.hd, hd);
  assert.ok(S.cw.q.includes(hd) || S.eu.q.includes(hd) || !club(hd));
  assert.ok(!S.cw.q.some(id => S.eu.q.includes(id)));
});

test('the domestic finals: a neutral ground, a shared gate, the Cup final after the league', () => {
  assert.ok(CUP.c.w7[fin()] > LW && CUP.c.w7[fin()] < END);
  // Your club in the Cup final: Match day shows a neutral ground.
  toWeek(CUP.c.w7[fin()] - 1);
  const f = S.cup.c.rd[fin()][0];
  f.h = cid;
  const up = upNext();
  assert.equal(up.k, 'c');
  assert.equal(up.h, null);
  assert.equal(up.o, f.a);
  toWeek(END);
  for (const k of KEYS) {
    const r = S.cup[k].rd[fin()][0].r;
    assert.equal(r.length, 1, 'one match, no replay');
    assert.equal(r[0].wk, wkOf(k, fin()));
    assert.ok(r[0].g > 0, 'each finalist takes a share of the gate');
  }
  const e = S.cm.find(x => x.wk === CUP.c.w7[fin()]);
  assert.ok(e, 'your final has its commentary');
  assert.ok(NF.min < NF.cap);
  assert.ok(S.msg.some(m => /^The Cup final: /.test(m.t) && /neutral ground/.test(m.b)));
});

test("an older save gains the Cup Winners' Cup at its next summer", () => {
  const out = new Set(cwClubs().map(c => c.id));
  S.pl = S.pl.filter(p => !out.has(p.c));
  S.bg = S.bg.filter(c => !c.cw);
  delete S.cw;
  moved();
  assert.ok(!euOn('w'));
  toWeek(END);
  clearBids();
  assert.equal(advance().rollover, true);
  assert.equal(cwClubs().length, CW.na);
  assert.ok(cwClubs().every(c => c.id >= BG.base));
  assert.ok(euOn('w') && S.cw.q.length === CW.n);
  assert.ok(S.msg.some(m => /The Cup Winners' Cup: 16 cup winners/.test(m.b)));
});

test('replaced clubs: a nation can have new cup winners; their old players retire', () => {
  CW.new = 1;
  const ids = cwClubs().map(c => c.id),
    old = new Set(S.pl.filter(p => ids.includes(p.c)).map(p => p.id));
  S.wk = END;
  rollover();
  assert.deepEqual(
    cwClubs().map(c => c.id),
    ids,
    'same slots'
  );
  assert.ok(!S.pl.some(p => old.has(p.id)));
  assert.ok(cwClubs().every(c => c.cw && squad(c.id).length >= 18));
});
