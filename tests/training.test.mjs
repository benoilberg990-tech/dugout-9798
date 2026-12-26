// Training focus (TRN in data.js, focusOf and develop in season.js): it reshapes players rather
// than making them better, and only for your squad.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { develop, focusOf, startCareer } from '../js/core/season.js';
import { A, TRN } from '../js/core/data.js';
import { fiRec, squad } from '../js/core/model.js';
import { age } from '../js/core/util.js';

// A year of development (four quarters) for the squads of several clubs under each focus, from
// the same players and the same random draws. Returns the ability change and each attribute's.
function year(seeds) {
  const out = {};
  for (const seed of seeds) {
    genWorld(seed);
    const clubs = S.cl.filter(c => c.d === seed % 3).slice(0, 4);
    startCareer(clubs[0].id, 'T');
    for (const c of clubs) {
      S.hc = c.id;
      const ps = squad(c.id),
        snap = JSON.stringify(ps.map(p => [p.a, p.r, p.pa, p.pr]));
      for (const f of Object.keys(TRN).filter(k => TRN[k].n)) {
        const sv = JSON.parse(snap);
        ps.forEach((p, i) => ([p.a, p.r, p.pa, p.pr] = sv[i]));
        S.tf = f;
        S.rs = 12345 + seed * 100 + c.id;
        const o = (out[f] ||= { r: 0, at: Array(ps[0].a.length).fill(0) });
        for (const p of ps) {
          const r0 = p.r,
            a0 = p.a.slice();
          for (let q = 0; q < 4; q++) develop(p, 0.25, age(p));
          o.r += p.r - r0;
          p.a.forEach((v, i) => (o.at[i] += v - a0[i]));
        }
      }
      const sv = JSON.parse(snap);
      ps.forEach((p, i) => ([p.a, p.r, p.pa, p.pr] = sv[i]));
    }
  }
  delete S.tf;
  return out;
}
const Y = year([1, 2, 3, 4, 5, 6]);

test('every focus gains about as much ability as Balanced', () => {
  for (const f of ['F', 'A', 'D', 'Y']) {
    const d = Y[f].r / Y.B.r - 1;
    assert.ok(Math.abs(d) < 0.03, `${TRN[f].n}: ${(d * 100).toFixed(1)}% against Balanced`);
  }
});

test("a focus's attributes gain more, at the others' expense", () => {
  for (const f of ['F', 'A', 'D']) {
    const sum = (o, at) => at.reduce((t, i) => t + o.at[i], 0),
      rest = TRN.A.at.concat(TRN.D.at, TRN.F.at).filter(i => !TRN[f].at.includes(i));
    assert.ok(sum(Y[f], TRN[f].at) > sum(Y.B, TRN[f].at) + 5, `${TRN[f].n}: its own attributes`);
    assert.ok(sum(Y[f], rest) < sum(Y.B, rest), `${TRN[f].n}: the rest`);
  }
});

test('only your squad trains under your focus; Fitness recovers a little faster', () => {
  genWorld(8);
  startCareer(S.cl.find(c => c.d === 2).id, 'T');
  const mine = squad(S.hc)[0],
    theirs = S.pl.find(p => p.c >= 0 && p.c !== S.hc);
  S.tf = 'A';
  assert.equal(focusOf(mine), 'A');
  assert.equal(focusOf(theirs), 'B');
  const r0 = fiRec(mine),
    t0 = fiRec(theirs);
  S.tf = 'F';
  assert.ok(Math.abs(fiRec(mine) - r0 * TRN.F.rec) < 1e-9);
  assert.equal(fiRec(theirs), t0);
  delete S.tf;
  assert.equal(focusOf(mine), 'B', 'missing = Balanced, as in an older save');
  assert.ok(mine.a[A.pac] > 0);
});
