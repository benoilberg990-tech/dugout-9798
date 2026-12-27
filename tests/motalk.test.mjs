// Morale in talks with you and in match ratings (MOT and moTalk in model.js, noRenew in
// market.js, the morale term in rateGame).
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { startCareer } from '../js/core/season.js';
import { MOR, MOT, club, demand, me, moTalk, squad, willing } from '../js/core/model.js';
import { noRenew } from '../js/core/market.js';
import { rateGame } from '../js/core/match.js';

const start = () => {
  genWorld(13);
  startCareer(S.cl.filter(c => c.d === 1)[5].id, 'Test', 'club');
};
const at = (p, mo, f) => {
  const was = p.mo;
  p.mo = mo;
  try {
    return f();
  } finally {
    if (was == null) delete p.mo;
    else p.mo = was;
  }
};

test('your own player: happy asks less, unhappy more, never below his wage', () => {
  start();
  const c = me();
  assert.equal(moTalk({ c: c.id }, c), 1, 'no morale on record: no change');
  let less = 0,
    n = 0;
  for (const p of squad(S.hc)) {
    const mid = at(p, 10, () => demand(p, c)),
      hi = at(p, 20, () => demand(p, c)),
      lo = at(p, 2, () => demand(p, c));
    assert.ok(hi <= mid && mid <= lo, `${hi} ${mid} ${lo}`);
    assert.ok(hi >= p.w, 'never less than he earns');
    n++;
    if (hi < mid) less++;
  }
  assert.ok(less > n / 3, `happy players ask less: ${less} of ${n}`);
  assert.ok(Math.abs(moTalk({ c: c.id, mo: 20 }, c) - (1 - 10 * MOT.happy)) < 1e-9);
  assert.ok(Math.abs(moTalk({ c: c.id, mo: 4 }, c) - (1 + 6 * MOT.sad)) < 1e-9);
});

test("another club's player: unhappy there asks you less and is keener; AI talks unchanged", () => {
  start();
  const c = me(),
    ai = S.cl.find(x => x.id !== S.hc && x.d === c.d),
    them = S.pl.filter(p => p.c >= 0 && p.c !== S.hc && p.c !== ai.id && !club(p.c).lg).slice(0, 400);
  let keen = 0,
    keen0 = 0;
  for (const p of them) {
    const sad = at(p, 2, () => demand(p, c)),
      ok = at(p, 10, () => demand(p, c)),
      glad = at(p, 18, () => demand(p, c));
    assert.ok(sad <= ok && ok <= glad, `${sad} ${ok} ${glad}`);
    // An AI club asking: morale changes nothing.
    assert.equal(
      at(p, 2, () => demand(p, ai)),
      at(p, 18, () => demand(p, ai))
    );
    assert.equal(
      at(p, 2, () => willing(p, ai)),
      at(p, 18, () => willing(p, ai))
    );
    if (at(p, 2, () => willing(p, c))) keen++;
    if (at(p, 10, () => willing(p, c))) keen0++;
    assert.ok(!at(p, 10, () => willing(p, c)) || at(p, 2, () => willing(p, c)), 'never less willing');
  }
  assert.ok(keen >= keen0, `${keen} willing when unhappy, ${keen0} when fine`);
});

test("at Very low he won't talk about a new contract", () => {
  start();
  const p = squad(S.hc)[0];
  assert.equal(at(p, MOR.vlow - 0.5, () => !!noRenew(p)), true);
  assert.equal(at(p, MOR.vlow, () => noRenew(p)), null);
  delete p.mo;
  assert.equal(noRenew(p), null);
});

test('morale moves the match rating a little, from the same random draw', () => {
  start();
  const X = { xi: squad(S.hc).slice(0, 11).map(p => ({ p, pos: p.p, eff: 12 })) },
    O = { str: 12 },
    rate = mo => {
      S.rs = 12345;
      for (const s of X.xi) {
        s.p.mo = mo;
        s.p.mr = [];
      }
      rateGame(X, O, 1, 1, [], 0, false);
      return X.xi.map(s => s.p.mr[0]);
    },
    a = rate(10),
    b = rate(20),
    d = rate(1);
  // Rounded to 0.1, so each shift is within 0.1 of MOT.rate a point; on average close to it.
  const mean = (x, y) => x.reduce((t, v, i) => t + v - y[i], 0) / x.length;
  assert.ok(Math.abs(mean(b, a) - 10 * MOT.rate) < 0.05, `average shift ${mean(b, a)}`);
  for (let i = 0; i < 11; i++) {
    if (a[i] > 3.2 && a[i] < 9.6) {
      assert.ok(Math.abs(b[i] - a[i] - 10 * MOT.rate) < 0.101, `${a[i]} -> ${b[i]}`);
      assert.ok(Math.abs(a[i] - d[i] - 9 * MOT.rate) < 0.101, `${a[i]} -> ${d[i]}`);
    }
  }
});
