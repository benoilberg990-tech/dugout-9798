// Second positions (POS in data.js, secondPos in model.js) and how a player fits a slot
// (team.js effAt, outOf, fitOf): natural, a second position, amber (can do a job) or red.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { S, setS } from '../js/core/state.js';
import { FS, POS } from '../js/core/data.js';
import { genWorld } from '../js/core/world.js';
import { startCareer } from '../js/core/season.js';
import { pc, posS, rateAs, secondPos } from '../js/core/model.js';
import { fitOf, outOf } from '../js/core/team.js';
import { migrate } from '../js/core/save.js';

beforeEach(() => {
  genWorld(5);
  startCareer(S.cl.filter(c => c.d === 1)[3].id, 'Test', 'club');
});
const slot = (fm, lab) => FS[fm].find(s => s.lab === lab);
const near = (a, b) => Math.abs(a - b) < 1e-9;
const outfield = () => S.pl.filter(p => p.p !== 'G');

test('most defenders and midfielders have one or two second positions; goalkeepers none', () => {
  assert.ok(S.pl.filter(p => p.p === 'G').every(p => !p.x));
  const dm = outfield().filter(p => p.p !== 'F'),
    share = k => dm.filter(p => (p.x || []).length === k).length / dm.length;
  assert.ok(share(0) > 0.1 && share(0) < 0.22, `none ${share(0)}`);
  assert.ok(share(1) > 0.5 && share(1) < 0.7, `one ${share(1)}`);
  assert.ok(share(2) > 0.18 && share(2) < 0.32, `two ${share(2)}`);
  for (const p of outfield())
    for (const c of p.x || []) {
      assert.ok(POS.nb[p.p === 'F' ? 'F' : pc(p)][c], `${pc(p)} > ${c} is a neighbour`);
      // Another line only where his attributes suit it.
      if (c[0] !== p.p) assert.ok(rateAs(p, c[0]) >= p.r - POS.near - 1e-9);
    }
});

test('they are the same every time, and shown as DR/DC', () => {
  const p = outfield().find(x => x.x && x.x.length === 2),
    was = p.x.slice();
  secondPos(p);
  assert.deepEqual(p.x, was);
  assert.equal(posS(p), [pc(p), ...was].join('/'));
});

test('a second position costs POS.x; the wrong side of the same line more', () => {
  const cb = slot('4-4-2', 'centre back'),
    p = outfield().find(x => x.p === 'D' && x.s === 'R' && x.x && x.x.includes('DC')),
    q = outfield().find(x => x.p === 'D' && x.s === 'R' && !(x.x || []).includes('DC'));
  assert.ok(near(outOf(p, cb), POS.x));
  assert.equal(fitOf(p, cb), 'x');
  assert.ok(outOf(q, cb) > POS.x, 'without it, more');
  assert.equal(fitOf(q, cb), 'a', 'but he can do a job: amber');
  // A second position on another line is rated on that line's attributes.
  const m = outfield().find(x => x.p === 'D' && (x.x || []).some(c => c[0] === 'M')),
    c = m.x.find(k => k[0] === 'M'),
    sl = FS['4-4-2'].find(s => s.pos + s.s === c);
  assert.ok(near(outOf(m, sl), m.r - (rateAs(m, 'M') - POS.x)) || outOf(m, sl) < m.r - (rateAs(m, 'M') - POS.x));
});

test('a real mismatch is red', () => {
  const p = outfield().find(x => x.p === 'F' && !x.x),
    sl = slot('4-4-2', 'right back');
  assert.equal(fitOf(p, sl), 'r');
  assert.ok(outOf(p, sl) > POS.amber);
});

test('wing-back slots are natural for full-backs and wide midfielders of that side', () => {
  const lwb3 = slot('3-5-2', 'left wing-back'), // a midfield slot
    lwb5 = slot('5-3-2', 'left wing-back'), // a defensive one
    dl = outfield().find(x => x.p === 'D' && x.s === 'L'),
    ml = outfield().find(x => x.p === 'M' && x.s === 'L'),
    mr = outfield().find(x => x.p === 'M' && x.s === 'R' && !(x.x || []).includes('ML'));
  for (const sl of [lwb3, lwb5])
    for (const p of [dl, ml]) {
      assert.equal(outOf(p, sl), 0);
      assert.equal(fitOf(p, sl), 'n');
    }
  assert.ok(outOf(mr, lwb3) > 0, 'the other flank still costs');
});

test('older saves gain the same second positions at once, with a message', () => {
  const want = new Map(S.pl.map(p => [p.id, p.x]));
  for (const p of S.pl) delete p.x;
  delete S.xv;
  setS(JSON.parse(JSON.stringify(S)));
  migrate();
  for (const p of S.pl) assert.deepEqual(p.x, want.get(p.id));
  assert.ok(S.msg.some(m => /second positions/.test(m.t)));
  const n = S.msg.length;
  migrate();
  assert.equal(S.msg.length, n, 'only once');
});

test('forwards: a quarter left, a quarter right; older saves get the same sides and a message once', () => {
  const F = S.pl.filter(p => p.p === 'F'),
    share = s => F.filter(p => p.s === s).length / F.length;
  assert.ok(share('L') > 0.18 && share('L') < 0.32 && share('R') > 0.18 && share('R') < 0.32, `${share('L')} ${share('R')}`);
  assert.ok(F.every(p => ['F', 'FL', 'FR'].includes(pc(p))));
  const was = F.map(p => p.s);
  for (const p of F) p.s = '';
  migrate();
  assert.deepEqual(F.map(p => p.s), was, 'the same side as a new world would give');
  migrate();
  assert.equal(S.msg.filter(m => m.t === 'New: wide forwards').length, 1);
  // A centre forward on the wing pays; a wide forward is natural there; anyone can play striker.
  const lf = FS['4-3-3'].find(s => s.lab === 'left forward'),
    st = FS['4-4-2'].find(s => s.lab === 'striker'),
    cf = F.find(p => p.s === 'C' && !p.x),
    wf = F.find(p => p.s === 'L');
  assert.equal(fitOf(wf, lf), 'n');
  assert.ok(outOf(cf, lf) > 0.5);
  assert.equal(outOf(cf, st), 0);
  assert.equal(outOf(wf, st), 0);
});
