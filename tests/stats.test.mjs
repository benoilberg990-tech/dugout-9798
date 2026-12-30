// Season statistics: assists and clean sheets (match.js assist, play), and the Stats tab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LW } from '../js/core/data.js';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, startCareer } from '../js/core/season.js';
import { squad } from '../js/core/model.js';
import { complete } from '../js/core/market.js';
import { age } from '../js/core/util.js';

genWorld(11);
startCareer(S.cl.find(c => c.d === 1).id, 'T');
while (S.wk < LW) {
  for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
  S.conf = 100;
  while (squad(S.hc).length < 15)
    complete(S.pl.filter(x => x.c < 0).sort((a, b) => b.r - a.r)[0], S.hc, 0, 1500, 1);
  assert.equal(advance().ok, true);
}
const eng = new Set(S.cl.map(c => c.id)),
  ps = S.pl.filter(p => eng.has(p.c)),
  sum = k => ps.reduce((s, p) => s + (p[k] || 0), 0);

test('about seven goals in ten have an assist, and fewer assists than goals', () => {
  // English clubs only: background leagues (bg.js) record goals but no assists.
  const g = sum('sg'),
    a = sum('as');
  assert.ok(a < g, `${a} assists, ${g} goals`);
  assert.ok(a / g > 0.6 && a / g < 0.8, `assist share ${(a / g).toFixed(2)}`);
});

test('midfielders make the most assists; keepers almost none', () => {
  const by = pos => ps.filter(p => p.p === pos).reduce((s, p) => s + (p.as || 0), 0);
  assert.ok(
    by('M') > by('D') && by('M') > by('G'),
    JSON.stringify({ M: by('M'), D: by('D'), F: by('F'), G: by('G') })
  );
  assert.ok(by('G') < sum('as') * 0.05);
});

test('your commentary: an assist is a team-mate who was on the pitch, never the scorer', () => {
  let n = 0;
  for (const e of S.cm)
    for (const x of e.ev)
      if (x[1] === 'g' && x[6]) {
        n++;
        assert.notEqual(x[6], x[3], 'not his own assist');
      }
  assert.ok(n > 10, `${n} assisted goals in your matches`);
});

test('clean sheets: to whoever kept goal (nearly always a keeper), no more than sides that kept one', () => {
  const out = ps.filter(p => p.p !== 'G').reduce((s, p) => s + (p.cs || 0), 0);
  assert.ok(out <= sum('cs') * 0.02, `${out} by outfield players standing in`);
  let zero = 0;
  for (const d of S.res)
    for (const rd of d || []) for (const [, , hg, ag] of rd || []) zero += (hg === 0) + (ag === 0);
  const cs = sum('cs');
  assert.ok(cs <= zero && cs > zero * 0.8, `${cs} clean sheets, ${zero} sides that kept one`);
});

test('the summer clears them and keeps assists in the career record', () => {
  // Anyone with assists who is still in the game after the summer (a released player nobody
  // signs leaves it, and who that is depends on the season).
  const was = new Map(ps.filter(x => x.as).map(x => [x, x.as])),
    yr = S.yr;
  // Players who moved during the season: their totals before the summer.
  const mv = new Map(
    ps.filter(x => x.sp && x.sa).map(x => [x, [x.sa, x.sg, x.as || 0, x.sp.map(r => r[0])]])
  );
  while (S.wk !== 0) {
    // A bid waiting for an answer would hold the week up.
    for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
    S.conf = 100;
    assert.equal(advance().ok, true);
  }
  const left = new Set(S.pl),
    kept = [...was].filter(([p]) => left.has(p));
  assert.ok(kept.length > 100, `${kept.length} with assists still playing`);
  for (const [p, a] of kept) {
    assert.equal(p.as, undefined);
    assert.equal(p.cs, undefined);
    const rows = p.ss.filter(r => r[0] === yr);
    assert.equal(rows.reduce((t, r) => t + r[5], 0), a, 'assists over his clubs this season');
  }
  // One row a club he played for, in order, adding up to the season.
  assert.ok(mv.size > 50, `${mv.size} players moved and played`);
  let two = 0,
    loan = 0;
  for (const [p, [sa, sg, as, cs]] of mv) {
    if (!left.has(p)) continue;
    const rows = p.ss.filter(r => r[0] === yr),
      sum = k => rows.reduce((t, r) => t + r[k], 0);
    assert.deepEqual([sum(2), sum(3), sum(5)], [sa, sg, as], `${p.f} ${p.l}`);
    assert.deepEqual(rows.slice(0, cs.length).map(r => r[1]), cs, 'the clubs he left, in order');
    for (const r of rows) assert.ok(r[2] > 0 || r[4] > 0, 'no empty rows');
    two += rows.length > 1;
    loan += rows.some(r => r[1].endsWith(' (loan)'));
  }
  assert.ok(two > 30 && loan > 5, `${two} with two rows or more, ${loan} with a loan row`);
  // Released during the season and still unsigned: the season is kept, under the club that let
  // him go.
  const rel = kept.filter(([p]) => p.c < 0);
  assert.ok(rel.length > 0, 'some released players had assists');
  // (Unless he played nowhere after coming back from a loan: then the loan club is the last.)
  let byRel = 0;
  for (const [p] of rel) {
    const r = p.ss.at(-1);
    assert.equal(r[0], yr);
    byRel += r[1] === p.h.findLast(e => e.f && e.to === '').f;
    assert.ok(p.h.some(e => e.f === r[1].replace(' (loan)', '')), `${p.f} ${p.l}: ${r[1]}`);
  }
  assert.ok(byRel >= rel.length * 0.8, `${byRel} of ${rel.length} under the club that released him`);
});
