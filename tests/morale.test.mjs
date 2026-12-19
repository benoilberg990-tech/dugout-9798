// Morale: each driver's direction, the weekly drift, the effect on a match, transfer requests
// (yours and AI clubs'), new signings and older saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { A } from '../js/core/data.js';
import { genWorld } from '../js/core/world.js';
import { startCareer } from '../js/core/season.js';
import { MOR, moEff, moOf, moWord, squad, wkAbs } from '../js/core/model.js';
import { MO, answerReq, moMatch, moWeek, push, teamMo } from '../js/core/morale.js';
import { complete, listAt, listFor, sign, unlist } from '../js/core/market.js';
import { clearKC, effAt, key, xi } from '../js/core/team.js';

function career(seed) {
  genWorld(seed);
  const cid = S.cl.filter(c => c.d === 2).sort((a, b) => a.rep - b.rep)[0].id;
  startCareer(cid, 'Test');
  return cid;
}
const sides = (h, a) => [h, a].map(cid => ({ played: xi(cid).xi, cap: null }));

test('an old save has no morale fields and reads as Fine, with no effect', () => {
  career(1);
  const p = squad(S.hc)[0];
  assert.equal(p.mo, undefined);
  assert.equal(moOf(p), 10);
  assert.equal(moEff(p), 0);
  assert.equal(moWord(moOf(p)), 'Fine');
});

test('the effect on a match is at most half a point either way', () => {
  career(2);
  const p = squad(S.hc)[0],
    sl = { pos: p.p, lab: p.p };
  const base = effAt(p, sl);
  p.mo = 20;
  assert.ok(Math.abs(effAt(p, sl) - base - MOR.eff) < 1e-9);
  p.mo = 1;
  assert.ok(Math.abs(effAt(p, sl) - base + MOR.eff * 0.9) < 1e-9);
  p.mo = 14;
  assert.ok(moEff(p) > 0 && moEff(p) < MOR.eff);
});

test('a win lifts the squad, a defeat drops it, and starters who are left out drop most', () => {
  const cid = career(3);
  const opp = S.cl.find(c => c.d === 2 && c.id !== cid).id;
  const X = sides(cid, opp),
    on = new Set(X[0].played.map(s => s.p && s.p.id));
  // A key player left out: take him off the list of who played.
  const out = X[0].played[3].p;
  X[0].played = X[0].played.filter(s => s.p !== out);
  assert.ok(key(out));
  moMatch([cid, opp], X, [2, 0], null);
  const starter = squad(cid).find(p => on.has(p.id) && p !== out && !p.iw && !p.sb);
  assert.ok(moOf(starter) > 10, 'a starter after a win');
  assert.ok(moOf(out) < moOf(starter), 'left out');
  for (const p of squad(opp)) if (!p.iw && !p.sb) assert.ok(moOf(p) < 10, 'the beaten side');
  // A bigger win means more.
  const a = squad(opp)[0].mo;
  moMatch([cid, opp], sides(cid, opp), [0, 4], null);
  assert.ok(squad(opp)[0].mo - a > MO.win);
});

test('the captain softens drops', () => {
  const cid = career(5);
  const opp = S.cl.find(c => c.d === 2 && c.id !== cid).id,
    cap = squad(cid)[0];
  const run = inf => {
    for (const p of squad(cid)) delete p.mo;
    cap.a[A.inf] = inf;
    const X = sides(cid, opp);
    X[0].cap = cap;
    moMatch([cid, opp], X, [0, 1], null);
    return moOf(X[0].played[1].p);
  };
  assert.ok(run(20) > run(1));
});

test('morale drifts back to 10 each week, faster for determined players', () => {
  career(6);
  const [p, q] = squad(S.hc);
  p.mo = q.mo = 18;
  p.a[A.det] = 20;
  q.a[A.det] = 1;
  moWeek(listAt);
  assert.ok(p.mo < q.mo && q.mo < 18);
  for (let i = 0; i < 200; i++) moWeek(listAt);
  assert.equal(p.mo, undefined, 'back to 10, the field goes');
});

test('listing, unlisting, contracts and talks move morale', () => {
  career(7);
  const p = squad(S.hc).find(x => !x.lo);
  listFor(p, 1e6);
  assert.equal(moOf(p), 10 - MO.list);
  assert.equal(p.mx, 'list');
  unlist(p);
  assert.equal(moOf(p), 10 - MO.list + MO.unlist);
  delete p.mo;
  S.ng = { pid: p.id, fee: 0, k: 'renew', tries: 0 };
  sign(p.w * 2, 3);
  assert.equal(moOf(p), 10 + MO.ctr);
});

test('a new signing starts happy and loses old worries', () => {
  career(8);
  const p = S.pl.find(x => x.c >= 0 && x.c !== S.hc && !x.lo);
  p.mo = 3;
  p.mq = 2;
  complete(p, S.hc, 0, p.w, 2);
  assert.equal(p.mo, MO.start);
  assert.equal(p.mq, undefined);
  assert.equal(moWord(p.mo), 'Good');
});

test('your player at Very low for three weeks asks to leave; list or refuse', () => {
  career(9);
  const [p, q] = squad(S.hc).filter(x => !x.lo && !x.ls);
  p.mo = q.mo = 1;
  p.a[A.det] = q.a[A.det] = 1;
  for (let i = 0; i < MO.ask; i++) moWeek(listAt);
  const reqs = S.msg.filter(m => m.act && m.act.k === 'treq');
  assert.equal(reqs.length, 2);
  const mp = reqs.find(m => m.act.pid === p.id),
    mq = reqs.find(m => m.act.pid === q.id);
  const before = moOf(p);
  answerReq(mp, 'list', listFor, 500000);
  assert.ok(p.ls && moOf(p) > before, 'granted: listed and happier');
  const qb = moOf(q);
  answerReq(mq, 'refuse', listFor, 0);
  assert.ok(!q.ls && moOf(q) < qb);
  // No new request during the cooldown, even at rock bottom.
  q.mo = 1;
  for (let i = 0; i < MO.wait - 1; i++) {
    q.mo = 1;
    moWeek(listAt);
  }
  assert.equal(S.msg.filter(m => m.act && m.act.k === 'treq' && m.act.pid === q.id).length, 1);
  assert.ok(q.tq > wkAbs() - 1);
});

test('an unhappy AI player is listed by his club', () => {
  career(10);
  const p = S.pl.find(x => x.c >= 0 && x.c !== S.hc && !x.lo && !x.ls);
  p.mo = 1;
  p.a[A.det] = 1;
  for (let i = 0; i < MO.ask; i++) moWeek(listAt);
  assert.ok(p.ls);
  assert.ok(moOf(p) > 1, 'granted, not punished for it');
  assert.equal(p.mx, 'go');
});

test('team morale is the squad average', () => {
  career(11);
  const sq = squad(S.hc);
  for (const p of sq) p.mo = 14;
  assert.equal(teamMo(S.hc), 14);
  push(sq[0], 100, 'win');
  assert.equal(sq[0].mo, 20, 'capped at 20');
  clearKC();
});
