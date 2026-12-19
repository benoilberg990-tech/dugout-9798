// Scouting: ready-made and saved searches, hidden gems and the potential range.
import test, { beforeEach } from 'node:test';
import { END } from '../js/core/data.js';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { demand, gemRoll, kr, me, potRange, value } from '../js/core/model.js';
import { W } from '../js/core/data.js';
import { TFD, TPLS, curSearch, saved, tplAttrs, trRes, useTpl } from '../js/ui/views/transfers.js';
import { age } from '../js/core/util.js';

const rows = () => [...trRes().matchAll(/data-a="pl" data-id="(\d+)"/g)].map(m => S.pl.find(p => p.id === +m[1]));
beforeEach(() => {
  genWorld(12);
  startCareer(S.cl.filter(c => c.d === 1)[3].id, 'Test');
  S.ui.tf = { ...TFD, af: [], n: 2000 };
});

test('templates use each position\'s five most important attributes, at 12 or more', () => {
  for (const pos of Object.keys(TPLS)) {
    const at = tplAttrs(pos),
      top = W[pos].slice().sort((a, b) => b - a);
    assert.equal(new Set(at).size, 5);
    assert.ok(at.every(i => W[pos][i] >= top[4]), `${pos}: only the heaviest weights`);
    S.ui.tf = { ...TFD, af: [], n: 2000, wj: '0', mx: '1000000' };
    useTpl('t' + pos);
    assert.equal(S.ui.tf.pos, pos);
    assert.equal(S.ui.tf.mx, '1000000', 'other filters are kept');
    const rs = rows();
    assert.ok(rs.length > 0, `${pos}: someone matches`);
    assert.ok(rs.every(p => p.p === pos && at.every(i => p.a[i] >= 12)));
  }
});

test('a saved search comes back exactly, without the paging', () => {
  useTpl('tF');
  S.ui.tf.mw = '5000';
  S.ui.tf.n = 150;
  (S.svs = []).push({ n: 'Cheap strikers', f: curSearch() });
  assert.equal(saved()[0].f.n, undefined);
  S.ui.tf = { ...TFD, af: [], n: 50 };
  useTpl('s0');
  assert.equal(S.ui.tf.pos, 'F');
  assert.equal(S.ui.tf.mw, '5000');
  assert.equal(S.ui.tf.af.length, 5);
  assert.equal(S.ui.tf.n, 50);
  // Changing the search afterwards doesn't change what was saved.
  S.ui.tf.af[0][1] = 3;
  assert.equal(saved()[0].f.af[0][1], 12);
});

test('there is no name search any more', () => {
  assert.equal('q' in TFD, false);
  S.ui.tf.q = 'old saves may still have one';
  assert.ok(rows().length > 0, 'and it is ignored');
});

test('about 1 player in 100 of the right level is a gem', () => {
  let n = 0,
    g = 0;
  for (let id = 1; id <= 20000; id++) {
    const p = { id, r: 12 };
    n++;
    if (gemRoll(p, 1997)) g++;
  }
  assert.ok(g / n > 0.007 && g / n < 0.013, `${g} of ${n}`);
  assert.equal(gemRoll({ id: 1, r: 17 }, 0) || gemRoll({ id: 1, r: 7 }, 0), false, 'not the very best or worst');
  const gems = S.pl.filter(p => p.g);
  assert.ok(gems.length >= 2 && gems.length <= 25, `${gems.length} in a new world`);
});

test('a gem costs about half as much and asks no more in wages, and AI clubs see him as worse', () => {
  // A player worth at least £100k, so fee rounding doesn't blur the comparison.
  const p = S.pl.find(x => x.c >= 0 && !x.g && age(x) >= 24 && age(x) <= 27 && value(x) >= 1e5);
  p.g = 1.25;
  const v = value(p),
    d = demand(p, me()),
    g = p.g;
  delete p.g;
  const v0 = value(p),
    d0 = demand(p, me());
  p.g = g;
  assert.ok(v / v0 > 0.4 && v / v0 < 0.6, `price ${v} against ${v0}`);
  assert.ok(d <= d0);
  assert.equal(kr(p), p.r - 1.25);
});

test('a good season gets a gem noticed, and overlooked players can become gems', () => {
  const gems = S.pl.filter(p => p.g);
  for (const p of gems) p.sa = 20; // as if he played every week
  S.wk = END;
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  assert.equal(advance().rollover, true);
  for (const p of gems) if (S.pl.includes(p)) assert.equal(p.g, undefined, 'noticed');
  const fresh = S.pl.filter(p => p.g && !gems.includes(p));
  assert.ok(fresh.length > 0, 'new gems each summer');
});

test('the scout\'s potential range always holds the true potential, and stops at 24', () => {
  let young = 0;
  for (const p of S.pl) {
    const r = potRange(p);
    if (age(p) >= 24) {
      assert.equal(r, null);
      continue;
    }
    young++;
    assert.ok(r[0] <= p.pa + 1e-9 && p.pa <= r[1] + 1e-9, `${p.id}: ${p.pa} in ${r}`);
    assert.ok(r[0] >= p.r - 1e-9, 'never below what he is now');
    assert.ok(r[1] - r[0] <= 3 + 1e-9, 'about a star wide at most');
  }
  assert.ok(young > 100);
});
