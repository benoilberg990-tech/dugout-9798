// The new-player fixes: stars against your division (starMid, starsOf in team.js), the transfer
// search within budget by default (TFD.mx 'b'), the week's routine news in one round-up (wkNews in
// model.js) and the pre-season checklist in the welcome.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { askOf, me, squad } from '../js/core/model.js';
import { complete } from '../js/core/market.js';
import { STAR, starMid, starsOf, xi } from '../js/core/team.js';
import { TFD, trRes } from '../js/ui/views/transfers.js';

genWorld(5);
startCareer(S.cl.filter(c => c.d === 2)[3].id, 'Test');
const cid = S.hc;

test('stars: an average starter in your division is 2.5, its best near 5', () => {
  const m = starMid();
  assert.equal(starsOf(m), 2.5);
  assert.equal(starsOf(m + STAR.span), 5);
  assert.equal(starsOf(m - STAR.span), 0);
  const best = Math.max(...S.cl.filter(c => c.d === 2).flatMap(c => xi(c.id).xi.map(s => s.p.r)));
  assert.ok(starsOf(best) >= 4, `the best starter in Division Two gets ${starsOf(best)}`);
  // Your own eleven is no longer a row of empty stars.
  const mine = xi(cid).xi.map(s => starsOf(s.p.r));
  assert.ok(mine.reduce((a, b) => a + b, 0) / mine.length >= 1, `your eleven averages ${mine}`);
  // Another division's scale is its own.
  assert.ok(starMid(0) > starMid(1) && starMid(1) > starMid(2));
});

test('transfers: a new search shows players within your budget, and free agents', () => {
  assert.equal(TFD.mx, 'b');
  S.ui.tf = { ...TFD, af: [], n: 5000, wj: '0' };
  const ids = [...trRes().matchAll(/data-a="pl" data-id="(\d+)"/g)].map(m => +m[1]);
  assert.ok(ids.length > 0);
  const by = new Map(S.pl.map(p => [p.id, p]));
  for (const id of ids) {
    const p = by.get(id);
    assert.ok(p.c < 0 || askOf(p) <= me().tb, `${p.f} ${p.l} costs ${askOf(p)}`);
  }
  assert.ok(ids.some(id => by.get(id).c < 0), 'free agents are shown');
  assert.match(trRes(), /priced within your budget/);
  S.ui.tf.mx = '';
  const any = [...trRes().matchAll(/data-a="pl" data-id="(\d+)"/g)].length;
  assert.ok(any > ids.length, 'Any price shows more');
});

test('the welcome lists what to do before the first match', () => {
  const w = S.msg.find(m => m.t.startsWith('Welcome to'));
  assert.match(w.b, /Before the first match:/);
  assert.match(w.b, /- Finances: pick one of the three sponsorship offers/);
  assert.match(w.b, /- Staff: hire an assistant manager/);
});

test('inbox: transfers, loans and fit again come as one round-up a week', () => {
  const routine = /^(Transfer news|Loan news|Physio report: fit again)$/;
  for (let w = 0; w < 14; w++) {
    for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
    while (squad(cid).length < 16) {
      const f = S.pl.filter(p => p.c < 0).sort((a, b) => b.r - a.r)[0];
      complete(f, cid, 0, 500, 2);
    }
    const n0 = S.mid;
    advance();
    const week = S.msg.filter(m => m.id > n0);
    assert.equal(week.filter(m => routine.test(m.t)).length, 0, 'none on its own');
    assert.ok(week.filter(m => m.t === 'Week round-up').length <= 1, 'at most one round-up');
  }
  const ru = S.msg.filter(m => m.t === 'Week round-up');
  assert.ok(ru.length >= 8, `${ru.length} round-ups`);
  assert.ok(ru.every(m => m.g === 'n'));
  assert.ok(ru.some(m => /^Transfers$/m.test(m.b)));
});
