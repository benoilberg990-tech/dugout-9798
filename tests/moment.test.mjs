// Big moments (views/moment.js): which changes between two looks at the game raise a card.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { startCareer } from '../js/core/season.js';
import { END } from '../js/core/data.js';
import { fin } from '../js/core/cup.js';
import { sackMe } from '../js/core/jobs.js';
import { jobCard, moments, snap } from '../js/ui/views/moment.js';

genWorld(3);
startCareer(S.cl.find(c => c.d === 2).id, 'T');
S.ui = {};
const kinds = () => (S.ui.bmq || []).map(m => m.k);

test('nothing happening raises no card', () => {
  const a = snap();
  moments(a);
  assert.deepEqual(kinds(), []);
});

test('a cup won raises one card, once', () => {
  const a = snap();
  S.cup.l.rd[fin()] = [{ h: S.hc, a: 0, r: [], w: S.hc }];
  moments(a);
  assert.deepEqual(kinds(), ['cup']);
  moments(snap());
  assert.deepEqual(kinds(), ['cup'], 'not again');
  S.ui.bmq = [];
});

test('the season review: a title and a European Cup, not the cup again', () => {
  const a = snap(),
    wk = S.wk;
  S.wk = END;
  (S.hi ||= []).push({
    yr: S.yr,
    me: {
      c: S.hc,
      n: 'X',
      d: 2,
      pos: 1,
      p: 90,
      hon: ['Division Two champions', 'League Cup winners', 'European Cup winners']
    }
  });
  moments(a);
  assert.deepEqual(kinds(), ['title', 'eu']);
  S.wk = wk;
  S.ui.bmq = [];
});

test('relegated and promoted through the play-offs', () => {
  const a = snap();
  S.wk = END;
  S.hi.push({ yr: S.yr, me: { c: S.hc, n: 'X', d: 1, pos: 19, p: 30, hon: ['Relegated'] } });
  moments(a);
  const b = snap();
  S.hi.push({
    yr: S.yr,
    me: { c: S.hc, n: 'X', d: 2, pos: 5, p: 70, hon: ['Promoted through the play-offs'] }
  });
  moments(b);
  assert.deepEqual(kinds(), ['down', 'up']);
  S.ui.bmq = [];
});

test('sacked, then a new job', () => {
  const a = snap();
  sackMe('Test.');
  moments(a);
  assert.deepEqual(kinds(), ['sack']);
  S.ui.bmq = [];
  moments(snap());
  assert.deepEqual(kinds(), [], 'out of work: nothing more');
});

test('the new-job card', () => {
  S.hc = S.cl[0].id;
  delete S.ue;
  jobCard();
  assert.equal(S.ui.bmq.at(-1).k, 'job');
  assert.match(S.ui.bmq.at(-1).s, new RegExp(S.cl[0].nm));
});
