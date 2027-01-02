// Your captain (S.cpt): naming him, a stand-in when he is missing, his lead moved by morale, the
// armband's effect on morale, a player leaving, a new job and older saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { A, CPT } from '../js/core/data.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { lead, moOf, setC, squad } from '../js/core/model.js';
import { moMatch, pickCap } from '../js/core/morale.js';
import { complete } from '../js/core/market.js';
import { capId, fixSel, lineup, pickForMe } from '../js/core/team.js';
import { takeOver } from '../js/core/jobs.js';

function career(seed) {
  genWorld(seed);
  const cid = S.cl.filter(c => c.d === 2).sort((a, b) => a.rep - b.rep)[0].id;
  startCareer(cid, 'Test');
  return cid;
}
const onPitch = () => lineup(S.hc).xi.filter(s => s.p).map(s => s.p);
const bestLead = ps => ps.reduce((m, x) => (!m || lead(x) > lead(m) ? x : m), null);

test('with no captain named, the best leader on the pitch has the armband (an older save)', () => {
  career(1);
  assert.equal(S.cpt, undefined);
  const X = lineup(S.hc);
  assert.equal(X.cap.id, bestLead(onPitch()).id);
  assert.equal(capId(), X.cap.id);
});

test('a captain you name wears the armband and moves the side by his lead', () => {
  career(2);
  const on = onPitch(),
    auto = lineup(S.hc),
    low = on.filter(p => p.id !== auto.cap.id).sort((a, b) => lead(a) - lead(b))[0];
  S.cpt = low.id; // set directly, so no morale moves and the eleven's ratings stay the same
  const X = lineup(S.hc);
  assert.equal(X.cap.id, low.id);
  assert.equal(capId(), low.id);
  // Same eleven, so the rating differs only by the two captains' lead.
  const d = X.str - auto.str,
    want = (lead(low) - lead(auto.cap)) * 0.015;
  assert.ok(Math.abs(d - want) < 1e-9, `${d} against ${want}`);
  // Your own choice of team too.
  pickForMe();
  assert.equal(lineup(S.hc).cap.id, low.id);
});

test('if your captain is not playing, the best leader on the pitch stands in', () => {
  career(3);
  const out = squad(S.hc).find(p => !onPitch().some(x => x.id === p.id));
  pickCap(out.id);
  assert.equal(capId(), out.id);
  const X = lineup(S.hc);
  assert.equal(X.cap.id, bestLead(onPitch()).id);
});

test('lead follows morale: CPT.mo a point from 10, never outside 1-20', () => {
  career(4);
  const p = squad(S.hc)[0],
    inf = p.a[A.inf];
  p.mo = 10;
  assert.equal(lead(p), inf);
  p.mo = 4;
  assert.equal(lead(p), Math.max(1, inf - 6 * CPT.mo));
  p.mo = 20;
  assert.equal(lead(p), Math.min(20, inf + 10 * CPT.mo));
  delete p.mo;
  assert.equal(lead(p), inf);
});

test('taking the armband upsets the old captain and pleases the new one; no change, no effect', () => {
  career(5);
  const old = lineup(S.hc).cap,
    nw = onPitch().find(p => p.id !== old.id),
    o0 = moOf(old),
    n0 = moOf(nw);
  pickCap(nw.id);
  assert.equal(moOf(old), o0 - CPT.strip);
  assert.equal(old.mx, 'cpt');
  assert.equal(moOf(nw), n0 + CPT.up);
  // Naming him again, or handing back to the coach when he would choose the same man, changes nothing.
  const n1 = moOf(nw);
  pickCap(nw.id);
  assert.equal(moOf(nw), n1);
  // Back and forth never gains morale for anyone.
  pickCap(old.id);
  assert.ok(moOf(old) < o0 && moOf(nw) < n0 + CPT.up);
});

test('a captain who leaves is forgotten; a new job starts without one', () => {
  const cid = career(6);
  const p = onPitch()[3];
  pickCap(p.id);
  setC(p, -1); // released
  fixSel();
  assert.equal(S.cpt, undefined);
  pickCap(onPitch()[2].id);
  const to = S.cl.find(c => c.d === 2 && c.id !== cid).id;
  takeOver(to);
  assert.equal(S.cpt, undefined);
});

test('a season with a named captain plays through', () => {
  career(7);
  const p = onPitch()[5];
  pickCap(p.id);
  while (S.wk < 16) {
    for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
    S.conf = 100;
    while (squad(S.hc).length < 15)
      complete(S.pl.filter(x => x.c < 0).sort((a, b) => b.r - a.r)[0], S.hc, 0, 1500, 1);
    assert.equal(advance().ok, true);
  }
  assert.equal(S.cpt, p.c === S.hc ? p.id : undefined);
});

test('an unhappy captain softens defeats less than a happy one', () => {
  const cid = career(8);
  const opp = S.cl.find(c => c.d === 2 && c.id !== cid).id,
    cap = squad(cid)[0];
  const run = mo => {
    for (const p of squad(cid)) delete p.mo;
    cap.mo = mo;
    const X = [cid, opp].map(c => ({ played: lineup(c).xi, cap: null }));
    X[0].cap = cap;
    moMatch([cid, opp], X, [0, 1], null);
    return moOf(X[0].played.find(s => s.p && s.p.id !== cap.id).p);
  };
  assert.ok(run(20) > run(1));
});
