// Cups: draws, extra time and penalties, replays, money, midweek injuries, and the relegation
// changes that came with them (contract clauses and the board's fresh start).
import test, { beforeEach } from 'node:test';
import { END, EU, LW } from '../js/core/data.js';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { CUP, KEYS, cupWeek, lowest, midweek, tieWeek } from '../js/core/cup.js';
import { play } from '../js/core/match.js';
import { INJ } from '../js/core/injury.js';
import { planWeek, endWeek, weekXI } from '../js/core/tactics.js';
import { club, fmOf, me, squad } from '../js/core/model.js';
import { migrate } from '../js/core/save.js';
import { out } from '../js/core/jobs.js';
import { cupTied, pool, setCT } from '../js/core/team.js';
import { setC } from '../js/core/model.js';
import { r50 } from '../js/core/rng.js';
import { DAY } from '../js/core/data.js';
import { wkDate } from '../js/core/util.js';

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
  genWorld(5);
  cid = S.cl.filter(c => c.d === 1).sort((a, b) => a.rep - b.rep)[0].id;
  startCareer(cid, 'Test');
});

test('the first round is every club outside the Premier Division, and you get a message', () => {
  assert.equal(S.cl.length, 60);
  const below = S.cl.filter(c => c.d > 0).map(c => c.id);
  for (const k of KEYS) {
    const ids = S.cup[k].rd[0].flatMap(t => [t.h, t.a]);
    assert.equal(ids.length, 40);
    assert.deepEqual(
      [...ids].sort((a, b) => a - b),
      [...below].sort((a, b) => a - b)
    );
    assert.equal(S.cup[k].wt.length, 20, 'the Premier clubs wait');
    assert.ok(S.cup[k].wt.every(id => club(id).d === 0));
  }
  assert.ok(S.msg.some(m => m.t === 'The cups'));
  assert.equal(midweek(6), wkDate(S.yr, 6) - 3 * DAY, 'ties are on the Wednesday before the Saturday');
  assert.equal(new Date(midweek(6)).getUTCDay(), 3);
});

test('lowest picks the lowest division first, then the lowest reputation', () => {
  const ids = S.cl.map(c => c.id),
    low = lowest(ids, 25);
  assert.equal(low.length, 25);
  assert.ok(
    S.cl.filter(c => c.d === 2).every(c => low.includes(c.id)),
    'all of Division Two first'
  );
  const d1 = low.filter(id => club(id).d === 1).map(id => club(id).rep);
  assert.equal(d1.length, 5);
  assert.ok(
    Math.max(...d1) <= Math.min(...S.cl.filter(c => c.d === 1 && !low.includes(c.id)).map(c => c.rep))
  );
});

test('the two cups never need the same midweek', () => {
  const l = new Set(CUP.l.w7),
    c = CUP.c.w7.flatMap((w, i) => (i < 6 ? [w, w + 1] : [w])); // the Cup's replays are the week after
  assert.ok(c.every(w => !l.has(w)));
  // The Cup final comes after the last league round (LW), before the season ends (END), and both
  // cups stay clear of the European weeks (which the Cup Winners' Cup shares).
  assert.ok(CUP.l.w7.every(w => w >= 3 && w <= LW) && c.slice(0, -1).every(w => w <= LW));
  assert.ok(CUP.c.w7.at(-1) > LW && CUP.c.w7.at(-1) < END);
  assert.ok([...l, ...c].every(w => !EU.wk.includes(w)));
});

test('a season of cups: every round drawn fairly and every tie settled', () => {
  toWeek(END);
  for (const k of KEYS) {
    const rd = S.cup[k].rd;
    assert.deepEqual(
      rd.map(r => r.length),
      [20, 8, 16, 8, 4, 2, 1],
      `${CUP[k].n} rounds`
    );
    const r2 = rd[1].flatMap(t => [t.h, t.a]),
      r32 = rd[2].flatMap(t => [t.h, t.a]),
      pool = [...rd[0].map(t => t.w), ...S.cl.filter(c => c.d === 0).map(c => c.id)];
    assert.deepEqual(
      [...r2].sort((a, b) => a - b),
      [...lowest(pool, 16)].sort((a, b) => a - b),
      'the 16 lowest play'
    );
    assert.equal(new Set(r32).size, 32, 'nobody drawn twice');
    assert.ok(
      rd[1].every(t => r32.includes(t.w)),
      'second round winners go through'
    );
    assert.ok(
      S.cl.filter(c => c.d === 0).every(c => r2.includes(c.id) || r32.includes(c.id)),
      'every Premier club joins'
    );
    assert.equal(r32.filter(id => rd[1].some(t => t.h === id || t.a === id)).length, 8, 'only the winners');
    rd.forEach((ties, i) => {
      for (const t of ties) {
        assert.ok(t.w === t.h || t.w === t.a, `${CUP[k].n} round ${i} has a winner`);
        const last = t.r.at(-1);
        assert.ok(last.hg !== last.ag || last.pen, 'decided on the day or on penalties');
        if (last.pen) assert.notEqual(last.pen[0], last.pen[1]);
        if (!CUP[k].rp || i === 6) assert.equal(t.r.length, 1, 'no replays');
        if (CUP[k].rp && i < 6) {
          assert.ok(t.r.length <= 2);
          if (t.r.length === 2) {
            assert.equal(t.r[0].hg, t.r[0].ag, 'a replay follows a draw');
            assert.equal(t.r[1].h, t.a, 'at the other ground');
            assert.equal(t.r[1].wk, t.r[0].wk + 1, 'the next week');
          }
        }
        assert.equal(t.r[0].wk, CUP[k].w7[i], 'played in its week');
      }
      if (i >= 1 && i < 6)
        assert.deepEqual(
          rd[i + 1].flatMap(t => [t.h, t.a]).filter(id => !ties.some(t => t.h === id || t.a === id)).length,
          i === 1 ? 24 : 0
        );
    });
    assert.ok(S.msg.some(m => m.t.startsWith(`${CUP[k].n} final`) || m.t.includes(`${CUP[k].n} final`)));
  }
  // The two cups never ask a club to play twice in a week.
  const weeks = k => S.cup[k].rd.flat().flatMap(t => t.r.map(r => r.wk));
  assert.equal(weeks('l').filter(w => weeks('c').includes(w)).length, 0);
  assert.ok(S.msg.find(m => m.t === 'Season review').b.includes('League Cup winners:'));
});

test('a cup tie leaves the table alone, splits the gate 45-45 and counts apart', () => {
  const [h, a] = [S.cl[30].id, S.cl[31].id],
    t0 = S.cl.map(c => c.t.join()),
    sa = S.pl.map(p => p.sa),
    b0 = [club(h).bal, club(a).bal];
  let res;
  for (let i = 0; i < 60; i++) {
    res = play(h, a, 0, 0, { et: true, f: 1 });
    if (res.pen) break;
  }
  assert.deepEqual(
    S.cl.map(c => c.t.join()),
    t0,
    'no table change'
  );
  assert.deepEqual(
    S.pl.map(p => p.sa),
    sa,
    'no league appearances'
  );
  assert.ok(
    squad(h).some(p => p.ca > 0),
    'cup appearances counted'
  );
  assert.ok(res.gate > 0);
  assert.ok(club(h).bal > b0[0] && club(a).bal > b0[1], 'both clubs get a share');
  assert.equal(club(h).bal - b0[0], club(a).bal - b0[1], 'the same share');
  assert.ok(res.pen, 'sixty ties go to penalties at least once');
  assert.notEqual(res.pen[0], res.pen[1]);
  assert.ok(res.et);
});

test('cup money is booked, and prize money matches the rounds you won', () => {
  toWeek(END);
  let pz = 0;
  for (const k of KEYS)
    S.cup[k].rd.forEach((ties, i) => ties.forEach(t => t.w === cid && (pz += CUP[k].pz7[i])));
  assert.equal(S.f.cp, pz);
  assert.ok(S.f.cg > 0, 'at least one tie played');
});

test('a player hurt in a midweek tie misses the league match that Saturday', () => {
  const was = INJ.base;
  INJ.base = 0.4;
  try {
    let found = 0;
    for (let guard = 0; guard < 41 && !found; guard++) {
      const sa = new Map(squad(cid).map(p => [p.id, p.sa])),
        mid = S.mid;
      assert.equal(step().ok, true);
      const m = S.msg.find(x => x.id > mid && /Cup/.test(x.t) && x.b.includes('Injured:'));
      if (!m) continue;
      const names = m.b
        .match(/Injured: (.*)/)[1]
        .split(', ')
        .map(s => s.split(' ')[0]);
      for (const p of squad(cid))
        if (names.includes(p.l) && p.iw && sa.has(p.id)) {
          assert.equal(p.sa, sa.get(p.id), `${p.l} did not play on Saturday`);
          found++;
        }
    }
    assert.ok(found, 'an injury in the cup was seen');
  } finally {
    INJ.base = was;
  }
});

test("AI clubs' elevens are rebuilt after the cup, so injured players sit out", () => {
  toWeek(CUP.l.w7[0] - 1);
  S.wk++; // stand in for advance(): the cup week
  const was = INJ.base;
  INJ.base = 0.5;
  planWeek();
  try {
    assert.equal(cupWeek(), true);
  } finally {
    INJ.base = was;
  }
  endWeek();
  planWeek();
  const hurt = S.pl.filter(p => p.iw && p.c >= 0 && p.c !== S.hc);
  assert.ok(hurt.length, 'someone was hurt');
  for (const p of hurt) {
    const X = weekXI(p.c, fmOf(club(p.c)));
    assert.ok(!X.xi.some(s => s.p === p), `${p.l} is not picked`);
  }
  endWeek();
});

test('relegation clauses cut every staying contract by 25%', () => {
  toWeek(END);
  const before = new Map(S.pl.map(p => [p.id, [p.c, p.w, p.ce, p.pre]]));
  const d0 = new Map(S.cl.map(c => [c.id, c.d]));
  assert.equal(step().rollover, true);
  const down = S.cl.filter(c => d0.get(c.id) === 0 && c.d === 1);
  assert.equal(down.length, 3);
  let n = 0;
  for (const c of down)
    for (const p of squad(c.id)) {
      const [c0, w0, ce0, pre] = before.get(p.id) || [];
      if (c0 !== c.id || pre != null || ce0 <= S.yr) continue; // stayed, contract still running
      assert.equal(p.w, r50(w0 * 0.75), `${p.l}`);
      n++;
    }
  assert.ok(n > 30);
});

test('a relegated manager the board keep starts on 30 or more; a disaster still means the sack', () => {
  const run = conf => {
    genWorld(5);
    const pc = S.cl.filter(c => c.d === 0).sort((a, b) => a.rep - b.rep)[0].id;
    startCareer(pc, 'Test');
    toWeek(END);
    for (const c of S.cl) if (c.d === 0) c.t[6] = c.id === pc ? 0 : 60;
    S.conf = conf;
    clearBids();
    assert.equal(advance().rollover, true);
    return me();
  };
  const c = run(50);
  assert.equal(c.d, 1, 'relegated');
  assert.ok(!S.over);
  assert.ok(S.conf >= 30);
  assert.ok(S.msg.find(m => m.t.startsWith('Welcome to the')).b.includes('Relegation clauses'));
  run(5);
  assert.ok(out(), 'too little confidence left: sacked, out of work');
});

test('an older save has no cups this season, is told, and gets them next summer', () => {
  delete S.cup;
  delete S.eu; // an older save has no European cups either
  delete S.cw;
  for (const p of S.pl) delete p.ca;
  migrate();
  assert.equal(S.cup, null);
  assert.ok(S.msg.some(m => m.t === 'New: cup competitions'));
  toWeek(END);
  assert.equal(S.f.cg, 0);
  assert.ok(S.pl.every(p => !p.ca));
  clearBids();
  assert.equal(advance().rollover, true);
  assert.equal(S.cup.yr, S.yr);
  assert.equal(tieWeek('l', 0, S.cup.l.rd[0][0]), CUP.l.w7[0]);
});

test('cup-tied: a player who has played in a cup for one club sits out its ties for another', () => {
  // Play to the first League Cup round and record who played.
  while (!S.pl.some(p => p.cu)) step();
  const played = S.pl.filter(p => p.cu && p.cu.l != null);
  assert.ok(played.length >= 22, 'both sides of every first-round tie');
  assert.ok(
    // At his club, unless he was sold in the same week, after the tie.
    played.every(p => p.cu.l === p.c || (p.h || []).at(-1)?.to === club(p.c).nm),
    'recorded at his club'
  );
  assert.ok(
    played.every(p => p.cu.c == null),
    'the other cup is separate'
  );
  // Move one to another club: he is cup-tied there for the League Cup only.
  const p = played.find(x => !x.lo),
    was = p.c,
    to = S.cl.find(c => c.id !== was && c.id !== S.hc).id;
  setC(p, to);
  assert.equal(cupTied(p, 'l'), true);
  assert.equal(cupTied(p, 'c'), false);
  setCT('l');
  assert.ok(!pool(to).includes(p));
  setCT(null);
  assert.ok(pool(to).includes(p) || p.iw || p.sb);
  setC(p, was);
  assert.equal(cupTied(p, 'l'), false, 'back at his own club');
});

test('Match day calls a Cup replay a replay and carries the drawn match', async () => {
  const { takeOver } = await import('../js/core/jobs.js');
  const { upNext } = await import('../js/core/season.js');
  const waiting = () =>
    S.cup.c.rd.flat().find(t => t.w == null && t.r && t.r.length === 1 && t.r[0].hg === t.r[0].ag);
  while (!waiting() && S.wk < LW) step();
  const t = waiting();
  assert.ok(t, 'a drawn Cup tie this season');
  takeOver(S.cl.some(c => c.id === t.h) ? t.h : t.a);
  const u = upNext();
  assert.equal(u.k, 'c');
  assert.match(u.lab, /replay$/);
  assert.equal(u.rp, t.r[0]);
  assert.equal(u.h, t.r[0].h === t.h ? t.a : t.h, 'at the other ground');
});
