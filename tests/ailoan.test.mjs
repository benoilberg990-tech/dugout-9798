// AI clubs lend each other young fringe players (aiLoans, AIL in loan.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { AIL, LOAN } from '../js/core/loan.js';
import { club, myD } from '../js/core/model.js';
import { age } from '../js/core/util.js';
import { END } from '../js/core/data.js';

genWorld(3);
startCareer(S.cl.filter(c => c.d === 1)[4].id, 'Test', 'club');
const loans = [];
const tidy = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  S.conf = 100;
};
const seen = new Set();
while (S.wk < END) {
  tidy();
  advance();
  for (const p of S.pl)
    if (p.lo && !seen.has(`${p.id}.${p.lo.s}`)) {
      seen.add(`${p.id}.${p.lo.s}`);
      loans.push({ p, f: club(p.lo.f), t: club(p.c), ag: age(p), wk: S.wk, ws: p.lo.ws, fee: p.lo.fee });
    }
}

test('a few dozen loans a season between AI clubs, young players from bigger clubs to smaller', () => {
  assert.ok(loans.length >= 12 && loans.length <= 60, `${loans.length} loans`);
  for (const l of loans) {
    assert.notEqual(l.f.id, S.hc);
    assert.notEqual(l.t.id, S.hc);
    assert.ok(l.ag <= AIL.age + 1, `${l.ag} years old`); // age is read a week later
    assert.ok(l.t.d > l.f.d || l.t.rep <= l.f.rep - AIL.rep, `${l.f.nm} to ${l.t.nm}`);
    assert.equal(l.ws, AIL.ws);
    assert.ok(!l.fee);
    assert.ok(l.wk <= LOAN.last + 1);
  }
});

test('news of them for your division only; every loan is over by the summer', () => {
  // In the week's round-up (model.js wkNews), under Loans.
  const news = S.msg.filter(m => m.t === 'Week round-up' && /^Loans$/m.test(m.b));
  assert.ok(news.length > 0);
  assert.ok(news.every(m => m.g === 'n'));
  assert.equal(S.msg.filter(m => m.t === 'Loan news').length, 0, 'no separate loan news within a week');
  const lines = news.flatMap(m => m.b.split('\n'));
  for (const l of loans.filter(x => x.f.d !== myD() && x.t.d !== myD()))
    assert.ok(!lines.some(t => t.startsWith(`${l.p.f} ${l.p.l} joins ${l.t.nm}`)), 'not your division');
  tidy();
  advance(); // the summer
  assert.equal(S.wk, 0);
  assert.equal(S.pl.filter(p => p.lo).length, 0);
});
