// Match commentary: the events recorded for your matches agree with the result, nobody plays
// after leaving the pitch, keepers matter, shoot-outs add up, the text is repeatable, and the
// events go each summer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { A, END } from '../js/core/data.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { play } from '../js/core/match.js';
import { planWeek } from '../js/core/tactics.js';
import { squad } from '../js/core/model.js';
import { cmOf, endOf, lines } from '../js/core/commentary.js';

let cid, opp;
function career(seed) {
  genWorld(seed);
  cid = S.cl.filter(c => c.d === 2).sort((a, b) => a.rep - b.rep)[0].id;
  opp = S.cl.find(c => c.d === 2 && c.id !== cid).id;
  startCareer(cid, 'Test');
  S.wk = 4;
  planWeek();
}
const last = () => S.cm[S.cm.length - 1];

test('every goal is in the events, at the same minute and by the same player', () => {
  career(1);
  for (let i = 0; i < 20; i++) {
    for (const p of S.pl) delete p.iw, delete p.sb; // keep both elevens whole
    play(cid, opp, 0, 2);
    const e = last(),
      r = S.my[0],
      gs = e.ev.filter(x => x[1] === 'g');
    assert.equal(gs.length, e.hg + e.ag);
    assert.deepEqual(
      gs.map(x => [x[0], x[2], x[3]]).sort(),
      r.sc.map(x => [x[1], x[2], x[3]]).sort(),
      'minute, side and scorer'
    );
    assert.ok(e.st[2] >= e.hg && e.st[3] >= e.ag, 'goals are on target');
    assert.ok(e.st[0] >= e.st[2] && e.st[1] >= e.st[3]);
    assert.equal(r.cid, e.id);
  }
});

test('nobody has a chance after being sent off or injured without a substitute', () => {
  career(2);
  for (let i = 0; i < 40; i++) {
    for (const p of S.pl) delete p.iw, delete p.sb;
    play(cid, opp, 0, 2);
    const e = last(),
      gone = new Map();
    for (const x of e.ev) {
      if (x[1] === 'r' || x[1] === 'r2' || (x[1] === 'i' && !x[4])) gone.set(x[3], x[0]);
      if (x[1] === 'i' && x[4]) gone.set(x[3], x[0]);
    }
    for (const x of e.ev)
      if ((x[1] === 'c' || x[1] === 'g') && gone.has(x[3]))
        assert.ok(x[0] <= gone.get(x[3]), `minute ${x[0]} after leaving at ${gone.get(x[3])}`);
  }
});

test('a better keeper saves a bigger share of the chances against him', () => {
  career(3);
  const share = q => {
    let s = 0,
      n = 0;
    for (let i = 0; i < 60; i++) {
      for (const p of S.pl) delete p.iw, delete p.sb;
      for (const p of squad(opp)) if (p.p === 'G') p.a[A.han] = p.a[A.ref] = q;
      play(cid, opp, 0, 2);
      for (const x of last().ev)
        if (x[1] === 'c' && x[2] === 0) {
          n++;
          if (x[4][0] === 's') s++;
        }
    }
    return s / n;
  };
  const good = share(20),
    poor = share(1);
  assert.ok(good > poor + 0.1, `saves ${good.toFixed(2)} against ${poor.toFixed(2)}`);
});

test('a shoot-out: every kick is there and they add up to the score', () => {
  career(4);
  let e = null;
  for (let i = 0; i < 200 && !e; i++) {
    for (const p of S.pl) delete p.iw, delete p.sb, delete p.fi; // whole and fresh each time
    play(cid, opp, 0, 0, { et: true, f: 1, nm: 'Test Cup final' });
    if (last().pen) e = last();
  }
  assert.ok(e, 'a shoot-out within 200 ties');
  const got = [0, 0];
  for (const [k, , ok] of e.pk) got[k] += ok;
  assert.deepEqual(got, e.pen);
  assert.equal(e.nm, 'Test Cup final');
  const L = lines(e);
  assert.equal(L.filter(l => l.lab === 'Pen').length, e.pk.length);
  assert.match(L[L.length - 1].t, /on penalties/);
});

test('the text is repeatable, in order, and ends at full-time', () => {
  career(5);
  play(cid, opp, 0, 2);
  const e = last(),
    L = lines(e);
  assert.deepEqual(L, lines(e));
  for (let i = 1; i < L.length; i++) assert.ok(L[i].m >= L[i - 1].m, 'in minute order');
  assert.match(L[0].t, /\w/);
  assert.match(L[L.length - 1].t, /^Full-time: .* Shots: \d+-\d+/);
  assert.equal(endOf(e), 90);
  assert.ok(L.some(l => l.lab === 'HT'));
  for (const l of L) assert.doesNotMatch(l.t, /\{|—|undefined|NaN/);
  // The final score line matches the result.
  assert.deepEqual(L[L.length - 1].sc, [e.hg, e.ag]);
});

test('only your matches are recorded, and older saves without them are fine', () => {
  career(6);
  const other = S.cl.filter(c => c.d === 2 && c.id !== cid && c.id !== opp).map(c => c.id);
  const n = (S.cm || []).length;
  play(other[0], other[1], 0, 2);
  assert.equal((S.cm || []).length, n, 'an AI match keeps nothing');
  delete S.cm;
  assert.equal(cmOf('1997.5.1.2'), undefined);
});

test('a season keeps your matches, and the summer clears them', () => {
  genWorld(7);
  startCareer(S.cl.filter(c => c.d === 2)[0].id, 'Test');
  while (S.wk < END) {
    for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
    S.conf = 100;
    advance();
  }
  assert.ok(S.cm.filter(e => e.k === 'l').length === 38, '38 league matches');
  assert.ok(S.msg.some(m => m.act && m.act.k === 'cm' && cmOf(m.act.id)), 'a result message links to it');
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  advance();
  assert.deepEqual(S.cm, []);
});

test('two players in a match with one surname get an initial, or a first name', () => {
  career(5);
  play(cid, opp, 0, 2);
  const e = last(),
    both = squad(cid).concat(squad(opp)),
    // Someone named in the commentary whose surname nobody else in the match shares.
    pid = e.ev.find(
      x =>
        ['g', 'c', 'y'].includes(x[1]) &&
        typeof x[3] === 'number' &&
        both.filter(q => q.l === both.find(r => r.id === x[3])?.l).length === 1
    )[3],
    p = both.find(q => q.id === pid),
    other = squad(p.c === cid ? opp : cid)[0],
    [f0, l0] = [other.f, other.l],
    said = () => lines(e).filter(l => l.t.includes(p.l)).map(l => l.t);
  assert.ok(said().length, 'he is in the commentary');
  // Alone with his surname, it is used on its own.
  assert.ok(said().some(t => new RegExp(`(^|[^.] )${p.l}\\b`).test(t) || t.startsWith(p.l)));
  other.l = p.l;
  other.f = p.f[0] === 'Z' ? 'Yann' : 'Zak';
  assert.ok(said().some(t => t.includes(`${p.f[0]}. ${p.l}`)), 'an initial when another shares it');
  other.f = p.f[0] + 'zzz';
  assert.ok(said().some(t => t.includes(`${p.f} ${p.l}`)), 'the first name when the initial is shared too');
  [other.f, other.l] = [f0, l0];
});

test('the aggregate after a second leg: goals, then away goals, then penalties', async () => {
  const { aggNow } = await import('../js/core/commentary.js');
  // Club 1 lost the first leg 2-1 away (1 away goal); club 2 is away now.
  const e = { h: 1, a: 2 },
    L1 = { g: { 1: 1, 2: 2 }, aw: true };
  assert.deepEqual(aggNow(e, L1, [2, 0]), { x: 3, y: 2, w: 1, how: 'agg' });
  assert.deepEqual(aggNow(e, L1, [1, 0]), { x: 2, y: 2, w: 1, how: 'aw' }, 'level: one away goal to none');
  assert.equal(aggNow(e, L1, [2, 1]).w, null, 'one away goal each: not settled');
  assert.deepEqual(aggNow(e, L1, [3, 2]), { x: 4, y: 4, w: 2, how: 'aw' }, 'two away goals to one');
  assert.equal(aggNow(e, { ...L1, aw: false }, [1, 0]).w, null, 'no away goals in the play-offs: not settled');
  assert.deepEqual(aggNow({ ...e, pen: [3, 4] }, { ...L1, aw: false }, [1, 0]), { x: 2, y: 2, w: 2, how: 'pen' });
});
