// Commercial income: kit deals, merchandise that moves with the club, and a commercial manager.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { CMX, END } from '../js/core/data.js';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import {
  MER,
  chooseKit,
  comm,
  cmGain,
  kitOffers,
  kitV,
  kitW,
  merchParts,
  mf,
  signKit,
  wkIncome
} from '../js/core/finance.js';
import { comB, me, squad, staffW } from '../js/core/model.js';
import { migrate } from '../js/core/save.js';
import { hire } from '../js/core/staff.js';

const step = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  S.conf = 100;
  return advance();
};
let cid;
beforeEach(() => {
  genWorld(12);
  cid = S.cl.filter(c => c.d === 1).sort((a, b) => a.rep - b.rep)[10].id;
  startCareer(cid, 'Test');
});

test('every club has a kit deal; yours are three offers, signed by the board if you wait', () => {
  for (const c of S.cl) if (c.id !== cid) assert.equal(c.kd.k, 'f', c.nm);
  assert.equal(me().kd, undefined);
  assert.deepEqual(
    S.ko.map(o => o.k),
    ['f', 'r', 's']
  );
  assert.ok(S.ko.every(o => o.w > 0 && o.nm));
  assert.equal(new Set(S.ko.map(o => o.nm)).size, 3, 'three different suppliers');
  // The shirt sales share is worth about a tenth more than the fixed fee at normal sales, at any
  // club (no rounding that doubles it at a small one).
  for (const c of S.cl) {
    const [f, r, s] = kitOffers(c, 0.5);
    assert.ok((r.w + r.s) / f.w > 1 && (r.w + r.s) / f.w < 1.25, `${c.nm}: ${f.w} against ${r.w}+${r.s}`);
    assert.ok(s.w >= f.w && s.w / f.w < 1.15);
  }
  while (S.wk < 4) step();
  assert.equal(S.ko, null);
  assert.equal(me().kd.k, 'f', 'the board take the fixed fee');
  assert.ok(S.msg.some(m => /kit deal signed/.test(m.t)));
});

test('choosing a kit deal signs it; the shirt sales share pays more when the club does well', () => {
  assert.equal(chooseKit(1), true);
  assert.equal(S.ko, null);
  const k = me().kd;
  assert.equal(k.k, 'r');
  assert.equal(k.y, S.yr + 1, 'two seasons');
  const w0 = kitW(me());
  assert.equal(w0, k.w + Math.round(k.s * mf(me())));
  for (const p of squad(cid)) p.pr += 3; // better-known players sell more shirts
  assert.ok(kitW(me()) > w0);
  assert.equal(chooseKit(0), false, 'nothing left to choose');
});

test('at normal merchandise sales, commercial income and the kit deal add up to what the club earned before', () => {
  const c = S.cl.find(x => x.id !== cid && x.d === 1);
  // The mid-table kit deal (q 0.5) is exactly the share taken out of commercial income.
  assert.ok(Math.abs(kitV(c, 0.5) - comB(c) * MER.kit) <= 25);
  const at1 = comB(c) * (1 - MER.kit - MER.sh + MER.sh);
  assert.ok(Math.abs(at1 + kitV(c, 0.5) - comB(c)) <= 30);
  // The board budget on normal merchandise sales, as on ordinary crowds.
  const w = wkIncome(c, 10000, 10);
  for (const p of squad(c.id)) p.pr += 4;
  assert.equal(wkIncome(c, 10000, 10), w);
  assert.ok(comm(c) > Math.round(at1), 'but the money itself moves');
});

test('the star and league parts average out across a division', () => {
  for (let i = 0; i < 12; i++) step();
  for (const d of [0, 1, 2]) {
    const cs = S.cl.filter(c => c.d === d),
      parts = cs.map(merchParts),
      avg = k => parts.reduce((t, x) => t + x[k], 0) / cs.length;
    assert.ok(Math.abs(avg(0)) < 1e-9, `stars average 0 in division ${d}`);
    assert.ok(Math.abs(avg(1)) < 1e-9, `league place averages 0 in division ${d}`);
    assert.ok(avg(2) >= 0 && avg(2) <= MER.cup * MER.cupN);
    for (const c of cs) assert.ok(mf(c) >= MER.lo && mf(c) <= MER.hi);
  }
  // The top of the table sells more than the bottom, other things equal.
  const t = S.cl.filter(c => c.d === 1).sort((a, b) => b.t[6] - a.t[6]);
  assert.ok(merchParts(t[0])[1] > 0 && merchParts(t.at(-1))[1] < 0);
});

test('a commercial manager lifts your commercial income by CMX at quality 20, pro rata', () => {
  assert.equal(S.st.cm, null, 'vacant at the start');
  assert.ok(S.sm.cm.length, 'candidates');
  const c0 = comm(me()),
    s = S.sm.cm.find(x => x.q <= 11 + 0.5 * me().rep) || S.sm.cm.at(-1);
  me().wb = 1e9;
  assert.equal(hire('cm', s.id, 2), '');
  assert.equal(S.st.cm.q, s.q);
  const c1 = comm(me());
  assert.ok(Math.abs(c1 - c0 * (1 + (CMX * s.q) / 20)) <= 1, `${c0} -> ${c1}`);
  assert.ok(Math.abs(cmGain(s.q) - (c1 - c0)) <= 1);
  assert.ok(staffW() >= s.w, 'his wage is in the staff bill');
  // AI clubs have none.
  const o = S.cl.find(x => x.id !== cid);
  assert.equal(comm(o), Math.round(comB(o) * (1 - MER.kit - MER.sh + MER.sh * mf(o))));
});

test('kit deals run out, or end with a change of division, and are replaced in the summer', () => {
  chooseKit(2); // one season
  const rel = S.cl.find(c => c.d === 0 && c.id !== cid);
  signKit(rel, { ...kitOffers(rel, 0.5)[0], n: 3 });
  while (S.wk < END) step();
  rel.d = 1; // as if relegated
  step();
  assert.ok(S.ko, 'your one-season deal has run out: new offers');
  assert.equal(me().kd, undefined);
  assert.equal(rel.kd.d, rel.d, 'a new deal in the new division');
  for (const c of S.cl) if (c.id !== cid) assert.ok(c.kd && c.kd.d === c.d, c.nm);
  assert.ok(S.msg.some(m => /kit supplier offers/i.test(m.b)), 'the welcome says so');
});

test('an older save: every club gets a kit deal, yours signed for the season, and the commercial manager post', () => {
  while (S.wk < 6) step();
  for (const c of S.cl) delete c.kd;
  S.ko = null;
  delete S.st.cm;
  delete S.sm.cm;
  migrate();
  for (const c of S.cl) assert.ok(c.kd, c.nm);
  assert.equal(me().kd.y, S.yr, 'to the end of this season');
  assert.equal(S.ko, null);
  assert.equal(S.st.cm, null);
  assert.ok(S.sm.cm.length);
  assert.ok(S.msg.some(m => m.t === 'New: kit deals, merchandise and a commercial manager'));
  const n = S.msg.length;
  migrate();
  assert.equal(S.msg.length, n, 'once');
});
