// Your jobs: out of work, resigning and taking over another club, with everything tied to your
// club handed over or ended; and the stress test, moving clubs every few weeks for two seasons.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { END, KN } from '../js/core/data.js';
import { S, setS } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { bill, byId, club, loanW, me, scoutW, squad, staffW } from '../js/core/model.js';
import { complete } from '../js/core/market.js';
import { startLoan } from '../js/core/loan.js';
import { kBase, mine } from '../js/core/knowledge.js';
import { OUT, inGame, out, resign, sackMe, takeOver } from '../js/core/jobs.js';
import { rnd } from '../js/core/rng.js';
import { MGR, accept, apply, decline, lookWhy, mgName, mgOf, open, vacOf } from '../js/core/manager.js';
import { migrate } from '../js/core/save.js';

const clearBids = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
};
const step = () => {
  clearBids();
  S.conf = 100;
  if (S.hc >= 0)
    while (squad(S.hc).length < 15)
      complete(S.pl.filter(x => x.c < 0).sort((a, b) => b.r - a.r)[0], S.hc, 0, 1500, 1);
  const r = advance();
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 120));
  return r;
};
const toWeek = w => {
  while (S.wk < w) step();
};
const fullBill = cid =>
  S.pl.reduce(
    (s, p) => (p.c === cid ? s + (p.lo ? loanW(p) : p.w) : p.lo && p.lo.f === cid ? s + p.w - loanW(p) : s),
    cid === S.hc ? staffW() + scoutW() : 0
  );
const check = when => {
  for (const c of [...S.cl, ...S.bg]) {
    assert.deepEqual(
      squad(c.id).map(p => p.id),
      S.pl.filter(p => p.c === c.id).map(p => p.id),
      `${when}: squad of ${c.id}`
    );
    assert.equal(bill(c.id), fullBill(c.id), `${when}: bill of ${c.id}`);
  }
  for (const p of S.pl) assert.equal(byId(p.id), p, `${when}: byId`);
};
let cid;
beforeEach(() => {
  genWorld(19);
  cid = S.cl.filter(c => c.d === 1).sort((a, b) => a.id - b.id)[4].id;
  startCareer(cid, 'Test', 'club');
});

test('sacked: out of work in the same world, knowing only what you learnt', () => {
  toWeek(8);
  const was = squad(cid);
  sackMe('Test.');
  assert.ok(out() && inGame());
  assert.equal(S.hc, OUT);
  assert.ok(squad(S.hc).length === 0 && S.pl.some(p => p.c === -1), 'free agents are not yours');
  assert.equal(S.st, null);
  assert.equal(staffW() + scoutW(), 0);
  assert.ok(S.msg[0].t === `Sacked by ${club(cid).nm}`);
  // Your old players are remembered, as anyone who has left you; no one is "yours" now.
  assert.ok(!S.pl.some(p => mine(p)));
  assert.ok(was.every(p => p.k === KN.own));
  assert.ok(S.pl.every(p => kBase(p) < KN.own));
  // The season goes on: through the summer and into the next.
  const yr = S.yr;
  while (S.yr === yr || S.wk < 6) step();
  assert.ok(out());
  assert.ok(S.hi.at(-1).yr === yr && !S.hi.at(-1).me, 'a season out of work has no record of yours');
  assert.ok(S.msg.some(m => m.t === 'Season review' && /A season out of the game/.test(m.b)));
  // A save carries it.
  setS(JSON.parse(JSON.stringify(S)));
  step();
  assert.ok(out());
});

test('taking over: the old club keeps its staff, loans end, the board start afresh', () => {
  toWeek(12);
  // A loan in and a player of yours made available, a listed one at your price, ground work.
  const lin = S.pl.find(x => x.c >= 0 && x.c < S.cl.length && x.c !== cid && !x.lo && x.ce > S.yr + 1);
  startLoan(lin, cid, 0.5, 'end');
  const mineP = squad(cid).filter(p => !p.lo);
  mineP[0].la = true;
  mineP[1].lp = 123456;
  me().bld = { k: 'bx', cost: 1e5, left: 8e4, wl: 4 };
  S.sel = { cid, auto: false, fm: '4-4-2', xi: [], b: [] };
  const old = me(),
    to = S.cl.find(c => c.d === 0 && c.id !== cid).id;
  takeOver(to);
  assert.equal(S.hc, to);
  assert.ok(!lin.lo);
  assert.notEqual(lin.c, cid);
  assert.ok(!mineP[0].la && mineP[1].lp == null);
  assert.ok(old.bld, 'the work goes on at the old ground');
  assert.equal(S.sel, null);
  assert.equal(S.conf, 60);
  assert.ok(S.st && S.st.co && S.sc.length === 1);
  assert.ok(
    Object.values(S.f).every(v => v === 0),
    'money counts from today'
  );
  assert.equal(S.fs, S.wk);
  assert.ok(squad(to).every(p => mine(p)));
  assert.ok(!squad(cid).some(p => mine(p)));
  // Your results this season are the new club's, from the tables.
  const played = S.res[me().d].filter(r => r.length).length;
  assert.equal(S.my.filter(Boolean).length, played);
  assert.ok(S.sp.length === 2 && S.sp[0].why === 'move' && S.sp[1].c === to);
  // The old club finishes its ground work and pays for it.
  const bal = old.bal;
  for (let i = 0; i < 4; i++) step();
  assert.ok(!old.bld && old.gr && old.gr.bx === 1);
  assert.ok(old.bal < bal + 1e7);
});

test('resigning: out of work, and the spell says so', () => {
  toWeek(6);
  resign();
  assert.ok(out());
  assert.equal(S.sp.at(-1).why, 'resign');
  assert.ok(/resigned/.test(S.msg[0].b));
});

test('stress: two seasons moving clubs every few weeks; the lists, the bills and saves hold', () => {
  let k = 0;
  check('start');
  for (let n = 0; n < 2 * (END + 1); n++) {
    step();
    check(`${S.yr} week ${S.wk}`);
    if (S.wk % 5 === 0 && S.wk < END) {
      k++;
      if (k % 3 === 0 && S.hc >= 0) sackMe('Stress.');
      else {
        const cs = S.cl.filter(c => c.id !== S.hc);
        takeOver(cs[Math.floor(rnd() * cs.length)].id);
        assert.equal(S.conf, 60);
      }
      check(`after a move, ${S.yr} week ${S.wk}`);
      setS(JSON.parse(JSON.stringify(S)));
      check(`after a save, ${S.yr} week ${S.wk}`);
    }
  }
  assert.ok(k >= 12, `${k} moves`);
  assert.ok(S.sp.length >= 8);
});

// ---- Managers and the market (manager.js) ----
test('every club has a manager but yours; a pool out of work; your name from your club', () => {
  assert.equal(S.cl.filter(c => mgOf(c.id)).length, S.cl.length - 1);
  assert.equal(mgOf(cid), null);
  assert.ok(S.mg.filter(m => m.c < 0).length >= MGR.pool);
  assert.equal(new Set(S.mg.map(m => mgName(m))).size, S.mg.length, 'names unique');
  assert.equal(S.mrep, +Math.max(1, me().rep - MGR.sack).toFixed(1));
});

test('AI boards sack managers and clubs appoint new ones; no club is left without either', () => {
  const who = () => new Map(S.mg.filter(m => m.c >= 0).map(m => [m.c, m.id]));
  let last = who(),
    n = 0;
  for (let w = 0; w <= END; w++) {
    step();
    const now = who();
    for (const [c, id] of now) if (last.get(c) !== id) n++;
    last = now;
    for (const c of S.cl)
      if (c.id !== S.hc) assert.ok(mgOf(c.id) || vacOf(c.id), `${c.nm} has a manager or a vacancy`);
    for (const v of S.vac) assert.ok(v.f - v.o >= MGR.fill[0] && v.f - v.o <= MGR.fill[1]);
  }
  // Over six worlds of two seasons, about 6 a season; one world's season can bring as few as 2.
  assert.ok(n >= 2, `${n} appointments`);
  assert.ok(S.msg.some(m => / sack /.test(m.t)));
});

test('apply, interview, offer, accept: you take over and your old club looks for a manager', () => {
  toWeek(10);
  S.mrep = 20;
  const cs = S.cl.filter(c => c.id !== cid && c.d === 0).slice(0, MGR.apN);
  for (const c of cs) open(c.id);
  for (const c of cs) assert.equal(apply(c.id), '');
  assert.ok(/already/.test(apply(cs[0].id)));
  step();
  const m = S.msg.find(x => x.act && x.act.k === 'job' && !x.act.done);
  assert.ok(m, 'at 0.9 a time, an offer from one of three');
  assert.equal(accept(m), '');
  assert.equal(S.hc, m.act.cid);
  assert.ok(vacOf(cid), 'your old club has a vacancy');
  assert.ok(!vacOf(S.hc));
});

test('a bigger club may approach you; a smaller one never does while you are in a job', () => {
  toWeek(10);
  S.mrep = 20;
  const big = S.cl.filter(c => c.rep >= me().rep + MGR.up).slice(0, 8),
    small = S.cl.filter(c => c.rep < me().rep && c.id !== cid).slice(0, 8);
  for (const c of [...big, ...small]) open(c.id);
  step();
  const offers = S.msg.filter(x => x.act && x.act.k === 'job').map(x => x.act.cid);
  assert.ok(offers.length >= 1);
  assert.ok(offers.every(id => big.some(c => c.id === id)));
});

test('sacked: your name suffers, and out of work an offer comes', () => {
  toWeek(8);
  const r0 = S.mrep;
  sackMe('Test.');
  assert.equal(S.mrep, +Math.max(1, r0 - MGR.sack).toFixed(1));
  assert.ok(vacOf(cid));
  let w = 0;
  while (!S.msg.some(m => m.act && m.act.k === 'job') && w < MGR.make + 1) {
    step();
    w++;
  }
  assert.ok(w <= MGR.make, `an offer within ${w} weeks`);
  const m = S.msg.find(x => x.act && x.act.k === 'job');
  assert.equal(accept(m), '');
  assert.ok(!out() && S.hc === m.act.cid);
});

test('the summer: your name moves towards the level of the club you manage', () => {
  S.mrep = 1;
  toWeek(END);
  clearBids();
  advance();
  assert.ok(S.mrep > 1 + 0.3 * (club(cid).rep - 1) - 2, `${S.mrep}`);
});

test('an older save gains managers and a reputation; one already sacked carries on out of work', () => {
  delete S.mg;
  delete S.vac;
  delete S.mrep;
  migrate();
  assert.ok(S.mg.length > 60 && mgOf(cid) === null);
  assert.ok(S.mrep >= 1);
  assert.ok(S.msg.some(m => m.t === 'New: managers and the job market'));
  S.over = true;
  S.overT = 'The board have had enough.';
  migrate();
  assert.ok(out() && !S.over);
  assert.ok(S.msg.some(m => m.t === `Sacked by ${club(cid).nm}` && /had enough/.test(m.b)));
  assert.ok(vacOf(cid));
});

test('the club that sacked you will not have you back', () => {
  toWeek(6);
  S.mrep = 20;
  sackMe('Test.');
  assert.ok(vacOf(cid));
  assert.match(lookWhy(club(cid)), /sacked you/);
  assert.match(apply(cid), /sacked you/);
});

test('out of work with no jobs open: a struggling club makes room by week MGR.make', () => {
  toWeek(16);
  sackMe('Test.');
  // Every other vacancy filled, so only the last resort can bring an offer.
  const clear = () => {
    S.vac = S.vac.filter(v => v.c === cid);
    for (const c of S.cl) if (c.id !== cid && !mgOf(c.id)) S.mg.find(m => m.c < 0).c = c.id;
  };
  // A board may still sack its manager during a week, and that club come to you in the usual
  // way: those offers are turned down, as this is about the last resort (which sets S.mk).
  const last = /give you a chance|want you to take over/,
    usual = () => {
      for (const x of S.msg) if (x.act && x.act.k === 'job' && !x.act.done && !last.test(x.b)) decline(x);
    };
  let w = 0,
    m = null;
  while (!m && w < MGR.make + 1) {
    clear();
    usual();
    step();
    w++;
    m = S.msg.find(x => x.act && x.act.k === 'job' && !x.act.done && last.test(x.b));
  }
  assert.ok(m, `an offer within ${w} weeks`);
  assert.ok(w <= MGR.make, `week ${w}`);
  assert.notEqual(m.act.cid, cid, 'not the club that sacked you');
  assert.ok(vacOf(m.act.cid), 'the job is open');
  decline(m);
  // Turned down: the next club makes room no sooner than MGR.remake weeks later.
  const mk = S.mk;
  let n = 0;
  while (S.mk === mk && n < MGR.remake + 2) {
    clear();
    usual();
    step();
    n++;
  }
  assert.ok(n >= MGR.remake - 1 && n <= MGR.remake + 1, `${n} weeks`);
});
