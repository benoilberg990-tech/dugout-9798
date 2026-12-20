// The player lookup (model.js ix): squad(), bill() and byId() read per-club lists instead of
// scanning every player. Through a season of transfers, loans, releases, youngsters, retirements
// and the summer, they must agree with a full scan of S.pl every week.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { END } from '../js/core/data.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { bill, byId, loanW, scoutW, squad, staffW } from '../js/core/model.js';
import { complete } from '../js/core/market.js';
import { startLoan } from '../js/core/loan.js';

const clubs = () => [...S.cl, ...(S.bg || [])].map(c => c.id).concat(-1);
const fullBill = cid =>
  S.pl.reduce(
    (s, p) => (p.c === cid ? s + (p.lo ? loanW(p) : p.w) : p.lo && p.lo.f === cid ? s + p.w - loanW(p) : s),
    cid === S.hc ? staffW() + scoutW() : 0
  );
const check = when => {
  for (const cid of clubs()) {
    assert.deepEqual(
      squad(cid).map(p => p.id),
      S.pl.filter(p => p.c === cid).map(p => p.id),
      `${when}: squad of ${cid}`
    );
    if (cid >= 0) assert.equal(bill(cid), fullBill(cid), `${when}: bill of ${cid}`);
  }
  for (const p of S.pl) assert.equal(byId(p.id), p, `${when}: byId`);
  assert.equal(byId(-99), undefined);
};

test('squads, wage bills and players by id match a full scan through a season and a summer', () => {
  genWorld(17);
  const cid = S.cl.filter(c => c.d === 1)[4].id;
  startCareer(cid, 'Test', 'club');
  check('start');
  // A loan in, so the split wages are covered from the first week.
  const p = S.pl.find(x => x.c >= 0 && x.c < S.cl.length && x.c !== cid && !x.lo);
  startLoan(p, cid, 0.5, 'end');
  check('after a loan');
  // A copy: sorting it changes nothing for the next caller.
  squad(cid).reverse();
  check('after sorting a copy');
  for (let w = 0; w <= END; w++) {
    for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
    S.conf = 100;
    while (squad(cid).length < 15)
      complete(S.pl.filter(x => x.c < 0).sort((a, b) => b.r - a.r)[0], cid, 0, 1500, 1);
    advance();
    check(`week ${S.wk}, ${S.yr}`);
  }
});
