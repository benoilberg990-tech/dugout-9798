// Match sharpness (SH in model.js) and the AI clubs' pre-season friendlies (aiFr in friendly.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { END, FR, LW } from '../js/core/data.js';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { SH, club, isBg, sharpen, shEff, shOf, squad } from '../js/core/model.js';
import { arrange, frAt } from '../js/core/friendly.js';
import { effAt, lineup, pickForMe } from '../js/core/team.js';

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

test('sharpen and sharpWeek: minutes add, a league week takes, never past 100 or below the floor', () => {
  const p = { sh: 80 };
  sharpen(p, 90);
  assert.equal(p.sh, 80 + SH.g);
  sharpen(p, 45);
  assert.equal(p.sh, 80 + SH.g * 1.5);
  p.sh = 99;
  sharpen(p, 90);
  assert.equal(p.sh, undefined, 'past 100 he is simply sharp');
  sharpen(p, 90);
  assert.equal(p.sh, undefined, 'a sharp player stays sharp');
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
  // You pick the team: one outfield starter plays every match, and one player never does (a long
  // injury, so not even the coach filling a gap can pick him). Both chosen by the test, so the
  // world's injuries and form can't change who they are.
  pickForMe();
  const sq = squad(S.hc),
    byI = id => sq.find(p => p.id === id),
    on = byI(S.sel.xi.find(id => id != null && byI(id).p !== 'G')),
    off = sq.find(p => !S.sel.xi.includes(p.id) && !S.sel.b.includes(p.id)),
    free0 = new Set(S.pl.filter(p => p.c < 0).map(p => p.id));
  assert.ok(on && off);
  const slot = S.sel.xi.indexOf(on.id);
  on.sh = SH.st;
  off.sh = 95; // as if sharp from pre-season, to watch him blunt
  off.iw = 99;
  let weeks = 0;
  while (S.wk < 16) {
    tidy();
    delete on.iw; // the test keeps him fit and available
    delete on.sb;
    off.iw = 99;
    // And keeps the team as chosen (the coach fills a gap after an injury in the week).
    const sel = S.sel;
    sel.xi = sel.xi.map(id => (id === on.id || id === off.id ? null : id));
    sel.b = sel.b.filter(id => id !== on.id && id !== off.id);
    sel.xi[slot] = on.id;
    assert.ok(lineup(S.hc).xi.some(x => x.p === on), 'he is picked');
    const sh0 = shOf(on);
    advance();
    weeks++;
    // A full match adds SH.g, the week takes SH.l (a red card or an injury can cut his minutes).
    assert.ok(shOf(on) >= Math.min(100, sh0 - SH.l), `${sh0} -> ${shOf(on)}`);
  }
  assert.ok(shOf(on) >= 90, `the regular is sharp: ${shOf(on)}`);
  assert.equal(off.sh, Math.max(SH.lo, 95 - SH.l * weeks), 'unused, he loses SH.l a week to the floor');
  assert.equal(off.sh, SH.lo);
  delete off.iw;
  const unused = eng().filter(p => p.c < 0 && free0.has(p.id)); // free agents all along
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
