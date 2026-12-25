// Fitness: condition (p.fi) falls with minutes played, less with more Stamina, comes back by the
// next match day, costs ability below 100, fades a side through a match, and the Match day's
// Rest tired players button swaps tired starters for fresher ones. Older saves have no p.fi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { A, END } from '../js/core/data.js';
import { genWorld } from '../js/core/world.js';
import { advance, recover, startCareer } from '../js/core/season.js';
import { FIT, fiDrop, fiEff, fiOf, fiRec, squad } from '../js/core/model.js';
import { play, strNow } from '../js/core/match.js';
import { clearKC, effAt, lineup, pickForMe, restTired, tired, xi } from '../js/core/team.js';
import { cupDue } from '../js/core/cup.js';

function career(seed = 21) {
  genWorld(seed);
  startCareer(S.cl.filter(c => c.d === 1)[3].id, 'Test', 'club');
}
const tidy = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  S.conf = 100;
};

test('an older save has no condition fields: everyone fresh, no effect', () => {
  career();
  const p = squad(S.hc)[0];
  assert.equal(p.fi, undefined);
  assert.equal(fiOf(p), 100);
  assert.equal(fiEff(p), 0);
});

test('a match tires those who played, by minutes and Stamina; the rest stay fresh', () => {
  career();
  const [h, a] = S.cl.filter(c => c.d === 1 && c.id !== S.hc).map(c => c.id);
  const sq = squad(h);
  for (const p of sq) delete p.fi;
  const before = new Set(xi(h).xi.map(s => s.p.id));
  play(h, a, 0, 1);
  let n = 0;
  for (const p of sq) {
    if (p.fi == null) continue;
    n++;
    // A full 90 takes fiDrop; less if he came on or went off.
    assert.ok(100 - p.fi <= Math.round(fiDrop(p)) + 1, `${p.fi} after one match`);
    assert.ok(p.fi >= FIT.min);
  }
  assert.ok(n >= 11, `${n} tired`);
  for (const p of sq) if (!before.has(p.id) && p.fi != null) assert.ok(p.fi > 100 - fiDrop(p) - 1);
  // More Stamina, less tired: the drop runs from 26 at Stamina 0 to 14 at 20.
  const lo = { a: Array(20).fill(5) },
    hi = { a: Array(20).fill(18) };
  assert.ok(fiDrop(lo) > fiDrop(hi));
  assert.ok(fiRec(hi) > fiRec(lo));
});

test('a week is enough after one match; two matches in four days are not', () => {
  const p = { a: Array(20).fill(1), fi: Math.round(100 - fiDrop({ a: Array(20).fill(1) })) };
  S.pl = [p];
  recover(7);
  assert.equal(p.fi, undefined, 'fresh after a week, even at Stamina 1');
  p.fi = 75;
  recover(3);
  assert.ok(p.fi < 100 && p.fi > 75);
  recover(7);
  assert.equal(p.fi, undefined);
});

test('below 100 he plays lower, as FIT.k a point; AI buying judges without it', () => {
  career();
  const s = xi(S.hc).xi[5],
    p = s.p,
    e0 = effAt(p, s);
  p.fi = 85;
  clearKC();
  assert.ok(Math.abs(e0 - effAt(p, s) - 15 * FIT.k) < 1e-9, '85% costs 0.75');
  delete p.fi;
});

test('a side fades through a match: the less Stamina, the faster', () => {
  career();
  const X = xi(S.hc),
    o = { X, now: X.xi.map(s => ({ ...s })) },
    at0 = strNow(o, 0),
    at90 = strNow(o, 90);
  assert.ok(at0 - at90 > 0.5 && at0 - at90 < 1.5, `fades ${(at0 - at90).toFixed(2)} by full time`);
  // A substitute who came on at 60 has tired for half an hour only.
  o.now[5].on = 60;
  assert.ok(strNow(o, 90) > at90);
});

test('condition comes back by match day, through a season, and resets in the summer', () => {
  career(23);
  let low = 0,
    seen = 0;
  while (S.wk < END) {
    tidy();
    for (const s of lineup(S.hc).xi)
      if (s.p) {
        seen++;
        if (fiOf(s.p) < FIT.warn) low++;
      }
    advance();
  }
  // Tired starters are rare: only a cup week, or a long run in a row, leaves one below 85.
  assert.ok(low / seen < 0.05, `${low} of ${seen} starts below ${FIT.warn}%`);
  tidy();
  advance();
  assert.equal(S.wk, 0);
  assert.ok(
    S.pl.every(p => p.fi == null),
    'fresh after the summer'
  );
});

test('cupDue knows the weeks with ties', () => {
  career();
  // The League Cup's first round is drawn at the start and played in week 3.
  assert.equal(cupDue(3), true);
  assert.equal(cupDue(5), false);
});

test('Rest tired players swaps tired starters for better-placed fresh ones, only when chosen', () => {
  career();
  assert.deepEqual(restTired(), [], 'the coach picks: nothing to do');
  pickForMe();
  const X = lineup(S.hc),
    s = X.xi.find(x => x.p && x.p.p !== 'G'),
    p = s.p;
  p.fi = FIT.min;
  clearKC();
  assert.deepEqual(
    tired(lineup(S.hc)).map(x => x.id),
    [p.id]
  );
  const done = restTired();
  assert.equal(done.length, 1);
  assert.equal(done[0][0], p);
  const after = lineup(S.hc).xi.map(x => x.p && x.p.id);
  assert.ok(!after.includes(p.id), 'rested');
  assert.ok(after.includes(done[0][1].id), 'his replacement plays');
  assert.ok(S.sel.b.includes(p.id) || !S.sel.b.includes(done[0][1].id), 'a substitute swaps places');
  // A second press finds nothing to do.
  assert.deepEqual(restTired(), []);
});
