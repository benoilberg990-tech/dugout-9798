// Transfers: honest asking prices, deals that can't happen, the six-month rule, the shortlist,
// search and asking prices for your own listed players.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { startCareer } from '../js/core/season.js';
import { noDeal, offerResp } from '../js/core/market.js';
import { askOf, bill, club, demand, me, priceWhy, squad, value, wageFit, willing } from '../js/core/model.js';
import { key } from '../js/core/team.js';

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
    if (club(p.c).d < me().d && key(p)) assert.ok(why.some(t => /lower division \(\+50%\)/.test(t)));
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
