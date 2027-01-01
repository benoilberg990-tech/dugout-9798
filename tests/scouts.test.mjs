// Scouts: posts by division, wages and the finance line, league and player assignments, reports
// with verdicts, the better judge's view, monthly recommendations (from what you know, not the
// truth), saves and older saves.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { S, setS } from '../js/core/state.js';
import { A, AT, SC, W } from '../js/core/data.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { aiQ, bill, me, runC, sWage, scoutW, squad, typ, wkAbs } from '../js/core/model.js';
import { attrT, estR, kOf, mine, pvAt } from '../js/core/knowledge.js';
import { hire, hireWhy, scSlots, staffSummer } from '../js/core/staff.js';
import { asText, assign, gettable, queued, recScore, recs, repWks, scoutView, scoutWeek, sendList, sendTo, sw, verdict, weakest, weakXI } from '../js/core/scout.js';
import { nm } from '../js/core/model.js';
import { learn } from '../js/core/knowledge.js';
import { age } from '../js/core/util.js';
import { migrate } from '../js/core/save.js';

let cid;
const career = (seed, d = 1) => {
  genWorld(seed);
  cid = S.cl.filter(c => c.d === d)[4].id;
  startCareer(cid, 'Test', 'club');
};
beforeEach(() => career(41));
const week = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  S.conf = 100;
  return advance();
};
const outside = d => S.pl.filter(p => S.cl[p.c] && S.cl[p.c].d === d && p.c !== cid);
const scout = q => ({ id: 900 + q, f: 'Test', l: 'Scout', q, ag: 40, w: sWage(q), ce: S.yr + 2, as: null });

test('a new career has one scout, watching your own division; posts go 3, 2, 1 by division', () => {
  assert.equal(S.sc.length, 1);
  assert.deepEqual(S.sc[0].as, { k: 'd', d: 1, i: 0 });
  assert.equal(S.sc[0].q, aiQ(me(), 'sc'));
  assert.equal(scSlots(), 2);
  for (const d of [0, 1, 2]) {
    me().d = d;
    assert.equal(scSlots(), SC.slots[d]);
  }
});

test('you can hire scouts up to your posts, and no more', () => {
  me().wb = 1e6;
  const pick = () => S.sm.sc.find(x => x.q <= 12);
  S.sm.sc.push({ ...scout(9), id: 801 }, { ...scout(10), id: 802 });
  assert.equal(hire('sc', pick().id, 2), '');
  assert.equal(S.sc.length, 2);
  assert.match(hireWhy('sc', pick()), /the most a club in Division One can employ/);
  assert.match(hire('sc', pick().id, 2), /Sack one/);
});

test('scout wages are in the wage bill and their own finance line; clubs pay typical scouts in running costs', () => {
  const sw = scoutW();
  assert.equal(sw, S.sc[0].w);
  const b0 = bill(cid);
  S.sc.push(scout(12));
  assert.equal(bill(cid), b0 + sWage(12));
  const f0 = S.f.sco || 0;
  week();
  assert.equal(S.f.sco - f0, scoutW(), 'booked under Scouting');
  const ai = S.cl.find(c => c.id !== cid && c.d === 0);
  assert.ok(typ(ai) >= SC.slots[0] * sWage(aiQ(ai, 'sc')));
  // Your running costs leave out the typical staff and scouts, as you pay your own.
  const mine = { ...me(), id: cid };
  assert.equal(runC(mine) + typ(mine), runC({ ...mine, id: -5 }));
});

test('a scout on a division covers two clubs a week, and all of it in ten weeks', () => {
  const ps = outside(0);
  assign(0, 'd0');
  const start = ps.map(kOf);
  assert.ok(start.every(k => k === 15));
  scoutWeek();
  const up = ps.filter((p, i) => kOf(p) > start[i]);
  assert.equal(new Set(up.map(p => p.c)).size, 2, 'two clubs this week');
  for (let w = 0; w < 9; w++) scoutWeek();
  const cap = Math.min(SC.lgMax, SC.lgCap + SC.lgJ * S.sc[0].q);
  assert.ok(
    ps.every(p => kOf(p) === Math.min(cap, 15 + SC.lgGain)),
    'every Premier player seen once'
  );
});

test('free agents are covered a tenth at a time', () => {
  assign(0, 'f');
  const fa = S.pl.filter(p => p.c < 0);
  scoutWeek();
  const n = fa.filter(p => kOf(p) > 15).length;
  assert.equal(n, Math.ceil(fa.length / SC.faShare));
});

test('scouting one player: a report after one to three weeks with a verdict, then back to his division', () => {
  const p = outside(0)[3];
  S.sc[0].q = 9;
  assert.equal(repWks(9), 2);
  assert.equal(sendTo(0, p), '');
  assert.match(sendTo(0, p), /already watching/);
  S.wk = 1; // not a recommendations week
  const n0 = S.msg.length;
  scoutWeek();
  assert.equal(S.msg.length, n0, 'nothing yet');
  S.wk += 2;
  scoutWeek();
  const m = S.msg[0];
  assert.equal(m.t, `Scout report: ${p.f} ${p.l}`);
  assert.match(m.b, /Verdict: (Would improve your first team|Squad player|Not good enough)\./);
  assert.deepEqual(m.act, { k: 'pl', pid: p.id });
  assert.equal(kOf(p), Math.min(SC.plMax, SC.plCap + SC.plJ * 9));
  assert.deepEqual(S.sc[0].as, { k: 'd', d: 1, i: 0 }, 'back to his division');
  assert.match(sendTo(0, squad(cid)[0]), /your player/);
});

test('report times: 1 week from judging 15, 2 from 8, otherwise 3', () => {
  assert.deepEqual([20, 15, 14, 8, 7, 1].map(repWks), [1, 1, 2, 2, 3, 3]);
});

test('the better judge stands; a poor judge is further from the truth at the same knowledge', () => {
  const ps = outside(0).slice(0, 120),
    err = q => {
      for (const p of ps) {
        delete p.kj;
        p.k = 80;
        p.kw = wkAbs();
        p.kj = q;
      }
      return ps.reduce((t, p) => t + Math.abs(estR(p) - p.r), 0) / ps.length;
    };
  const poor = err(3),
    good = err(18);
  assert.ok(poor > good * 2, `poor ${poor.toFixed(2)} v good ${good.toFixed(2)}`);
  // A good scout's view can't be spoilt by a poor one.
  const p = ps[0];
  S.sc[0].q = 18;
  sendTo(0, p);
  S.wk += 1;
  scoutWeek();
  S.sc.push({ ...scout(3), as: { k: 'p', id: p.id, due: wkAbs(), back: { k: 'd', d: 1, i: 0 } } });
  scoutWeek();
  assert.equal(p.kj, 18);
});

test('verdicts compare what you know of him with your weakest starter in his position', () => {
  const W = weakest(),
    ps = outside(0).slice(0, 60);
  let seen = new Set();
  for (const p of ps) {
    const d = estR(p) - W[p.p],
      want = d >= SC.imp ? 'imp' : d >= -SC.sq ? 'sq' : 'no';
    assert.equal(verdict(p, W), want);
    seen.add(want);
  }
  assert.ok(seen.size >= 2, 'more than one verdict among Premier players');
});

test('the scout line judges a player against your team: who he would replace, never "past his best" if he would improve it', () => {
  const W = weakest(),
    wk = weakXI(),
    seen = new Set();
  for (const d of [0, 1, 2])
    for (const p of outside(d).slice(0, 80)) {
      learn(p, 60, 60, 12);
      const v = verdict(p, W),
        t = scoutView(p);
      if (v === 'imp') {
        assert.ok(t.startsWith(`Better than ${nm(wk[p.p])}`), t);
        assert.doesNotMatch(t, /past his best|Unlikely|squad player/, t);
        if (age(p) >= 30) assert.match(t, /past his peak, but should be worth his place/);
      }
      if (v === 'sq') assert.match(t, /^About the level of .*: a squad player for you\./);
      if (v === 'no') assert.match(t, /^Not good enough for your first team\./);
      seen.add(v);
    }
  assert.deepEqual([...seen].sort(), ['imp', 'no', 'sq']);
  // Your own players keep the plain line.
  assert.doesNotMatch(scoutView(squad(cid)[0]), /first team|your weakest/);
});

test('monthly recommendations: up to five you know well and could sign, every four weeks', () => {
  assign(0, 'd1');
  let got = null;
  for (let w = 0; w < 12 && !got; w++) {
    week();
    got = S.msg.find(m => m.t === 'Scouting recommendations');
  }
  assert.ok(got, 'a recommendations message');
  assert.equal(S.wk % SC.rec, 0);
  const r = recs();
  assert.ok(r.length <= SC.recN);
  for (const { p, v } of r) {
    assert.ok(kOf(p) >= SC.recK);
    assert.ok(v === 'imp' || v === 'sq');
    assert.ok(gettable(p));
  }
});

test('recommendations come from what you know, not the truth', () => {
  assign(0, 'd1');
  for (let w = 0; w < 10; w++) scoutWeek();
  const before = recs().map(x => [x.p.id, x.v]);
  assert.ok(before.length, 'something to compare');
  // Scramble the true ability of everyone outside your squad. (Potential is left alone: the
  // ranking uses the scouts' read of it, potEst, the same range the player screen shows.)
  for (const p of S.pl) if (p.c !== cid) p.r = 1 + ((p.id * 7) % 19);
  assert.deepEqual(recs().map(x => [x.p.id, x.v]), before);
});

test('recommendations rank older players down and young ones with room to grow up', () => {
  const W = weakest();
  for (const p of S.pl.filter(x => !mine(x)).slice(0, 400)) {
    const a = age(p), gap = estR(p) - (W[p.p] ?? 0), s = recScore(p, W);
    if (a >= 30) assert.ok(Math.abs(s - (gap - SC.old * (a - 29))) < 1e-9, `${a}`);
    else if (a >= 24) assert.ok(Math.abs(s - gap) < 1e-9);
    else assert.ok(s >= gap - 1e-9 && s <= gap + SC.young * SC.grow + 1e-9);
  }
});

test('scouts and what they learnt survive a save and reload', () => {
  const p = outside(0)[0];
  sendTo(0, p);
  S.wk += 3;
  scoutWeek();
  const k = kOf(p),
    sc = JSON.stringify(S.sc);
  setS(JSON.parse(JSON.stringify(S)));
  assert.equal(kOf(S.pl.find(x => x.id === p.id)), k);
  assert.equal(JSON.stringify(S.sc), sc);
});

test('an older save gets one scout, a wage budget raised to match, and a message, once', () => {
  delete S.sc;
  delete S.sm.sc;
  const wb = me().wb;
  migrate();
  assert.equal(S.sc.length, 1);
  assert.equal(S.sm.sc.length, 5);
  assert.equal(me().wb, wb + scoutW());
  assert.ok(S.msg.some(m => m.t === 'New: scouts'));
  migrate();
  assert.equal(me().wb, wb + scoutW(), 'only once');
});

test('in the summer scouts age, retire or leave when contracts end; extra scouts stay after a drop', () => {
  S.sc = [
    { ...scout(10), ag: 64 },
    { ...scout(11), ce: S.yr },
    { ...scout(12), id: 950 },
    { ...scout(13), id: 951 }
  ];
  me().d = 2;
  const notes = [];
  staffSummer(notes);
  assert.deepEqual(
    S.sc.map(s => s.id),
    [950, 951]
  );
  assert.ok(notes.some(n => /retired/.test(n)));
  assert.ok(notes.some(n => /contract ended/.test(n)));
  assert.ok(notes.some(n => /more scouts than a club in your division/.test(n)));
  assert.match(hireWhy('sc', S.sm.sc[S.sm.sc.length - 1]), /Sack one|big enough/);
});

test('scouting the shortlist: one at a time, skipping those known or dropped, then back to his division', () => {
  const [a, b, c, d, e] = outside(0).slice(10, 15);
  S.sc[0].q = 15;
  learn(b, 100, 100, 20); // known as well as a report would leave him: skipped
  S.sl = [a.id, b.id, c.id, d.id, e.id];
  assert.equal(sendList(0, S.sl), '');
  assert.equal(S.sc[0].as.id, a.id);
  assert.deepEqual(S.sc[0].as.ql, [c.id, d.id, e.id]);
  assert.match(asText(S.sc[0].as), /then 3 more from your shortlist/);
  assert.ok(queued(c) && !queued(a), 'c waits his turn');
  S.wk = 1;
  const n0 = S.msg.length;
  for (let i = 0; i < 5; i++) {
    if (i === 1) S.sl = S.sl.filter(id => id !== d.id); // dropped from the shortlist meanwhile
    S.wk++;
    scoutWeek();
  }
  const reps = S.msg
    .slice(0, S.msg.length - n0)
    .reverse()
    .filter(m => m.t.startsWith('Scout report'));
  assert.deepEqual(reps.map(m => m.t), [a, c, e].map(p => `Scout report: ${p.f} ${p.l}`), 'a week each, in order');
  assert.match(reps[0].b, new RegExp(`Next on your shortlist: ${c.f} ${c.l}`));
  assert.match(reps[2].b, /That was the last of your shortlist: he is back to watching/);
  assert.deepEqual([S.sc[0].as.k, S.sc[0].as.d], ['d', 1], 'back to his division');
  for (const p of [a, c, e]) assert.ok(kOf(p) >= Math.min(SC.plMax, SC.plCap + SC.plJ * 15) - 1, `${nm(p)} known`);
  assert.ok(kOf(d) < 50, 'the dropped one was skipped');
  // Nobody left worth a look: it says so and the scout stays put.
  const was = S.sc[0].as;
  assert.match(sendList(0, [a.id, b.id]), /already know everyone/);
  assert.equal(S.sc[0].as, was, 'he stays put');
});

test('a report names his two best and two worst attributes for his position, as the scout sees them', () => {
  const p = outside(0)[5];
  S.sc[0].q = 15;
  sendTo(0, p);
  S.wk = 1;
  S.wk += 2;
  scoutWeek();
  const m = S.msg.find(x => x.t === `Scout report: ${p.f} ${p.l}`);
  assert.ok(m);
  const t = sw(p);
  assert.match(t, /^Strengths: [A-Z][a-z ]+ [\d-]+, [A-Z][a-z ]+ [\d-]+\. Weaknesses: [A-Z][a-z ]+ [\d-]+, [A-Z][a-z ]+ [\d-]+\.$/);
  assert.ok(m.b.includes(t));
  // From what he sees, never the truth: the two best and two worst as perceived.
  const is = W[p.p]
      .map((w, i) => [w, i])
      .filter(([w, i]) => w > 0 && i !== A.inj)
      .map(([, i]) => i)
      .sort((a, b) => pvAt(p, b) - pvAt(p, a) || a - b),
    names = l => l.map(i => `${AT[i]} ${attrT(p, i)}`).join(', ');
  assert.equal(t, `Strengths: ${names(is.slice(0, 2))}. Weaknesses: ${names(is.slice(-2).reverse())}.`);
});
