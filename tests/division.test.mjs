// Three divisions: the new world, promotion and relegation at each level, money by division, and
// older two-division saves that gain Division Two at their next summer.
import test from 'node:test';
import { END } from '../js/core/data.js';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { DIV } from '../js/core/data.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { standings } from '../js/core/match.js';
import { bill, club, divs, runC } from '../js/core/model.js';
import { afford, estCrowd } from '../js/core/finance.js';
import { KEYS } from '../js/core/cup.js';
import { migrate } from '../js/core/save.js';

const clearBids = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
};
const step = () => {
  clearBids();
  S.conf = 100; // keep the passive manager in a job
  return advance();
};
const toWeek = w => {
  while (S.wk < w) assert.equal(step().ok, true);
};
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const inDiv = d => S.cl.filter(c => c.d === d);

test('a new world has three divisions of 20, each a step down in money and quality', () => {
  genWorld(7);
  assert.deepEqual(divs(), [0, 1, 2]);
  assert.equal(DIV[2], 'Division Two');
  for (const d of [0, 1, 2]) assert.equal(inDiv(d).length, 20);
  assert.equal(new Set(S.cl.map(c => c.nm)).size, 60, 'every club name is different');
  assert.equal(S.fx.length, 3);
  for (const k of ['rep', 'cap', 'bal']) {
    const m = [0, 1, 2].map(d => mean(inDiv(d).map(c => c[k])));
    assert.ok(m[0] > m[1] && m[1] > m[2], `${k} falls by division: ${m.map(x => x.toFixed(1))}`);
  }
  assert.ok(S.cl.every(c => c.rep >= 1));
  // Division Two clubs can pay their wages at ordinary crowds, as Division One clubs can.
  for (const d of [1, 2]) {
    const r = mean(inDiv(d).map(c => bill(c.id) / afford(c, estCrowd(c), c.tp)));
    assert.ok(r > 0.75 && r < 1, `division ${d}: wage bill ${r.toFixed(2)} of what it can afford`);
  }
  assert.ok(mean(inDiv(2).map(runC)) < mean(inDiv(1).map(runC)));
});

test('three up and three down between each pair of divisions', () => {
  genWorld(8);
  startCareer(inDiv(2).sort((a, b) => a.rep - b.rep)[0].id, 'Test');
  toWeek(END);
  const T = divs().map(d => standings(d).map(c => c.id)),
    W = [null, S.po.d[1].w, S.po.d[2].w];
  for (const d of [1, 2]) assert.ok(T[d].slice(2, 6).includes(W[d]), `the play-off winner of ${d} finished 3rd-6th`);
  assert.equal(step().rollover, true);
  for (const d of [0, 1, 2]) assert.equal(inDiv(d).length, 20, `division ${d} keeps 20 clubs`);
  for (const d of [0, 1]) {
    assert.deepEqual(T[d].slice(17).map(id => club(id).d), [d + 1, d + 1, d + 1], `bottom three of ${d} go down`);
  }
  for (const d of [0, 1, 2])
    assert.ok(
      T[d].slice(d > 0 ? 2 : 0, d < 2 ? 17 : 20).every(id => id === W[d] || club(id).d === d),
      `the rest of ${d} stay`
    );
  for (const d of [1, 2]) {
    assert.deepEqual(
      [...T[d].slice(0, 2), W[d]].map(id => club(id).d),
      [d - 1, d - 1, d - 1],
      `top two and the play-off winner of ${d} go up`
    );
  }
  assert.ok(S.cl.every(c => !c.pc || c.d === 1), 'parachute payments only in Division One');
  assert.equal(S.cup.n, 7);
  for (const k of KEYS) assert.equal(S.cup[k].rd[0].length, 20);
});

// An older save: two divisions of 20 and a six-round cup begun before Division Two.
function oldSave(seed) {
  genWorld(seed);
  const gone = new Set(inDiv(2).map(c => c.id));
  S.cl = S.cl.filter(c => !gone.has(c.id));
  S.pl = S.pl.filter(p => !gone.has(p.c));
  S.fx = S.fx.slice(0, 2);
  S.res = S.res.slice(0, 2);
  // The old first round: the 16 lowest-ranked Division One clubs.
  const low = inDiv(1)
    .sort((a, b) => a.rep - b.rep)
    .slice(0, 16)
    .map(c => c.id);
  S.cup = { yr: S.yr };
  for (const k of KEYS) S.cup[k] = { rd: [[0, 2, 4, 6, 8, 10, 12, 14].map(i => ({ h: low[i], a: low[i + 1] }))] };
  delete S.d2n;
  const cid = inDiv(1).sort((a, b) => a.rep - b.rep)[0].id;
  startCareer(cid, 'Test');
  return cid;
}

test('an older save is told, finishes its six-round cups, and forms Division Two at the summer', () => {
  const cid = oldSave(9);
  migrate();
  assert.ok(S.msg.some(m => m.t === 'New: Division Two'));
  const n = S.msg.length;
  migrate();
  assert.equal(S.msg.length, n, 'told once');
  toWeek(END);
  for (const k of KEYS) {
    assert.deepEqual(
      S.cup[k].rd.map(r => r.length),
      [8, 16, 8, 4, 2, 1]
    );
    assert.ok(S.cup[k].rd.every(r => r.every(t => t.w != null)), 'every tie settled');
  }
  const T1 = standings(1).map(c => c.id),
    wages = new Map(S.pl.map(p => [p.id, [p.c, p.w, p.ce]]));
  assert.equal(step().rollover, true);
  assert.equal(S.cl.length, 60);
  for (const d of [0, 1, 2]) assert.equal(inDiv(d).length, 20);
  assert.equal(S.fx.length, 3);
  const fresh = S.cl.filter(c => c.id >= 40);
  assert.equal(fresh.filter(c => c.d === 1).length, 3, 'three new clubs elected');
  const elected = fresh.filter(c => c.d === 1),
    rest = fresh.filter(c => c.d === 2);
  assert.ok(Math.min(...elected.map(c => c.rep)) >= Math.max(...rest.map(c => c.rep)) - 1.2 - 1e-9, 'the strongest');
  assert.ok(T1.slice(17).every(id => club(id).d === 2), 'the bottom three of Division One go down');
  // The relegation clause applies to them as to any relegated club.
  const down = new Set(T1.slice(17));
  for (const p of S.pl) {
    const was = wages.get(p.id);
    if (!was || !down.has(was[0]) || p.c !== was[0] || p.ce !== was[2]) continue;
    assert.ok(p.w <= was[1] * 0.75 + 50, `${p.l}: ${was[1]} to ${p.w}`);
  }
  assert.ok(S.msg.some(m => m.t === `${DIV[2]} is formed` && m.b.includes('elected')));
  assert.equal(S.cup.n, 7);
  for (const k of KEYS) assert.equal(S.cup[k].rd[0].length, 20);
  assert.ok(S.pl.filter(p => p.c >= 40).length >= 20 * 20, 'the new clubs have squads');
  // And the next season runs as any other.
  toWeek(END);
  assert.equal(S.res[2].flat().length, 380);
  assert.equal(step().rollover, true);
  for (const d of [0, 1, 2]) assert.equal(inDiv(d).length, 20);
  assert.ok(club(cid));
});
