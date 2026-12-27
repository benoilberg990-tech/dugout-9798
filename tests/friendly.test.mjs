// Pre-season friendlies (friendly.js, FR in data.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { A, END, FR } from '../js/core/data.js';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, atHT, startCareer, upNext } from '../js/core/season.js';
import { arrange, callOff, frAt, frCash, frEst, frOffers, frWhy, sides } from '../js/core/friendly.js';
import { club, me, settle, squad } from '../js/core/model.js';
import { fcast } from '../js/core/finance.js';
import { kOf } from '../js/core/knowledge.js';
import { lineup } from '../js/core/team.js';
import { takeOver } from '../js/core/jobs.js';

const start = (seed = 9) => {
  genWorld(seed);
  startCareer(S.cl.filter(c => c.d === 1)[4].id, 'Test', 'club');
};
const tidy = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  S.conf = 100;
};
const toWk = w => {
  while (S.wk < w || S.hw) {
    tidy();
    assert.equal(advance().ok, true);
  }
};

test('three offers each Saturday: a smaller club, a bigger one and a tour; they read the same every time', () => {
  start();
  const c = me();
  for (const w of FR.wks) {
    const o = frOffers(w);
    assert.deepEqual(o, frOffers(w));
    assert.deepEqual(
      o.map(x => x[0]),
      ['h', 'a', 't']
    );
    const [h, a, t] = o.map(x => club(x[1]));
    assert.ok(h.d > c.d || h.rep < c.rep, `${h.nm} is smaller`);
    assert.ok(a.d < c.d || a.rep > c.rep, `${a.nm} is bigger`);
    assert.ok(t.lg && t.lg !== 'EU', `${t.nm} is a background league's club`);
  }
  // A club already arranged is not offered for another Saturday.
  assert.equal(arrange(1, 'a'), true);
  for (const w of [2, 3]) assert.ok(!frOffers(w).some(x => x[1] === frAt(1).o));
  assert.equal(frWhy(9), 'Friendlies are for pre-season.');
  assert.equal(arrange(9, 'h'), false);
});

test('arrange and call off before the day, not after; the next match and the forecast know', () => {
  start();
  const f0 = fcast();
  assert.equal(arrange(1, 'h'), true);
  assert.equal(arrange(2, 't'), true);
  assert.equal(arrange(3, 'a'), true);
  const u = upNext();
  assert.equal(u.k, 'f');
  assert.deepEqual([u.h, u.a], sides(frAt(1)));
  assert.equal(fcast() - f0, frCash());
  assert.equal(frCash(), frEst('h', frAt(1).o) + frEst('t', frAt(2).o) + frEst('a', frAt(3).o));
  assert.equal(callOff(2), true);
  assert.equal(frAt(2), null);
  toWk(1);
  assert.match(frWhy(1), /Too late/);
  assert.equal(callOff(1), false);
  assert.ok(frAt(1).r, 'played');
});

test('a friendly counts for nothing but settles, teaches and pays', () => {
  start();
  arrange(1, 'h');
  arrange(2, 't');
  arrange(3, 'a');
  const c = me(),
    ps = squad(S.hc),
    // A new signing from abroad, poor at adapting, in the eleven, to watch settle.
    p = lineup(S.hc).xi.find(x => x.p && x.pos !== 'G').p;
  p.js = S.yr;
  p.n = 'NOR';
  p.a[A.adp] = 2;
  const s0 = settle(p),
    t0 = JSON.stringify(c.t),
    tot = () => ps.reduce((n, x) => n + (x.sa || 0) + (x.rn || 0) + (x.sg || 0) + (x.ca || 0) + (x.yc || 0) + (x.mr || []).length, 0),
    n0 = tot(),
    // Match records only: transfer fees (buy, sell) move as AI clubs trade.
    mrec = () =>
      JSON.stringify(
        Object.entries(S.cr || {})
          .map(([k, v]) => [k, Object.entries(v).filter(([x]) => x !== 'buy' && x !== 'sell')])
          .filter(([, v]) => v.length)
      ),
    cr0 = mrec(),
    tour = club(frAt(2).o),
    k0 = squad(tour.id).reduce((n, x) => n + kOf(x), 0);
  assert.ok(s0 > 0);
  toWk(2); // weeks 1 and 2: no cup ties for anyone below the Premier yet
  assert.equal(JSON.stringify(c.t), t0, 'no table');
  assert.equal(tot(), n0, 'no appearances, goals, bookings or form');
  assert.equal(mrec(), cr0, 'no club records');
  assert.ok(squad(tour.id).reduce((n, x) => n + kOf(x), 0) > k0, 'you know their players better');
  assert.equal((S.cm || []).filter(e => e.k === 'f').length, 2);
  assert.ok(S.msg.some(m => /^Friendly: /.test(m.t) && m.act && m.act.k === 'cm'));
  assert.equal(S.f.frt, frAt(2) && FR.tour[c.d]);
  assert.ok(S.f.fr > 0, 'a home gate');
  assert.equal(p.sf, 2);
  assert.ok(settle(p) < s0, 'settling in');
  toWk(3);
  assert.ok(S.f.fr >= FR.fee[c.d], 'the fee from the bigger club');
  // Sent off in a League Cup tie that week (Division Two clubs play from week 3), he misses the third.
  if (p.sb) {
    assert.equal(p.sf, 2);
    return;
  }
  assert.equal(p.sf, 3);
  assert.equal(settle(p), 0, 'three friendlies and he has settled');
});

test('the summer clears what friendlies did; a new job drops the old club\'s', () => {
  start();
  arrange(1, 'h');
  toWk(1);
  const p = squad(S.hc).find(x => x.sf);
  assert.ok(p);
  arrange(2, 'a');
  takeOver(S.cl.find(c => c.d === 2 && c.id !== S.hc).id);
  assert.equal(S.fr, undefined);
  toWk(END);
  tidy();
  advance();
  assert.equal(p.sf, undefined);
  assert.equal(frAt(1), null, 'a new season has none arranged');
});

test('half-time in a friendly: it stops, and playing on ends as it would have', () => {
  const run = ht => {
    start(13);
    arrange(1, 'h');
    tidy();
    let r = advance({ ht });
    let n = 0;
    while (r.ht) {
      n++;
      assert.equal(atHT(), true);
      r = advance({ hc: null });
    }
    const s = JSON.parse(JSON.stringify(S));
    delete s.ui;
    return [JSON.stringify(s), n];
  };
  const [a] = run(false),
    [b, n] = run(true);
  assert.equal(n, 1);
  assert.equal(b, a);
});
