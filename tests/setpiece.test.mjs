// Set pieces (match.js SP): penalties, direct free kicks and corners, and your chosen takers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { A, LW } from '../js/core/data.js';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { squad } from '../js/core/model.js';
import { complete } from '../js/core/market.js';
import { TAKE, bestTaker, penP, play } from '../js/core/match.js';
import { lineup } from '../js/core/team.js';

genWorld(5);
startCareer(S.cl.find(c => c.d === 0).id, 'T');
// Your penalties to the poorest penalty taker among the five best players (sure to play), to see
// the choice obeyed.
const eleven = () =>
  lineup(S.hc)
    .xi.filter(s => s.p && s.pos !== 'G')
    .map(s => s.p);
const poor = eleven()
  .sort((a, b) => b.r - a.r)
  .slice(0, 5)
  .sort((a, b) => TAKE.p(a) - TAKE.p(b))[0];
S.tk = { p: poor.id };
while (S.wk < LW) {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  S.conf = 100;
  while (squad(S.hc).length < 15)
    complete(S.pl.filter(x => x.c < 0).sort((a, b) => b.r - a.r)[0], S.hc, 0, 1500, 1);
  assert.equal(advance().ok, true);
}
const evs = S.cm.flatMap(e => e.ev.map(x => [e, x])),
  mySide = e => (e.h === S.hc ? 0 : 1);

test('about a quarter of goals come from set pieces; penalties mostly go in', () => {
  const g = evs.filter(([, x]) => x[1] === 'g'),
    sp = g.filter(([, x]) => x[7]),
    pens = g.filter(([, x]) => x[7] === 'p').length,
    miss = evs.filter(([, x]) => x[1] === 'pm').length;
  assert.ok(sp.length / g.length > 0.15 && sp.length / g.length < 0.4, `${sp.length} of ${g.length}`);
  assert.ok(pens + miss > 5, `${pens + miss} penalties`);
  // Over half (no kick goes in less than penP's floor, 0.55; penP itself is tested below). The
  // season gives your club 5-20, taken by a poor taker on purpose, so the share wanders: all of a
  // handful can go in (7 of 7 at 0.7 is 1 in 12), but not all of 10 or more.
  const n = pens + miss;
  assert.ok(pens / n > 0.5 && (n < 10 || pens / n <= 0.95), `${pens} of ${n} scored`);
});

test('corner goals are headers; penalties and free kicks are not', () => {
  for (const [, x] of evs)
    if (x[1] === 'g' && x[7]) assert.equal(x[4], x[7] === 'k' ? 1 : 0, JSON.stringify(x));
});

test('your penalty taker takes them while he is on the pitch', () => {
  // A season gives too few penalties to judge, so play your club 150 times more, fresh each time.
  const opp = S.cl.find(c => c.d === 0 && c.id !== S.hc).id;
  S.tk = { p: poor.id };
  let all = 0,
    his = 0;
  for (let i = 0; i < 150; i++) {
    for (const p of [...squad(S.hc), ...squad(opp)]) {
      delete p.iw;
      delete p.sb;
      delete p.fi;
    }
    const h = i % 2 ? S.hc : opp,
      a = i % 2 ? opp : S.hc;
    play(h, a, 0, 0, { f: 1 });
    // Every replay has the same id (year, week, clubs), so its record replaces the last.
    const e = S.cm.find(x => x.id === `${S.yr}.${S.wk}.${h}.${a}`);
    for (const x of e.ev)
      if ((x[1] === 'pm' || (x[1] === 'g' && x[7] === 'p')) && x[2] === mySide(e)) {
        all++;
        if (x[3] === poor.id) his++;
      }
  }
  assert.ok(all > 10, `${all} penalties for you`);
  assert.ok(his >= all * 0.9, `${his} of ${all} by your choice`);
});

test('a better taker against a poorer keeper scores more often; the edge matters only a little', () => {
  assert.ok(penP(4) > penP(0) && penP(0) > penP(-4));
  assert.ok(penP(4) - penP(-4) < 0.2);
});

test('the best available taker: an outfield player good at it', () => {
  const ps = squad(S.hc),
    b = bestTaker(ps, 'c');
  assert.notEqual(b.p, 'G');
  for (const p of ps) if (p.p !== 'G') assert.ok(TAKE.c(b) >= TAKE.c(p));
  assert.ok(TAKE.f(b) >= 0 && A.set >= 0);
});
