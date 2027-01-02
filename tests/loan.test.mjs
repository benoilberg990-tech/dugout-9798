// Loans: who can be borrowed, the wage split, loans ending, recalls, offers for your players,
// the summer, and the playing-time bonus to development.
import test, { beforeEach } from 'node:test';
import { END } from '../js/core/data.js';
import assert from 'node:assert/strict';
import { S, setS } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, develop, DEV, startCareer } from '../js/core/season.js';
import { bill, club, evText, joined, me, scoutW, squad, staffW } from '../js/core/model.js';
import { aiWeek, noDeal } from '../js/core/market.js';
import {
  LOAN,
  buyOut,
  canRecall,
  endLoan,
  loanAccept,
  loanFee,
  loanResp,
  loanWeek,
  loansIn,
  need,
  noLoan,
  optPrice,
  optWhy,
  startLoan
} from '../js/core/loan.js';
import { age } from '../js/core/util.js';
import { value } from '../js/core/model.js';
import { key } from '../js/core/team.js';

const clearBids = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
};
const step = () => {
  clearBids();
  S.conf = 100;
  return advance();
};
const toWeek = w => {
  while (S.wk < w) assert.equal(step().ok, true);
};
// Every wage is paid once: by his club, or split between the two clubs of a loan.
const wagesAddUp = () =>
  assert.equal(
    [...S.cl, ...S.bg].reduce((t, c) => t + bill(c.id), 0) - staffW() - scoutW(), // your bill also pays your staff and scouts
    S.pl.filter(p => p.c >= 0).reduce((t, p) => t + p.w, 0)
  );
// Players you could borrow, cheapest first.
const loanable = () => S.pl.filter(p => p.c >= 0 && p.c !== S.hc && !noLoan(p)).sort((a, b) => a.w - b.w);
const ORIG = { ...LOAN };
let cid;
beforeEach(() => {
  Object.assign(LOAN, ORIG);
  genWorld(21);
  cid = S.cl.filter(c => c.d === 2).sort((a, b) => a.rep - b.rep)[0].id;
  startCareer(cid, 'Test');
  me().wb += 20000; // room for a loan in most tests
});

test('only players outside their club’s best eleven can be borrowed', () => {
  const ok = loanable();
  assert.ok(ok.length > 100, `${ok.length} players available`);
  assert.ok(ok.every(p => !key(p)));
  const star = S.pl.find(p => p.c >= 0 && p.c !== S.hc && key(p));
  assert.match(noLoan(star), /need .+ in their team/);
});

test('his club wants at least its share of his wage, and it has to fit your budget', () => {
  const p = loanable()[0],
    n = need(p);
  assert.ok(LOAN.shares.includes(n));
  if (n > 0.5) assert.match(loanResp(p, 0.5).t, /at least/);
  assert.equal(loanResp(p, n).k, 'yes');
  me().wb = bill(S.hc); // no room
  assert.match(loanResp(p, 1).t, /wage budget/);
});

test('a loan moves him for a while, splits his wage, and blocks any sale', () => {
  const p = loanable().sort((a, b) => b.r - a.r)[0], // good enough to play for you
    from = p.c,
    before = [bill(S.hc), bill(from)];
  startLoan(p, S.hc, 0.75, 'm3');
  assert.equal(p.c, S.hc);
  assert.ok(squad(S.hc).includes(p));
  assert.equal(p.lo.f, from);
  assert.equal(p.lo.e, S.wk + LOAN.m3);
  assert.equal(bill(S.hc) - before[0], Math.round(p.w * 0.75));
  assert.equal(before[1] - bill(from), Math.round(p.w * 0.75));
  wagesAddUp();
  assert.match(noDeal(p), /on loan/);
  assert.match(noLoan(p), /on loan/);
  assert.equal(evText(p.h.at(-1)), `Joined ${club(S.hc).nm} on loan from ${club(from).nm}`);
  assert.equal(joined(p)?.ln, undefined, 'a loan is not a signing');
  const end = p.lo.e;
  toWeek(end - 1);
  assert.equal(p.c, S.hc, 'still here the week before');
  assert.ok(p.sa > 0, 'he played for you');
  toWeek(end);
  assert.equal(p.c, from, 'gone back');
  assert.ok(!p.lo);
  assert.match(evText(p.h.at(-1)), /^Returned to/);
  assert.ok(S.msg.some(m => /returns from loan/.test(m.t)));
  wagesAddUp();
});

test('no more than four on loan, and none late in the season', () => {
  const ps = loanable().slice(0, 5);
  for (const p of ps.slice(0, 4)) startLoan(p, S.hc, 1, 'end');
  assert.equal(loansIn(S.hc).length, 4);
  assert.match(noLoan(ps[4]), /most allowed/);
  endLoan(ps[0], 'end');
  assert.equal(noLoan(ps[4]), null);
  S.wk = LOAN.last + 1;
  assert.match(noLoan(ps[4]), /too late/);
});

test('every loan ends by the summer; the season record keeps where he played', () => {
  const p = loanable().find(x => x.ce > S.yr + 1), // not one whose contract ends this summer
    from = p.c;
  startLoan(p, S.hc, 1, 'end');
  toWeek(END);
  const still = !!p.lo; // his club may have recalled him when short
  clearBids();
  assert.equal(advance().rollover, true);
  assert.equal(p.c, from);
  assert.ok(!S.pl.some(x => x.lo));
  // Still with us, our loan is his last row. Recalled, the last row may be ours (if he played for
  // nobody after), his own club's, or another loan (aiLoans lend him on), but one of them is there.
  const mine = `${club(S.hc).nm} (loan)`;
  if (p.ss && p.ss.length) {
    if (still) assert.equal(p.ss.at(-1)[1], mine);
    else assert.ok(p.ss.some(r => r[1] === mine || r[1] === club(from).nm));
  }
  wagesAddUp();
});

test('clubs offer to take a player you make available; you can recall him after four weeks', () => {
  LOAN.offer = 1;
  toWeek(4);
  // An outfield player: a reserve keeper rarely beats another club's first choice.
  const p = squad(S.hc)
    .filter(x => !x.iw && x.p !== 'G')
    .sort((a, b) => b.r - a.r)[3];
  p.la = true;
  let m = null;
  for (let i = 0; i < 6 && !m; i++) {
    step();
    m = S.msg.find(x => x.act && x.act.k === 'loan' && x.act.pid === p.id && !x.act.done);
  }
  assert.ok(m, 'an offer came');
  assert.ok(club(m.act.cid).d >= me().d, 'from a club at your level or below');
  const was = bill(S.hc);
  loanAccept(m);
  assert.equal(p.c, m.act.cid);
  assert.ok(!p.la);
  assert.ok(!squad(S.hc).includes(p));
  assert.equal(was - bill(S.hc), Math.round(p.w * m.act.ws), 'their share comes off your bill');
  wagesAddUp();
  assert.equal(canRecall(p), false);
  for (let i = 0; i < LOAN.recall; i++) step();
  if (p.lo) {
    assert.equal(canRecall(p), true);
    endLoan(p, 'recall');
  }
  assert.equal(p.c, S.hc);
  assert.ok(!p.lo);
});

test('an AI club short of players in his position recalls him', () => {
  const p = loanable().find(x => x.p === 'G') || loanable()[0],
    from = p.c;
  startLoan(p, S.hc, 1, 'end');
  S.wk += LOAN.recall;
  loanWeek();
  assert.equal(p.c, S.hc, 'not while they have cover');
  for (const x of squad(from)) if (x.p === p.p) x.iw = 5;
  loanWeek();
  assert.equal(p.c, from, 'recalled');
  assert.ok(S.msg.some(m => /recalled/.test(m.t)));
});

test('AI clubs never buy or release a player on loan', () => {
  const ps = loanable().slice(0, 4);
  for (const p of ps) startLoan(p, S.hc, 1, 'end');
  for (let i = 0; i < 30; i++) aiWeek(false);
  for (const p of ps) assert.equal(p.c, S.hc);
});

test('a loan survives a save and reload', () => {
  const p = loanable()[0];
  startLoan(p, S.hc, 0.5, 'm3');
  setS(JSON.parse(JSON.stringify(S)));
  const q = S.pl.find(x => x.id === p.id);
  assert.deepEqual(q.lo, p.lo);
  wagesAddUp();
});

test('young players with 15 or more league games develop a little faster', () => {
  const young = S.pl.filter(p => p.pa - p.r > 2).slice(0, 200),
    gain = games => {
      const rs = S.rs;
      const t = young.reduce((s, p) => {
        const q = JSON.parse(JSON.stringify(p));
        q.rn = games;
        q.bd = p.bd;
        develop(q);
        return s + q.r - p.r;
      }, 0);
      S.rs = rs;
      return t / young.length;
    },
    a = gain(0),
    b = gain(DEV.games);
  assert.ok(b > a, `${b.toFixed(3)} > ${a.toFixed(3)}`);
  assert.ok(b < a * 1.3, 'a little, not a lot');
});

test('a loan fee for players over 21, from your transfer budget to his club', () => {
  const old = loanable()
      .filter(p => age(p) > LOAN.young)
      .sort((a, b) => value(b) - value(a))[0],
    young = loanable().find(p => age(p) <= LOAN.young);
  assert.ok(old && young);
  assert.equal(loanFee(young, 'end'), 0);
  assert.ok(loanFee(old, 'end') > loanFee(old, 'm3') && loanFee(old, 'm3') > 0);
  assert.ok(Math.abs(loanFee(old, 'end') - value(old) * LOAN.fee.end) <= value(old) * 0.02 + 1000);
  me().tb = loanFee(old, 'end') - 1;
  assert.match(loanResp(old, 1, 'end').t, /loan fee/);
  me().tb = 5e6;
  const tb = me().tb,
    from = club(old.c),
    bal = from.bal,
    fee = loanFee(old, 'end');
  startLoan(old, cid, 1, 'end', { fee });
  assert.equal(me().tb, tb - fee);
  assert.equal(from.bal, bal + fee);
  assert.equal(old.lo.fee, fee);
});

test('an option to buy: his price is fixed at the start and he joins on his contract', () => {
  const p = loanable().find(x => age(x) > LOAN.young);
  me().tb = 5e6;
  const ob = optPrice(p),
    from = p.c;
  startLoan(p, cid, 1, 'end', { fee: 0, ob });
  assert.equal(optWhy(p), null);
  const w = p.w,
    tb = me().tb;
  assert.equal(buyOut(p), true);
  assert.equal(p.c, cid);
  assert.equal(p.lo, undefined);
  assert.equal(p.w, w);
  assert.equal(me().tb, tb - ob);
  assert.equal(p.h.at(-1).f, club(from).nm);
  assert.equal(buyOut(p), false, 'only once');
  wagesAddUp();
});

test('no option, no buying; an option out of budget says why', () => {
  const [a, b] = loanable().filter(x => age(x) > LOAN.young);
  startLoan(a, cid, 1, 'end');
  assert.ok(optWhy(a));
  assert.equal(buyOut(a), false);
  startLoan(b, cid, 1, 'end', { ob: 9e9 });
  assert.match(optWhy(b), /transfer budget/);
});
