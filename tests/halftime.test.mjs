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
    // A cup tie level after 90 minutes stops again before extra time.
    while (advance({ hc: null }).ht);
    assert.equal(S.htp, undefined);
    const f = S.cm.filter(x => x.id === r.ht.id);
    assert.equal(f.length, 1, 'one record of the match');
    assert.equal(f[0].htp, undefined);
    assert.ok(['FT', 'ET', 'Pen'].includes(lines(f[0]).at(-1).lab), 'the commentary runs to the end');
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

test('before extra time: you and the AI side can change, and changing nothing plays as without the stop', async () => {
  const { playG, setHT } = await import('../js/core/match.js');
  const { setS } = await import('../js/core/state.js');
  const { byId } = await import('../js/core/model.js');
  start();
  const d = S.cl.find(c => c.id === S.hc).d,
    cup = () => ({ et: true, f: 1, k: 'c', nm: 'Test' }),
    go = (o, stop, ch) => {
      setHT(stop);
      const g = playG(S.hc, o, 0, d, cup()),
        seen = [];
      let n = g.next();
      while (!n.done) {
        seen.push(n.value);
        n = g.next(ch(n.value));
      }
      setHT(false);
      return { res: n.value, seen };
    };
  // Find an opponent for a match that goes to extra time.
  let snap = null,
    opp = null;
  for (const c of S.cl.filter(c => c.id !== S.hc)) {
    const s0 = JSON.stringify(S);
    const { res } = go(c.id, false, () => null);
    setS(JSON.parse(s0));
    if (res.et) {
      snap = s0;
      opp = c.id;
      break;
    }
  }
  assert.ok(opp != null, 'a match that goes to extra time');
  // Straight through, and stopping twice with no changes: the same match and the same world.
  const a = go(opp, false, () => null),
    sa = state();
  setS(JSON.parse(snap));
  const b = go(opp, true, () => null),
    sb = state();
  assert.deepEqual(
    b.seen.map(x => x.ph || 'ht'),
    ['ht', 'et']
  );
  assert.deepEqual([b.res.hg, b.res.ag, b.res.pen], [a.res.hg, a.res.ag, a.res.pen]);
  assert.ok(sb === sa, 'stopping changed nothing');
  // A change before extra time: he comes on at 90, fresh, and the commentary says so.
  setS(JSON.parse(snap));
  let sw = null;
  const c = go(opp, true, x => {
    if (x.ph !== 'et') return null;
    const off = x.now.find(s => s.id && s.pos !== 'G').id;
    sw = [off, x.subs[0]];
    return { mt: x.mt, subs: [sw] };
  });
  assert.ok(sw, 'a substitution before extra time');
  const e = S.cm.find(x => x.id === c.seen[1].id);
  assert.equal(e.htp, undefined, 'the full record replaces the stopped one');
  const ev = e.ev.find(x => x[1] === 's' && x[3] === sw[0]);
  assert.deepEqual([ev[0], ev[4]], [90.5, sw[1]]);
  const L = lines(e).find(l => l.k === 's' && l.m === 90.5);
  assert.equal(L.lab, 'ET');
  assert.match(L.t, /extra time/);
  assert.ok(byId(sw[1]).fi > byId(sw[0]).fi, 'the man who came on at 90 is the fresher');
  // At the stop, the commentary so far ends after 90 minutes.
  setS(JSON.parse(snap));
  setHT(true);
  const g = playG(S.hc, opp, 0, d, cup());
  g.next();
  const y = g.next(null).value;
  assert.equal(y.ph, 'et');
  const e2 = S.cm.find(x => x.id === y.id);
  assert.equal(e2.htp, 2);
  assert.match(lines(e2).at(-1).t, /^After 90 minutes/);
  setHT(false);
});

test('AI sides make their substitutions before extra time too, never more than three in all', async () => {
  const { play } = await import('../js/core/match.js');
  const { setS } = await import('../js/core/state.js');
  start();
  const d = S.cl.find(c => c.id === S.hc).d;
  let et = 0,
    ai = 0;
  for (const c of S.cl.filter(c => c.id !== S.hc)) {
    const s0 = JSON.stringify(S),
      r = play(S.hc, c.id, 0, d, { et: true, f: 1, k: 'c', nm: 'Test' });
    if (r.et) {
      et++;
      const e = S.cm.at(-1),
        subs = k => e.ev.filter(x => x[1] === 's' && x[2] === k),
        inj = k => e.ev.filter(x => x[1] === 'i' && x[2] === k && x[4]);
      ai += subs(1).some(x => x[0] === 90.5);
      for (const k of [0, 1]) assert.ok(subs(k).length + inj(k).length <= 3, 'three substitutes at most');
      assert.ok(!subs(0).some(x => x[0] === 90.5), 'yours only when you make them');
    }
    setS(JSON.parse(s0));
  }
  assert.ok(et >= 8, `${et} matches went to extra time`);
  assert.ok(ai >= et / 3, `the AI side changed before extra time in ${ai} of ${et}`);
});
