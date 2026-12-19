// Cards and suspensions: who is booked, bans, serving them, selection and the summer.
import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { A } from '../js/core/data.js';
import { genWorld } from '../js/core/world.js';
import { startCareer, advance, rollover } from '../js/core/season.js';
import { play } from '../js/core/match.js';
import { squad } from '../js/core/model.js';
import { CARD, cardFor, cardLines, cardText, discipline } from '../js/core/cards.js';
import { fixSel, lineup, pickForMe, pool, swap } from '../js/core/team.js';
import { planWeek } from '../js/core/tactics.js';

const KEEP = { ...CARD };
let cid, opp;
beforeEach(() => {
  genWorld(21);
  cid = S.cl.filter(c => c.d === 2).sort((a, b) => a.rep - b.rep)[0].id;
  opp = S.cl.find(c => c.d === 2 && c.id !== cid).id;
  startCareer(cid, 'Test');
});
afterEach(() => Object.assign(CARD, KEEP));
const side = p => ({ now: [{ p, eff: 10 }], bk: new Set(), cd: [] });
const withAgg = v => ({ id: 1, l: 'X', a: Object.assign(Array(21).fill(10), { [A.agg]: v }) });

test('aggressive players are booked more often', () => {
  const count = v => {
    let n = 0;
    for (let i = 0; i < 20000; i++) if (cardFor(side(withAgg(v)), 0, 10)) n++;
    return n;
  };
  const calm = count(3),
    hot = count(18);
  assert.ok(hot > calm * 2, `aggression 18: ${hot}, aggression 3: ${calm}`);
});

test('a second booking sends him off and empties his place', () => {
  Object.assign(CARD, { y: 1, r: 0, careful: 1 });
  const o = side(withAgg(10));
  assert.equal(cardFor(o, 0, 20), 'y');
  assert.equal(cardFor(o, 0, 60), 'r2');
  assert.equal(o.now[0].p, null, 'his side is a man short');
  assert.equal(cardFor(o, 0, 70), null, 'nobody left in that place to book');
});

test('bans: five bookings one match, a straight red three, a second booking one', () => {
  const [a, b, c] = squad(cid);
  a.yc = 4;
  discipline(
    [{ cd: [[a, 30, 'y'], [b, 40, 'r'], [c, 80, 'r2']] }, { cd: [] }],
    [cid, opp],
    ['Them', 'Us']
  );
  assert.equal(a.yc, 5);
  assert.equal(a.sb, 1);
  assert.equal(b.sb, 3);
  assert.equal(c.sb, 1);
  assert.equal(b.rc, 1);
  assert.equal(S.msg[0].t, 'Suspension');
  assert.match(S.msg[0].b, /booked 5 times this season and is banned for 1 match\./);
  assert.match(S.msg[0].b, /sent off against Them and is banned for 3 matches\./);
  assert.match(S.msg[0].b, /\(two bookings\)/);
  assert.match(cardText(b), /^Suspended for 3 matches\. 0 bookings, 1 red card this season$/);
});

test('a ban counts down one for each match his club plays, not for other clubs', () => {
  const p = squad(cid)[0];
  p.sb = 2;
  const other = S.cl.find(c => c.id !== cid && c.id !== opp).id;
  discipline([{ cd: [] }, { cd: [] }], [other, opp], ['a', 'b']);
  assert.equal(p.sb, 2, 'other clubs playing does not count');
  discipline([{ cd: [] }, { cd: [] }], [cid, opp], ['a', 'b']);
  assert.equal(p.sb, 1);
  discipline([{ cd: [] }, { cd: [] }], [opp, cid], ['a', 'b']);
  assert.equal(p.sb, undefined, 'served');
});

test('a suspended player cannot be picked, and the coach fills his place', () => {
  pickForMe();
  const id = S.sel.xi.find(x => x != null),
    p = squad(cid).find(x => x.id === id);
  p.sb = 1;
  assert.ok(!pool(cid).includes(p), 'not in the pool');
  fixSel();
  assert.ok(!S.sel.xi.includes(id), 'out of your eleven');
  assert.match(S.msg[0].b, /is suspended\)/);
  assert.ok(!lineup(cid).xi.some(s => s.p === p));
  assert.equal(swap({ k: 'x', i: 0 }, { k: 'p', id }), false, 'you cannot put him back in');
});

test('AI clubs leave suspended players out too', () => {
  const sq = squad(opp),
    best = sq.sort((x, y) => y.r - x.r)[0];
  best.sb = 1;
  planWeek();
  assert.ok(!pool(opp).includes(best));
});

test('in a match every red card leaves a place empty, and nobody sent off is booked again', () => {
  Object.assign(CARD, { r: 1, y: 0 }); // every card moment a straight red, whatever the temper
  S.wk = 4;
  planWeek();
  play(cid, opp, 0, 2);
  const mine = S.my[0];
  assert.ok(mine.cd.length > 0);
  assert.ok(mine.cd.every(x => x[3] === 'r'), 'only straight reds');
  const ids = mine.cd.map(x => x[4]);
  assert.equal(new Set(ids).size, ids.length, 'one card each');
  for (const id of ids) {
    const p = S.pl.find(x => x.id === id);
    assert.equal(p.rc, 1);
    assert.equal(p.sb, CARD.red);
  }
  assert.match(cardLines(mine.cd, 0, 'Them'), /Sent off: /);
  assert.match(cardLines(mine.cd, 0, 'Them'), /Them had .* sent off/);
});

test('a season has about three bookings a match and a red card every few matches', () => {
  for (let w = 0; w < 20; w++) {
    for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
    S.conf = 100;
    advance();
  }
  const games = S.res.flatMap(d => d.flat()).length,
    y = S.pl.reduce((t, p) => t + (p.yc || 0), 0),
    r = S.pl.reduce((t, p) => t + (p.rc || 0), 0);
  // Cup ties add matches on top of the league ones counted here, so the rates read a little high.
  assert.ok(y / games > 2.2 && y / games < 4.2, `${(y / games).toFixed(2)} bookings a match`);
  assert.ok(r / games > 0.05 && r / games < 0.3, `${(r / games).toFixed(3)} red cards a match`);
});

test('the summer clears bookings and red cards but a ban carries over', () => {
  const p = squad(cid)[0];
  Object.assign(p, { yc: 7, rc: 1, sb: 2 });
  S.wk = 41;
  rollover();
  assert.equal(p.yc, undefined);
  assert.equal(p.rc, undefined);
  assert.equal(p.sb, 2);
});
