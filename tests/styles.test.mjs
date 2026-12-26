// AI manager styles (STY, tactics.js styOf), team and manager of the season (history.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { END, STY, STYF } from '../js/core/data.js';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { chooseMt, mStyle, styOf } from '../js/core/tactics.js';
import { club, divs, expOf, me } from '../js/core/model.js';
import { standings } from '../js/core/match.js';
import { MOS, TOS, HI, awardLines, seasonRecord } from '../js/core/history.js';
import { mgOf } from '../js/core/manager.js';

const toEnd = () => {
  while (S.wk < END) {
    for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
    S.conf = 100;
    assert.equal(advance().ok, true);
  }
};

test('every style is in use, fixed per manager, and the same club order gives different styles in another world', () => {
  genWorld(5);
  startCareer(S.cl.filter(c => c.d === 2)[3].id, 'Test', 'club');
  const a = S.cl.filter(c => c.id !== S.hc).map(c => styOf(c.id));
  for (const k in STY) assert.ok(a.filter(x => x === k).length >= 4, `${k}: ${a.filter(x => x === k).length}`);
  assert.equal(styOf(S.hc), 'B', 'yours is never set for you');
  const m = mgOf(S.cl.find(c => c.id !== S.hc).id);
  assert.equal(mStyle(m), m.st);
  // An older save's manager (no st) still has one, from his id.
  const k = m.st;
  delete m.st;
  assert.ok(STY[mStyle(m)]);
  m.st = k;
  genWorld(6);
  startCareer(S.cl.filter(c => c.d === 2)[3].id, 'Test', 'club');
  const b = S.cl.filter(c => c.id !== S.hc).map(c => styOf(c.id));
  assert.ok(a.filter((x, i) => x !== b[i]).length > a.length / 2, 'another world, other styles');
});

test('attacking managers attack sooner, cautious ones defend sooner; favourite shapes are used when close', () => {
  genWorld(7);
  startCareer(S.cl.filter(c => c.d === 2)[3].id, 'Test', 'club');
  const by = k => S.cl.filter(c => c.id !== S.hc && styOf(c.id) === k).map(c => c.id),
    share = (ids, mt) => {
      let n = 0, t = 0;
      for (const id of ids) for (let g = -3; g <= 3; g += 0.25) for (let rd = 0; rd < 4; rd++) {
        t++;
        if (chooseMt(id, g, rd) === mt) n++;
      }
      return n / t;
    };
  const A = by('A'), C = by('C'), B = by('B');
  assert.ok(share(A, 'A') > share(B, 'A') + 0.05 && share(A, 'D') < share(B, 'D'));
  assert.ok(share(C, 'D') > share(B, 'D') + 0.05 && share(C, 'A') < share(B, 'A'));
  advance();
  const fav = S.cl.filter(c => c.id !== S.hc && STY[styOf(c.id)].fm);
  assert.ok(fav.filter(c => c.fm === STY[styOf(c.id)].fm).length >= fav.length * 0.6, 'most play their favourite');
  assert.ok(STYF > 0);
});

test('team and manager of the season: a 4-4-2 of natural positions at 20+ games, and the club furthest above its standing', () => {
  genWorld(31);
  startCareer(S.cl.filter(c => c.d === 1)[2].id, 'Test', 'club');
  toEnd();
  const h = S.hi[0];
  for (const [d, x] of h.d.entries()) {
    assert.equal(x.tm.length, 11);
    const ids = x.tm.filter(Boolean).map(p => p.id);
    assert.equal(new Set(ids).size, ids.length, 'no one twice');
    assert.ok(ids.length >= 10, `${ids.length} picked in ${x.n}`);
    x.tm.forEach((t, i) => {
      if (!t) return;
      const p = S.pl.find(q => q.id === t.id), [pos, sd] = TOS[i];
      assert.equal(p.p, pos);
      if (sd) assert.equal(p.s || 'C', sd);
      assert.ok(p.rn >= HI.min);
      // The best rated left at his slot: nobody better in that position was left out.
      const better = S.pl.filter(
        q => q.p === pos && (!sd || (q.s || 'C') === sd) && q.rn >= HI.min && q.c >= 0 && club(q.c).d === d && !club(q.c).lg && !ids.includes(q.id) && q.rt / q.rn / 10 > t.v + 0.006
      );
      assert.equal(better.length, 0, `${t.n} at ${t.ps}`);
    });
    const t = standings(d), up = x.up.map(u => u.id),
      score = (c, i) => expOf(c, t) - (i + 1) + (i === 0 ? MOS.ch : up.includes(c.id) ? MOS.up : 0),
      top = Math.max(...t.map((c, i) => (c.id === S.hc || mgOf(c.id) ? score(c, i) : -99)));
    assert.equal(x.mos.v, top);
    assert.equal(x.mos.cn, t[x.mos.pos - 1].nm);
  }
  assert.ok(awardLines(h).some(l => /manager of the season/.test(l)) && awardLines(h).some(l => /team of the season/.test(l)));
  assert.ok(divs().length === 3 && me());
});

test('winning manager of the season adds a little to your reputation', () => {
  genWorld(31);
  // The smallest club in Division One, top of the table: nobody beats that against expectations.
  const d1 = S.cl.filter(c => c.d === 1).sort((a, b) => a.rep - b.rep);
  startCareer(d1[0].id, 'Test', 'club');
  for (const [i, c] of d1.entries()) c.t = [38, 10, 10, 18, 40, 50, 40 - i];
  me().t = [38, 30, 5, 3, 90, 20, 95];
  const r0 = (S.mrep = 8),
    h = seasonRecord(
      divs().map(d => standings(d)),
      () => []
    );
  assert.ok(h.d[1].mos.me, JSON.stringify(h.d[1].mos));
  assert.equal(h.d[1].mos.v, 19 + MOS.ch);
  assert.equal(S.mrep, +(r0 + MOS.rep).toFixed(1));
  assert.ok(awardLines(h).some(l => /Division One manager of the season: you/.test(l)));
  // Recorded once: a second call changes nothing.
  seasonRecord(
    divs().map(d => standings(d)),
    () => []
  );
  assert.equal(S.mrep, +(r0 + MOS.rep).toFixed(1));
});
