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
