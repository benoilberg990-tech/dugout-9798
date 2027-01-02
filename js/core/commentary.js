// Match commentary: lines of text from a match's recorded events (S.cm, written by play in
// match.js). Nothing here changes the game; the words are picked with hsh, so the same match
// always reads the same. A line: { m: when it appears (minutes; the shoot-out after 120),
// lab: the minute shown, t: text, sc: the score after it, k: kind (g goal, c chance, y/r card,
// i injury, s a half-time substitution, x half-time, full-time and the like) }.
import { byId, club, squad } from './model.js';
import { hsh } from './rng.js';
import { S } from './state.js';

const T = {
  ko: ['{H} get us under way against {A}.', 'And we are off: {H} against {A}.', '{A} kick off against {H}.'],
  koN: ['{H} and {A} get under way at a neutral ground.'],
  g: [
    'GOAL! {P} fires low past {K}.',
    'GOAL! {P} finds the bottom corner from the edge of the box.',
    'GOAL! {P} lashes it in from close range.',
    'GOAL! {P} rounds {K} and slots it home.',
    'GOAL! {P} curls it into the top corner.',
    'GOAL! A scramble in the box and {P} pokes it in.'
  ],
  // Set-piece goals (x[7]): p penalty, f direct free kick, k header from a corner.
  gp: [
    'GOAL! {P} sends {K} the wrong way from the spot.',
    'GOAL! {P} smashes the penalty high into the net.',
    'GOAL! {P} rolls the penalty into the corner.'
  ],
  gf: [
    'GOAL! {P} curls the free kick over the wall and in.',
    'GOAL! A stunning free kick from {P}.',
    'GOAL! {P} whips the free kick inside the near post.'
  ],
  gk: [
    'GOAL! {P} meets the corner with a firm header.',
    'GOAL! From the corner, {P} heads it in.',
    'GOAL! {P} rises at the far post from the corner.'
  ],
  // A penalty missed (x[4]: s saved, p woodwork, w wide).
  pen: ['Penalty to {T}! {P} steps up...', 'Penalty! The referee points to the spot. {P} to take it...'],
  pms: ['saved by {K}!', '{K} dives the right way and saves!'],
  pmp: ['it hits the post!', 'off the bar!'],
  pmw: ['he blazes it over!', 'wide of the post!'],
  as: ['{Q} with the assist.', 'Set up by {Q}.', 'A fine ball from {Q}.', '{Q} laid it on.'],
  gh: [
    'GOAL! {P} rises highest and heads it in.',
    'GOAL! A bullet header from {P}.',
    'GOAL! {P} glances a header past {K}.'
  ],
  s: [
    '{P} shoots - {K} saves.',
    'Good save by {K} to keep out {P}.',
    '{K} gets down well to stop {P}.',
    '{P} forces {K} into a save.',
    '{P} lets fly from 25 yards. {K} holds it.'
  ],
  sh: ['{P} heads straight at {K}.', '{P} gets a header in, but {K} tips it over.'],
  w: [
    '{P} shoots wide.',
    '{P} drags it wide of the post.',
    '{P} blazes over the bar.',
    'Half a chance for {P}, but it goes wide.',
    '{P} should have done better there. Wide.'
  ],
  wh: ['{P} heads over.', '{P} glances a header wide.'],
  b: [
    "{P}'s shot is blocked.",
    '{P} tries his luck, but it is charged down.',
    '{P} shoots, but a defender gets in the way.'
  ],
  bh: ["{P}'s header is cleared off the line."],
  p: ['{P} hits the post!', '{P} rattles the crossbar!', 'So close! {P} strikes the woodwork.'],
  ph: ['{P} heads against the bar!'],
  y: [
    '{P} is booked for a late challenge.',
    'The referee shows {P} the yellow card.',
    '{P} goes into the book.'
  ],
  r2: ['A second yellow for {P}, and he is off! {T} are down to {N}.'],
  r: [
    'Straight red for {P}! {T} are down to {N}.',
    '{P} is sent off for a terrible tackle. {T} have {N} men.'
  ],
  i: ['{P} is hurt and cannot carry on. {Q} comes on.', '{P} limps off, replaced by {Q}.'],
  i0: ['{P} is hurt, and {T} have nobody left to bring on. They are down to {N}.'],
  rs: ['{T} change shape: {F} from here.', '{T} reorganise into a {F}.'],
  sb: ['{T} make a change at the break: {Q} on for {P}.', '{Q} replaces {P} for {T} in the second half.'],
  se: [
    '{T} make a change before extra time: {Q} on for {P}.',
    '{Q} replaces {P} as {T} get ready for extra time.'
  ],
  // An AI side's half-time change of approach (match.js aiHalf): u pushing on when behind, d
  // sitting back when ahead.
  tu: [
    '{T} come out for the second half with more men forward.',
    '{T} change things at the break and go for it.'
  ],
  td: [
    '{T} come out more cautious for the second half.',
    '{T} sit back after the break to protect their lead.'
  ],
  pk1: ['{P} scores.', '{P} sends the keeper the wrong way.', '{P} makes no mistake.'],
  pk0: ['{P} misses!', '{P} hits it wide!', 'Saved! {P} is denied.']
};
// Which missed chances make the commentary (all goals, cards, injuries and woodwork do).
const KEEP = { s: 0.75, w: 0.4, b: 0.3, p: 1 };
const seedOf = id => [...String(id)].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7);
// Surnames for one match: with an initial (or the first name) when two players in it share one.
function surOf(e) {
  const ids = new Set([...squad(e.h), ...squad(e.a)].map(p => p.id));
  for (const x of e.ev)
    for (const v of [x[3], x[4], x[5], x[6]]) if (typeof v === 'number' && v > 0) ids.add(v);
  for (const k of e.pk || []) ids.add(k[1]);
  const ps = [...ids].map(byId).filter(Boolean),
    n = f => ps.reduce((m, p) => m.set(f(p), (m.get(f(p)) || 0) + 1), new Map()),
    bySur = n(p => p.l),
    byIni = n(p => `${p.f[0]}. ${p.l}`);
  return id => {
    const p = byId(id);
    if (!p) return 'A player';
    if (bySur.get(p.l) < 2) return p.l;
    return byIni.get(`${p.f[0]}. ${p.l}`) < 2 ? `${p.f[0]}. ${p.l}` : `${p.f} ${p.l}`;
  };
}

// The first leg of a two-legged tie between h and a (play-off semi-final or European round),
// played before week wk at a's ground: { g: goals by club id, aw: away goals count, t: the tie }.
// Null for any other match. Read from the ties, so the commentary records stay as they were.
export function legOne(h, a, wk) {
  const ties = [];
  if (S.po && S.po.yr === S.yr) for (const P of S.po.d) if (P) ties.push(...P.s.map(t => [t, false]));
  for (const k of ['eu', 'cw'])
    if (S[k] && S[k].yr === S.yr) for (const r of S[k].rd) ties.push(...r.map(t => [t, true]));
  for (const [t, aw] of ties) {
    const r0 = t.r && t.r[0];
    if (r0 && r0.h === a && r0.wk < wk && ((t.h === h && t.a === a) || (t.h === a && t.a === h)))
      return { g: { [h]: r0.ag, [a]: r0.hg }, aw, t };
  }
  return null;
}
// Aggregate after this leg's score sc ([h, a]) and who goes through; level with no away-goals
// winner means it is not settled yet (extra time, or penalties: w null).
export function aggNow(e, L1, sc) {
  const x = sc[0] + L1.g[e.h],
    y = sc[1] + L1.g[e.a];
  let w = x > y ? e.h : y > x ? e.a : null,
    how = 'agg';
  if (w == null && L1.aw && L1.g[e.h] !== sc[1]) {
    w = L1.g[e.h] > sc[1] ? e.h : e.a; // more goals away from home
    how = 'aw';
  }
  if (w == null && e.pen) {
    w = e.pen[0] > e.pen[1] ? e.h : e.a;
    how = 'pen';
  }
  return { x, y, w, how };
}
export const cmOf = id => (S.cm || []).find(e => e.id === id);
export function lines(e) {
  const sur = surOf(e),
    H = club(e.h).nm,
    A = club(e.a).nm,
    seed = seedOf(e.id),
    used = {},
    // A phrase for kind k at event j, never the same one twice running for that kind.
    pick = (k, j) => {
      const a = T[k];
      let i = Math.floor(hsh((seed + Math.imul(j + 1, 0x9e3779b1)) | 0) * a.length);
      if (a.length > 1 && used[k] === i) i = (i + 1) % a.length;
      used[k] = i;
      return a[i];
    },
    sc = [0, 0],
    men = [11, 11],
    out = [],
    say = (m, lab, t, k, s) => out.push({ m, lab, t, sc: [...sc], k, s }),
    score = () => `${H} ${sc[0]}-${sc[1]} ${A}.`,
    L1 = e.k === 'f' ? null : legOne(e.h, e.a, e.wk),
    agg = () => {
      const g = aggNow(e, L1, sc);
      return `Aggregate: ${H} ${g.x}-${g.y} ${A}.`;
    },
    through = () => {
      const g = aggNow(e, L1, sc);
      if (g.w == null) return '';
      const W = g.w === e.h ? H : A;
      return g.how === 'aw'
        ? `${W} go through on away goals, ${Math.max(g.x, g.y)}-${Math.min(g.x, g.y)} on aggregate.`
        : g.how === 'pen'
          ? ''
          : `${W} go through, ${Math.max(g.x, g.y)}-${Math.min(g.x, g.y)} on aggregate.`;
    };
  say(
    0,
    "0'",
    pick(/\sfinal$/.test(e.nm || '') ? 'koN' : 'ko', 0) // every final is at a neutral ground
      .replace('{H}', H)
      .replace('{A}', A),
    'x'
  );
  let ht = false,
    ft = false;
  const pause = m => {
    if (!ht && m > 45) {
      ht = true;
      say(45, 'HT', `Half-time: ${score()}${L1 ? ` ${agg()}` : ''}`, 'x');
    }
    if (!ft && m > 90) {
      ft = true;
      say(
        90,
        '90',
        `After 90 minutes: ${score()} ${sc[0] === sc[1] ? 'Extra time.' : 'Level on aggregate, so extra time.'}`,
        'x'
      );
    }
  };
  e.ev.forEach((x, j) => {
    const [m, k, side, pid, o, q] = x,
      fill = s =>
        s
          .replace('{P}', sur(pid))
          .replace('{K}', q ? sur(q) : 'the keeper')
          .replace('{Q}', o ? sur(o) : '')
          .replace('{T}', side ? A : H)
          .replace('{N}', String(men[side]));
    if (k === 'c' && hsh((seed ^ Math.imul(j + 1, 0x85ebca6b)) | 0) >= KEEP[o[0]]) return;
    pause(m);
    const lab = `${m}'`;
    if (k === 'g') {
      sc[side]++;
      // Goals don't record the keeper; x[6] is who set it up (0 = nobody).
      const set = x[6] ? ` ${pick('as', j).replace('{Q}', sur(x[6]))}` : '',
        how = x[7] ? 'g' + x[7] : o ? 'gh' : 'g',
        pre = x[7] === 'p' ? `${fill(pick('pen', j))} ` : '';
      say(m, lab, `${pre}${fill(pick(how, j))}${set} ${score()}`, 'g', side);
    } else if (k === 'pm') {
      say(m, lab, `${fill(pick('pen', j))} ${fill(pick('pm' + o, j))}`, 'c', side);
    } else if (k === 'c') say(m, lab, fill(pick(o[0] + (o[1] === 'h' ? 'h' : ''), j)), 'c', side);
    else if (k === 'y') say(m, lab, fill(pick('y', j)), 'y', side);
    else if (k === 'r' || k === 'r2') {
      men[side]--;
      say(m, lab, fill(pick(k, j)), 'r', side);
    } else if (k === 'i') {
      if (!o) men[side]--;
      say(m, lab, fill(pick(o ? 'i' : 'i0', j)), 'i', side);
    } else if (k === 's') say(m, m > 90 ? 'ET' : 'HT', fill(pick(m > 90 ? 'se' : 'sb', j)), 's', side);
    else if (k === 't') say(m, 'HT', fill(pick('t' + o, j)), 's', side);
    else if (k === 'sh') say(m, m > 90 ? 'ET' : 'HT', fill(pick('rs', j)).replace('{F}', o), 's', side);
  });
  // Stopped at half-time or before extra time (htp 1 or 2): the commentary so far ends there.
  if (e.htp) {
    pause(e.htp === 2 ? 91 : 46);
    return out;
  }
  pause(e.et ? 91 : 46);
  const st = e.st ? ` Shots: ${e.st[0]}-${e.st[1]} (on target ${e.st[2]}-${e.st[3]}).` : '';
  if (!e.et) say(90, 'FT', `Full-time: ${score()}${L1 ? ` ${through() || agg()}` : ''}${st}`, 'x');
  else {
    say(
      120,
      'ET',
      `End of extra time: ${score()}${e.pen ? ' Penalties.' : L1 ? ` ${through() || agg()}` : ''}${e.pen ? '' : st}`,
      'x'
    );
    if (e.pen) {
      const pk = [0, 0];
      (e.pk || []).forEach(([side, pid, ok], j) => {
        if (ok) pk[side]++;
        out.push({
          m: 120 + (j + 1) * 0.6,
          lab: 'Pen',
          t: `${(side ? A : H) + ': '}${pick(ok ? 'pk1' : 'pk0', 300 + j).replace('{P}', sur(pid))} (${pk[0]}-${pk[1]})`,
          sc: [...sc],
          k: ok ? 'g' : 'c',
          s: side
        });
      });
      const w = e.pen[0] > e.pen[1] ? H : A;
      out.push({
        m: 121 + (e.pk || []).length * 0.6,
        lab: 'FT',
        t: `${w} ${L1 ? 'go through' : 'win'} ${Math.max(...e.pen)}-${Math.min(...e.pen)} on penalties${L1 ? `, ${aggNow(e, L1, sc).x}-${aggNow(e, L1, sc).y} on aggregate` : ''}.${st}`,
        sc: [...sc],
        k: 'x'
      });
    }
  }
  return out;
}
// The last minute a replay runs to.
export const endOf = e => {
  const L = lines(e);
  return L[L.length - 1].m;
};
