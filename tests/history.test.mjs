// History: each season's record (S.hi), the awards, club records (S.cr) and your career.
import test from 'node:test';
import assert from 'node:assert/strict';
import { END, DIV } from '../js/core/data.js';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { standings } from '../js/core/match.js';
import { club, divs, me, squad } from '../js/core/model.js';
import { complete } from '../js/core/market.js';
import { HI, honours } from '../js/core/history.js';
import { fin } from '../js/core/cup.js';
import { migrate } from '../js/core/save.js';
import { age } from '../js/core/util.js';

const tidy = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  S.conf = 100;
};
const toEnd = () => {
  while (S.wk < END) {
    tidy();
    assert.equal(advance().ok, true);
  }
};
const avg = p => p.rt / p.rn / 10;

test('a season is recorded once at its end: champions, promotion, cups and awards as they stood', () => {
  genWorld(31);
  startCareer(S.cl.filter(c => c.d === 1)[2].id, 'Test', 'club');
  toEnd();
  assert.equal(S.hi.length, 1);
  const h = S.hi[0];
  assert.equal(h.yr, S.yr);
  assert.equal(h.d.length, divs().length);
  h.d.forEach((x, d) => {
    const t = standings(d);
    assert.equal(x.n, DIV[d]);
    assert.equal(x.ch.id, t[0].id);
    assert.equal(x.ch.p, t[0].t[6]);
    assert.equal(x.ru.id, t[1].id);
    assert.equal(x.dn.length, d < divs().length - 1 ? 3 : 0);
    if (d > 0) assert.equal(x.up.length, 3);
    // The awards among players of that division's clubs.
    const ps = S.pl.filter(p => p.c >= 0 && !club(p.c).lg && club(p.c).d === d);
    const el = ps.filter(p => p.rn >= HI.min);
    assert.ok(x.pot, 'a player of the season');
    assert.ok(Math.abs(x.pot.v - Math.max(...el.map(avg))) < 0.006, 'the best average rating');
    assert.ok(x.ypy.ag <= HI.young && x.ypy.id !== x.pot.id);
    assert.ok(age(S.pl.find(p => p.id === x.ypy.id)) <= HI.young);
    assert.equal(x.ts.v, Math.max(...ps.map(p => p.sg)), 'the most league goals');
  });
  for (const k of ['l', 'c']) {
    const f = S.cup[k].rd[fin()][0];
    assert.equal(h.cu[k].w, f.w);
    assert.equal(h.cu[k].r, f.w === f.h ? f.a : f.h);
  }
  // Your season, and the review names the awards.
  const t = standings(me().d);
  assert.equal(h.me.c, S.hc);
  assert.equal(h.me.pos, t.findIndex(x => x.id === S.hc) + 1);
  assert.match(S.msg.find(m => m.t === 'Season review').b, /player of the season/);
  // The summer adds nothing; the next season's end adds the second.
  tidy();
  advance();
  assert.equal(S.hi.length, 1);
  toEnd();
  assert.equal(S.hi.length, 2);
  assert.equal(S.hi[1].yr, S.hi[0].yr + 1);
  // The roll of honour counts every title.
  const R = honours();
  assert.equal(
    R.reduce((n, r) => n + r.t.reduce((a, b) => a + (b || 0), 0), 0),
    2 * divs().length
  );
});

test('club records: the biggest league win and defeat, crowds, fees, and your players under you', () => {
  genWorld(32);
  startCareer(S.cl.filter(c => c.d === 0)[8].id, 'Test', 'club');
  // A fee paid and received.
  const buyer = S.cl.find(c => c.d === 0 && c.id !== S.hc),
    p = squad(buyer.id)[0],
    q = squad(S.hc)[5];
  complete(p, S.hc, 1234000, p.w, 2);
  complete(q, buyer.id, 987000, q.w, 2);
  assert.deepEqual(S.cr[S.hc].buy.slice(0, 2), [1234000, `${p.f} ${p.l}`]);
  assert.deepEqual(S.cr[S.hc].sell.slice(0, 2), [987000, `${q.f} ${q.l}`]);
  assert.equal(S.cr[buyer.id].buy[0], 987000);
  toEnd();
  // Every league result of every English club is within its records.
  for (const c of S.cl) {
    const r = S.cr[c.id] || {};
    let w = 0,
      l = 0;
    for (const d of S.res) for (const rd of d) for (const [h, a, hg, ag] of rd) {
      const m = h === c.id ? hg - ag : a === c.id ? ag - hg : null;
      if (m == null) continue;
      w = Math.max(w, m);
      l = Math.max(l, -m);
    }
    if (w) assert.ok(r.bw && r.bw[0] >= w, `${c.nm} biggest win`);
    if (l) assert.ok(r.bl && r.bl[0] >= l, `${c.nm} heaviest defeat`);
    assert.ok(!r.att || r.att[0] <= c.cap, 'a crowd within the ground');
  }
  // The summer adds your players' appearances and goals.
  const before = squad(S.hc).map(p => [p.id, (p.sa || 0) + (p.ca || 0)]);
  tidy();
  advance();
  const T = S.cr[S.hc].tp;
  for (const [id, n] of before) if (n) assert.equal(T[id][1], n);
  assert.ok(Object.keys(T).length <= HI.keep);
});

test('an older save is told once that history starts this season', () => {
  genWorld(33);
  startCareer(S.cl.filter(c => c.d === 2)[1].id, 'Test');
  migrate();
  assert.equal(S.msg.filter(m => m.t === 'New: history and awards').length, 0, 'not for a new career');
  delete S.hi;
  migrate();
  migrate();
  assert.equal(S.msg.filter(m => m.t === 'New: history and awards').length, 1);
});
