// Backroom staff: what each role does, hiring, refusals, sacking, renewing, the summer, older
// saves, and development in quarters adding up to about the old yearly step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld, addYouth } from '../js/core/world.js';
import { startCareer, develop } from '../js/core/season.js';
import { AIR, ROLES, STF, aiQ, bill, me, sQ, sWage, scoutW, squad, staffW } from '../js/core/model.js';
import { heal, risk } from '../js/core/injury.js';
import { SM, finalYear, reach, hire, initStaff, payOff, renW, renew, sack, staffSummer } from '../js/core/staff.js';
import { migrate } from '../js/core/save.js';
import { age } from '../js/core/util.js';
const reseed = n => (S.rs = n);

function career(seed) {
  genWorld(seed);
  const cid = S.cl.filter(c => c.d === 2).sort((a, b) => a.rep - b.rep)[0].id;
  startCareer(cid, 'Test');
  return cid;
}
const setQ = (k, q) => (S.st[k] = { ...(S.st[k] || { id: 999, f: 'A', l: 'B', ag: 40, w: 400, ce: S.yr + 2 }), q });
const young = () => squad(S.hc).filter(p => age(p) <= 21);

test('AI staff follow reputation; your club starts with staff of its own standard', () => {
  career(1);
  const lo = S.cl.filter(c => c.d === 2),
    hi = S.cl.filter(c => c.d === 0),
    mean = (cs, k) => cs.reduce((t, c) => t + aiQ(c, k), 0) / cs.length;
  for (const k of ROLES) assert.ok(mean(hi, k) - mean(lo, k) > 2, `${k}: Premier staff are better`);
  for (const k of AIR) {
    assert.equal(S.st[k].q, aiQ(me(), k));
    assert.equal(sQ(S.hc, k), S.st[k].q);
    assert.ok(S.st[k].ce > S.yr);
  }
  assert.equal(sQ(-1, 'co'), STF.free, 'free agents count as average');
  assert.equal(sWage(10), STF.w10);
  assert.ok(sWage(15) > 2.5 * sWage(10) && sWage(5) < 0.4 * sWage(10), 'good staff cost much more');
});

test('a vacant post counts as a poor one, and staff wages are in your wage bill', () => {
  career(2);
  const b = bill(S.hc),
    w = S.st.co.w;
  assert.equal(staffW(), ROLES.reduce((t, k) => t + (S.st[k] ? S.st[k].w : 0), 0));
  S.st.co = null;
  assert.equal(sQ(S.hc, 'co'), STF.vac);
  assert.equal(bill(S.hc), b - w);
});

test('a better coach develops young players faster', () => {
  const grow = q => {
    career(3);
    setQ('co', q);
    reseed(77);
    const ps = young(),
      r0 = ps.reduce((t, p) => t + p.r, 0);
    for (const p of ps) develop(p);
    return (ps.reduce((t, p) => t + p.r, 0) - r0) / ps.length;
  };
  const poor = grow(4),
    avg = grow(10),
    good = grow(18);
  assert.ok(poor < avg && avg < good, `growth ${poor.toFixed(2)} / ${avg.toFixed(2)} / ${good.toFixed(2)}`);
});

test('a better coach slows older players\' decline', () => {
  const fall = q => {
    career(4);
    setQ('co', q);
    reseed(78);
    const ps = squad(S.hc).filter(p => age(p) >= 31),
      r0 = ps.reduce((t, p) => t + p.r, 0);
    for (const p of ps) develop(p);
    return (ps.reduce((t, p) => t + p.r, 0) - r0) / ps.length;
  };
  assert.ok(fall(18) > fall(4));
});

test('a better physio: fewer injuries and quicker recovery; a poor one slower', () => {
  career(5);
  const p = squad(S.hc)[0];
  setQ('ph', 18);
  const rGood = risk(p);
  setQ('ph', 3);
  const rPoor = risk(p);
  assert.ok(rGood < rPoor);
  const weeksOut = q => {
    setQ('ph', q);
    reseed(79);
    let total = 0;
    for (let i = 0; i < 200; i++) {
      p.iw = 6;
      p.in = 'a knock';
      let n = 0;
      while (p.iw) {
        heal();
        n++;
      }
      total += n;
    }
    return total / 200;
  };
  const good = weeksOut(18),
    avg = weeksOut(10),
    poor = weeksOut(3);
  assert.equal(avg, 6, 'an average physio: exactly as forecast');
  assert.ok(good < 5.8 && poor > 6.2, `weeks out ${good} / ${avg} / ${poor}`);
});

test('a better youth coach brings through better graduates', () => {
  const crop = q => {
    career(6);
    setQ('yo', q);
    reseed(80);
    const ps = Array.from({ length: 300 }, () => addYouth(me()));
    return [ps.reduce((t, p) => t + p.r, 0) / ps.length, ps.reduce((t, p) => t + p.pa, 0) / ps.length];
  };
  const [rp, pp] = crop(3),
    [rg, pg] = crop(18);
  assert.ok(rg - rp > 0.6, `ability ${rp.toFixed(2)} to ${rg.toFixed(2)}`);
  assert.ok(pg - pp > 1, `potential ${pp.toFixed(2)} to ${pg.toFixed(2)}`);
});

test('hiring: too good for your club, over the wage budget, then one who joins', () => {
  career(7);
  const c = me(),
    L = S.sm.co;
  L[0].q = Math.floor(reach(c)) + 1;
  assert.match(hire('co', L[0].id, 2), /big enough/);
  L[1].q = 1;
  L[1].w = 1e6;
  assert.match(hire('co', L[1].id, 2), /wage bill would rise/);
  L[2].q = 1;
  L[2].w = 100;
  const id = L[2].id,
    bal = c.bal,
    out = payOff(S.st.co);
  assert.equal(hire('co', id, 2), '');
  assert.equal(S.st.co.id, id);
  assert.equal(S.st.co.ce, S.yr + 2);
  assert.equal(c.bal, bal - out, 'the old coach is paid off');
  assert.ok(!S.sm.co.some(s => s.id === id), 'off the candidate list');
  assert.ok(S.msg.some(m => /New coach/.test(m.t)));
});

test('sacking pays half the rest of the contract; renewal only in the final year', () => {
  career(8);
  const c = me(),
    s = S.st.ph,
    bal = c.bal,
    pay = payOff(s);
  assert.ok(pay > 0);
  sack('ph');
  assert.equal(S.st.ph, null);
  assert.equal(c.bal, bal - pay);
  const y = S.st.co;
  y.ce = S.yr + 3;
  assert.match(renew('co', 1), /more than a year/);
  y.ce = S.yr + 1;
  assert.ok(finalYear(y));
  // Within your reach (beyond it he won't renew: ambition.test.mjs), at renW.
  y.q = Math.min(12, Math.floor(reach(me())));
  me().wb = 1e7;
  assert.equal(renew('co', 2), '');
  assert.equal(y.ce, S.yr + 3);
  assert.equal(y.w, renW(y));
  assert.ok(y.w >= sWage(y.q));
});

test('the summer: a contract ends, one retires, a final-year warning and a new market', () => {
  career(9);
  const old = S.sm.co.map(s => s.id).join();
  S.yr++;
  S.st.co.ce = S.yr;
  S.st.ph.ag = SM.ret - 1;
  S.st.yo.ce = S.yr + 1;
  S.st.yo.ag = 40;
  for (const s of S.sc) s.ce = S.yr + 3; // the scouts are not part of this test
  const notes = [];
  staffSummer(notes);
  assert.equal(S.st.co, null);
  assert.equal(S.st.ph, null);
  assert.equal(S.st.yo.ag, 41);
  assert.equal(notes.length, 3, notes.join(' | '));
  assert.match(notes.join(' '), /contract ended[\s\S]*retired[\s\S]*last year/);
  assert.notEqual(S.sm.co.map(s => s.id).join(), old);
  assert.equal(S.sm.co.length, SM.n);
});

test('an older save gets staff, a wage budget raised to match, and a message', () => {
  career(10);
  delete S.st;
  delete S.sm;
  const wb = me().wb;
  migrate();
  assert.ok(S.st && S.sm);
  assert.equal(me().wb, wb + staffW() + scoutW());
  assert.ok(S.msg.some(m => m.t === 'New: backroom staff'));
  assert.ok(S.msg.some(m => m.t === 'New: scouts'));
  const again = me().wb;
  migrate();
  assert.equal(me().wb, again, 'only once');
});

test('four quarterly steps grow a young player about as much as one yearly step', () => {
  career(11);
  const ps = young(),
    copy = ps.map(p => JSON.parse(JSON.stringify(p))),
    r0 = ps.reduce((t, p) => t + p.r, 0);
  reseed(81);
  for (const p of ps) develop(p);
  const yearly = ps.reduce((t, p) => t + p.r, 0) - r0;
  copy.forEach((q, i) => Object.assign(ps[i], q));
  reseed(81);
  for (let i = 0; i < 4; i++) for (const p of ps) develop(p, 0.25);
  const quarters = ps.reduce((t, p) => t + p.r, 0) - r0;
  assert.ok(Math.abs(quarters - yearly) / yearly < 0.15, `yearly ${yearly.toFixed(1)}, quarters ${quarters.toFixed(1)}`);
});

test('a new career saves and the staff come back', () => {
  career(12);
  initStaff();
  const s = JSON.parse(JSON.stringify(S.st));
  assert.deepEqual(JSON.parse(JSON.stringify(S)).st, s);
});

test('assistant manager: vacant at the start, AI running costs unchanged, a report once hired', async () => {
  const { assist, asK, asReport } = await import('../js/core/staff.js');
  const { kOf } = await import('../js/core/knowledge.js');
  const { typ } = await import('../js/core/model.js');
  const { advance, upNext, oppOf } = await import('../js/core/season.js');
  genWorld(9);
  startCareer(S.cl.filter(c => c.d === 2)[3].id, 'Test');
  assert.equal(S.st.as, null);
  assert.equal(asReport(0, 10, 10, 1), null);
  assert.deepEqual(AIR, ['co', 'ph', 'yo']);
  assert.equal(typ(me()), AIR.reduce((t, k) => t + sWage(aiQ(me(), k)), 0) + 1 * sWage(aiQ(me(), 'sc')));
  setQ('as', 14);
  const go = () => {
    for (const m of S.msg) if (m.act && m.act.k === 'bid') m.act.done = 'x';
    S.conf = 100;
    advance();
  };
  while (!upNext()) go();
  const o = oppOf(upNext());
  assist(o);
  assert.ok(squad(o).every(p => kOf(p) >= asK(14) - 1e-9));
  const r = asReport(o, 15, 10, 1);
  assert.equal(r.mt, 'A');
  assert.equal(asReport(o, 8, 12, -1).mt, 'D');
  assert.equal(asReport(o, 10, 10.2, 0).mt, 'N');
  assert.ok(r.dm && r.dm.c === o);
  // Each week he reports on the next opponent.
  go();
  while (!upNext()) go();
  const n = upNext();
  if (n) assert.ok(squad(oppOf(n)).every(p => kOf(p) >= asK(14) - 1e-9));
});

test('an older save gets a vacant assistant post and a message, once', () => {
  genWorld(9);
  startCareer(S.cl.filter(c => c.d === 2)[3].id, 'Test');
  delete S.st.as;
  migrate();
  assert.equal(S.st.as, null);
  assert.equal(S.msg.filter(m => m.t === 'New: assistant manager').length, 1);
  migrate();
  assert.equal(S.msg.filter(m => m.t === 'New: assistant manager').length, 1);
});

test('an older save gets candidates for the assistant post, once, and can hire one', () => {
  genWorld(9);
  startCareer(S.cl.filter(c => c.d === 2)[3].id, 'Test');
  // As saves upgraded by the first version were: the post, but no list of candidates.
  delete S.sm.as;
  delete S.asv;
  migrate();
  assert.equal(S.sm.as.length, SM.n);
  me().wb = bill(S.hc) + 5000;
  const s = S.sm.as.find(x => x.q <= reach(me()));
  assert.equal(hire('as', s.id, 2), '');
  assert.equal(S.st.as.id, s.id);
  migrate();
  assert.equal(S.sm.as.length, SM.n - 1, 'not refilled after hiring');
});
