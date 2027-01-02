// Reshaping at a stop: a new shape and best-fit placement for the second half (placeXI, ch.fm and
// ch.pl in playG), a man short in the line you choose, and AI sides placing their men again at
// half-time (RESLOT). Sending the placement as it stands changes nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { byId } from '../js/core/model.js';
import { placeXI, shapeOf, xi } from '../js/core/team.js';
import { lines } from '../js/core/commentary.js';

const start = () => {
  genWorld(13);
  startCareer(S.cl.filter(c => c.d === 1)[4].id, 'Test', 'club');
};
const tidy = () => {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  S.conf = 100;
};
const state = () => {
  const s = JSON.parse(JSON.stringify(S));
  delete s.ui;
  return JSON.stringify(s);
};
const sum = now => now.reduce((t, s) => t + (s.p ? s.eff : 0), 0);
function run(ch, weeks = 8) {
  const seen = [];
  for (let w = 0; w < weeks; w++) {
    tidy();
    let r = advance({ ht: true });
    while (r.ht) {
      seen.push(r.ht);
      r = advance({ hc: ch(r.ht) });
    }
  }
  return seen;
}

test('placeXI: the same eleven as the coach picks; ten men leave the chosen line short', () => {
  genWorld(3);
  const X = xi(S.cl[5].id, '4-4-2'),
    ps = X.xi.map(s => s.p),
    P = placeXI(ps, '4-4-2');
  assert.ok(Math.abs(sum(P) - sum(X.xi)) < 1e-9);
  const ten = ps.filter((_, i) => i !== 6); // a centre midfielder gone
  assert.equal(shapeOf(placeXI(ten, '4-4-2', 'M')), '4-3-2');
  assert.equal(shapeOf(placeXI(ten, '4-4-2', 'F')), '4-4-1');
  assert.equal(shapeOf(placeXI(ten, '4-4-2', 'D')), '3-4-2');
  // A forward moves back to midfield rather than a midfield slot staying empty.
  const f = placeXI(ten, '4-4-2', 'F');
  assert.equal(f.filter(s => s.pos === 'M' && s.p).length, 4);
  assert.ok(placeXI(ten, '4-4-2', 'F').every(s => s.pos !== 'G' || s.p), 'never the keeper short');
});

test('sending the placement as it stands gives the same weeks as changing nothing', () => {
  start();
  run(() => null);
  const a = state();
  start();
  const seen = run(h => ({ mt: h.mt, subs: [], ins: h.ins, fm: h.fm, pl: h.now.map(s => s.id || 0) }));
  assert.ok(seen.length >= 5);
  assert.equal(state(), a);
});

test('a new shape at half-time is played and told in the commentary; a bad placement is ignored', () => {
  start();
  let done = 0,
    bad = 0;
  run(h => {
    if (h.now.some(s => !s.id)) return null;
    const ps = h.now.map(s => byId(s.id)),
      fm = h.fm === '4-5-1' ? '4-4-2' : '4-5-1';
    if (!done) {
      done = 1;
      return { mt: h.mt, subs: [], ins: h.ins, fm, pl: placeXI(ps, fm).map(s => s.p.id) };
    }
    if (!bad) {
      bad = 1;
      // Someone who is not on the pitch: nothing changes.
      return { mt: h.mt, subs: [], ins: h.ins, fm, pl: [h.subs[0], ...h.now.slice(1).map(s => s.id)] };
    }
    return null;
  }, 4);
  const sh = S.cm.flatMap(e => e.ev.filter(x => x[1] === 'sh').map(x => [e, x]));
  assert.equal(sh.length, 1, 'one change of shape recorded');
  const [e, x] = sh[0];
  assert.match(x[4], /^\d-\d-\d$/);
  assert.ok(lines(e).some(l => l.t.includes(x[4])), 'the commentary says so');
});

test('a substitute comes on in his own line: a midfielder for a striker plays midfield', () => {
  start();
  let got = null;
  run(h => {
    if (got || h.now.some(s => !s.id)) return null;
    const st = h.now.find(s => s.pos === 'F'),
      mid = h.subs.map(byId).find(p => p.p === 'M');
    if (!st || !mid) return null;
    // Striker off, midfielder on, into a 4-5-1: he goes to midfield, not the striker's slot.
    const ids = h.now.map(s => (s.id === st.id ? mid.id : s.id)),
      P = placeXI(ids.map(byId), '4-5-1');
    got = { mid: mid.id, P, id: h.id, fm: h.fm };
    return { mt: h.mt, subs: [[st.id, mid.id]], ins: h.ins, fm: '4-5-1', pl: P.map(s => s.p.id) };
  }, 6);
  assert.ok(got, 'a half-time with a striker on and a midfielder on the bench');
  const slot = got.P.find(s => s.p && s.p.id === got.mid);
  assert.equal(slot.pos, 'M');
  const e = S.cm.find(x => x.id === got.id);
  assert.ok(e.ev.some(x => x[1] === 's' && x[4] === got.mid), 'the substitution was made');
  if (got.fm !== '4-5-1') assert.ok(e.ev.some(x => x[1] === 'sh' && x[4] === '4-5-1'), 'and the shape changed');
});
