// Balance checks over four seasons with a passive manager. These are ranges, not exact values,
// so they survive tuning but catch anything that breaks the game (like the halved-ratings bug).
import test from 'node:test';
import { END } from '../js/core/data.js';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { startCareer, advance } from '../js/core/season.js';
import { complete } from '../js/core/market.js';
import { standings } from '../js/core/match.js';
import { age } from '../js/core/util.js';

function playSeasons(seed, n, check) {
  genWorld(seed);
  const cid = S.cl.filter(c => c.d === 1).sort((a, b) => a.rep - b.rep)[0].id;
  startCareer(cid, 'Test');
  const clearBids = () => { for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'Rejected in test.'; };
  for (let season = 0; season < n; season++) {
    for (let w = 0; w < END; w++) {
      clearBids();
      S.conf = 100; // keep the passive manager in a job so the league keeps running
      while (S.pl.filter(p => p.c === cid).length < 15) complete(S.pl.filter(p => p.c < 0).sort((a, b) => b.r - a.r)[0], cid, 0, 1500, 1);
      assert.equal(advance().ok, true, `week ${S.wk} of ${S.yr} should advance`);
    }
    check(season);
    clearBids();
    assert.equal(advance().rollover, true, 'the summer should follow the play-offs');
  }
}

// Each division's starters: the average of its clubs' best elevens by ability.
const level = d => {
  const avg = a => a.reduce((t, x) => t + x, 0) / a.length;
  return avg(S.cl.filter(c => c.d === d).map(c => avg(S.pl.filter(p => p.c === c.id).map(p => p.r).sort((a, b) => b - a).slice(0, 11))));
};
// Drift over four seasons (npm run drift follows ten): the starters against the first season's,
// and the share of English players aged 29 or over. Before the drift fix the Premier was 6% up
// by the third season and 11-13% by the sixth, and the 29+ share fell from 29% to 23% and then
// 11-12%. The lower divisions then rose 4-5% by the fourth season, settling where they would
// whatever the start, until their squads started there (LIFT in world.js). Now (seeds 1 and 2,
// fourth season): Premier 0.3-1.6%, Division One 0.1-0.4%, Division Two 0-0.3%, 29+ 37-38%.
const DRIFT4 = { top: 0.05, low: 0.05, old: 0.2 };
for (const seed of [1, 2]) {
  test(`four seasons stay in sensible ranges (seed ${seed})`, () => {
    let first;
    playSeasons(seed, 4, season => {
      const tag = `seed ${seed}, season ${season + 1}`;
      const lv = [0, 1, 2].map(level);
      if (season === 0) first = lv;
      if (season === 3) {
        console.log(`# ${tag}: starters ${lv.map((x, d) => `${x.toFixed(2)} (${((x / first[d] - 1) * 100).toFixed(1)}%)`).join(' / ')}`);
        lv.forEach((x, d) => {
          const lim = d ? DRIFT4.low : DRIFT4.top;
          assert.ok(Math.abs(x / first[d] - 1) <= lim, `${tag}: division ${d} starters ${x.toFixed(2)} against ${first[d].toFixed(2)}`);
        });
        const eng = S.pl.filter(p => S.cl.some(c => c.id === p.c)),
          old = eng.filter(p => age(p) >= 29).length / eng.length;
        console.log(`# ${tag}: aged 29+ ${(old * 100).toFixed(0)}%`);
        assert.ok(old >= DRIFT4.old, `${tag}: ${(old * 100).toFixed(0)}% aged 29 or over`);
      }
      for (const d of [0, 1, 2]) {
        const res = S.res[d].flat();
        assert.equal(res.length, 380, `${tag}: every match played`);
        const gpg = res.reduce((t, r) => t + r[2] + r[3], 0) / res.length;
        assert.ok(gpg > 2.2 && gpg < 3.2, `${tag}: goals per game ${gpg.toFixed(2)} in division ${d}`);
        const homeWins = res.filter(r => r[2] > r[3]).length / res.length;
        // Floor 0.36: 0.37 had already appeared in the 16-world sweep made for Division Two.
        assert.ok(homeWins > 0.36 && homeWins < 0.56, `${tag}: home win share ${homeWins.toFixed(2)}`);
        const t = standings(d);
        // Ceiling 110: over 16 worlds x 4 seasons, one Division One club in about 50 runs away
        // with the league (main reached 108), so 100 was a tail, not a broken game.
        // Floor 60: with AI clubs selling their surplus, talent spreads more evenly and a
        // Division Two title was won on 63 in 1 of 64 runs (the mean stayed about 77).
        assert.ok(t[0].t[6] >= 60 && t[0].t[6] <= 110, `${tag}: champions on ${t[0].t[6]} points`);
        // The bottom AI club: the scripted manager here never sets tactics, so he can sink lower
        // than any club that does, which says nothing about the league's balance.
        const bot = t.filter(c => c.id !== S.hc).at(-1);
        assert.ok(bot.t[6] >= 8 && bot.t[6] <= 42, `${tag}: bottom AI club on ${bot.t[6]} points`);
      }
      for (const c of S.cl) {
        const n = S.pl.filter(p => p.c === c.id).length;
        assert.ok(n >= 13 && n <= 32, `${tag}: ${c.nm} has ${n} players`);
        assert.ok(c.wb > 0 && c.tb >= 0, `${tag}: ${c.nm} budgets`);
      }
      const free = S.pl.filter(p => p.c < 0).length;
      assert.ok(free >= 40 && free <= 150, `${tag}: ${free} free agents`);
      for (const p of S.pl) {
        assert.ok(p.r >= 1 && p.r <= 20, `${tag}: rating ${p.r} for ${p.f} ${p.l}`);
        assert.ok(p.a.every(v => Number.isInteger(v) && v >= 1 && v <= 20), `${tag}: attributes for ${p.f} ${p.l}`);
      }
      // Known issue (BACKLOG): top Premier clubs build up cash. This ceiling catches a runaway.
      // Raised from £50m with the cups: they bring the richest club about £1.1m a season (10% of
      // its profit), and main already reached £49.7m without them.
      const richest = Math.max(...S.cl.filter(c => c.d === 0).map(c => c.bal));
      assert.ok(richest < 60e6, `${tag}: richest Premier club has £${(richest / 1e6).toFixed(1)}m`);
    });
  });
}
