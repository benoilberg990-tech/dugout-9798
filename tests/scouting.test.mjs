// Scouting: ready-made and saved searches, hidden gems and the potential range.
import test, { beforeEach } from 'node:test';
import { END } from '../js/core/data.js';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { aiBuy } from '../js/core/market.js';
import { demand, gemRoll, kr, me, repStep, value } from '../js/core/model.js';
import { BG, KN, REP } from '../js/core/data.js';
import { potEst, pvAt } from '../js/core/knowledge.js';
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
    // On what you think he has, not the truth (knowledge.js).
    assert.ok(rs.every(p => p.p === pos && at.every(i => pvAt(p, i) >= 12)));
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
  // English players only: background leagues seed their own (bg.test.mjs).
  const gems = S.pl.filter(p => p.c < BG.base && kr(p) < p.r - 1);
  assert.ok(gems.length >= 2 && gems.length <= 25, `${gems.length} in a new world`);
});

test('a gem costs about half as much and asks no more in wages', () => {
  // A player worth at least £100k, so fee rounding doesn't blur the comparison.
  const p = S.pl.find(x => x.c >= 0 && kr(x) === x.r && age(x) >= 24 && age(x) <= 27 && value(x) >= 1e5);
  const v0 = value(p),
    d0 = demand(p, me());
  p.pr = p.r - REP.gem;
  assert.ok(value(p) / v0 > 0.4 && value(p) / v0 < 0.6, `price ${value(p)} against ${v0}`);
  assert.ok(demand(p, me()) <= d0);
  assert.equal(kr(p), p.r - 1.25);
});

test('playing gets a gem noticed, faster at a bigger club; overlooked players can become gems', () => {
  const gap = (d, games) => {
    const p = S.pl.find(x => S.cl[x.c] && S.cl[x.c].d === d);
    p.pr = p.r - 2;
    p.rn = games;
    for (let q = 0; q < 4; q++) repStep(p, 0.25, 1);
    return p.r - p.pr;
  };
  assert.ok(gap(0, 38) < gap(2, 38), 'a Premier regular is noticed faster than a Division Two one');
  assert.ok(gap(2, 38) < gap(2, 0), 'a regular faster than a reserve');
  assert.ok(gap(2, 0) < 2, 'but even a reserve is noticed a little');
  const before = new Set(S.pl.filter(p => kr(p) < p.r - 1).map(p => p.id));
  S.wk = END;
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  assert.equal(advance().rollover, true);
  const fresh = S.pl.filter(p => kr(p) <= p.r - REP.gem + 0.01 && !before.has(p.id));
  assert.ok(fresh.length > 0, 'new gems each summer');
});

test('potential: your own young players get a range about a star wide, unknown players none', () => {
  let young = 0;
  for (const p of S.pl) {
    const r = potEst(p);
    if (age(p) >= 24) {
      assert.equal(r, null);
      continue;
    }
    if (p.c !== S.hc) continue;
    young++;
    assert.ok(r[1] - r[0] <= 3 + 1e-9, 'about a star wide at most');
    assert.ok(r[0] >= p.r - 1e-9, 'never below what he is now');
    assert.ok(Math.abs((r[0] + r[1]) / 2 - p.pa) < 1.8, 'centred near his potential');
  }
  assert.ok(young >= 1);
  const far = S.pl.find(p => S.cl[p.c] && S.cl[p.c].d !== me().d && age(p) < 24);
  assert.equal(potEst(far), null, `knowledge ${KN.other} is below the ${KN.potK} needed`);
});

test('AI clubs sign some under-rated players, not all of them', () => {
  // Make 60 players of a useful standard gems, then give every AI club ten tries at the market.
  const gems = S.pl.filter(p => p.r >= 11 && p.r <= 15 && p.c >= 0 && p.c !== S.hc && age(p) <= 30 && !p.ls);
  gems.length = 60;
  const from = new Map(gems.map(p => [p.id, p.c]));
  for (const p of gems) p.pr = p.r - REP.gem;
  for (let k = 0; k < 10; k++) for (const c of S.cl) if (c.id !== S.hc) aiBuy(c);
  const signed = gems.filter(p => p.c !== from.get(p.id)).length;
  assert.ok(signed > 0, 'no gem signed');
  assert.ok(signed < gems.length / 2, `${signed} of ${gems.length} gems signed`);
});
