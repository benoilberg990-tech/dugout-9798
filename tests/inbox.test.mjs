// Inbox tabs (msg's g, msgG, needsReply), sorting transfer searches by one attribute, and more
// and rival bids for a player you list below his value (CHEAP in market.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { A } from '../js/core/data.js';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { MSGG, msgG, squad, value } from '../js/core/model.js';
import { CHEAP, bidAccept, bidsForMe, cheapBy, listFor } from '../js/core/market.js';
import { pvAt } from '../js/core/knowledge.js';
import { needsReply, vInbox } from '../js/ui/views/inbox.js';
import { TFD, trRes } from '../js/ui/views/transfers.js';

const start = () => {
  genWorld(9);
  startCareer(S.cl.filter(c => c.d === 1)[4].id, 'Test', 'club');
  S.ui = { tf: { ...TFD, af: [] } };
};
const tidy = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  S.conf = 100;
};

test('every message goes under a tab; older ones are guessed', () => {
  start();
  for (let w = 0; w < 16; w++) {
    tidy();
    advance();
  }
  assert.ok(S.msg.length > 20);
  for (const m of S.msg) assert.ok(MSGG[m.g], `${m.t}: ${m.g}`);
  const gs = new Set(S.msg.map(m => m.g));
  for (const g of ['t', 'm', 'c', 'n']) assert.ok(gs.has(g), `some ${MSGG[g]}`);
  // An older save's messages have no g.
  assert.equal(msgG({ t: 'X bid £1m for Y', act: { k: 'bid' } }), 't');
  assert.equal(msgG({ t: 'Transfer news', act: null }), 'n');
  assert.equal(msgG({ t: 'A 2-1 B', act: { k: 'cm' } }), 'm');
  assert.equal(msgG({ t: 'Physio report', act: null }), 'm');
  assert.equal(msgG({ t: 'Season review', act: null }), 'c');
});

test('the tabs show what they say, with unread counts', () => {
  start();
  for (let w = 0; w < 6; w++) {
    tidy();
    advance();
  }
  const m = S.msg.find(x => x.g === 'm');
  m.rd = false;
  const p = squad(S.hc)[3];
  S.msg.unshift({ id: ++S.mid, d: '', t: 'A bid', b: '', act: { k: 'bid', pid: p.id, cid: 1, fee: 1, mx: 1 }, rd: true, g: 't' });
  assert.equal(needsReply(S.msg[0]), true);
  S.ui.ib = 'r';
  let h = vInbox();
  assert.equal((h.match(/class="ms/g) || []).length, 1, 'only the bid needs a reply');
  assert.match(h, /Needs a reply <small>\(1\)<\/small>/);
  S.ui.ib = 'm';
  h = vInbox();
  assert.equal((h.match(/class="ms/g) || []).length, S.msg.filter(x => x.g === 'm').length);
  assert.ok(!h.includes('>A bid<'));
  S.msg[0].act.done = 'Rejected';
  assert.equal(needsReply(S.msg[0]), false);
});

test('sorting by one attribute goes by what you think he has, unknowns last', () => {
  start();
  S.ui.tf = { ...TFD, af: [], n: 3000, wj: '0', so: `a${A.pac}` };
  const h = trRes(),
    ids = [...h.matchAll(/data-a="pl" data-id="(\d+)"/g)].map(x => +x[1]),
    v = ids.map(id => pvAt(S.pl.find(p => p.id === id), A.pac));
  assert.match(h, /sorted by pace/);
  assert.ok(v.some(x => x != null) && v.some(x => x == null), 'some known, some not');
  const k = v.findIndex(x => x == null);
  assert.ok(v.slice(k).every(x => x == null), 'unknowns last');
  for (let i = 1; i < k; i++) assert.ok(v[i] <= v[i - 1], 'highest first');
  S.ui.tf.so = `a${A.inj}`;
  const w = [...trRes().matchAll(/data-a="pl" data-id="(\d+)"/g)]
    .map(x => pvAt(S.pl.find(p => p.id === +x[1]), A.inj))
    .filter(x => x != null);
  for (let i = 1; i < w.length; i++) assert.ok(w[i] >= w[i - 1], 'injury proneness lowest first');
});

test('listed below his value: more bids, rival bids, and accepting one ends the other', () => {
  start();
  assert.equal(cheapBy(100, 100), 0);
  assert.equal(cheapBy(50, 100), 1);
  // Week after week, count the bids for one player listed at his value and at half of it.
  const run = f => {
    start();
    const p = squad(S.hc).find(x => !x.iw && !x.lo && x.pre == null);
    delete p.jd;
    listFor(p, value(p) * f);
    let n = 0,
      two = 0;
    for (let i = 0; i < 400; i++) {
      bidsForMe();
      const b = S.msg.filter(m => m.act && m.act.k === 'bid' && m.act.pid === p.id && !m.act.done);
      n += b.length;
      if (b.length === 2) {
        two++;
        assert.notEqual(b[0].act.cid, b[1].act.cid, 'two different clubs');
        assert.match(b[1].b, /bid for him as well/);
      }
      for (const m of b) m.act.done = 'x';
    }
    return { n, two, p };
  };
  const at = run(1),
    half = run(0.5);
  assert.equal(at.two, 0, 'no rival bids at his value');
  assert.ok(at.n > 80 && at.n < 160, `about one week in three at his value: ${at.n}`);
  assert.ok(half.two > 0.3 * CHEAP.rival * half.n, `rival bids at half his value: ${half.two} of ${half.n}`);
  assert.ok(half.n > 1.6 * at.n, `more bids at half his value: ${half.n} against ${at.n}`);
  // Accept one of two rival bids: the other lapses.
  start();
  const p = squad(S.hc).find(x => !x.iw && !x.lo && x.pre == null);
  delete p.jd;
  listFor(p, value(p) / 2);
  let b = [];
  for (let i = 0; i < 400 && b.length < 2; i++) {
    for (const m of b) m.act.done = 'x';
    bidsForMe();
    b = S.msg.filter(m => m.act && m.act.k === 'bid' && m.act.pid === p.id && !m.act.done);
  }
  assert.equal(b.length, 2);
  bidAccept(b[0], b[0].act.fee);
  assert.notEqual(p.c, S.hc);
  assert.match(b[1].act.done, /instead/);
});
