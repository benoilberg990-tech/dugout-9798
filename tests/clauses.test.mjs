// More contract extras (contract.js): the promotion and trophy bonus, relegation and
// no-promotion release clauses, and players who insist on a release clause.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { startCareer } from '../js/core/season.js';
import { CT } from '../js/core/data.js';
import { bonusWk, ccSummer, clauseFee, extraW, honBonus, honP, insists } from '../js/core/contract.js';
import { complete, negotiate } from '../js/core/market.js';
import { club, demand, kr, me, squad, willing, yrsPref } from '../js/core/model.js';
import { starMid, xi } from '../js/core/team.js';

genWorld(6);
startCareer(S.cl.find(c => c.d === 1).id, 'T');
const talk = (p, k = 'renew') => (S.ng = { pid: p.id, fee: 0, k, tries: 0 });
const mine = () =>
  xi(S.hc)
    .xi.map(s => s.p)
    .filter(Boolean);

test('the promotion and trophy bonus counts as wage to him and against your wage budget', () => {
  const c = me(),
    p = mine()[2],
    dm = demand(p, c),
    y = yrsPref(p);
  assert.ok(extraW(p, { pb: 20000 }, y, dm) > 0);
  assert.ok(Math.abs(bonusWk(p, 0, 0, 20000) - (honP() * 20000) / 52) < 1e-9);
  c.wb = 1e7;
  talk(p);
  assert.equal(negotiate(dm, y, { pb: 20000 }).k, 'signed');
  assert.equal(p.pb, 20000);
});

test('the bonus is paid once for each honour, the summer after', () => {
  const c = me(),
    ps = mine().slice(0, 3);
  for (const p of ps) p.pb = 10000;
  (S.hi ||= []).push({ yr: S.yr, d: [], cu: null, me: { c: S.hc, hon: ['Promoted', 'Cup winners'] } });
  const b0 = c.bal,
    f0 = S.f.bon || 0,
    notes = [];
  honBonus(notes);
  assert.equal(b0 - c.bal, 3 * 10000 * 2);
  assert.equal((S.f.bon || 0) - f0, 60000);
  assert.match(notes[0], /2 honours/);
  // Relegation is no honour.
  S.hi[S.hi.length - 1].me.hon = ['Relegated'];
  const b1 = c.bal;
  honBonus([]);
  assert.equal(c.bal, b1);
  S.hi.pop();
  for (const p of ps) delete p.pb;
});

test('conditional clauses lower the wage; a lower fee more, and no-promotion only below the Premier', () => {
  const c = me(),
    p = mine()[4],
    dm = demand(p, c),
    y = yrsPref(p);
  assert.ok(extraW(p, { cc: 'r:1' }, y, dm) > extraW(p, { cc: 'r:1.5' }, y, dm));
  assert.ok(extraW(p, { cc: 'n:1' }, y, dm) > 0);
  talk(p);
  assert.equal(negotiate(dm, y, { cc: 'n:1.5' }).k, 'signed');
  assert.deepEqual(p.cc, { k: 'n', f: clauseFee(p, 1.5) });
  // In the Premier Division a no-promotion clause means nothing.
  const d = c.d;
  c.d = 0;
  assert.equal(extraW(p, { cc: 'n:1' }, y, dm), 0);
  c.d = d;
  // A transfer drops them (AI deals stay plain).
  const q = mine()[6];
  q.cc = { k: 'r', f: 1 };
  q.pb = 5000;
  const to = S.cl.find(x => x.d === 0);
  to.tb += 1e7;
  to.bal += 1e7;
  complete(q, to.id, 0, q.w, 2);
  assert.equal(q.cc, undefined);
  assert.equal(q.pb, undefined);
});

test('a relegation clause is triggered only after relegation, a no-promotion one only without promotion', () => {
  const ps = mine().sort((a, b) => kr(b) - kr(a)).slice(0, 4);
  for (const p of ps) {
    delete p.jd;
    p.cc = { k: 'r', f: 1 }; // £1: a bargain for any club that would start him
  }
  for (const c of S.cl) if (c.d === 0) c.tb = c.bal = 1e8;
  const n0 = squad(S.hc).length;
  ccSummer(false, false, 1);
  assert.equal(squad(S.hc).length, n0, 'not relegated: nobody goes');
  for (const p of ps) p.cc.k = 'n';
  ccSummer(false, true, 1);
  assert.equal(squad(S.hc).length, n0, 'promoted: nobody goes');
  ccSummer(false, false, 0);
  assert.equal(squad(S.hc).length, n0, 'a Premier club: no-promotion clauses never apply');
  for (const p of ps) p.cc.k = 'r';
  ccSummer(true, false, 1);
  const gone = ps.filter(p => p.c !== S.hc);
  assert.ok(gone.length >= 1, 'relegated: a bargain clause is triggered');
  for (const p of gone) {
    assert.ok(club(p.c).d >= 0);
    assert.equal(p.cc, undefined);
    assert.ok(S.msg.some(m => m.t.includes(`relegation release clause`)));
  }
});

test('a player well above your level insists on a release clause, unless he comes from below', () => {
  const c = me(),
    bar = starMid(c.d) + CT.ins;
  const star = S.pl.find(
    p => p.c >= 0 && p.c < 1000 && club(p.c).d < c.d && kr(p) >= bar + 0.5 && willing(p, c)
  );
  assert.ok(star, 'a star in a higher division');
  assert.equal(insists(star), true);
  c.wb = 1e8;
  c.tb = 1e8;
  talk(star, 'buy');
  const dm = demand(star, c);
  const r = negotiate(dm * 2, yrsPref(star));
  assert.equal(r.k, 'insist');
  assert.equal(S.ng.tries, 0, 'costs no try');
  assert.equal(negotiate(dm * 2, yrsPref(star), { cc: 'r:1.5' }).k, 'signed');
  assert.equal(star.c, S.hc);
  S.ng = null;
  // Ordinary players, your own and players from a lower division don't.
  assert.equal(insists(mine()[5]), false);
  const low = S.pl.find(p => p.c >= 0 && p.c < 1000 && club(p.c).d > c.d);
  if (low) {
    const pr = low.pr;
    low.pr = 20;
    assert.equal(insists(low), false);
    low.pr = pr;
  }
});
