// Finances: sponsorship, parachute payments, the stepped overdraft limit, ground improvements,
// the summer forecast, the board's wage rule and the overdraft warnings.
import test, { beforeEach } from 'node:test';
import { END } from '../js/core/data.js';
import assert from 'node:assert/strict';
import { S, setS } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, budgets, humanChecks, startCareer } from '../js/core/season.js';
import {
  PJ,
  SEATS,
  afford,
  boxes,
  chooseSpon,
  fcast,
  offers,
  para,
  pjCost,
  pjWhy,
  sponV,
  startPj,
  weekly
} from '../js/core/finance.js';
import { base, bill, club, me, od } from '../js/core/model.js';
import { loadSave, migrate, save } from '../js/core/save.js';
import { PRICE, PZ, TV } from '../js/core/data.js';
import { standings } from '../js/core/match.js';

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
let cid;
beforeEach(() => {
  genWorld(11);
  cid = S.cl.filter(c => c.d === 0).sort((a, b) => a.rep - b.rep)[8].id;
  startCareer(cid, 'Test');
});

test('every AI club signs a sponsor and you get three offers', () => {
  for (const c of S.cl) if (c.id !== cid) assert.equal(c.sp?.k, 'w', `${c.nm} has the win bonus deal`);
  assert.equal(me().sp, undefined);
  assert.deepEqual(
    S.so.map(o => o.k),
    ['f', 'w', 't']
  );
  assert.ok(S.so.every(o => o.w > 0 && o.nm));
  for (const c of S.cl)
    assert.equal(new Set(offers(c, 0.5).map(o => o.nm)).size, 3, 'three different sponsors');
});

test('sponsors pay more for a higher finish and in the Premier Division', () => {
  const c = me();
  for (let q = 0; q < 1; q += 0.1) assert.ok(sponV(c, q + 0.1) >= sponV(c, q));
  assert.ok(sponV(c, 1) > sponV(c, 0) * 2);
  const d1 = { ...c, d: 1, rep: 12 };
  assert.ok(sponV(c, 0) > sponV(d1, 1), 'bottom of the Premier beats the top of Division One');
  // The three offers are worth about the same over a season (a bonus deal is a gamble, not a trap).
  const [f, w, t] = offers(c, 0.5);
  assert.ok(Math.abs(w.w * 52 + w.b * 14 - f.w * 52) < f.w * 52 * 0.1);
  assert.ok(Math.abs(t.w * 52 + t.b * 0.5 - f.w * 52) < f.w * 52 * 0.1);
});

test('the board sign the steady deal if you have not chosen by the first league match', () => {
  toWeek(3);
  assert.ok(S.so);
  toWeek(4);
  assert.equal(S.so, null);
  assert.equal(me().sp.k, 'f');
  assert.ok(S.msg.some(m => /board signed the steady deal/.test(m.b)));
});

test('your sponsor pays every week, and the win bonus deal pays for each league win', () => {
  chooseSpon(1);
  const sp = me().sp;
  assert.equal(sp.k, 'w');
  toWeek(20);
  const wins = me().t[1];
  assert.ok(wins > 0);
  assert.equal(S.f.spon, 20 * sp.w + wins * sp.b);
});

test('a deal ends when it runs out or the club changes division, and new offers follow', () => {
  chooseSpon(2); // one season
  const moved = new Set();
  toWeek(END);
  const ids = S.cl.map(c => [c.id, c.d]);
  assert.equal(step().rollover, true);
  for (const [id, d] of ids) if (club(id).d !== d) moved.add(id);
  assert.equal(me().sp, undefined);
  assert.equal(S.so.length, 3);
  for (const id of moved)
    if (id !== cid) assert.equal(club(id).sp.d, club(id).d, 'a new deal at the new level');
  assert.ok(
    S.msg.find(m => m.t.startsWith('Welcome to the')).b.includes('Three sponsorship offers are waiting')
  );
});

test('relegated clubs get parachute payments for two seasons, and the limit steps down in the first', () => {
  toWeek(END);
  const down = standings(0)
      .slice(17)
      .map(c => c.id),
    up = standings(1)
      .slice(0, 3)
      .map(c => c.id);
  step();
  for (const id of down) {
    const c = club(id);
    assert.equal(c.pc, 2);
    assert.equal(para(c), TV[0] / 2);
    const d0 = Math.round(2e6 + c.rep * 2e5),
      d1 = Math.round(1.5e5 + c.rep * 3e4);
    assert.equal(od(c), d0, 'pre-season: the old limit');
    S.wk = 20;
    assert.ok(od(c) < d0 && od(c) > d1);
    S.wk = 41;
    assert.equal(od(c), d1);
    S.wk = 0;
  }
  for (const id of up) assert.equal(club(id).pc, undefined);
  // The parachute is paid in match weeks only.
  const c = club(down[0]),
    b = c.bal;
  weekly(c, true);
  const withMatch = c.bal - b;
  weekly(c, false);
  assert.equal(withMatch - (c.bal - b - withMatch), TV[1] + TV[0] / 2);
  // Second season down: a quarter, and the Division One limit.
  toWeek(END);
  step();
  for (const id of down)
    if (club(id).d === 1) {
      assert.equal(club(id).pc, 1);
      assert.equal(para(club(id)), TV[0] / 4);
      assert.equal(od(club(id)), Math.round(1.5e5 + club(id).rep * 3e4));
    }
  toWeek(END);
  const again = new Set(
    standings(0)
      .slice(17)
      .map(c => c.id)
  );
  step();
  for (const id of down) if (!again.has(id)) assert.equal(club(id).pc, undefined, 'gone after two seasons');
});

test('the summer forecast matches what happens', () => {
  chooseSpon(0);
  toWeek(20);
  const cupsBy = () => ['cg', 'cp', 'po'].reduce((s, k) => s + (S.f[k] || 0), 0),
    posOf = () => standings(me().d).findIndex(x => x.id === S.hc) + 1,
    f20 = fcast(),
    c20 = cupsBy(),
    p20 = posOf();
  toWeek(END);
  // Nor can a change of league place after week 20 (prize money is paid by place): take it out.
  const moved = (p20 - posOf()) * PZ[me().d];
  const f41 = fcast(),
    inc = ['gate', 'tv', 'com', 'spon', 'para', 'prize'].reduce((s, k) => s + (S.f[k] || 0), 0),
    // A cup run after week 20 can't be forecast: take its gates and prizes out.
    cups = cupsBy() - c20;
  clearBids();
  assert.equal(advance().rollover, true);
  assert.ok(Math.abs(f41 - me().bal) < inc * 0.01, `week 41: ${f41} against ${me().bal}`);
  assert.ok(
    Math.abs(f20 + cups + moved - me().bal) < inc * 0.07,
    `week 20: ${f20} + cups ${cups} + place ${moved} against ${me().bal}`
  );
});

test('ground work: 20% now, the rest weekly, one project at a time, then it pays', () => {
  me().bal = 2e7;
  const cost = pjCost('bx'),
    b = me().bal,
    w0 = boxes(me());
  assert.equal(pjWhy('bx'), '');
  assert.equal(startPj('bx'), true);
  assert.equal(b - me().bal, Math.round(cost * 0.2));
  assert.match(pjWhy('ct'), /must finish first/);
  assert.match(pjWhy('bx'), /Being built now: 16 weeks to go/);
  assert.equal(startPj('ct'), false);
  for (let i = 0; i < PJ.bx.wks - 1; i++) step();
  assert.ok(me().bld, 'still building a week before the end');
  step();
  assert.equal(me().bld, undefined);
  assert.equal(S.f.bld, cost, 'paid in full, no more');
  assert.equal(me().gr.bx, 1);
  assert.ok(boxes(me()) > w0);
  assert.ok(me().gr.up > 0, 'upkeep');
  assert.ok(pjCost('bx') > cost, 'the next level costs more');
});

test('a new stand adds seats and catering adds to the gate', () => {
  me().bal = 2e7;
  const cap = me().cap;
  startPj('st');
  for (let i = 0; i < PJ.st.wks; i++) step();
  assert.equal(me().cap, cap + SEATS);
  startPj('ct');
  for (let i = 0; i < PJ.ct.wks; i++) step();
  assert.equal(me().gr.ct, 1);
  const home = S.my
    .filter(Boolean)
    .filter(m => m.h === cid)
    .at(-1);
  assert.ok(home);
  const gateMsg = S.msg.find(
    m => /Gate receipts/.test(m.b) && m.b.includes(home.att.toLocaleString('en-GB'))
  );
  if (gateMsg) assert.ok(gateMsg.b.includes('Gate receipts'));
  // Gate per spectator is the ticket plus £1.50.
  const g = S.f.gate;
  step();
  const last = S.my.filter(Boolean).at(-1);
  if (last.h === cid) assert.equal(S.f.gate - g, Math.round(last.att * (me().tp + 1.5)));
});

test('the board refuse a project that would take the club past its overdraft limit after the summer', () => {
  me().bal = -od(me()) - fcast() + me().bal + pjCost('st') / 2;
  assert.match(pjWhy('st'), /won't allow it/);
  assert.equal(startPj('st'), false);
});

test('the board never raise your wage budget past what the club can afford', () => {
  const c = me(),
    att = Math.min(c.cap, base(c)),
    ok = afford(c, att, PRICE[c.d]);
  budgets(c);
  assert.ok(c.wb <= Math.max(bill(cid), ok) + 50);
  // A bill already above it: the budget stays at the bill, no room to add wages.
  for (const p of S.pl.filter(x => x.c === cid)) p.w *= 5;
  budgets(c);
  assert.ok(bill(cid) > ok);
  assert.equal(c.wb, Math.max(50, Math.round(bill(cid) / 50) * 50));
});

test('the board warn you near the limit, and past it say how long they will wait', () => {
  me().bal = -od(me()) * 0.8;
  humanChecks();
  assert.equal(S.msg[0].t, 'Board concern: overdraft');
  me().bal = -od(me()) * 1.1;
  S.conf = 30;
  humanChecks();
  assert.equal(S.msg[0].t, 'Board warning: overdraft');
  assert.match(S.msg[0].b, /lose patience in about 9 weeks/);
});

test('a career saved before these finances loads, gets a sponsor and plays on', () => {
  const fake = () => {
    const m = new Map();
    return {
      getItem: k => m.get(k) ?? null,
      setItem: (k, v) => m.set(k, String(v)),
      removeItem: k => m.delete(k)
    };
  };
  globalThis.localStorage = fake();
  toWeek(10);
  for (const c of S.cl) delete c.sp;
  delete S.so;
  delete S.fv;
  for (const k of ['spon', 'para', 'bld']) delete S.f[k];
  save();
  setS(loadSave());
  migrate();
  assert.equal(S.fv, 1);
  assert.equal(S.so.length, 3);
  assert.ok(S.cl.filter(c => c.id !== cid).every(c => c.sp));
  assert.equal(S.msg[0].t, 'New: sponsorship and ground improvements');
  for (let i = 0; i < 5; i++) assert.equal(step().ok, true);
  assert.ok(Number.isFinite(me().bal));
  delete globalThis.localStorage;
});
