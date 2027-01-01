// Regens (regen.js): a retiring star comes back as a youngster in his league, same position and
// nationality, potential at his old peak; the summer news names him; the scouts see the likeness
// only once they know the youngster; background clubs' summer cut spares young regens.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { S, setS } from '../js/core/state.js';
import { BG, END, RG } from '../js/core/data.js';
import { genWorld } from '../js/core/world.js';
import { develop, rollover, startCareer } from '../js/core/season.js';
import { club, isEu, moved, squad, wkAbs } from '../js/core/model.js';
import { kOf, likeness } from '../js/core/knowledge.js';
import { bgSummer } from '../js/core/bg.js';
import { peak, regenDue, takeRegens } from '../js/core/regen.js';
import { starMid } from '../js/core/team.js';
import { age } from '../js/core/util.js';
import { TFD, trRes } from '../js/ui/views/transfers.js';

let W0;
beforeEach(() => {
  if (!W0) {
    genWorld(7);
    startCareer(S.cl.filter(c => c.d === 2)[0].id, 'Test');
    W0 = JSON.stringify(S);
  }
  setS(JSON.parse(W0));
});
// A player of club cl made old enough to retire for certain, with a peak well above the bar.
function veteran(cl, pk = 18) {
  const p = squad(cl.id).find(x => x.p === 'M' || x.p === 'D');
  p.by = S.yr - 39;
  p.pk = pk;
  return p;
}
const name = p => `${p.f} ${p.l}`;

test('a retiring star comes back as a youngster in England, same position and nationality', () => {
  const v = veteran(S.cl.find(c => c.d === 0 && c.id !== S.hc)),
    { p: pos, s: side, n: nat } = v,
    nmv = name(v);
  S.wk = END;
  S.conf = 100;
  rollover();
  assert.ok(!S.pl.includes(v), 'he has retired');
  const rg = S.pl.filter(p => p.rg === nmv);
  assert.equal(rg.length, 1, 'one regen');
  const [y] = rg;
  assert.ok(y.c >= 0 && !club(y.c).lg, 'at an English club');
  assert.equal(y.p, pos);
  assert.equal(y.s, side);
  assert.equal(y.n, nat);
  assert.ok(age(y) >= 16 && age(y) <= 18, `age ${age(y)}`);
  assert.ok(Math.abs(y.pa - 18) < 2, `potential ${y.pa} near his peak`);
  assert.ok(y.r < y.pa - 3, `ability ${y.r} well below it: a project, not a ready-made star`);
  assert.ok(
    S.msg.some(m => (m.b || '').includes(`Retired: ${nmv}`)),
    'the summer news names him first'
  );
});

test('a background or European star comes back in his own league (and nation)', () => {
  const sco = S.bg.find(c => c.lg === 'SCO'),
    eu = S.bg.find(c => isEu(c)),
    vs = veteran(sco),
    ve = veteran(eu),
    ns = name(vs),
    ne = name(ve);
  S.wk = END;
  S.conf = 100;
  rollover();
  const ys = S.pl.find(p => p.rg === ns),
    ye = S.pl.find(p => p.rg === ne);
  assert.ok(ys, 'a Scottish regen');
  assert.equal(club(ys.c).lg, 'SCO');
  // A European club may have given way to a new champion in the same summer (euSummer).
  if (ye) {
    assert.ok(isEu(club(ye.c)));
    assert.equal(club(ye.c).n, eu.n, 'a club of the same nation');
  }
});

test('below the bar, no regen; the peak is kept from RG.track up', () => {
  const bar = starMid(0),
    v = veteran(S.cl.find(c => c.d === 1), bar - 0.5);
  v.r = bar - 1;
  assert.deepEqual(regenDue([v], bar), []);
  assert.equal(takeRegens(v.c).length, 0);
  // notePeak (in develop) keeps the best ability reached.
  const p = S.pl.find(x => x.r >= RG.track + 1 && age(x) >= 24);
  delete p.pk;
  develop(p, 0.25);
  assert.ok(p.pk >= RG.track && peak(p) >= p.r);
  const q = S.pl.find(x => x.r < RG.track - 1);
  develop(q, 0.25);
  if (q.r < RG.track) assert.equal(q.pk, undefined, 'not kept for ordinary players');
});

test('the scouts see the likeness only once they know him', () => {
  const v = veteran(S.cl.find(c => c.d === 0 && c.id !== S.hc)),
    nmv = name(v);
  S.wk = END;
  S.conf = 100;
  rollover();
  const y = S.pl.find(p => p.rg === nmv);
  if (y.c === S.hc) assert.match(likeness(y), /reminds the scouts of/);
  else {
    y.k = 20;
    y.kw = wkAbs();
    assert.ok(kOf(y) < RG.k);
    assert.equal(likeness(y), '');
    y.k = RG.k + 5;
    y.kw = wkAbs(); // learnt now
    assert.match(likeness(y), new RegExp(`reminds the scouts of ${nmv}`));
  }
});

test("a background club's summer cut spares its young regens", () => {
  const c = S.bg.find(x => x.lg === 'SCO'),
    sq = squad(c.id).sort((a, b) => a.r - b.r),
    weak = sq[0];
  weak.rg = 'Someone Old';
  weak.by = S.yr - 18;
  // Crowd the squad so that the cut has to bite.
  while (squad(c.id).length <= BG.max) {
    const p = JSON.parse(JSON.stringify(sq.at(-1)));
    p.id = ++S.nid;
    S.pl.push(p);
    moved();
  }
  bgSummer();
  assert.ok(S.pl.includes(weak), 'the young regen stays');
});

test('Transfers can search by nationality', () => {
  const nat = 'SCO';
  S.ui.tf = { ...TFD, af: [], n: 5000, wj: '0', mx: '', nt: nat };
  const html = trRes(),
    ids = [...html.matchAll(/data-id="(\d+)"/g)].map(m => +m[1]);
  assert.ok(ids.length > 0);
  for (const id of ids) assert.equal(S.pl.find(p => p.id === id).n, nat);
});
