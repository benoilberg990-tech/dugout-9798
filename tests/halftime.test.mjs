// Half-time changes: with advance({ht: true}) your league and cup matches stop at half-time;
// advance({hc}) plays on with your substitutions and mentality. Changing nothing gives the same
// season as never stopping. Other scores of the round come with your match.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, atHT, startCareer } from '../js/core/season.js';
import { save } from '../js/core/save.js';
import { lines } from '../js/core/commentary.js';

const start = () => {
  genWorld(13);
  startCareer(S.cl.filter(c => c.d === 1)[4].id, 'Test', 'club');
};
const tidy = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  S.conf = 100;
};
const state = () => {
  const s = JSON.parse(JSON.stringify(S));
  delete s.ui;
  return JSON.stringify(s);
};
// Weeks until the end of the first half of the season; ch(info) decides at each half-time.
function run(ht, ch, weeks = 20) {
  const seen = [];
  for (let w = 0; w < weeks; w++) {
    tidy();
    let r = advance({ ht });
    while (r.ht) {
      seen.push(r.ht);
      assert.equal(atHT(), true);
      r = advance({ hc: ch(r.ht) });
    }
    assert.equal(r.ok, true);
  }
  return seen;
}

test('stopping at half-time and changing nothing gives the same season as never stopping', () => {
  start();
  run(false, () => null);
  const a = state();
  start();
  const seen = run(true, () => null);
  assert.ok(seen.length >= 15, `${seen.length} half-times`);
  assert.equal(state(), a);
});

test('at half-time: the first half only, kept unsaved; the end replaces it', () => {
  start();
  for (let w = 0; w < 6; w++) {
    tidy();
    const r = advance({ ht: true });
    if (!r.ht) continue;
    const e = S.cm.find(x => x.id === r.ht.id);
    assert.equal(e.htp, 1);
    assert.ok(e.ev.every(x => x[0] <= 45));
    const L = lines(e);
    assert.equal(L.at(-1).lab, 'HT', 'the half-time commentary ends at half-time');
    assert.equal(S.htp, 1);
    assert.equal(save(), true, 'save() does nothing at half-time');
    advance({ hc: null });
    assert.equal(S.htp, undefined);
    const f = S.cm.filter(x => x.id === r.ht.id);
    assert.equal(f.length, 1, 'one record of the match');
    assert.equal(f[0].htp, undefined);
    assert.equal(lines(f[0]).at(-1).lab, 'FT');
    return;
  }
  assert.fail('no half-time in six weeks');
});

test('substitutions and mentality at half-time are used', () => {
  start();
  let done = 0;
  const made = [];
  run(true, i => {
    if (done >= 3) return null;
    done++;
    const off = i.now.find(s => s.id && s.pos !== 'G').id,
      on = i.subs.find(id => id !== off);
    made.push([i.id, off, on]);
    return { mt: 'A', subs: [[off, on]] };
  }, 8);
  assert.ok(made.length >= 2);
  for (const [id, off, on] of made) {
    const e = S.cm.find(x => x.id === id);
    assert.ok(e.ev.some(x => x[1] === 's' && x[3] === off && x[4] === on), 'the change is in the commentary');
    const L = lines(e);
    assert.ok(L.some(l => l.k === 's' && l.lab === 'HT'), 'and reads as a half-time change');
  }
});

test('other scores: the round in your division, with goal minutes', () => {
  start();
  let found = null;
  run(true, i => {
    const e = S.cm.find(x => x.id === i.id);
    if (e.k === 'l' && !found) found = e;
    return null;
  }, 8);
  const e = S.cm.find(x => x.id === found.id);
  assert.equal(e.os.length, 9, 'the nine other matches of the round');
  const res = S.res[S.cl.find(c => c.id === S.hc).d][e.rd];
  for (const [h, a, hm, am] of e.os) {
    const r = res.find(x => x[0] === h && x[1] === a);
    assert.deepEqual([r[2], r[3]], [hm.length, am.length]);
    assert.ok([...hm, ...am].every(m => m >= 1 && m <= 90));
  }
});

test('the half-time sheet: a first-half rating and its reasons for each of your players on the pitch', () => {
  start();
  const seen = run(true, () => null, 6);
  assert.ok(seen.length > 0);
  for (const h of seen) {
    const on = h.now.filter(s => s.id);
    assert.ok(on.length >= 9);
    for (const s of on) {
      assert.ok(s.r >= 3 && s.r <= 10, `rating ${s.r}`);
      assert.ok(s.ot <= s.sh && s.g <= s.ot, 'goals are shots on target');
      assert.ok(['n', 'x', 'a', 'r'].includes(s.fit));
    }
    for (const x of h.inj) assert.ok(x.m <= 45);
  }
  // Scorers rate higher than the rest on average.
  const all = seen.flatMap(h => h.now.filter(s => s.id)),
    avg = a => a.reduce((t, s) => t + s.r, 0) / a.length,
    sc = all.filter(s => s.g);
  if (sc.length) assert.ok(avg(sc) > avg(all.filter(s => !s.g)));
});
