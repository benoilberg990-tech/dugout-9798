// Team instructions (INS in data.js, insMul and wideQ in match.js, chooseIns in tactics.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { startCareer } from '../js/core/season.js';
import { AIH, insMul, insOf, play, wideQ } from '../js/core/match.js';
import { chooseIns } from '../js/core/tactics.js';
import { fiRec, squad } from '../js/core/model.js';
import { xi } from '../js/core/team.js';

genWorld(9);
startCareer(S.cl.find(c => c.d === 2).id, 'T');
const X = xi(S.cl.find(c => c.d === 0).id),
  now = X.xi;

test('Normal changes nothing; each setting has its price', () => {
  assert.deepEqual(insMul(insOf(null), now), { a: 1, c: 1, t: 1 });
  const pH = insMul(insOf({ ins: { p: 'H' } }), now),
    tH = insMul(insOf({ ins: { t: 'H' } }), now),
    tL = insMul(insOf({ ins: { t: 'L' } }), now);
  assert.ok(pH.c < 1 && pH.t > 1, 'high press: they create less, you tire faster');
  assert.ok(tH.a > 1 && tH.c > 1 && tL.a < 1 && tL.c < 1, 'tempo moves both ends');
  for (const m of [pH, tH, tL]) for (const v of [m.a, m.c]) assert.ok(v > 0.9 && v < 1.1, 'a few per cent');
});

test('width turns on the wide players against the central ones', () => {
  const q = wideQ(now),
    up = now.map(s => (/^(left|right)/.test(s.lab) && s.pos !== 'G' ? { ...s, eff: s.eff + 3 } : s));
  assert.ok(wideQ(up) > q + 1);
  const wide = s => insMul(insOf({ ins: { w: 'H' } }), s).a,
    narrow = s => insMul(insOf({ ins: { w: 'L' } }), s).a;
  assert.ok(wide(up) > wide(now) && narrow(up) < narrow(now));
});

test('the AI: the favourite raises the tempo, the underdog slows it and sits off', () => {
  const id = S.cl.find(c => c.d === 0).id;
  assert.equal(chooseIns(id, 4, 1, X).t, 'H');
  const dog = chooseIns(id, -4, 1, X);
  assert.equal(dog.t, 'L');
  assert.equal(dog.p, 'L');
});

test('no setting dominates: two evenly matched clubs, each setting against Normal', () => {
  const P = S.cl
      .filter(c => c.d === 0 && c.id !== S.hc)
      .map(c => [c, xi(c.id).str])
      .sort((a, b) => a[1] - b[1]),
    [A, B] = [P[9][0], P[10][0]],
    N = 800;
  // The instruction as set before the match, kept all game: no AI half-time changes here (with
  // them on, two runs of Normal against Normal differ by up to 0.17 points a game).
  AIH.off = true;
  const run = ins => {
    let pts = 0;
    for (let i = 0; i < N; i++) {
      const home = i % 2 === 0;
      if (ins) A.ins = ins;
      else delete A.ins;
      delete B.ins;
      A.mt = B.mt = 'N';
      const r = play(home ? A.id : B.id, home ? B.id : A.id, 0, 0, { f: 1 }),
        f = home ? r.hg : r.ag,
        g = home ? r.ag : r.hg;
      pts += f > g ? 3 : f === g ? 1 : 0;
      // A week's rest between matches, so tiredness carries over as it would.
      for (const c of [A, B])
        for (const p of squad(c.id)) {
          delete p.iw;
          delete p.sb;
          if (p.fi != null) p.fi = Math.min(100, p.fi + fiRec(p) * 7);
        }
    }
    return pts / N;
  };
  const base = run(null);
  for (const ins of [{ p: 'H' }, { p: 'L' }, { t: 'H' }, { t: 'L' }, { w: 'H' }, { w: 'L' }]) {
    const d = run(ins) - base;
    assert.ok(Math.abs(d) < 0.15, `${JSON.stringify(ins)}: ${d.toFixed(3)} points a game`);
  }
  delete AIH.off;
});
