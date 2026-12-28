// Match sharpness (SH in model.js) and the AI clubs' pre-season friendlies (aiFr in friendly.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { END, FR, LW } from '../js/core/data.js';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { SH, club, isBg, shEff, shOf, squad } from '../js/core/model.js';
import { arrange, frAt } from '../js/core/friendly.js';
import { effAt, lineup } from '../js/core/team.js';

const start = () => {
  genWorld(11);
  startCareer(S.cl.filter(c => c.d === 1)[6].id, 'Test', 'club');
};
const tidy = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  S.conf = 100;
};
const eng = () => S.pl.filter(p => p.c < 0 || !isBg(club(p.c)));

test('a new world starts rusty; background and foreign players are always sharp', () => {
  start();
  assert.ok(eng().every(p => p.sh === SH.st));
  assert.ok(S.pl.filter(p => p.c >= 0 && isBg(club(p.c))).every(p => p.sh == null));
  // Rusty costs SH.k a point below 100, through effAt.
  const s = lineup(S.hc).xi.find(x => x.p && x.pos !== 'G'),
    p = s.p,
    e = effAt(p, s);
  delete p.sh;
  assert.ok(Math.abs(effAt(p, s) - e - (100 - SH.st) * SH.k) < 1e-9);
  p.sh = SH.st;
  assert.equal(shEff(p), (100 - SH.st) * SH.k);
});

test('playing sharpens, sitting out blunts down to the floor, and the summer resets it', () => {
  start();
  // Pre-season: friendlies only add (no weekly loss before the league starts; the advance from
  // week 3 plays the first league round).
  while (S.wk < 3) {
    tidy();
    advance();
  }
  assert.ok(eng().every(p => shOf(p) >= SH.st));
  const reg = new Map(),
    last = [],
    seen = new Set(),
    free0 = new Set(S.pl.filter(p => p.c < 0).map(p => p.id));
  while (S.wk < 16) {
    tidy();
    const xi = lineup(S.hc)
      .xi.filter(x => x.p)
      .map(x => x.p);
    advance();
    last.push(new Set(xi.map(p => p.id)));
    for (const p of xi) {
      seen.add(p.id);
      reg.set(p.id, (reg.get(p.id) || 0) + 1);
    }
  }
  const mine = squad(S.hc),
    // A regular: eight starts or more of thirteen, one of them in the last two rounds (left out for
    // longer, he blunts as he should).
    regs = mine.filter(p => reg.get(p.id) >= 8 && !p.iw && last.slice(-2).some(x => x.has(p.id))),
    unused = eng().filter(p => p.c < 0 && free0.has(p.id)); // free agents all along
  assert.ok(regs.length >= 4, `${regs.length} regulars`); // injuries and rotation vary by world
  for (const p of regs) assert.ok(shOf(p) >= 90, `a regular is sharp: ${shOf(p)}`);
  assert.ok(unused.length > 10);
  assert.ok(unused.every(p => shOf(p) === SH.lo), 'free agents fall to the floor and stop there');
  while (S.wk <= END) {
    tidy();
    advance();
    if (S.wk === 0) break;
  }
  assert.equal(S.wk, 0, 'the summer has run');
  assert.ok(eng().every(p => p.sh === SH.st), 'everyone rusty again');
});

test('AI clubs play pre-season friendlies; nothing counts, the home club keeps the gate', () => {
  start();
  arrange(1, 'h');
  const mine = frAt(1).o,
    t0 = JSON.stringify(S.cl.map(c => c.t)),
    bal0 = new Map(S.cl.map(c => [c.id, c.bal]));
  tidy();
  advance(); // week 0 -> 1: your friendly and theirs
  assert.equal(JSON.stringify(S.cl.map(c => c.t)), t0, 'no table');
  const played = S.cl.filter(c => c.id !== S.hc && squad(c.id).some(p => p.sf));
  assert.ok(played.length >= 20 && played.length <= 52, `${played.length} AI clubs played`);
  assert.ok(frAt(1).r, 'your friendly was played');
  assert.ok(squad(mine).every(p => (p.sf || 0) <= 1), 'your opponent played only you');
  // Every AI club that played has players with exactly one friendly (one game a Saturday).
  for (const c of played) assert.ok(squad(c.id).every(p => (p.sf || 0) <= 1), c.nm);
  // Their sharpness went up; some home clubs gained a gate (balances also move with wages, so
  // look only for a rise in someone's).
  assert.ok(played.some(c => squad(c.id).some(p => p.sh > SH.st)));
  assert.ok(S.cl.some(c => c.id !== S.hc && c.bal > bal0.get(c.id)));
  assert.ok(FR.ai > 0 && FR.ai < 1);
});

test('an older save without sharpness counts everyone as sharp and plays on', () => {
  start();
  for (const p of S.pl) delete p.sh;
  for (let w = 0; w < 6; w++) {
    tidy();
    assert.equal(advance().ok, true);
  }
  assert.ok(eng().some(p => p.sh != null && p.sh < 100), 'the weekly loss starts from sharp');
  assert.ok(S.wk < LW);
});
