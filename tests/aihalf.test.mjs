// AI half-time changes (aiHalf in match.js): every side but yours may change its mentality and
// make up to AIH.n substitutions at half-time, keeping AIH.keep for injuries. Read from your
// matches' commentary records, where both sides' changes are kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { lines } from '../js/core/commentary.js';
import { AIH } from '../js/core/match.js';

genWorld(5);
startCareer(S.cl.filter(c => c.d === 1)[4].id, 'Test', 'club');
for (let i = 0; i < 24; i++) {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  S.conf = 100;
  advance();
}
const recs = (S.cm || []).filter(e => e.k !== 'f');
const htScore = e => [0, 1].map(k => e.ev.filter(x => x[1] === 'g' && x[2] === k && x[0] <= 45).length);

test('the opposition makes half-time substitutions, at most AIH.n, keeping one for injuries', () => {
  let subs = 0;
  for (const e of recs) {
    const them = e.h === S.hc ? 1 : 0,
      // At half-time only (minute 45.5): changes before extra time come at 90.5.
      s = e.ev.filter(x => x[1] === 's' && x[2] === them && x[0] < 90).length,
      inj = e.ev.filter(x => x[1] === 'i' && x[2] === them && x[4]).length;
    subs += s;
    assert.ok(s <= AIH.n, `${s} half-time changes`);
    const firstHalf = e.ev.filter(x => x[1] === 'i' && x[2] === them && x[4] && x[0] <= 45).length;
    if (s) assert.ok(s + firstHalf <= 3 - AIH.keep, 'one change kept back');
    assert.ok(s + inj <= 3);
  }
  assert.ok(subs >= recs.length * 0.2, `${subs} substitutions in ${recs.length} matches`);
});

test('behind they push on, ahead they sit back; your side changes nothing by itself', () => {
  let u = 0,
    d = 0;
  for (const e of recs) {
    const me = e.h === S.hc ? 0 : 1,
      [h, a] = htScore(e),
      gd = me ? h - a : a - h; // the opposition's lead at half-time
    for (const x of e.ev.filter(y => y[1] === 't')) {
      assert.equal(x[2], 1 - me, 'only the AI side');
      if (x[4] === 'u') {
        u++;
        assert.ok(gd < 0, 'pushed on when behind');
      } else {
        d++;
        assert.ok(gd > 0, 'sat back when ahead');
      }
    }
    assert.equal(e.ev.filter(x => x[1] === 's' && x[2] === me).length, 0, 'no stop, no changes of yours');
  }
  assert.ok(u + d > 0, 'some change of approach');
});

test('the commentary says what the opposition changed', () => {
  const e = recs.find(x => x.ev.some(y => y[1] === 't'));
  const L = lines(e).filter(l => l.lab === 'HT' && l.k === 's');
  assert.ok(L.some(l => /second half|after the break|at the break/.test(l.t)), L.map(l => l.t).join(' | '));
});
