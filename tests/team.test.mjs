// Team selection: sides and positions, the coach's pick, and your own pick.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { FS, SIDEP } from '../js/core/data.js';
import { genWorld } from '../js/core/world.js';
import { startCareer, advance } from '../js/core/season.js';
import { complete } from '../js/core/market.js';
import { me, rateAs, squad } from '../js/core/model.js';
import {
  bestXI, effAt, fixSel, lineup, mySel, outOf, pickForMe, setAuto, setFm, sideCost, swap, xi
} from '../js/core/team.js';

let cid;
beforeEach(() => {
  genWorld(7);
  cid = S.cl.filter(c => c.d === 1).sort((a, b) => a.rep - b.rep)[0].id;
  startCareer(cid, 'Test');
});
const slot = (fm, lab) => FS[fm].find(s => s.lab === lab);
let nid = 900000;
const fake = (p, s, r) => ({ id: nid++, p, s, r, a: Array(21).fill(10), c: -1 });
const ids = () => S.sel.xi.slice();
const clearBids = () => { for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'Rejected in test.'; };

test('formations have eleven slots; sides in defence, midfield and on the wings up front', () => {
  for (const fm in FS) {
    assert.equal(FS[fm].length, 11, fm);
    for (const s of FS[fm])
      assert.equal(!!s.s, s.pos === 'D' || s.pos === 'M' || /^(left|right)/.test(s.lab), `${fm} ${s.lab}`);
  }
  assert.deepEqual(FS['4-3-3'].filter(s => s.pos === 'F').map(s => s.s), ['L', '', 'R']);
  assert.deepEqual(FS['4-2-4'].filter(s => s.pos === 'F').map(s => s.s), ['L', '', '', 'R']);
  assert.deepEqual(FS['4-4-2'].filter(s => s.pos === 'D').map(s => s.s), ['L', 'C', 'C', 'R']);
});

test('side penalties: centre out wide, wide in the centre, wrong flank', () => {
  const lb = slot('4-4-2', 'left back'), cb = slot('4-4-2', 'centre back'), rb = slot('4-4-2', 'right back');
  assert.equal(sideCost({ s: 'L' }, lb), 0);
  assert.equal(sideCost({ s: 'C' }, lb), SIDEP.CW);
  assert.equal(sideCost({ s: 'L' }, cb), SIDEP.WC);
  assert.equal(sideCost({ s: 'L' }, rb), SIDEP.LR);
  assert.equal(sideCost({ s: '' }, lb), 0, 'forwards have no side');
  assert.equal(sideCost({ s: 'R' }, slot('4-4-2', 'striker')), 0, 'striker slots have no side');
  assert.equal(sideCost({ s: 'C' }, slot('4-3-3', 'left forward')), SIDEP.CW, 'a centre forward out wide');
  assert.equal(sideCost({ s: 'L' }, slot('4-2-4', 'left winger')), 0);
  assert.equal(sideCost({ s: 'L' }, slot('4-3-3', 'centre forward')), 0, 'any forward through the middle');
});

test('wrong line still costs a tenth, on top of any side penalty', () => {
  const p = squad(cid).find(x => x.p === 'D' && x.s === 'L' && x.js !== S.yr);
  delete p.sh; // fully sharp (model.js SH), so only the line and side count
  const lm = slot('4-4-2', 'left midfield'), rm = slot('4-4-2', 'right midfield');
  assert.equal(effAt(p, lm), rateAs(p, 'M') * 0.9);
  assert.equal(effAt(p, rm), rateAs(p, 'M') * 0.9 - SIDEP.LR);
  assert.equal(outOf(p, slot('4-4-2', 'left back')), 0);
});

test('the coach puts left and right-sided players on their own sides', () => {
  const L = fake('D', 'L', 11.5), R = fake('D', 'R', 11.5),
    C = [12, 12, 11.8, 11.8].map(r => fake('D', 'C', r)),
    pool = [...C, L, R, fake('G', '', 10), ...[1, 2, 3, 4].map(() => fake('M', 'C', 10)), fake('F', '', 10), fake('F', '', 10)];
  const X = bestXI(pool, '4-4-2'), at = lab => X.xi.find(s => s.lab === lab).p;
  assert.equal(at('left back'), L);
  assert.equal(at('right back'), R);
  assert.deepEqual(X.xi.filter(s => s.lab === 'centre back').map(s => s.p.r), [12, 12]);
  // Ratings below 11.8 - 0.6 = 11.2 lose to a centre back playing out wide.
  L.r = 11; R.r = 11;
  const Y = bestXI(pool, '4-4-2');
  assert.equal(Y.xi.find(s => s.lab === 'left back').p.s, 'C');
});

test('the coach fills every slot and uses each player once, for every club', () => {
  for (const c of S.cl) {
    const X = xi(c.id), ps = X.xi.map(s => s.p).filter(Boolean);
    assert.equal(X.xi.length, 11);
    assert.equal(new Set(ps.map(p => p.id)).size, ps.length, c.nm);
    assert.ok(ps.every(p => p.c === c.id), c.nm);
  }
});

test('with no selection, the coach picks your team as before', () => {
  assert.equal(mySel(), null);
  assert.deepEqual(lineup(cid).xi.map(s => s.p.id), xi(cid).xi.map(s => s.p.id));
  pickForMe();
  setAuto(true);
  assert.equal(mySel(), null);
});

test('your picked team is the one that plays', () => {
  pickForMe();
  const out = S.sel.xi[5], res = squad(cid).find(p => !S.sel.xi.includes(p.id) && !S.sel.b.includes(p.id));
  assert.ok(swap({ k: 'x', i: 5 }, { k: 'p', id: res.id }));
  assert.equal(S.sel.xi[5], res.id);
  const dropped = squad(cid).find(p => p.id === out);
  // Up to the first match, cup or league (an injury there could change the team after it).
  const apps = p => p.sa + (p.ca || 0);
  while (S.wk < 4 && !apps(res)) { clearBids(); assert.equal(advance().ok, true); }
  assert.equal(apps(res), 1, 'the picked reserve played');
  assert.equal(apps(dropped), 0, 'the dropped player did not');
});

test('a player who leaves is replaced by the coach, with an inbox message', () => {
  pickForMe();
  const gone = squad(cid).find(p => p.id === S.sel.xi[1]),
    other = S.cl.find(c => c.id !== cid).id;
  complete(gone, other, 100000, 2000, 2);
  assert.equal(lineup(cid).xi[1].p.c, cid, 'the screen already shows a replacement');
  fixSel();
  assert.ok(!S.sel.xi.includes(gone.id));
  assert.equal(new Set(S.sel.xi).size, 11);
  assert.ok(S.sel.xi.every(i => squad(cid).some(p => p.id === i)));
  assert.equal(S.msg.filter(m => m.t === 'Team changes').length, 1);
  fixSel();
  assert.equal(S.msg.filter(m => m.t === 'Team changes').length, 1, 'no repeat when nothing changed');
});

test('swaps never put a player in two places or leave a gap in the eleven', () => {
  pickForMe();
  const sq = squad(cid), places = [];
  for (let i = 0; i < 11; i++) places.push({ k: 'x', i });
  for (let i = 0; i < 5; i++) places.push({ k: 'b', i });
  for (const p of sq) places.push({ k: 'p', id: p.id });
  for (let n = 0; n < 400; n++) {
    swap(places[(n * 7) % places.length], places[(n * 13 + 5) % places.length]);
    const all = [...S.sel.xi, ...S.sel.b];
    assert.equal(S.sel.xi.length, 11);
    assert.ok(S.sel.xi.every(i => i != null), 'no gap in the eleven');
    assert.ok(S.sel.b.length <= 5);
    assert.equal(new Set(all).size, all.length, 'nobody twice');
  }
  S.sel.b = S.sel.b.slice(0, 3);
  const before = ids();
  assert.equal(swap({ k: 'x', i: 0 }, { k: 'b', i: 4 }), false, 'an empty bench place cannot go into the eleven');
  assert.deepEqual(ids(), before);
});

test('changing formation keeps your eleven and moves them to fitting slots', () => {
  pickForMe();
  const fm = me().fm === '4-3-3' ? '4-4-2' : '4-3-3', before = new Set(ids());
  setFm(fm);
  assert.equal(S.sel.fm, fm);
  assert.deepEqual(new Set(ids()), before);
  const X = lineup(cid);
  assert.equal(X.xi[0].p.p, 'G', 'the goalkeeper stays in goal');
});

test('a selection saved for another club is ignored', () => {
  pickForMe();
  S.sel.cid = cid + 1;
  assert.equal(mySel(), null);
  assert.deepEqual(lineup(cid).xi.map(s => s.p.id), xi(cid).xi.map(s => s.p.id));
});
