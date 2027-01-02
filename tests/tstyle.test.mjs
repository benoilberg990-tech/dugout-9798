// AI managers' transfer styles (TS in data.js; tsOf, mTs in tactics.js; tsAdd, tsFit in market.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { TS } from '../js/core/data.js';
import { mTs, tsOf } from '../js/core/tactics.js';
import { tsAdd, tsFit } from '../js/core/market.js';
import { kr, value } from '../js/core/model.js';
import { age } from '../js/core/util.js';

genWorld(7);
startCareer(S.cl.filter(c => c.d === 1)[3].id, 'Test', 'club');

test('every manager has a transfer style; yours and an older save fall back safely', () => {
  for (const m of S.mg) assert.ok(TS[m.ts], `manager ${m.id}`);
  const ks = new Set(S.mg.map(m => m.ts));
  assert.equal(ks.size, Object.keys(TS).length, 'all four in use');
  assert.equal(tsOf(S.hc), null);
  const m = { ...S.mg[0] };
  delete m.ts;
  assert.ok(TS[mTs(m)]);
  assert.equal(mTs(m), mTs({ ...m }), 'the same every time');
});

test('each style ranks the player it likes higher', () => {
  const c = S.cl.find(x => x.id !== S.hc && x.d === 0),
    ps = S.pl.filter(p => p.c >= 0 && p.c < 1000),
    young = ps.find(p => age(p) <= 20),
    old = ps.find(p => age(p) >= 28 && age(p) <= 30);
  assert.ok(tsAdd(TS.Y, young, 1e5, c, 10) > tsAdd(TS.Y, old, 1e5, c, 10));
  assert.ok(tsAdd(TS.S, old, 1e5, c, 10) > tsAdd(TS.S, young, 1e5, c, 10));
  assert.ok(tsAdd(TS.V, young, 1e5, c, 10) > tsAdd(TS.V, young, 1e6, c, 10), 'cheaper is better');
  const [lo, hi] = ps.slice().sort((a, b) => kr(a) - kr(b)).filter((_, i, a) => i === 0 || i === a.length - 1);
  assert.ok(tsAdd(TS.N, hi, 1e5, c, 10) > tsAdd(TS.N, lo, 1e5, c, 10));
  assert.equal(tsFit(null, young, 1e5, 10), 0);
  assert.equal(tsFit(TS.V, young, value(young) * 0.7, 10), 1);
  assert.equal(tsFit(TS.V, young, value(young) * 1.1, 10), -1);
});

test('over a season, youth managers buy younger players than steady ones', () => {
  const ages = { Y: [], S: [] };
  for (let w = 0; w < 45; w++) {
    for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
    S.conf = 100;
    const was = new Map(S.pl.map(p => [p.id, p.c]));
    advance();
    for (const p of S.pl) {
      const f = was.get(p.id);
      if (f === undefined || f === p.c || p.c < 0 || p.c >= 1000 || p.c === S.hc || p.lo) continue;
      const h = p.h && p.h[p.h.length - 1];
      if (!h || !h.fee) continue; // transfers only: free agents sign as before
      const k = tsOf(p.c);
      if (ages[k]) ages[k].push(age(p));
    }
  }
  const avg = a => a.reduce((t, x) => t + x, 0) / a.length;
  assert.ok(ages.Y.length >= 12 && ages.S.length >= 12, `${ages.Y.length} and ${ages.S.length} signings`);
  assert.ok(avg(ages.Y) < avg(ages.S) - 0.8, `youth ${avg(ages.Y).toFixed(1)}, steady ${avg(ages.S).toFixed(1)}`);
});
