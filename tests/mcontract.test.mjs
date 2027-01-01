// Manager contracts (manager.js MC): yours and AI managers', pay-offs, the board's renewal offer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { MC, conNo, conYes, mgOf, mgW, payOf } from '../js/core/manager.js';
import { sackMe, takeOver } from '../js/core/jobs.js';
import { complete } from '../js/core/market.js';
import { me } from '../js/core/model.js';
import { END } from '../js/core/data.js';
import { migrate } from '../js/core/save.js';

const week = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  if (S.hc >= 0) S.conf = 70;
  let r = advance();
  if (!r.ok && r.why === 'squad') {
    for (const p of S.pl.filter(x => x.c === -1).sort((a, b) => b.r - a.r).slice(0, 6)) complete(p, S.hc, 0, 500, 2);
    r = advance();
  }
  assert.equal(r.ok, true);
};
const fresh = () => {
  genWorld(3);
  startCareer(S.cl.filter(c => c.d === 1)[4].id, 'Test', 'club');
};

test('a new career has a contract and earns from it; every AI manager has one', () => {
  fresh();
  assert.equal(S.mc.ce, S.yr + MC.yb);
  assert.equal(S.mc.w, mgW(me(), S.mrep));
  for (let i = 0; i < 5; i++) week();
  assert.equal(S.ern, 5 * S.mc.w);
  for (const m of S.mg.filter(x => x.c >= 0)) {
    assert.ok(m.w >= 50 && m.ce > S.yr, `${m.w} ${m.ce}`);
  }
  const pr = S.cl.filter(c => c.d === 0).map(c => mgOf(c.id)).filter(Boolean),
    d2 = S.cl.filter(c => c.d === 2).map(c => mgOf(c.id)).filter(Boolean),
    avg = a => a.reduce((t, m) => t + m.w, 0) / a.length;
  assert.ok(avg(pr) > 4 * avg(d2), 'Premier managers earn far more');
});

test('sacked: half the rest of the contract at once from the club, the rest weekly', () => {
  fresh();
  while (S.wk < 20) week();
  const c = me(),
    b0 = c.bal,
    e0 = S.ern,
    all = payOf(S.mc),
    w = S.mc.w;
  sackMe('Test.');
  assert.ok(all > 0);
  assert.equal(S.mc, undefined);
  assert.equal(S.pof.length, 1);
  assert.ok(Math.abs(c.bal - (b0 - all / 2)) <= 100);
  assert.ok(Math.abs(S.ern - e0 - all / 2) <= 100);
  week();
  assert.ok(Math.abs(S.pof[0].left - (all - Math.round(all / 100) * 50 - w)) <= 1);
  while (S.pof) week();
  assert.ok(Math.abs(S.ern - e0 - all) <= 100, 'paid in full');
});

test('resigning pays nothing; a new job brings a new contract', () => {
  fresh();
  week();
  const e = S.ern;
  sackMe('Gone.', 'resign');
  assert.equal(S.pof, undefined);
  assert.equal(S.ern, e);
  const to = S.cl.find(c => c.d === 2 && mgOf(c.id));
  takeOver(to.id, 'move', { w: 1234, ce: S.yr + 2 });
  assert.deepEqual(S.mc, { w: 1234, ce: S.yr + 2 });
  week();
  assert.equal(S.ern, e + 1234);
});

test('final season: the board offer a new deal; signed it runs on, turned down you leave in the summer', () => {
  for (const yes of [true, false]) {
    fresh();
    S.mc.ce = S.yr + 1; // as if in the final season
    let off = null;
    while (S.wk < END) {
      week();
      off ||= S.msg.find(m => m.act && m.act.k === 'mct');
    }
    assert.ok(off, 'an offer came');
    assert.ok(off.act.ce > S.yr + 1 && off.act.w >= S.mc.w);
    if (yes) assert.equal(conYes(off), 'The offer has lapsed.');
    // Answer it in time instead.
    off.act.exp = 1e9;
    if (yes) assert.equal(conYes(off), '');
    else conNo(off);
    const hc = S.hc;
    // The summer. The contract is on test, not the league finish: a relegation can sack you.
    for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
    S.conf = 100;
    assert.equal(advance().ok, true);
    if (yes) {
      assert.equal(S.hc, hc);
      assert.equal(S.mc.ce, off.act.ce);
    } else {
      assert.ok(S.hc < 0, 'out of work');
      assert.equal(S.sp.at(-1).why, 'end');
      assert.equal(S.pof, undefined, 'no pay-off');
      assert.ok(S.msg.some(m => m.t === 'Your contract has ended'));
    }
  }
});

test('no offer when the board are unhappy', () => {
  fresh();
  S.mc.ce = S.yr + 1;
  while (S.wk < END) {
    for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
    S.conf = MC.conf - 5;
    advance();
  }
  assert.ok(!S.msg.some(m => m.act && m.act.k === 'mct'));
});

test('an older save gains contracts: yours at once, AI managers in the next week', () => {
  fresh();
  delete S.ern;
  delete S.mc;
  for (const m of S.mg) {
    delete m.w;
    delete m.ce;
  }
  migrate();
  assert.equal(S.ern, 0);
  assert.deepEqual(S.mc, { w: mgW(me(), S.mrep), ce: S.yr + 2 });
  assert.ok(S.msg.some(m => m.t === 'New: manager contracts'));
  migrate();
  assert.equal(S.msg.filter(m => m.t === 'New: manager contracts').length, 1, 'told once');
  week();
  assert.ok(S.mg.filter(m => m.c >= 0).every(m => m.ce > S.yr && m.w > 0));
});
