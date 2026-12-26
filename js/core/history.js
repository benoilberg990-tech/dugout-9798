// History: each season's record (S.hi), the awards, club records (S.cr) and your career.
// Written at the end of the season (seasonRecord, from review at END, before the summer moves
// clubs between divisions) and as matches and transfers happen (clubRec, feeRec). Nothing here
// draws from rnd or changes a result. Names are kept as text, so a player who has retired or a
// club's record still reads after he has gone.
import { DIV } from './data.js';
import { club, divs, expOf, me, nm } from './model.js';
import { S } from './state.js';
import { age, ord } from './util.js';
import { CUP, KEYS, fin, on } from './cup.js';
import { poWinner } from './playoff.js';

// Awards: player of the season (best average league rating, at least `min` league games), young
// player of the season (the same, `young` or under on the last day of the season), and the top
// scorer (league goals; ties go to fewer games). Your club's record tallies at most `keep` players.
export const HI = { min: 20, young: 21, keep: 40 };
// Manager of the season (mos): the places his club finished above where its standing said it
// would (expOf), plus ch for the title or up for promotion; rep added to your reputation if you
// win it. Team of the season: a 4-4-2 (TOS slots, position and side), each the best average league
// rating in his natural position at HI.min league games or more.
export const MOS = { ch: 3, up: 2, rep: 0.3 };
export const TOS = [
  ['G', ''],
  ['D', 'L'],
  ['D', 'C'],
  ['D', 'C'],
  ['D', 'R'],
  ['M', 'L'],
  ['M', 'C'],
  ['M', 'C'],
  ['M', 'R'],
  ['F', ''],
  ['F', '']
];
const avg = p => (p.rn ? p.rt / p.rn / 10 : 0);
const tag = p => ({ id: p.id, n: nm(p), c: p.c, cn: club(p.c).nm });
function awards(d) {
  const ps = S.pl.filter(p => p.c >= 0 && club(p.c).d === d && !club(p.c).lg && (p.rn || p.sg)),
    by = (a, f) => a.slice().sort(f)[0],
    rated = ps.filter(p => p.rn >= HI.min),
    best = (a, f) => (a.length ? by(a, f) : null),
    pot = best(rated, (a, b) => avg(b) - avg(a) || b.sg - a.sg),
    ypy = best(
      rated.filter(p => age(p) <= HI.young && p !== pot), // a second name, not the same one twice
      (a, b) => avg(b) - avg(a) || b.sg - a.sg
    ),
    ts = best(
      ps.filter(p => p.sg),
      (a, b) => b.sg - a.sg || a.rn - b.rn || avg(b) - avg(a)
    );
  // Team of the season: slot by slot, the best rated left in his natural position.
  const used = new Set(),
    tm = TOS.map(([p, sd]) => {
      const x = best(
        rated.filter(q => !used.has(q) && q.p === p && (!sd || (q.s || 'C') === sd)),
        (a, b) => avg(b) - avg(a) || b.rn - a.rn || a.id - b.id
      );
      if (!x) return null;
      used.add(x);
      return { ...tag(x), v: Math.round(avg(x) * 100) / 100, ps: p + sd };
    });
  return {
    tm,
    pot: pot && { ...tag(pot), v: Math.round(avg(pot) * 100) / 100, g: pot.rn },
    ypy: ypy && { ...tag(ypy), v: Math.round(avg(ypy) * 100) / 100, g: ypy.rn, ag: age(ypy) },
    ts: ts && { ...tag(ts), v: ts.sg, g: ts.rn }
  };
}
// Manager of the season in a division (table t, promoted clubs up): the club furthest above its
// expected place, the higher finisher on a tie; its manager (you, or S.mg's). None if vacant.
function mos(d, t, up) {
  let b = null;
  t.forEach((c, i) => {
    const m = c.id === S.hc ? null : (S.mg || []).find(x => x.c === c.id);
    if (c.id !== S.hc && !m) return;
    const v = expOf(c, t) - (i + 1) + (i === 0 ? MOS.ch : up.includes(c) ? MOS.up : 0);
    if (!b || v > b.v)
      b = { v, c: c.id, cn: c.nm, n: m ? m.f + ' ' + m.l : S.mgr || 'You', me: !m, pos: i + 1 };
  });
  return b;
}
// Who won each cup and who lost the final (null if the cup was not played).
function cups() {
  if (!on()) return null;
  const o = {};
  for (const k of KEYS) {
    const f = S.cup[k].rd[fin()] && S.cup[k].rd[fin()][0];
    o[k] =
      f && f.w != null
        ? { w: f.w, wn: club(f.w).nm, r: f.w === f.h ? f.a : f.h, rn: club(f.w === f.h ? f.a : f.h).nm }
        : null;
  }
  // The European finals (europe.js; read from S.eu and S.cw here, as history comes before them):
  // o.e the European Cup, o.w the Cup Winners' Cup. wf, rf: the winner or runner-up is a foreign
  // club (its id may later belong to another club).
  for (const [k, sk, F] of [
    ['e', 'eu', 4],
    ['w', 'cw', 3]
  ]) {
    const E = S[sk],
      ef = E && E.yr === S.yr && E.rd[F] && E.rd[F][0];
    if (!ef || ef.w == null) continue;
    const r = ef.w === ef.h ? ef.a : ef.h;
    o[k] = {
      w: ef.w,
      wn: club(ef.w).nm,
      r,
      rn: club(r).nm,
      wf: club(ef.w).lg ? 1 : 0,
      rf: club(r).lg ? 1 : 0
    };
  }
  return o;
}
const cl = c => ({ id: c.id, n: c.nm });
// The season's record, once (a second call in the same season changes nothing).
export function seasonRecord(T, upOf) {
  S.hi ||= [];
  if (S.hi.some(h => h.yr === S.yr)) return S.hi.find(h => h.yr === S.yr);
  const last = divs().length - 1,
    cu = cups();
  const h = {
    yr: S.yr,
    d: divs().map(d => {
      const t = T[d],
        up = upOf(d, t),
        pw = poWinner(d);
      return {
        n: DIV[d],
        ch: { ...cl(t[0]), p: t[0].t[6] },
        ru: cl(t[1]),
        up: up.map(cl),
        po: pw != null ? cl(club(pw)) : null,
        dn: d < last ? t.slice(17).map(cl) : [],
        mos: mos(d, t, up),
        ...awards(d)
      };
    }),
    cu
  };
  // Your manager of the season award lifts your reputation a little.
  if (S.hc >= 0 && h.d.some(x => x.mos && x.mos.me) && S.mrep != null)
    S.mrep = +Math.min(20, S.mrep + MOS.rep).toFixed(1);
  // Your season: club, division, place, points, and what you won (none if out of work at the end).
  if (S.hc < 0) {
    S.hi.push(h);
    return h;
  }
  const c = me(),
    t = T[c.d],
    pos = t.findIndex(x => x.id === S.hc) + 1,
    hon = [];
  if (pos === 1) hon.push(`${DIV[c.d]} champions`);
  else if (upOf(c.d, t).includes(c)) hon.push(pos > 2 ? 'Promoted through the play-offs' : 'Promoted');
  if (cu) for (const k of KEYS) if (cu[k] && cu[k].w === S.hc) hon.push(`${CUP[k].n} winners`);
  if (cu && cu.e && cu.e.w === S.hc) hon.push('European Cup winners');
  if (cu && cu.w && cu.w.w === S.hc) hon.push("Cup Winners' Cup winners");
  if (c.d < last && pos >= 18) hon.push('Relegated');
  h.me = { c: c.id, n: c.nm, d: c.d, pos, p: c.t[6], hon, mgr: S.mgr || '' };
  S.hi.push(h);
  return h;
}
// The review lines for the awards of your division and every division's player of the season.
export function awardLines(h) {
  const yours = p => (p && p.c === S.hc ? ' (yours)' : ''),
    L = [];
  for (const x of h.d) {
    if (x.pot)
      L.push(
        `${x.n} player of the season: ${x.pot.n}, ${x.pot.cn}${yours(x.pot)}, average rating ${x.pot.v.toFixed(2)}.`
      );
    if (x.ypy)
      L.push(`${x.n} young player of the season: ${x.ypy.n}, ${x.ypy.cn}${yours(x.ypy)}, aged ${x.ypy.ag}.`);
    if (x.ts) L.push(`${x.n} top scorer: ${x.ts.n}, ${x.ts.cn}${yours(x.ts)}, ${x.ts.v} league goals.`);
    if (x.mos)
      L.push(
        `${x.n} manager of the season: ${x.mos.me ? 'you' : x.mos.n}, ${x.mos.cn}, ${ord(x.mos.pos)}${x.mos.me ? ` (worth a little to your reputation)` : ''}.`
      );
    if (x.tm && x.tm.some(Boolean))
      L.push(
        `${x.n} team of the season: ${x.tm
          .filter(Boolean)
          .map(p => `${p.n} (${p.cn})`)
          .join(', ')}.`
      );
  }
  return L;
}
// Club records, for every English club, from when records began (S.crs, the season they
// started): biggest win and heaviest defeat (by margin, then goals scored), record crowd, record
// fee paid and received. Each is [value, ...detail].
function start() {
  if (!S.cr) {
    S.cr = {};
    S.crs = S.yr;
  }
}
export const crOf = cid => {
  start();
  return S.cr[cid] || (S.cr[cid] = {});
};
const better = (a, b) => !b || a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);
// k: 'lg' a league match, 'l' or 'c' a cup tie (CUP keys), 'po' a play-off, 'e' or 'w' a European
// tie, 'ef' or 'wf' a European final. nu: at a neutral ground (a final), so no ground record.
export function clubRec(h, a, hg, ag, att, k, nu) {
  const ch = club(h),
    ca = club(a);
  if (ch.lg && ca.lg) return;
  const at = [S.yr, S.wk, k];
  for (const [me0, op, gf, ga] of [
    [h, a, hg, ag],
    [a, h, ag, hg]
  ]) {
    if (club(me0).lg) continue; // records are for English clubs (a European opponent's aren't kept)
    const r = crOf(me0);
    if (gf > ga) {
      const w = [gf - ga, gf, ga, op, me0 === h ? 'h' : 'a', ...at];
      if (better(w, r.bw)) r.bw = w;
    } else if (ga > gf) {
      const l = [ga - gf, ga, gf, op, me0 === h ? 'h' : 'a', ...at];
      if (better(l, r.bl)) r.bl = l;
    }
  }
  if (ch.lg || k === 'ef' || nu) return; // a crowd abroad or at a neutral final isn't a ground record
  const r = crOf(h);
  if (!r.att || att > r.att[0]) r.att = [att, a, ...at];
}
// A transfer fee: the record paid by the buying club and received by the selling one.
export function feeRec(p, from, to, fee) {
  if (!fee) return;
  if (to >= 0 && !club(to).lg) {
    const r = crOf(to);
    if (!r.buy || fee > r.buy[0]) r.buy = [fee, nm(p), from >= 0 ? club(from).nm : '', S.yr];
  }
  if (from >= 0 && !club(from).lg) {
    const r = crOf(from);
    if (!r.sell || fee > r.sell[0]) r.sell = [fee, nm(p), club(to).nm, S.yr];
  }
}
// Your clubs' appearances and goals (league and cup) under you, added each summer from the season
// just played: cid -> pid -> [name, apps, goals, first season, last season]. Players who have left
// stay. Kept to the HI.keep busiest.
export function tally(p, cid) {
  const apps = (p.sa || 0) + (p.ca || 0),
    gls = (p.sg || 0) + (p.cg || 0);
  if (!apps) return;
  const r = crOf(cid),
    T = (r.tp ||= {}),
    x = (T[p.id] ||= [nm(p), 0, 0, S.yr, S.yr]);
  x[0] = nm(p);
  x[1] += apps;
  x[2] += gls;
  x[4] = S.yr;
}
export function trimTally(cid) {
  const T = crOf(cid).tp;
  if (!T) return;
  const ids = Object.keys(T);
  if (ids.length <= HI.keep) return;
  const keep = new Set([
    ...ids.sort((a, b) => T[b][1] - T[a][1]).slice(0, HI.keep / 2),
    ...ids.sort((a, b) => T[b][2] - T[a][2] || T[b][1] - T[a][1]).slice(0, HI.keep / 2)
  ]);
  for (const id of ids) if (!keep.has(id)) delete T[id];
}
// The roll of honour: for each club that has won anything since records began, its titles by
// division (t[d]) and cups (l, c; e, w the European ones), most decorated first.
export function honours() {
  const o = {},
    get = (id, n) => (o[id] ||= { id, n, t: [], l: 0, c: 0, e: 0, w: 0 });
  for (const h of S.hi || []) {
    h.d.forEach((x, d) => {
      const r = get(x.ch.id, x.ch.n);
      r.t[d] = (r.t[d] || 0) + 1;
    });
    if (h.cu) for (const k of KEYS) if (h.cu[k]) get(h.cu[k].w, h.cu[k].wn)[k]++;
    if (h.cu && h.cu.e && !h.cu.e.wf) get(h.cu.e.w, h.cu.e.wn).e++; // English winners only
    if (h.cu && h.cu.w && !h.cu.w.wf) get(h.cu.w.w, h.cu.w.wn).w++;
  }
  // Weighted only to order the list: a top-flight title first, then cups, then lower titles.
  const w = r =>
    (r.t[0] || 0) * 100 +
    (r.e || 0) * 50 +
    (r.w || 0) * 20 +
    (r.l + r.c) * 10 +
    (r.t[1] || 0) * 3 +
    (r.t[2] || 0);
  return Object.values(o).sort((a, b) => w(b) - w(a) || a.n.localeCompare(b.n));
}
