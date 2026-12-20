// The Match day stage: upNext() names the match the next step plays, and a week with your
// midweek cup tie and a Saturday match can stop between them (advance({ half: true }), S.hw)
// without changing anything if you change nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S, setS } from '../js/core/state.js';
import { END } from '../js/core/data.js';
import { genWorld } from '../js/core/world.js';
import { advance, oppOf, startCareer, upNext } from '../js/core/season.js';

const start = () => {
  genWorld(9);
  startCareer(S.cl.filter(c => c.d === 1)[2].id, 'Test', 'club');
};
const tidy = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  S.conf = 100;
};
// A season and its summer, one step at a time; check() sees each step's upNext and result.
function season(half, check = () => {}) {
  let halves = 0;
  while (true) {
    tidy();
    const up = upNext(),
      n0 = (S.cm || []).length,
      wk0 = S.wk,
      r = advance({ half });
    assert.equal(r.ok, true);
    if (r.half) halves++;
    check(up, (S.cm || []).slice(n0), r);
    if (wk0 === END) break;
  }
  return halves;
}
const state = () => {
  const s = JSON.parse(JSON.stringify(S));
  delete s.ui;
  return JSON.stringify(s);
};

test('stopping between a cup tie and Saturday changes nothing', () => {
  start();
  assert.equal(season(false), 0);
  const once = state();
  start();
  const halves = season(true);
  assert.ok(halves > 0, 'some weeks had a cup tie and a Saturday match');
  assert.equal(state(), once);
});

test('the Match day screen names the match that is then played', () => {
  start();
  let seen = 0;
  season(true, (up, played, r) => {
    if (!up) {
      assert.equal(played.length, 0, `week ${S.wk}: a match nobody expected`);
      return;
    }
    // The step plays exactly that match first (a cup week stops after it).
    assert.ok(played.length >= 1, `week ${S.wk}: ${up.lab} was not played`);
    const e = played[0];
    assert.equal(e.k, up.k);
    assert.equal(e.h === S.hc ? e.a : e.h, oppOf(up));
    if (r.half) assert.equal(played.length, 1);
    seen++;
  });
  assert.ok(seen >= 40, `${seen} matches`);
});

test('a save taken between the two halves of a week carries on from there', () => {
  start();
  let wk = null;
  while (wk == null) {
    tidy();
    if (advance({ half: true }).half) wk = S.wk;
  }
  assert.equal(S.hw, 1);
  const up = upNext();
  assert.ok(up && up.k !== 'c', "Saturday's match is next");
  setS(JSON.parse(JSON.stringify(S)));
  tidy();
  const n0 = S.cm.length;
  assert.equal(advance({ half: true }).ok, true);
  assert.equal(S.wk, wk, 'the same week');
  assert.ok(!S.hw);
  assert.equal(S.cm[n0].k, up.k);
});
