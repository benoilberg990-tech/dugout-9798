// Knowledge: baselines, ranges, the fixed error, learning from matches, fading, leaving your
// club, and that nothing on the transfer or player screens comes from the truth for a player
// you know nothing about.
import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { A, AT, KN } from '../js/core/data.js';
import { genWorld } from '../js/core/world.js';
import { startCareer } from '../js/core/season.js';
import { complete } from '../js/core/market.js';
import { me, squad } from '../js/core/model.js';
import { KEY, attrR, attrT, clubEst, estR, estRange, isKey, kOf, learn, pvA, seen } from '../js/core/knowledge.js';
import { TFD, trRes } from '../js/ui/views/transfers.js';
import { vPlayer } from '../js/ui/views/player.js';

const K0 = { ...KN };
let cid;
beforeEach(() => {
  Object.assign(KN, K0);
  genWorld(31);
  cid = S.cl.filter(c => c.d === 1)[5].id;
  startCareer(cid, 'Test');
  S.ui.tf = { ...TFD, af: [], n: 2000, wj: '0' };
});
afterEach(() => Object.assign(KN, K0));
const outside = () => S.pl.filter(p => S.cl[p.c] && S.cl[p.c].d !== me().d);

test('baselines: your squad, your division, everyone else', () => {
  assert.ok(squad(cid).every(p => kOf(p) === KN.own));
  assert.ok(S.pl.filter(p => S.cl[p.c] && p.c !== cid && S.cl[p.c].d === me().d).every(p => kOf(p) === KN.div));
  assert.ok(outside().every(p => kOf(p) === KN.other));
  assert.ok(S.pl.filter(p => p.c < 0).every(p => kOf(p) === KN.other), 'free agents');
});

test('your own players show exactly; others as ranges that narrow with knowledge', () => {
  const own = squad(cid)[0];
  assert.deepEqual(pvA(own), own.a);
  assert.equal(estR(own), own.r);
  const p = outside()[0],
    // One that isn't key for him (key ones are read as well known from the start).
    ai = AT.findIndex((_, i) => !isKey(p, i)),
    width = () => {
      const r = attrR(p, ai);
      return r[1] - r[0];
    };
  const w15 = width();
  learn(p, 30);
  const w45 = width();
  learn(p, 60);
  assert.ok(kOf(p) >= KN.exact);
  const w95 = width();
  assert.ok(w15 >= w45 && w45 >= w95 && w15 > w95 && w95 > 0, `${w15} then ${w45} then ${w95}: an average judge is still unsure`);
  learn(p, 0, 100, 20);
  assert.equal(width(), 0, 'one number when the best judge knows him fully');
  assert.match(attrT(p, A.pac), /^\d+$/);
});

test('knowing nothing shows ? for every attribute', () => {
  KN.other = 0;
  const p = outside()[0];
  assert.equal(kOf(p), 0);
  assert.equal(pvA(p), null);
  assert.equal(estR(p), null);
  for (let i = 0; i < p.a.length; i++) assert.equal(attrT(p, i), '?');
});

test('the error is fixed, not re-rolled, and a poor judge stays wrong', () => {
  const p = outside()[1];
  const a = pvA(p).join();
  assert.equal(pvA(p).join(), a, 'the same every time');
  const back = JSON.parse(JSON.stringify(p));
  assert.equal(pvA(back).join(), a, 'and after saving');
  const off = () => pvA(p).reduce((t, v, i) => t + Math.abs(v - p.a[i]), 0) / p.a.length;
  learn(p, 100, 100, 2);
  const poor = off();
  learn(p, 100, 100, 20);
  assert.ok(poor > 0.4, `a poor judge is about ${poor.toFixed(2)} out even at full knowledge`);
  assert.equal(off(), 0, 'a perfect one is exact');
});

test('playing a side teaches you about it, up to a point, and it fades after a while', () => {
  const rival = S.cl.find(c => c.d === me().d && c.id !== cid),
    p = squad(rival.id)[0];
  seen(rival.id);
  assert.equal(kOf(p), KN.div + KN.match);
  for (let i = 0; i < 10; i++) seen(rival.id);
  assert.equal(kOf(p), KN.matchCap);
  S.wk += KN.hold;
  assert.equal(kOf(p), KN.matchCap, 'held for a while');
  S.wk += 20;
  assert.equal(kOf(p), KN.matchCap - 20 * KN.fade);
  S.yr += 5;
  assert.equal(kOf(p), KN.div, 'never below the baseline');
});

test('a player who leaves you is known exactly, then fades', () => {
  const p = squad(cid).find(x => !x.lo),
    other = S.cl.find(c => c.d !== me().d);
  complete(p, other.id, 0, 1000, 2);
  assert.equal(kOf(p), 100);
  assert.deepEqual(
    pvA(p).map(v => Math.round(v)),
    p.a,
    'exactly as you knew him'
  );
  S.yr += 2;
  assert.ok(kOf(p) < 100);
});

test('club ratings: as you see them, and ? when you know too little', () => {
  const rival = S.cl.find(c => c.d === me().d && c.id !== cid);
  assert.ok(clubEst(rival.id) != null);
  KN.div = 0;
  assert.equal(clubEst(rival.id), null);
});

// The leak test: for free agents you know nothing about, scramble everything true about their
// ability and potential. Nothing on the transfer list or the player screen may change.
test('no leaks: scrambling an unknown player\'s true ability changes nothing on screen', () => {
  KN.other = 0;
  S.ui.tf.ty = 'free';
  let fpage = 0;
  const fa = S.pl.filter(p => p.c < 0),
    shot = () => {
      const pages = [trRes()];
      for (const so of ['r', 'price', 'age', 'wage', `a${A.pac}`, `a${A.sho}`, `a${A.inj}`]) {
        S.ui.tf.so = so;
        pages.push(trRes());
      }
      S.ui.tf.so = 'r';
      S.ui.tf.af = [[A.pac, 10]];
      pages.push(trRes());
      fpage = pages.length - 1;
      S.ui.tf.af = [];
      for (const p of fa.slice(0, 15))
        for (const t of ['skills', 'fit', 'con', 'hist']) {
          S.ui.pid = p.id;
          S.ui.ptab = t;
          pages.push(vPlayer());
        }
      return pages;
    };
  const before = shot();
  let seed = 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const p of fa) {
    p.a = p.a.map(() => 1 + Math.floor(r() * 20));
    p.r = 1 + r() * 19;
    p.pa = Math.max(p.r, 1 + r() * 19);
  }
  const after = shot();
  after.forEach((h, i) => assert.equal(h, before[i], `page ${i} changed`));
  assert.match(before[fpage], /No players match/, 'an attribute filter matches nobody you know nothing about');
  assert.match(before.at(-2), /We know too little about him/);
});

test('the attributes that count most for his position are easier to judge from afar', () => {
  assert.deepEqual(KEY.F, [A.sho, A.otb, A.pac, A.dri]);
  assert.deepEqual(KEY.G, [A.han, A.ref, A.pos, A.det]);
  let n = 0,
    inside = 0,
    wk = 0,
    wo = 0,
    no = 0;
  for (const p of outside()) {
    assert.equal(kOf(p), KN.other);
    for (let i = 0; i < AT.length; i++) {
      const r = attrR(p, i);
      if (isKey(p, i)) {
        n++;
        wk += r[1] - r[0];
        if (p.a[i] >= r[0] && p.a[i] <= r[1]) inside++;
        else assert.ok(p.a[i] >= r[0] - 3 && p.a[i] <= r[1] + 3, 'never far out');
      } else {
        no++;
        wo += r[1] - r[0];
      }
    }
  }
  assert.ok(wk / n <= 0.7 * (wo / no), `key ranges narrower (${(wk / n).toFixed(1)} against ${(wo / no).toFixed(1)})`);
  assert.ok(inside / n >= 0.8, `the truth is inside as often as anywhere (${((100 * inside) / n).toFixed(1)}%)`);
  // Someone you know nothing about stays '?' throughout, key attributes too.
  KN.other = 0;
  const p = outside()[0];
  assert.ok(KEY[p.p].every(i => attrR(p, i) === null));
});

// Ranges are as wide as the view is unsure: at every level of knowledge, and from any judge,
// the truth is inside an attribute's range and the ability range about 85% of the time.
test('ranges hold the truth about six times in seven at every level of knowledge', () => {
  const band = k => (k < 20 ? 0 : k < 45 ? 1 : k < 70 ? 2 : k < 95 ? 3 : 4),
    at = [0, 1, 2, 3, 4].map(() => [0, 0, 0]),
    ab = [0, 1, 2, 3, 4].map(() => [0, 0]);
  S.pl.forEach((p, j) => {
    if (p.c !== cid && j % 3 === 0) learn(p, (j * 37) % 90, 100, 6 + (j % 13));
  });
  for (const p of S.pl.filter(p => p.c !== cid && kOf(p) >= KN.q)) {
    const b = band(kOf(p));
    for (let i = 0; i < AT.length; i++) {
      const r = attrR(p, i);
      at[b][0]++;
      at[b][1] += p.a[i] >= r[0] && p.a[i] <= r[1];
      at[b][2] += r[1] - r[0];
    }
    const e = estRange(p);
    ab[b][0]++;
    ab[b][1] += p.r >= e[0] - 1e-9 && p.r <= e[1] + 1e-9;
  }
  at.forEach(([n, i, w], b) => {
    assert.ok(n > 2000, `band ${b}: ${n} ranges`);
    assert.ok(i / n >= 0.8 && i / n <= 0.92, `band ${b}: attributes inside ${((100 * i) / n).toFixed(1)}%`);
    if (b) assert.ok(w / n < at[b - 1][2] / at[b - 1][0] + 0.05, `band ${b} no wider than the one before`);
  });
  assert.ok(at[0][2] / at[0][0] < 5, `little known: about 4 wide (${(at[0][2] / at[0][0]).toFixed(1)})`);
  ab.forEach(([n, i], b) => {
    assert.ok(n > 50, `band ${b}: ${n} players`);
    assert.ok(i / n >= 0.78 && i / n <= 0.93, `band ${b}: ability inside ${((100 * i) / n).toFixed(1)}%`);
  });
});
