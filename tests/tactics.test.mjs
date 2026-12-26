// Tactics: formations, mentality and how AI clubs choose them.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { FM, FS, HOMEADV, MT, STY } from '../js/core/data.js';
import { genWorld } from '../js/core/world.js';
import { startCareer, advance } from '../js/core/season.js';
import { expGoals } from '../js/core/match.js';
import { me, squad } from '../js/core/model.js';
import { AIT, chooseMt, endWeek, mtOf, planWeek, setTactics, styOf, weekXI } from '../js/core/tactics.js';
import { lineup, pickForMe, setFm, xi } from '../js/core/team.js';

let cid;
beforeEach(() => {
  genWorld(11);
  cid = S.cl.filter(c => c.d === 1).sort((a, b) => a.rep - b.rep)[0].id;
  startCareer(cid, 'Test');
});
const clearBids = () => { for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'Rejected in test.'; };

// Exact expected points for the home side from two Poisson scoring rates.
const fact = [1];
for (let i = 1; i < 16; i++) fact[i] = fact[i - 1] * i;
const P = (l, k) => Math.exp(-l) * l ** k / fact[k];
function pts([lh, la]) {
  let w = 0, d = 0;
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
    const p = P(lh, i) * P(la, j);
    if (i > j) w += p; else if (i === j) d += p;
  }
  return 3 * w + d;
}
const best = (df, opp, fm = '4-4-2') => {
  const v = Object.keys(MT).map(m => [m, pts(expGoals(df, fm, '4-4-2', m, opp))]);
  return v.sort((a, b) => b[1] - a[1])[0][0];
};

test('no mentality is best at every strength gap, whatever the opponent plays', () => {
  for (const opp of Object.keys(MT)) {
    assert.equal(best(-2, opp), 'D', `a clear underdog should defend (opponent ${opp})`);
    assert.equal(best(2, opp), 'A', `a clear favourite should attack (opponent ${opp})`);
  }
});

test('no formation is better than 4-4-2 at every strength gap', () => {
  for (const fm of Object.keys(FM)) {
    if (fm === '4-4-2') continue;
    const d = [-3, -2, -1, 0, 1, 2, 3].map(g => pts(expGoals(g, fm, '4-4-2', 'N', 'N')) - pts(expGoals(g, '4-4-2', '4-4-2', 'N', 'N')));
    assert.ok(d.some(x => x < 0), `${fm} should cost something somewhere`);
  }
});

test('mentality scales both sides\' scoring and combines with formation', () => {
  const [h, a] = expGoals(0, '4-4-2', '4-4-2', 'N', 'N');
  const [hd, ad] = expGoals(0, '4-4-2', '4-4-2', 'D', 'N');
  const [ha, aa] = expGoals(0, '4-4-2', '4-4-2', 'A', 'N');
  assert.ok(hd < h && ad < a, 'defending: fewer goals at both ends');
  assert.ok(ha > h && aa > a, 'attacking: more goals at both ends');
  const [h2] = expGoals(0, '4-3-3', '4-4-2', 'A', 'N');
  assert.ok(Math.abs(h2 - h * FM['4-3-3'].a * MT.A.a) < 1e-12);
  assert.ok(expGoals(20, '4-2-4', '4-2-4', 'A', 'A')[0] <= 4.5, 'scoring rate is capped');
  assert.ok(Math.abs(HOMEADV - 0.72) < 0.01, 'home advantage is worth about 0.7 of rating');
});

test('AI clubs defend when clearly weaker, attack when clearly stronger', () => {
  for (let rd = 0; rd < 38; rd++)
    for (const c of S.cl) {
      // His manager's style (STY) moves the gap he judges by.
      const m = STY[styOf(c.id)].m;
      assert.equal(chooseMt(c.id, -AIT.t - AIT.j / 2 - 0.01 - m, rd), 'D');
      assert.equal(chooseMt(c.id, AIT.t + AIT.j / 2 + 0.01 - m, rd), 'A');
      assert.equal(chooseMt(c.id, -m, rd), 'N');
    }
});

test('each AI club gets a mentality from its gap to this round\'s opponent', () => {
  while (S.wk < 3) { clearBids(); advance(); }
  planWeek();
  setTactics(0);
  const str = id => (id === S.hc ? lineup(id).str : weekXI(id, S.cl[id].fm).str);
  let defend = 0, attack = 0;
  for (const d of [0, 1])
    for (const [h, a] of S.fx[d][0]) {
      const g = str(h) - str(a) + HOMEADV;
      if (h !== S.hc) assert.equal(S.cl[h].mt, chooseMt(h, g, 0));
      if (a !== S.hc) assert.equal(S.cl[a].mt, chooseMt(a, -g, 0));
      for (const id of [h, a]) if (id !== S.hc) { defend += S.cl[id].mt === 'D'; attack += S.cl[id].mt === 'A'; }
    }
  assert.ok(defend > 0 && attack > 0, `some clubs defend (${defend}) and some attack (${attack})`);
  endWeek();
});

test('the week\'s cached elevens match fresh ones, and the cache ends with the week', () => {
  planWeek();
  for (const c of S.cl)
    if (c.id !== S.hc)
      for (const fm in FM) assert.equal(weekXI(c.id, fm).str, xi(c.id, fm).str, `${c.nm} ${fm}`);
  assert.equal(weekXI(cid, '4-4-2'), null, 'your club is never cached');
  endWeek();
  assert.equal(weekXI(S.cl.find(c => c.id !== cid).id, '4-4-2'), null);
  clearBids();
  advance();
  assert.equal(weekXI(S.cl.find(c => c.id !== cid).id, '4-4-2'), null, 'advance clears it');
});

test('your mentality is used and named in the match report', () => {
  me().mt = 'D';
  while (S.wk < 4) { clearBids(); assert.equal(advance().ok, true); }
  assert.equal(mtOf(me()), 'D', 'it stays until you change it');
  const r = S.msg.find(m => /You played/.test(m.b));
  assert.match(r.b, /You played \S+ \(defensive\); they played \S+ \((defensive|normal|attacking)\)\./);
});

test('a club with no mentality saved plays Normal', () => {
  delete me().mt;
  for (const c of S.cl) delete c.mt;
  assert.equal(mtOf(me()), 'N');
  while (S.wk < 5) { clearBids(); assert.equal(advance().ok, true); }
});

test('your picked team moves into every new shape and stays eleven', () => {
  pickForMe();
  const ids = new Set(S.sel.xi);
  for (const fm of ['3-5-2', '5-3-2', '4-2-4', '4-4-2']) {
    setFm(fm);
    assert.deepEqual(new Set(S.sel.xi), ids, fm);
    assert.equal(lineup(cid).xi.length, 11);
    assert.equal(FS[fm].filter(s => s.pos === 'G').length, 1);
  }
  assert.ok(squad(cid).length >= 13);
});
