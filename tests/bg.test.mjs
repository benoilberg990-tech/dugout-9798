// Background leagues (Scotland): the clubs and their strength, a season of results and tables,
// the summer (up and down, renewed contracts, youngsters), what you know about their players,
// prices that always add up, no loans, scouting there and its travel, and older saves.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { S, setS } from '../js/core/state.js';
import { BG } from '../js/core/data.js';
import { genWorld } from '../js/core/world.js';
import { advance, rollover, startCareer } from '../js/core/season.js';
import {
  askOf,
  club,
  demand,
  isEu,
  me,
  priceWhy,
  scoutW,
  squad,
  tier,
  value,
  wkAbs
} from '../js/core/model.js';
import { attrT, kOf } from '../js/core/knowledge.js';
import { bgTable, bgDiv } from '../js/core/bg.js';
import { noLoan } from '../js/core/loan.js';
import { assign, sendTo, travel } from '../js/core/scout.js';
import { complete } from '../js/core/market.js';
import { xi } from '../js/core/team.js';
import { TFD, trRes } from '../js/ui/views/transfers.js';
import { vTable } from '../js/ui/views/league.js';
import { vPlayer } from '../js/ui/views/player.js';

let cid;
beforeEach(() => {
  genWorld(23);
  cid = S.cl.filter(c => c.d === 1)[6].id;
  startCareer(cid, 'Test', 'club');
});
const L = BG.lg.SCO;
const scots = d => S.bg.filter(c => c.lg === 'SCO' && (d == null || c.d === d));
const ofLg = lg => S.bg.filter(c => c.lg === lg);
const NS = ['SWE', 'NOR'];
const avg = a => a.reduce((t, x) => t + x, 0) / a.length;
const str = cs => avg(cs.map(c => xi(c.id).str));
const week = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  S.conf = 100;
  while (squad(cid).length < 15)
    complete(S.pl.filter(p => p.c < 0).sort((a, b) => b.r - a.r)[0], cid, 0, 1500, 1);
  return advance();
};

test('four Scottish divisions of ten, found by club(), strongest at the top', () => {
  assert.equal(scots().length, 40);
  for (let d = 0; d < 4; d++) assert.equal(scots(d).length, L.n);
  for (const c of scots()) {
    assert.equal(club(c.id), c);
    assert.ok(c.id >= BG.base);
    assert.equal(squad(c.id).length, 24);
    assert.match(bgDiv(c), /^Scottish /);
  }
  const big = scots(0).sort((a, b) => b.rep - a.rep),
    eng = d => str(S.cl.filter(c => c.d === d));
  // The top two are near the English Premier Division; the rest of their division about
  // Division One; each division below weaker than the one above.
  assert.ok(str(big.slice(0, 2)) > eng(1) + 1.5, 'the big two');
  assert.ok(Math.abs(str(big.slice(2)) - eng(1)) < 1.5, 'the rest of the top division');
  for (let d = 1; d < 4; d++)
    assert.ok(str(scots(d)) < str(scots(d - 1).filter(c => c.rep < 15)), `division ${d}`);
});

test('players are less known about: lower reputation, a few more gems, and little or no knowledge', () => {
  const ps = S.pl.filter(p => p.c >= BG.base && club(p.c).lg === 'SCO');
  assert.ok(avg(ps.map(p => p.r - p.pr)) > L.under - 0.05, 'under-rated');
  const gems = ps.filter(p => p.r - p.pr > L.under + 1).length;
  // 1.5 times England's 1 in 100 among about 400 players, most of them in the band gems come
  // from: a handful, never none and never dozens.
  assert.ok(gems >= 2 && gems <= 30, `gems ${gems}`);
  for (const p of ps) {
    assert.equal(kOf(p), L.kn[club(p.c).d]);
    if (club(p.c).d > 0) assert.equal(attrT(p, 0), '?');
  }
});

test('prices, wages and reasons always add up for every player', () => {
  for (const p of S.pl) {
    for (const x of [value(p), askOf(p), demand(p, me()), p.w]) assert.ok(Number.isFinite(x), `${p.id}`);
    priceWhy(p);
  }
  const p = S.pl.find(x => x.c >= BG.base && tier(club(x.c)) === 2);
  assert.ok(p.w > 0 && p.w < 5000);
});

test('no loans from Scottish clubs', () => {
  const p = S.pl.find(x => x.c >= BG.base);
  assert.match(noLoan(p), /don't loan players to English clubs/);
});

test('a scout in Scotland learns about two clubs a week and costs travel', () => {
  assert.equal(assign(0, 'b:SCO:2'), '');
  assert.deepEqual(S.sc[0].as, { k: 'b', lg: 'SCO', d: 2, i: 0 });
  assert.equal(travel(), L.travel);
  const bal = me().bal,
    sco = S.f.sco || 0;
  week();
  const seen = scots(2).filter(c => squad(c.id).some(p => kOf(p) > 0));
  assert.equal(seen.length, 2);
  assert.equal((S.f.sco || 0) - sco, L.travel + scoutW(), "travel, booked with the scouts' wages");
  assert.ok(me().bal < bal);
  assert.equal(assign(0, 'b:SCO:9'), 'No such division.');
});

test('the transfer search can show Scotland only, and the tables have a Scotland tab', () => {
  S.ui.tf = { ...TFD, af: [], n: 2000, wj: '0', lg: 'SCO', mx: '' }; // any price
  const h = trRes();
  const n = +h.match(/of (\d+)/)[1];
  assert.equal(n, S.pl.filter(p => p.c >= BG.base && club(p.c).lg === 'SCO').length);
  S.ui.td = 'b:SCO:1';
  const t = vTable();
  assert.match(t, /Scottish Division One/);
  for (const c of scots(1)) assert.ok(t.includes(c.nm));
});

test('a season: 36 games each, a fair number of goals, then one up and one down', () => {
  const start = S.yr;
  while (S.wk < 44) week();
  let g = 0,
    n = 0;
  for (let d = 0; d < 4; d++)
    for (const c of scots(d)) {
      assert.equal(c.t[0], 36);
      g += c.t[4];
      n += c.t[0];
    }
  const gpg = (2 * g) / n;
  assert.ok(gpg > 2.2 && gpg < 3.2, `goals a game ${gpg}`);
  const apps = S.pl.filter(p => p.c >= BG.base && club(p.c).lg === 'SCO' && p.sa >= 30).length;
  assert.ok(apps > 200, 'regulars play');
  const top = [0, 1, 2, 3].map(d => bgTable('SCO', d)),
    up = top.slice(1).map(t => t[0].id),
    down = top.slice(0, 3).map(t => t.at(-1).id),
    ids = new Set(S.pl.filter(p => p.c >= BG.base).map(p => p.id));
  // English clubs have bought some of their players this season.
  const gone = S.pl.filter(
    p => p.c >= 0 && p.c < BG.base && (p.h || []).some(e => S.bg.some(c => c.nm === e.f))
  );
  assert.ok(gone.length > 0, 'English clubs buy from Scotland');
  week(); // the summer
  assert.equal(S.yr, start + 1);
  up.forEach((id, i) => assert.equal(club(id).d, i));
  down.forEach((id, i) => assert.equal(club(id).d, i + 1));
  for (let d = 0; d < 4; d++) assert.equal(scots(d).length, L.n);
  for (const c of S.bg) {
    assert.deepEqual(c.t, [0, 0, 0, 0, 0, 0, 0]);
    assert.ok(squad(c.id).length >= BG.n && squad(c.id).length <= BG.max + 1);
  }
  // Nobody from Scotland was released into the English free agents.
  for (const p of S.pl.filter(x => x.c < 0))
    assert.ok(!ids.has(p.id) || (p.h || []).every(e => !S.bg.some(c => c.nm === e.f)));
  for (const p of S.pl.filter(x => x.c >= BG.base)) assert.ok(p.ce > S.yr, 'contracts renewed');
  assert.equal(S.bgf.SCO[0].length, 36);
});

test('older saves gain the Scottish leagues at their next summer', () => {
  for (const p of S.pl.filter(x => x.c >= BG.base)) S.pl.splice(S.pl.indexOf(p), 1);
  delete S.bg;
  delete S.bgf;
  for (const s of S.sc) s.as = { k: 'd', d: 1, i: 0 };
  setS(JSON.parse(JSON.stringify(S)));
  S.wk = 44;
  S.conf = 100;
  rollover();
  assert.equal(S.bg.filter(c => !isEu(c)).length, 68);
  assert.ok(S.msg.some(m => /Scottish football/.test(m.b)));
  assert.ok(S.msg.some(m => /Sweden and Norway: their leagues are now followed too/.test(m.b)));
  assert.equal(S.pl.filter(p => p.c >= BG.base && !isEu(club(p.c))).length, 68 * 24);
  assert.ok(wkAbs() > 0);
});

test('a save keeps the leagues', () => {
  week();
  const t = JSON.stringify(S.bg),
    f = JSON.stringify(S.bgf);
  setS(JSON.parse(JSON.stringify(S)));
  assert.equal(JSON.stringify(S.bg), t);
  assert.equal(JSON.stringify(S.bgf), f);
  week();
  assert.ok(S.bg.some(c => c.t[0] > 0) || S.wk < 5);
});

// The leak test for Scotland: players you know nothing about (below its top division).
test('no leaks: scrambling unknown Scottish players changes nothing on screen', () => {
  S.ui.tf = { ...TFD, af: [], n: 2000, wj: '0', lg: 'SCO', mx: '' }; // any price
  const ps = S.pl.filter(p => p.c >= BG.base && club(p.c).d > 0),
    shot = () => {
      const pages = [];
      for (const so of ['r', 'price', 'age', 'wage']) {
        S.ui.tf.so = so;
        pages.push(trRes());
      }
      S.ui.tf.so = 'r';
      S.ui.tf.af = [[0, 10]];
      pages.push(trRes());
      S.ui.tf.af = [];
      for (const p of ps.slice(0, 10)) {
        S.ui.pid = p.id;
        S.ui.ptab = 'skills';
        pages.push(vPlayer());
      }
      return pages;
    };
  const before = shot();
  let seed = 11;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const p of ps) {
    p.a = p.a.map(() => 1 + Math.floor(r() * 20));
    p.r = 1 + r() * 19;
    p.pa = Math.max(p.r, 1 + r() * 19);
  }
  assert.deepEqual(shot(), before);
});

// Sweden and Norway (step 4b): one division of fourteen each, no promotion or relegation, a block
// of rounds from the first English round to week 29, then a break until the summer.
test('Sweden and Norway: fourteen clubs each, one division, Division One money, a quarter known', () => {
  assert.equal(S.bg.filter(c => !isEu(c)).length, 68);
  for (const lg of NS) {
    const L2 = BG.lg[lg],
      cs = ofLg(lg);
    assert.equal(cs.length, 14);
    for (const c of cs) {
      assert.equal(c.d, 0);
      assert.equal(tier(c), 1, 'Division One money: about as strong as it');
      assert.equal(squad(c.id).length, 24);
      assert.equal(bgDiv(c), L2.div[0]);
    }
    const ps = S.pl.filter(p => p.c >= BG.base && club(p.c).lg === lg);
    for (const p of ps) assert.equal(kOf(p), 25);
    assert.ok(avg(ps.map(p => p.r - p.pr)) > L2.under - 0.05, `${lg} under-rated`);
    assert.ok(ps.filter(p => p.n === lg).length > ps.length * 0.7, `${lg} mostly local`);
    // About as strong as English Division One, and paid about as well (within a quarter).
    const e1 = S.pl.filter(p => p.c >= 0 && p.c < BG.base && S.cl[p.c].d === 1),
      eng1 = avg(e1.map(p => p.w));
    assert.ok(Math.abs(avg(ps.map(p => p.w)) / eng1 - 1) < 0.25, `${lg} wages ${avg(ps.map(p => p.w))} against ${eng1}`);
    assert.ok(Math.abs(str(cs) - str(S.cl.filter(c => c.d === 1))) < 1, `${lg} strength`);
    // Reputation lags ability by about half a point, and gems are only a little commoner.
    assert.ok(avg(ps.map(p => p.r - p.pr)) < L2.under + 0.2, `${lg} not far under-rated`);
    const gems = ps.filter(p => p.r - p.pr > L2.under + 1).length;
    assert.ok(gems <= ps.length * 0.05, `${lg} gems ${gems} of ${ps.length}`);
  }
});

test('a scout in Sweden costs more travel and reports a week later', () => {
  assert.equal(assign(0, 'b:SWE:0'), '');
  assert.equal(travel(), BG.lg.SWE.travel);
  assert.equal(assign(0, 'b:SWE:1'), 'No such division.');
  const p = S.pl.find(x => x.c >= BG.base && club(x.c).lg === 'NOR'),
    q = S.pl.find(x => x.c >= BG.base && club(x.c).lg === 'SCO');
  sendTo(0, p);
  const slow = S.sc[0].as.due;
  sendTo(0, q);
  assert.equal(slow - S.sc[0].as.due, BG.lg.NOR.slow - BG.lg.SCO.slow, 'a week slower than Scotland');
});

test('Sweden and Norway play 26 rounds by week 29, then stop; nobody goes up or down', () => {
  const t29 = {};
  while (S.wk < 44) {
    week();
    if (S.wk === 30) for (const lg of NS) t29[lg] = ofLg(lg).map(c => c.t.join());
  }
  for (const lg of NS) {
    assert.equal(S.bgf[lg][0].length, 26);
    for (const c of ofLg(lg)) assert.equal(c.t[0], 26);
    assert.deepEqual(
      ofLg(lg).map(c => c.t.join()),
      t29[lg],
      `${lg}: no games after week 29`
    );
  }
  const ids = NS.map(lg =>
    ofLg(lg)
      .map(c => c.id)
      .join()
  );
  week(); // the summer
  NS.forEach((lg, i) => {
    assert.equal(
      ofLg(lg)
        .map(c => c.id)
        .join(),
      ids[i]
    );
    for (const c of ofLg(lg)) assert.equal(c.d, 0);
  });
});

test('a save that already has Scotland gains only Sweden and Norway at the summer', () => {
  const sco = new Set(scots().map(c => c.id));
  for (const p of S.pl.filter(x => x.c >= BG.base && !sco.has(x.c))) S.pl.splice(S.pl.indexOf(p), 1);
  S.bg = S.bg.filter(c => c.lg === 'SCO');
  for (const lg of NS) delete S.bgf[lg];
  setS(JSON.parse(JSON.stringify(S)));
  S.wk = 44;
  S.conf = 100;
  rollover();
  assert.equal(scots().length, 40);
  for (const lg of NS) assert.equal(ofLg(lg).length, 14);
  assert.ok(!S.msg.some(m => /Scottish football/.test(m.b)), 'no second Scotland note');
  assert.ok(S.msg.some(m => /Sweden and Norway/.test(m.b)));
  assert.equal(new Set(S.bg.map(c => c.id)).size, S.bg.length, 'ids unique');
});
