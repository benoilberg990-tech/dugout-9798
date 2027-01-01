// Transfers: honest asking prices, deals that can't happen, the six-month rule, the shortlist,
// search and asking prices for your own listed players.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { S, setS } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { estR } from '../js/core/knowledge.js';
import { advance, startCareer } from '../js/core/season.js';
import { UNL, bidCounter, bidsForMe, complete, listFor, minPrice, noDeal, offerResp, release, unlist } from '../js/core/market.js';
import { askOf, bill, club, demand, freeFrom, locked, me, onShort, priceWhy, squad, tier, toggleShort, value, wageFit, willing } from '../js/core/model.js';
import { loadSave, save } from '../js/core/save.js';
import { TFD, trRes } from '../js/ui/views/transfers.js';
import { key, xi } from '../js/core/team.js';
import { age, now, roundFee } from '../js/core/util.js';

let cid;
beforeEach(() => {
  genWorld(7);
  cid = S.cl.filter(c => c.d === 1).sort((a, b) => a.rep - b.rep)[10].id;
  startCareer(cid, 'Test');
  me().tb = 1e9;
});
// Players at other clubs that you could bid for: willing, not tied up, from a squad big enough to sell.
const biddable = () => S.pl.filter(p => p.c >= 0 && p.c !== cid && !noDeal(p));

test('the asking price you are shown is the price the club accepts, and they never take under 80%', () => {
  const ps = biddable();
  assert.ok(ps.length > 100);
  for (const p of ps) {
    assert.equal(offerResp(p, askOf(p)).k, 'yes', `${p.id} at the asking price`);
    assert.notEqual(offerResp(p, Math.floor(askOf(p) * 0.8)).k, 'yes', `${p.id} at 80% of it`);
  }
});

test('a price above or below his value always comes with the reasons, with their sizes', () => {
  let regulars = 0;
  for (const p of S.pl.filter(x => x.c >= 0 && x.c !== cid)) {
    const why = priceWhy(p);
    if (askOf(p) !== value(p)) assert.ok(why.length, `${p.id}: a different price needs a reason`);
    if (key(p)) {
      regulars++;
      assert.ok(why.some(t => /first team \(\+35%\)/.test(t)));
    }
    if (tier(club(p.c)) < me().d && key(p)) assert.ok(why.some(t => /lower division \(\+50%\)/.test(t)));
  }
  assert.ok(regulars > 200);
});

test('a rejected bid names the asking price', () => {
  const p = biddable()[0];
  const r = offerResp(p, Math.round(askOf(p) * 0.4));
  assert.equal(r.k, 'no');
  assert.match(r.t, /Their asking price is £[\d.,]+[mk]?\.$/);
});

test("a player who won't join us is turned away before any fee is agreed", () => {
  const p = S.pl.find(x => x.c >= 0 && x.c !== cid && x.pre == null && !willing(x, me()) && squad(x.c).length > 16);
  const r = offerResp(p, askOf(p) * 3);
  assert.equal(r.k, 'no', 'even a huge bid is refused');
  assert.match(r.t, /no interest in joining a club of our standing/);
  assert.match(noDeal(p, 'free'), /no interest/);
  const q = biddable()[0];
  q.nx = S.yr;
  assert.match(noDeal(q), /won't talk to us again this season/);
  assert.equal(offerResp(q, askOf(q)).k, 'no');
});

test('his likely wage is the wage he asks for in talks, checked against your budget', () => {
  const p = biddable()[0],
    f = wageFit(p);
  assert.equal(f.w, demand(p, me()));
  assert.equal(f.spare, me().wb - bill(cid));
  me().wb = bill(cid) + f.w;
  assert.equal(wageFit(p).fits, true);
  me().wb -= 50;
  assert.equal(wageFit(p).fits, false);
});

const clearBids = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'Rejected in test.';
};
const week = () => {
  clearBids();
  S.conf = 100; // these tests are about transfers, not the board: keep the manager in his job
  assert.equal(advance().ok, true);
};
const sixMonths = t => {
  const d = new Date(t);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 6, d.getUTCDate());
};

test('a new signing draws no bids for six months, even when transfer listed', () => {
  const p = S.pl.filter(x => x.c < 0).sort((a, b) => b.r - a.r)[0];
  complete(p, cid, 0, 1000, 3);
  p.ls = true; // listed players draw a bid about one week in three
  assert.equal(freeFrom(p), sixMonths(now()));
  const bidWeeks = [];
  while (bidWeeks.length < 3 && S.wk < 41) {
    const n = S.msg.length;
    delete p.iw; // this is about the six months: an injury (no bids while injured) would hide it
    week();
    if (S.msg.slice(0, S.msg.length - n + 1).some(m => m.act && m.act.k === 'bid' && m.act.pid === p.id)) bidWeeks.push(now());
  }
  assert.ok(bidWeeks.length >= 1, 'bids come once the six months are up');
  assert.ok(bidWeeks.every(t => t >= freeFrom(p)), 'and never before');
});

test('AI clubs make no club-to-club moves while everyone is inside six months, then trade again', () => {
  const t0 = now();
  for (const p of S.pl) if (p.c >= 0) p.jd = t0; // as if every player had just joined his club
  const moved = () => S.pl.reduce((n, p) => n + (p.h || []).filter(e => e.f && e.to).length, 0);
  const before = moved();
  while (now() + 7 * 864e5 < sixMonths(t0)) week(); // the market runs on the new week's date
  assert.equal(moved(), before, 'no player moved between clubs inside the six months');
  while (S.wk < 41) week();
  assert.ok(moved() - before > 10, `${moved() - before} moves once the six months were up`);
});

test("you can't bid for, or agree a pre-contract with, another club's new signing", () => {
  const p = biddable()[0];
  complete(p, (p.c + 1) % S.cl.length === cid ? (p.c + 2) % S.cl.length : (p.c + 1) % S.cl.length, 100000, 500, 1);
  assert.equal(locked(p), true);
  assert.match(noDeal(p), /only joined .+ on .+\. He can't move again until .+\./);
  assert.match(noDeal(p, 'pre'), /can't move again/);
  assert.equal(offerResp(p, askOf(p) * 2).k, 'no');
  assert.equal(noDeal(p, 'free'), noDeal({ ...p, c: -1, jd: undefined }, 'free'), 'the lock is not a free-agent rule');
});

test('AI clubs cannot sign your new signings to pre-contracts either', () => {
  while (new Date(now()).getUTCMonth() !== 11) week(); // December
  const ps = S.pl.filter(x => x.c < 0).sort((a, b) => b.r - a.r).slice(0, 12);
  for (const p of ps) {
    complete(p, cid, 0, 500, 1); // contract ends next summer
    p.r = Math.ceil(xi(cid).str); // as good as our team, so other clubs want him and he'd join them
  }
  while (S.wk < 41) week(); // January to April, when AI clubs make pre-contract offers
  assert.equal(ps.filter(p => p.pre != null).length, 0);
});

test('a released player is free to sign for anyone at once', () => {
  const p = S.pl.filter(x => x.c < 0).sort((a, b) => b.r - a.r)[0];
  complete(p, cid, 0, 1000, 3);
  assert.equal(locked(p), true);
  release(p);
  assert.equal(p.c, -1);
  assert.equal(locked(p), false);
  assert.equal(p.jd, undefined);
});

test('the summer counts towards the six months, and old saves start unlocked', () => {
  while (S.wk < 34) week(); // late February
  const p = S.pl.filter(x => x.c < 0).sort((a, b) => b.r - a.r)[0];
  complete(p, cid, 0, 1000, 3);
  const until = freeFrom(p);
  const yr = S.yr;
  while (S.yr === yr) week(); // through the summer into the new pre-season
  assert.ok(until > now(), 'signed in late February, so he is still inside six months');
  assert.ok(locked(p), 'still locked in the new pre-season');
  while (now() < until) {
    assert.ok(locked(p));
    week();
  }
  assert.equal(locked(p), false, 'free from six months after joining');
  const q = S.pl.find(x => x.c === cid && x !== p);
  delete q.jd;
  assert.equal(locked(q), false);
});

// The rows the search would show, as players, in order.
const rows = () => [...trRes().matchAll(/data-a="pl" data-id="(\d+)"/g)].map(m => S.pl.find(p => p.id === +m[1]));
const search = f => Object.assign(S.ui.tf, { ...TFD, af: [], n: 50 }, f);
const fakeStorage = () => {
  const m = new Map();
  globalThis.localStorage = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
};

test('the shortlist: star and unstar, survives saving, and a player you sign comes off it', () => {
  const [a, b, c] = biddable();
  toggleShort(a);
  toggleShort(b);
  toggleShort(c);
  toggleShort(b);
  assert.deepEqual(S.sl, [a.id, c.id]);
  assert.equal(onShort(b), false);
  fakeStorage();
  save();
  setS(loadSave());
  assert.deepEqual(S.sl, [a.id, c.id], 'kept in the save');
  complete(S.pl.find(p => p.id === a.id), cid, askOf(a), 1000, 3);
  assert.deepEqual(S.sl, [c.id], 'signed, so off the list');
  delete S.sl; // an older save has no shortlist
  search({ ty: 'short' });
  assert.match(trRes(), /Your shortlist is empty/);
  delete globalThis.localStorage;
});

test('the shortlist view shows everyone starred, whatever the other filters say', () => {
  const no = S.pl.find(p => p.c >= 0 && p.c !== cid && !willing(p, me()));
  const fa = S.pl.find(p => p.c < 0);
  toggleShort(no);
  toggleShort(fa);
  search({ ty: 'short', pos: no.p === 'G' ? 'F' : 'G', wj: '1', mx: '50000' });
  assert.deepEqual(new Set(rows()), new Set([no, fa]));
  assert.match(trRes(), /Showing 2 of 2 on your shortlist/);
});

test('search sorts by ability, price, age or wage', () => {
  const ordered = (k, f) => {
    search({ so: k, wj: '0' });
    const r = rows();
    assert.equal(r.length, 50);
    for (let i = 1; i < r.length; i++) assert.ok(f(r[i - 1]) <= f(r[i]), `${k}: row ${i} out of order`);
  };
  ordered('r', p => -(estR(p) ?? -1)); // ability as you know it, never the truth
  ordered('price', p => askOf(p));
  ordered('age', p => age(p));
  ordered('wage', p => demand(p, me()));
  search({ so: 'price', wj: '0' });
  assert.equal(rows()[0].c, -1, 'free agents cost nothing, so they come first');
});

test('search shows 50 at a time, with a count and a button for more', () => {
  search({ wj: '0' });
  const total = +trRes().match(/Showing 50 of (\d+) matches/)[1];
  assert.ok(total > 300);
  assert.match(trRes(), /data-a="tfmore">Show 50 more/);
  S.ui.tf.n = 100;
  assert.equal(rows().length, 100);
  S.ui.tf.n = total + 50;
  assert.equal(rows().length, total);
  assert.doesNotMatch(trRes(), /tfmore/);
});

// List every one of your players at the given multiple of his value and count bids over many weeks.
const bidsAt = (k, weeks = 300) => {
  const sq = squad(cid);
  for (const p of sq) listFor(p, value(p) * k);
  let n = 0;
  const lv = [];
  for (let w = 0; w < weeks; w++) {
    const m0 = S.msg.length;
    bidsForMe();
    for (const m of S.msg.slice(0, S.msg.length - m0)) {
      if (!(m.act && m.act.k === 'bid')) continue;
      n++;
      const p = sq.find(x => x.id === m.act.pid);
      lv.push([m.act.fee, m.act.mx, m, p.lp]);
    }
    clearBids();
    S.msg.length = Math.min(S.msg.length, 20);
  }
  return { rate: n / (weeks * sq.length), lv };
};

test('your asking price: never below half his value, and cleared when he leaves the list', () => {
  const p = squad(cid)[0];
  listFor(p, 1);
  assert.equal(p.ls, true);
  assert.equal(p.lp, minPrice(p));
  assert.ok(Math.abs(minPrice(p) - value(p) / 2) <= 25000);
  listFor(p, value(p) * 1.3);
  assert.ok(p.lp > value(p));
  unlist(p);
  assert.equal(p.ls, false);
  assert.equal(p.lp, undefined);
});

test('clubs bid 80-100% of your asking price, and pay it in full if you counter with it', () => {
  const { lv } = bidsAt(1.2);
  assert.ok(lv.length > 100, `${lv.length} bids`);
  for (const [fee, mx, , lp] of lv) {
    // 80-100% of your price, rounded to a whole fee (5k, 25k or 100k steps).
    assert.ok(fee >= roundFee(lp * 0.8) && fee <= roundFee(lp), `bid of ${fee} against ${lp}`);
    assert.equal(mx, Math.max(fee, lp), 'their limit is your price');
  }
  const m = lv[0][2],
    p = S.pl.find(x => x.id === m.act.pid);
  delete m.act.done;
  bidCounter(m, p.lp);
  assert.match(m.act.done, /Deal done/);
});

test('the higher the price above his value, the fewer the bids: almost none at twice his value', () => {
  const r1 = bidsAt(1).rate,
    r15 = bidsAt(1.5).rate,
    r2 = bidsAt(2).rate;
  assert.ok(r1 > 0.2, `at his value: ${r1.toFixed(3)} bids per player-week`);
  assert.ok(r15 < r1 * 0.7 && r15 > r1 * 0.3, `at 1.5x: ${r15.toFixed(3)}`);
  assert.ok(r2 < 0.01, `at 2x: ${r2.toFixed(3)} (a price rounded just under twice his value leaves a sliver)`);
});

test('a player listed in an older save, with no asking price, is priced at his value', () => {
  for (const p of squad(cid)) {
    p.ls = true;
    delete p.lp;
  }
  let n = 0;
  for (let w = 0; w < 50; w++) {
    const m0 = S.msg.length;
    bidsForMe();
    for (const m of S.msg.slice(0, S.msg.length - m0)) {
      const p = S.pl.find(x => x.id === m.act.pid);
      assert.ok(m.act.fee >= roundFee(value(p) * 0.8) && m.act.fee <= value(p));
      n++;
    }
    clearBids();
  }
  assert.ok(n > 50);
});

test('search by the wage he would want: a cap, or what fits your wage budget', () => {
  search({ wj: '0', mw: '2500', n: 2000 });
  const capped = rows();
  assert.ok(capped.length > 20);
  assert.ok(capped.every(p => demand(p, me()) <= 2500));
  assert.match(trRes(), /wanting up to £2,500 a week/);
  search({ wj: '0', n: 2000 });
  assert.ok(rows().some(p => demand(p, me()) > 2500), 'the cap really removes someone');
  const spare = me().wb - bill(cid);
  search({ wj: '0', mw: 'fit', n: 2000 });
  assert.ok(rows().every(p => demand(p, me()) <= spare));
  me().wb = bill(cid);
  assert.match(trRes(), /no spare wage room/);
});

// Bids for players you haven't listed: from clubs that would start them, about one every 8-10
// weeks across the squad, fringe players included, never for a player nobody would start.
test('unlisted players draw bids from clubs that would start them, one every 8-10 weeks or so', () => {
  const sq = squad(cid),
    xiIds = new Set(xi(cid).xi.map(x => x.p && x.p.id)),
    who = new Set();
  let n = 0,
    bench = 0;
  const weeks = 600;
  for (let w = 0; w < weeks; w++) {
    const m0 = S.msg.length;
    bidsForMe();
    for (const m of S.msg.slice(0, S.msg.length - m0)) {
      if (!(m.act && m.act.k === 'bid')) continue;
      n++;
      who.add(m.act.pid);
      if (!xiIds.has(m.act.pid)) bench++;
      const c = club(m.act.cid);
      assert.ok(c.id !== cid && c.d <= me().d + UNL.below, 'an English club no more than a division below');
    }
    clearBids();
    S.msg.length = Math.min(S.msg.length, 20);
  }
  const every = weeks / n;
  assert.ok(every >= 6 && every <= 13, `one bid every ${every.toFixed(1)} weeks`);
  assert.ok(who.size >= 6, `spread across ${who.size} players`);
  assert.ok(bench > 0, 'fringe players too');
  // Nobody would start a player everyone rates far below their eleven: no bids for him.
  for (const p of sq) p.pr = 1;
  for (let w = 0; w < 200; w++) {
    const m0 = S.msg.length;
    bidsForMe();
    assert.equal(S.msg.length, m0, 'no bids');
  }
});
