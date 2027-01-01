// Ambition: your underpaid regulars ask for a rise, a bid you turn down from a bigger club
// unsettles a player who'd go, and your staff cost more to renew and can be poached.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { DAY, LW, RISE, STA } from '../js/core/data.js';
import { money, now } from '../js/core/util.js';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { startCareer } from '../js/core/season.js';
import { answerPoach, answerRise, poachWeek, riseDue, riseWeek } from '../js/core/ambition.js';
import { bidReject } from '../js/core/market.js';
import { club, demand, me, moOf, sWage, squad, wkAbs } from '../js/core/model.js';
import { RN, compOf, reach, renW, renWhy, renew } from '../js/core/staff.js';
import { clearKC, xi } from '../js/core/team.js';

const ORIG = { R: { ...RISE }, T: { ...STA } };
let cid;
beforeEach(() => {
  Object.assign(RISE, ORIG.R);
  Object.assign(STA, ORIG.T);
  genWorld(5);
  cid = S.cl.filter(c => c.d === 1).sort((a, b) => a.rep - b.rep || a.id - b.id)[0].id;
  startCareer(cid, 'Test', 'club');
  S.wk = 6;
  clearKC();
});
const rises = () => S.msg.filter(m => m.act && m.act.k === 'rise');
// Starters, paid half what they'd now ask, with two years or more left.
const underpay = n =>
  xi(cid)
    .xi.map(s => s.p)
    .filter(Boolean)
    .slice(0, n)
    .map(p => {
      p.ce = S.yr + 3;
      p.w = Math.round(demand(p, me()) / 2);
      return p;
    });
// Weeks pass (only the rises, nothing else).
const weeks = (n, f = riseWeek) => {
  for (let i = 0; i < n && S.wk < LW; i++) {
    S.wk++;
    f();
  }
};

test('an underpaid regular asks; a contented one, or one in his final year, does not', () => {
  const [p, q, r] = underpay(3);
  q.w = demand(q, me()); // paid what he'd ask
  r.ce = S.yr + 1; // final year: that's contract talks, not a rise
  assert.ok(riseDue(p));
  assert.ok(!riseDue(q));
  assert.ok(!riseDue(r));
  weeks(20);
  const ids = rises().map(m => m.act.pid);
  assert.ok(ids.includes(p.id), 'he asked');
  assert.ok(!ids.includes(q.id) && !ids.includes(r.id));
  const m = rises().find(x => x.act.pid === p.id);
  // What he asked for then: his demand moves with his morale since (MOT in model.js), so within
  // that range of it now.
  const now = demand(p, me());
  assert.ok(Math.abs(m.act.w - now) <= now * 0.12 + 50, `asked ${m.act.w}, demand now ${now}`);
});

test('no more than RISE.n asks in RISE.per weeks, and once a season each', () => {
  underpay(11);
  RISE.ch = 1;
  const at = [];
  for (let i = 0; i < 20; i++) {
    const n = rises().length;
    S.wk++;
    riseWeek();
    if (rises().length > n) at.push(wkAbs());
    for (const m of rises()) m.act.done ||= 'x'; // answered, so others can ask
  }
  for (let i = 0; i < at.length; i++)
    assert.ok(at.filter(w => w > at[i] - RISE.per && w <= at[i]).length <= RISE.n, `asks at ${at}`);
  const ids = rises().map(m => m.act.pid);
  assert.equal(new Set(ids).size, ids.length, 'nobody asked twice');
});

test('give: his wage rises and he is happier; refuse or silence: unhappier, and he waits', () => {
  const [p, q, r] = underpay(3);
  RISE.ch = 1;
  RISE.n = 3;
  weeks(3); // one ask a week
  const msgOf = x => rises().find(m => m.act.pid === x.id);
  assert.ok(msgOf(p) && msgOf(q) && msgOf(r), 'all three asked');
  me().wb = 1e7;
  const w = msgOf(p).act.w,
    m0 = moOf(p);
  assert.equal(answerRise(msgOf(p), 'give'), '');
  assert.equal(p.w, w);
  assert.ok(moOf(p) > m0);
  const m1 = moOf(q);
  answerRise(msgOf(q), 'refuse');
  assert.ok(moOf(q) < m1);
  assert.equal(q.rw, wkAbs() + RISE.wait);
  assert.ok(!riseDue(q));
  const m2 = moOf(r);
  weeks(RISE.exp + 1, () => riseWeek());
  assert.match(msgOf(r).act.done, /took it as a no/);
  assert.ok(moOf(r) < m2);
});

test('give: refused when it breaks the wage budget, and the ask stays open', () => {
  const [p] = underpay(1);
  RISE.ch = 1;
  weeks(1);
  const m = rises()[0];
  me().wb = 0;
  assert.match(answerRise(m, 'give'), /board won't allow/);
  assert.ok(!m.act.done);
  assert.notEqual(p.w, m.act.w);
});

test('a bid you turn down: a bigger club he would join unsettles him, a smaller one does not', () => {
  const p = squad(cid)[0],
    big = S.cl.filter(c => c.d === 0).sort((a, b) => b.rep - a.rep)[0],
    small = S.cl.filter(c => c.d === 2).sort((a, b) => a.rep - b.rep)[0];
  // His willingness is a fixed draw: find a big club he'd join.
  const willingBig = S.cl
    .filter(c => c.d === 0)
    .find(c => {
      const m = { act: { pid: p.id, cid: c.id } },
        mo = moOf(p);
      bidReject(m);
      const hit = moOf(p) < mo;
      p.mo = mo;
      return hit;
    });
  assert.ok(willingBig, 'some Premier club he would join');
  void big;
  const mo = moOf(p);
  bidReject({ act: { pid: p.id, cid: small.id } });
  assert.equal(moOf(p), mo, 'a smaller club changes nothing');
  const m = { act: { pid: p.id, cid: willingBig.id } };
  bidReject(m);
  assert.equal(m.act.done, 'You rejected the bid.');
  assert.ok(Math.abs(moOf(p) - (mo - RISE.bid)) < 0.01);
  assert.equal(p.mx, 'bid');
});

test('staff: a better man costs more to renew, and one beyond your reach will not', () => {
  const s = S.st.co;
  s.q = 15;
  s.ce = S.yr + 1;
  assert.ok(renW(s) > sWage(s.q));
  s.q = 10;
  assert.equal(renW(s), sWage(10));
  me().wb = 1e7;
  s.q = Math.floor(reach(me()));
  assert.equal(renWhy(s), '');
  assert.equal(renew('co', 2), '');
  assert.equal(s.w, renW(s));
  s.ce = S.yr + 1;
  s.q = Math.floor(reach(me())) + 1;
  assert.match(renew('co', 2), /bigger club/);
});

test('staff poaching: a bigger club approaches; match keeps him, letting go or silence loses him', () => {
  STA.ch = 1;
  STA.every = 1;
  me().wb = 1e7;
  for (const k of ['co', 'ph', 'yo']) S.st[k].q = 14;
  const pm = () => S.msg.filter(m => m.act && m.act.k === 'poach' && !m.act.done);
  // The next approach, a week at a time.
  const next = () => {
    for (let i = 0; i < 5 && !pm().length; i++) weeks(1, poachWeek);
    return pm()[0];
  };
  const m = next();
  assert.ok(m, 'an approach');
  assert.ok(club(m.act.cid).rep >= me().rep + STA.up);
  const s = S.st[m.act.post],
    ce = s.ce;
  assert.ok(m.act.w > s.w);
  assert.equal(answerPoach(m, 'match'), '');
  assert.equal(s.w, m.act.w);
  assert.equal(s.ce, Math.max(ce, S.yr + 3));
  const m2 = next();
  assert.ok(m2, 'a second approach');
  const bal = me().bal,
    f0 = S.f.stc || 0,
    who = S.st[m2.act.post],
    cmp = compOf(who),
    left = (Date.UTC(who.ce, 5, 30) - now()) / (7 * DAY);
  assert.ok(cmp > 0 && cmp <= who.w * STA.comp + 100, `compensation ${cmp}`);
  assert.ok(Math.abs(cmp - who.w * Math.min(left, STA.comp)) <= 100, 'the rest of his contract, a year at most');
  assert.match(m2.b, new RegExp(`for ${money(cmp)} in compensation`));
  answerPoach(m2, 'go');
  assert.ok(!S.st[m2.act.post] || S.st[m2.act.post].id !== m2.act.sid, `${RN[m2.act.post]} gone`);
  assert.equal(me().bal, bal + cmp, 'they pay compensation, and there is no pay-off');
  assert.equal((S.f.stc || 0) - f0, cmp, 'booked as staff compensation');
  assert.match(m2.act.done, new RegExp(`paid ${money(cmp)} in compensation`));
  const m3 = next();
  assert.ok(m3, 'a third approach');
  STA.ch = 0;
  weeks(STA.exp + 1, poachWeek);
  assert.match(m3.act.done, /has gone/);
  assert.ok(!S.st[m3.act.post] || S.st[m3.act.post].id !== m3.act.sid);
});
