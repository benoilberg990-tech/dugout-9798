// Injuries: risk, length, recovery, selection, substitutions and the physio's messages.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { S, setS } from '../js/core/state.js';
import { A, FS } from '../js/core/data.js';
import { genWorld } from '../js/core/world.js';
import { startCareer, advance } from '../js/core/season.js';
import { strNow } from '../js/core/match.js';
import { bidsForMe } from '../js/core/market.js';
import { byId, me, squad, value } from '../js/core/model.js';
import { INJ, backOn, heal, injure, length, risk, summer } from '../js/core/injury.js';
import { bench, effAt, fixSel, lineup, pickForMe, pool, swap, xi } from '../js/core/team.js';
import { save, loadSave } from '../js/core/save.js';
import { fmtD, wkDate } from '../js/core/util.js';

const BASE = INJ.base;
let cid;
beforeEach(() => {
  INJ.base = BASE;
  genWorld(13);
  cid = S.cl.filter(c => c.d === 1).sort((a, b) => a.rep - b.rep)[0].id;
  startCareer(cid, 'Test');
});
const clearBids = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'Rejected in test.';
};
const withAttrs = (inj, sta) => ({ a: Object.assign(Array(21).fill(10), { [A.inj]: inj, [A.sta]: sta }) });

test('risk rises with injury proneness, falls with stamina, and never reaches zero', () => {
  assert.ok(risk(withAttrs(15, 10)) > risk(withAttrs(7, 10)));
  assert.ok(risk(withAttrs(7, 5)) > risk(withAttrs(7, 15)));
  assert.ok(risk(withAttrs(1, 20)) > 0);
  assert.equal(risk(withAttrs(7, 10)), INJ.base, 'an average player has the base risk');
});

test('most injuries are short and a few last months', () => {
  const n = 20000,
    w = Array.from({ length: n }, length),
    share = f => w.filter(f).length / n;
  assert.ok(w.every(x => x >= 1 && x <= 26));
  assert.ok(Math.abs(share(x => x <= 2) - 0.55) < 0.02);
  assert.ok(Math.abs(share(x => x >= 3 && x <= 5) - 0.3) < 0.02);
  assert.ok(Math.abs(share(x => x >= 12) - 0.03) < 0.01);
});

test('a three-week injury misses exactly three weeks, then the physio says he is fit', () => {
  const p = squad(cid)[0];
  S.st.ph.q = 10; // an average physio keeps to the forecast exactly
  injure(p, 3);
  assert.ok(p.in, 'the injury has a name');
  heal(); // the end of the week he was hurt
  for (let k = 1; k <= 3; k++) {
    assert.ok(p.iw, `still out in week ${k} after`);
    heal();
  }
  assert.equal(p.iw, undefined);
  assert.equal(p.in, undefined);
  assert.match(S.msg[0].b, /fit again/);
});

test('the physio report and the squad screen agree on the date he is back, and it is his first match', () => {
  INJ.base = 0.3;
  S.st.ph.q = 10; // an average physio keeps to the forecast exactly; better or worse ones are in staff.test
  let p = null,
    said = null;
  while (!p) {
    clearBids();
    const seen = new Set(S.msg);
    assert.equal(advance().ok, true);
    const r = S.msg.find(m => !seen.has(m) && m.t === 'Physio report' && m.act && m.act.k === 'pl');
    if (r && byId(r.act.pid).iw >= 2) {
      p = byId(r.act.pid);
      said = r.b.match(/back around (.+?)\.$/m)[1];
    }
  }
  assert.equal(backOn(p), said, 'the squad screen shows the date in the physio report');
  while (p.iw) {
    clearBids();
    assert.equal(advance().ok, true);
  }
  assert.equal(fmtD(wkDate(S.yr, S.wk + 1)), said, 'his first match back is on that date');
  assert.ok(pool(cid).includes(p), 'and he can be picked for it');
});

test('the summer break comes off every injury', () => {
  const [p, q] = squad(cid);
  injure(p, 20);
  injure(q, 4);
  summer(10);
  assert.equal(p.iw, 11);
  assert.equal(q.iw, undefined);
});

test('injured players are never picked, unless fewer than eleven are fit', () => {
  const sq = squad(cid),
    hurt = sq.slice(0, 4);
  hurt.forEach((p, i) => injure(p, 2 + i));
  for (const s of xi(cid).xi) assert.ok(!s.p.iw, `${s.p.l} is fit`);
  const all = sq.slice(0, sq.length - 9);
  all.forEach((p, i) => injure(p, 2 + i));
  const ps = pool(cid);
  assert.equal(ps.length, 11);
  assert.equal(ps.filter(p => p.iw).length, 2, 'two injured players have to play');
  assert.deepEqual(
    ps
      .filter(p => p.iw)
      .map(p => p.iw)
      .sort(),
    all
      .map(p => p.iw)
      .sort((a, b) => a - b)
      .slice(0, 2)
  );
});

test('if one of your eleven is injured, a substitute takes his place and you are told', () => {
  pickForMe();
  const p = squad(cid).find(x => x.id === S.sel.xi[5]),
    subs = S.sel.b.slice();
  injure(p, 3);
  fixSel();
  assert.ok(!S.sel.xi.includes(p.id));
  // A substitute gets the place unless a reserve is clearly better (by more than a point).
  const sl = FS[S.sel.fm][5],
    got = byId(S.sel.xi[5]),
    bestSub = Math.max(...subs.map(byId).filter(x => x && !x.iw).map(x => effAt(x, sl)));
  assert.ok(subs.includes(got.id) || !subs.length || effAt(got, sl) > bestSub + 1, 'a substitute got the place');
  assert.match(S.msg[0].b, new RegExp(`${p.l} is injured`));
  assert.ok(
    bench().every(x => !x.iw),
    'no injured substitutes'
  );
});

test('swaps refuse to put an injured player in the eleven or on the bench', () => {
  pickForMe();
  const res = squad(cid).find(p => !S.sel.xi.includes(p.id) && !S.sel.b.includes(p.id));
  injure(res, 2);
  const before = JSON.stringify([S.sel.xi, S.sel.b]);
  assert.equal(swap({ k: 'x', i: 3 }, { k: 'p', id: res.id }), false);
  assert.equal(swap({ k: 'b', i: 0 }, { k: 'p', id: res.id }), false);
  assert.equal(JSON.stringify([S.sel.xi, S.sel.b]), before);
});

test("a side's rating during a match follows the players on the pitch", () => {
  const X = lineup(cid),
    o = { X, now: X.xi.slice() };
  assert.equal(strNow(o), X.str);
  const s = o.now[4];
  o.now[4] = { ...s, eff: s.eff - 2.2 };
  assert.ok(Math.abs(strNow(o) - (X.str - 0.2)) < 1e-9, 'a weaker substitute costs his gap / 11');
  o.now[4] = { ...s, p: null, eff: 0 };
  assert.ok(Math.abs(strNow(o) - (X.str - s.eff / 11)) < 1e-9, 'ten men lose the whole slot');
});

test('when everyone gets hurt: three substitutes, ten men, and goals only by players on the pitch', () => {
  // Every fit starter is injured in every match: from week 3, after the first cup round.
  while (S.wk < 4) {
    clearBids();
    if (S.wk === 3) INJ.base = 100;
    assert.equal(advance().ok, true);
  }
  const r = S.my[0],
    mine = r.h === cid ? 0 : 1;
  assert.equal(r.inj.filter(x => x[3] === mine).length, 11);
  assert.equal(r.inj.filter(x => x[3] === mine && x[2]).length, 3, 'three substitutes at most');
  assert.match(S.msg.find(m => /You played/.test(m.b)).b, /no substitute, played with ten/);
  assert.ok(S.msg.some(m => m.t === 'Physio report'));
  assert.equal(squad(cid).filter(p => p.sa > 0).length, 14, 'eleven starters and three substitutes played');
});

test('goals come only from players on the pitch at the time', () => {
  // Two worlds' seasons, so the checks below always have enough substitute goals to look at: in one
  // season it is luck (2-12 over eight worlds), and a single world once fell below the minimum.
  let subGoals = 0,
    late = 0,
    lateOn = 0;
  for (const w of [13, 1]) {
    if (w !== 13) {
      genWorld(w);
      cid = S.cl.filter(c => c.d === 1).sort((a, b) => a.rep - b.rep)[0].id;
      startCareer(cid, 'Test');
    }
    INJ.base = 0.3; // two or three injuries per side per match, at all sorts of minutes
    while (S.wk < 41) {
      clearBids();
      assert.equal(advance().ok, true);
    }
    INJ.base = BASE;
    // Whether a late substitute happens to score is luck; that substitutes come on at all sorts of
    // minutes (so the checks below cover late ones) is not.
    lateOn += S.my.filter(Boolean).flatMap(g => g.inj.filter(x => x[5] != null && x[1] > 30)).length;
    for (const g of S.my.filter(Boolean)) {
      for (const k of [0, 1]) {
        const inj = g.inj.filter(x => x[3] === k),
          off = new Map(inj.map(x => [x[4], x[1]])),
          on = new Map(inj.filter(x => x[5] != null).map(x => [x[5], x[1]]));
        for (const [n, m, side, pid] of g.sc) {
          if (side !== k) continue;
          if (on.has(pid)) {
            subGoals++;
            if (on.get(pid) > 30) late++;
            assert.ok(m > on.get(pid), `${n} scored at ${m} after coming on at ${on.get(pid)}`);
          }
          if (off.has(pid))
            assert.ok(m <= off.get(pid), `${n} scored at ${m} after going off at ${off.get(pid)}`);
        }
      }
    }
  }
  // Enough substitute goals for the checks above to mean something (14 and 16 over these two
  // worlds, with and without the AI's half-time tempo change).
  assert.ok(
    subGoals >= 5 && lateOn >= 10,
    `the check saw ${subGoals} substitute goals (${late} by players on after 30 minutes) and ${lateOn} late substitutes`
  );
});

test("long injuries cut a player's value, and AI clubs do not bid for injured players", () => {
  const star = S.pl.slice().sort((a, b) => value(b) - value(a))[0],
    v = value(star);
  star.iw = 5;
  assert.equal(value(star), v, 'five weeks out: no change');
  star.iw = 6;
  assert.ok(Math.abs(value(star) / v - 0.8) < 0.03, `value ${value(star)} is about 80% of ${v}`);
  for (const c of S.cl) if (c.id !== cid) Object.assign(c, { tb: 1e8, bal: 1e8 });
  const [p, ctl] = squad(cid).sort((a, b) => b.r - a.r);
  injure(p, 8);
  p.ls = ctl.ls = true;
  for (let i = 0; i < 300; i++) {
    bidsForMe();
    clearBids();
  }
  const bids = id => S.msg.filter(m => m.act && m.act.k === 'bid' && m.act.pid === id).length;
  assert.ok(bids(ctl.id) > 0, 'a fit, listed team-mate does get bids');
  assert.equal(bids(p.id), 0, 'the injured one does not');
});

test('an old save without injuries loads, and an injury survives saving', () => {
  const fake = () => {
    const m = new Map();
    return {
      getItem: k => m.get(k) ?? null,
      setItem: (k, v) => m.set(k, String(v)),
      removeItem: k => m.delete(k)
    };
  };
  globalThis.localStorage = fake();
  for (const p of S.pl) {
    delete p.iw;
    delete p.in;
  }
  save();
  setS(loadSave());
  clearBids();
  assert.equal(advance().ok, true);
  const p = squad(S.hc)[0];
  injure(p, 5);
  save();
  setS(loadSave());
  const q = squad(S.hc).find(x => x.id === p.id);
  assert.equal(q.iw, 6);
  assert.equal(q.in, p.in);
  assert.ok(me());
  delete globalThis.localStorage;
});
