// Play-offs and promotion money: the draw, two legs and a neutral final, aggregate extra time,
// who goes up, the shorter summer, older saves and the board's money for promoted clubs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { DAY, END, LW, TV } from '../js/core/data.js';
import { genWorld } from '../js/core/world.js';
import { PROMO, advance, startCareer } from '../js/core/season.js';
import { expGoals, standings } from '../js/core/match.js';
import { club } from '../js/core/model.js';
import { summerWks } from '../js/core/finance.js';
import { PO, aggOf, poWeek } from '../js/core/playoff.js';
import { planWeek } from '../js/core/tactics.js';
import { seasonStart, wkDate } from '../js/core/util.js';

const step = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  S.conf = 100; // keep the passive manager in a job
  return advance();
};
const toWeek = w => {
  while (S.wk < w) assert.equal(step().ok, true);
};
function career(seed) {
  genWorld(seed);
  const cid = S.cl.filter(c => c.d === 2).sort((a, b) => a.rep - b.rep)[0].id;
  startCareer(cid, 'Test');
  return cid;
}

test('a season: the draw after the last league round, two legs, a neutral final and three up', () => {
  career(4);
  toWeek(LW);
  assert.equal(S.po.yr, S.yr);
  assert.ok(S.msg.some(m => m.t === 'The play-offs'));
  const T = {};
  for (const d of [1, 2]) {
    T[d] = standings(d).map(c => c.id);
    const [a, b] = S.po.d[d].s;
    assert.deepEqual([a.h, a.a, b.h, b.a], [T[d][2], T[d][5], T[d][3], T[d][4]], '3rd v 6th, 4th v 5th');
  }
  toWeek(END);
  for (const d of [1, 2]) {
    const P = S.po.d[d];
    for (const t of P.s) {
      assert.equal(t.r.length, 2);
      assert.equal(t.r[0].h, t.a, 'first leg at the lower-placed club');
      assert.equal(t.r[1].h, t.h, 'second leg at the higher-placed club');
      assert.equal(t.r[0].wk, PO.s1);
      assert.equal(t.r[1].wk, PO.s2);
      const g = aggOf(t);
      if (g[t.h] !== g[t.a]) assert.equal(t.w, g[t.h] > g[t.a] ? t.h : t.a, 'the aggregate decides');
      else assert.ok(t.r[1].et && t.r[1].pen, 'level on aggregate: extra time and penalties');
    }
    assert.deepEqual(new Set([P.f.h, P.f.a]), new Set(P.s.map(t => t.w)));
    assert.equal(P.w, P.f.w);
    assert.ok(T[d].slice(2, 6).includes(P.w));
  }
  assert.ok(S.msg.some(m => m.t === 'Play-off finals'));
  assert.ok(S.msg.some(m => m.t === 'Season review'), 'the review waits for the final');
  const W = { 1: S.po.d[1].w, 2: S.po.d[2].w };
  assert.equal(step().rollover, true);
  for (const d of [1, 2]) {
    const up = [T[d][0], T[d][1], W[d]];
    assert.ok(up.every(id => club(id).d === d - 1), `top two and the play-off winner of ${d} go up`);
    for (const id of T[d].slice(2, 6)) if (id !== W[d]) assert.equal(club(id).d, d, 'the other play-off clubs stay');
  }
});

test('second legs: extra time and penalties only when level on aggregate', () => {
  career(5);
  S.wk = PO.s1 - 1;
  let checked = 0,
    pens = 0;
  for (let n = 0; n < 25; n++) {
    const ids = S.cl.filter(c => c.d === 1).map(c => c.id);
    S.po = { yr: S.yr, d: [null, { s: [{ h: ids[n % 20], a: ids[(n + 7) % 20], r: [] }, { h: ids[(n + 3) % 20], a: ids[(n + 11) % 20], r: [] }], f: null, w: null }] };
    S.po.d[2] = { s: [], f: null, w: null };
    for (const w of [PO.s1, PO.s2]) {
      S.wk = w;
      planWeek();
      poWeek();
    }
    for (const t of S.po.d[1].s) {
      const g = aggOf(t),
        r2 = t.r[1];
      // Level after extra time means penalties; not level means no penalties.
      assert.equal(!!r2.pen, g[t.h] === g[t.a]);
      // Extra time happens only if the aggregate was level after 90 minutes: a second leg that
      // went to extra time can't have been decided by more than the extra-time goals.
      if (!r2.et) assert.notEqual(g[t.h], g[t.a]);
      checked++;
      if (r2.pen) pens++;
    }
  }
  assert.equal(checked, 50);
  assert.ok(pens < 50, 'most ties are decided without penalties');
});

test('the final is at a neutral ground: no home advantage', () => {
  const [h, a] = expGoals(0, '4-4-2', '4-4-2', 'N', 'N', true),
    [h0, a0] = expGoals(0, '4-4-2', '4-4-2', 'N', 'N');
  assert.equal(h, a);
  assert.ok(h0 > a0);
});

test('the summer is three weeks shorter, so the year is the same length', () => {
  for (const y of [1997, 1998, 2003]) {
    const old = Math.round((seasonStart(y + 1) - wkDate(y, LW)) / (7 * DAY));
    assert.equal(summerWks(y), old - (END - LW));
  }
});

test('an older save at the end of the league season gets its play-offs next week', () => {
  career(6);
  toWeek(LW);
  delete S.po; // as if saved before this feature, after the last league round
  assert.equal(step().ok, true);
  assert.equal(S.wk, PO.s1);
  assert.equal(S.po.yr, S.yr);
  assert.ok(S.po.d[1].s.every(t => t.r.length === 1), 'first legs played');
});

test('promotion money: promoted clubs get a wage budget near the division and a transfer top-up', () => {
  career(4);
  toWeek(END);
  const tb0 = new Map(S.cl.map(c => [c.id, c.tb]));
  assert.equal(step().rollover, true);
  const up = S.cl.filter(c => c.pu === S.yr);
  assert.equal(up.length, 6, 'three into each of the top two divisions');
  for (const c of up) {
    const ws = S.cl
        .filter(o => o.d === c.d && o.pu !== S.yr)
        .map(o => o.wb)
        .sort((x, y) => x - y),
      med = ws[ws.length >> 1];
    assert.ok(c.wb >= med * PROMO.wb - 50, `${c.nm}: wage budget ${c.wb} against median ${med}`);
    assert.ok(c.tb >= TV[c.d] * 38 * PROMO.tv * 0.99, `${c.nm}: transfer budget ${c.tb}`);
  }
  assert.ok(tb0.size > 0);
});

test('Match day has the play-off venues as played, and the second leg tells the aggregate', async () => {
  const { takeOver } = await import('../js/core/jobs.js');
  const { upNext } = await import('../js/core/season.js');
  const { legOne, lines } = await import('../js/core/commentary.js');
  career(4);
  toWeek(LW);
  const t = S.po.d[1].s[0];
  takeOver(t.h); // the higher-placed club: away in the first leg, at home in the second
  for (const leg of [0, 1]) {
    const u = upNext();
    assert.equal(u.k, 'p');
    assert.equal(u.h, leg ? t.h : t.a, 'the first leg at the lower-placed club');
    step();
    assert.equal(t.r[leg].h, u.h, 'played where Match day said');
  }
  const e = S.cm[S.cm.length - 1],
    L1 = legOne(e.h, e.a, e.wk);
  assert.ok(L1, 'the second leg knows its first leg');
  assert.equal(L1.g[t.a], t.r[0].hg);
  const L = lines(e);
  assert.match(L.find(l => l.lab === 'HT').t, /Aggregate: /);
  assert.match(L[L.length - 1].t, /go through/, L[L.length - 1].t);
});

test('your play-off matches stop at half-time, and changing nothing ends as without the stops', async () => {
  const { takeOver } = await import('../js/core/jobs.js');
  const { setS } = await import('../js/core/state.js');
  career(4);
  toWeek(LW);
  takeOver(S.po.d[1].s[0].h);
  const snap = JSON.stringify(S),
    to = ht => {
      const seen = [];
      while (S.wk < END) {
        for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
        S.conf = 100;
        let r = advance({ ht });
        while (r.ht) {
          seen.push(r.ht);
          r = advance({ hc: null });
        }
        assert.equal(r.ok, true);
      }
      const s = JSON.parse(JSON.stringify(S));
      delete s.ui;
      return { seen, s: JSON.stringify(s) };
    };
  const a = to(false);
  setS(JSON.parse(snap));
  const b = to(true),
    po = b.seen.filter(h => S.cm.find(e => e.id === h.id)?.k === 'p');
  assert.ok(po.length >= 2, `${po.length} play-off stops: both legs, and the final if reached`);
  assert.ok(a.s === b.s, 'stopping changed nothing');
});
