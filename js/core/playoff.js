// Play-offs: in Division One and below, the top two go up and clubs 3rd to 6th play off for the
// third place. Two-legged semi-finals (3rd v 6th, 4th v 5th; the higher-placed club at home in
// the second leg, extra time and penalties there if level on aggregate, no away goals), then a
// one-off final at a neutral ground. Weeks 42, 43 and 44 (see LW and END in data.js).
// S.po = { yr, d: [null, div 1, div 2] }, each { s: [semi, semi], f: final or null, w: winner }.
// A tie is { h: higher-placed club, a: lower, r: [results { h, hg, ag, et, pen, wk }], w }.
import { cardLines } from './cards.js';
import { DIV, END, LW, PZ, theDiv } from './data.js';
import { playG, shotLine, standings } from './match.js';
import { book } from './finance.js';
import { club, me, msg } from './model.js';
import { S } from './state.js';
import { tieTactics } from './tactics.js';
import { fmtD, money, wkDate } from './util.js';

export const PO = { s1: LW + 1, s2: LW + 2, f: END, prize: 5, f1: 1.1, fin: 1.6 };
const divs = () => S.fx.map((_, d) => d).filter(d => d > 0);
// The play-offs of this season, drawn from the final tables (at the end of week 41, or on the
// next week for a save made before this feature).
export function startPo() {
  if (S.po && S.po.yr === S.yr) return S.po;
  S.po = { yr: S.yr, d: [] };
  for (const d of divs()) {
    const t = standings(d).map(c => c.id);
    S.po.d[d] = {
      s: [
        { h: t[2], a: t[5], r: [] },
        { h: t[3], a: t[4], r: [] }
      ],
      f: null,
      w: null
    };
  }
  const mine = poOf(S.hc),
    c = me();
  msg(
    'The play-offs',
    `${divs()
      .map(d => {
        const P = S.po.d[d];
        return `${DIV[d]}: ${P.s.map(x => `${club(x.h).nm} v ${club(x.a).nm}`).join(', ')}.`;
      })
      .join(
        '\n'
      )}\n\nThe top two in each division are promoted. Clubs 3rd to 6th play two-legged semi-finals on ${fmtD(wkDate(S.yr, PO.s1))} and ${fmtD(wkDate(S.yr, PO.s2))}, the higher-placed club at home in the second leg, then a final at a neutral ground on ${fmtD(wkDate(S.yr, PO.f))}. The winner takes the third promotion place.${mine ? `\n\n${c.nm} are in the ${DIV[c.d]} play-offs.` : ''}`,
    null,
    'm'
  );
  return S.po;
}
export const poOn = () => !!(S.po && S.po.yr === S.yr);
// A club's tie still to be decided: { d, k: 's' or 'f', t } or null.
export function poOf(cid) {
  if (!poOn()) return null;
  for (const d of divs()) {
    const P = S.po.d[d];
    if (!P) continue;
    if (P.f && P.f.w == null && (P.f.h === cid || P.f.a === cid)) return { d, k: 'f', t: P.f };
    for (const t of P.s) if (t.w == null && (t.h === cid || t.a === cid)) return { d, k: 's', t };
  }
  return null;
}
// The play-off winner in division d this season, or null.
export const poWinner = d => (poOn() && S.po.d[d] ? S.po.d[d].w : null);
const agg = t => {
  const g = { [t.h]: 0, [t.a]: 0 };
  for (const r of t.r) {
    g[r.h] += r.hg;
    g[r.h === t.h ? t.a : t.h] += r.ag;
  }
  return g;
};
export const aggOf = agg;
// Play this week's play-off matches (weeks 42-44). Returns true if any were played. A
// generator, so your match can stop at half-time (and before extra time) like a cup tie; the
// matches keep their order, yours among them. poWeek runs it straight through.
export function poWeek() {
  const g = poG();
  let r = g.next();
  while (!r.done) r = g.next(null);
  return r.value;
}
function* run(h, a, d, cup) {
  const g = playG(h, a, 0, d, cup);
  let n = g.next();
  while (!n.done) n = g.next(yield n.value);
  return n.value;
}
export function* poG() {
  if (S.wk < PO.s1 || S.wk > PO.f) return false;
  startPo();
  let any = false;
  for (const d of divs()) {
    const P = S.po.d[d];
    if (!P) continue;
    if (S.wk === PO.s1 || S.wk === PO.s2)
      for (const t of P.s) {
        const leg2 = S.wk === PO.s2,
          [h, a] = leg2 ? [t.h, t.a] : [t.a, t.h];
        if (t.r.length !== (leg2 ? 1 : 0)) continue;
        const g = agg(t);
        tieTactics(h, a, S.wk * 7 + d);
        const res = yield* run(h, a, d, {
          et: leg2,
          lv: leg2 ? g[a] - g[h] : 0,
          f: PO.f1,
          po: true,
          nm: leg2 ? 'Play-off semi-final, second leg' : 'Play-off semi-final, first leg'
        });
        t.r.push({ h, hg: res.hg, ag: res.ag, et: res.et, pen: res.pen, wk: S.wk });
        if (leg2) {
          const G = agg(t);
          t.w = G[t.h] > G[t.a] ? t.h : G[t.a] > G[t.h] ? t.a : res.pen[0] > res.pen[1] ? h : a;
        }
        if (h === S.hc || a === S.hc)
          report(d, t, res, leg2 ? 'Play-off semi-final, second leg' : 'Play-off semi-final, first leg');
        any = true;
      }
    if (S.wk === PO.s2 && P.s.every(t => t.w != null)) {
      // The higher-placed of the two winners is named first; the final is at a neutral ground.
      const [x, y] = P.s.map(t => t.w),
        t = standings(d).map(c => c.id);
      P.f = t.indexOf(x) < t.indexOf(y) ? { h: x, a: y, r: [] } : { h: y, a: x, r: [] };
    }
    if (S.wk === PO.f && P.f && !P.f.r.length) {
      const t = P.f;
      tieTactics(t.h, t.a, S.wk * 7 + d);
      const res = yield* run(t.h, t.a, d, { et: true, nu: true, f: PO.fin, po: true, nm: 'Play-off final' });
      t.r.push({ h: t.h, hg: res.hg, ag: res.ag, et: res.et, pen: res.pen, wk: S.wk });
      t.w = res.hg > res.ag ? t.h : res.ag > res.hg ? t.a : res.pen[0] > res.pen[1] ? t.h : t.a;
      P.w = t.w;
      const pz = PO.prize * PZ[d];
      club(t.w).bal += pz;
      if (t.w === S.hc) book('po', pz);
      if (t.h === S.hc || t.a === S.hc) report(d, t, res, 'Play-off final', pz);
      any = true;
    }
  }
  if (S.wk === PO.f) {
    const ws = divs().filter(d => S.po.d[d] && S.po.d[d].w != null);
    if (ws.length)
      msg(
        'Play-off finals',
        ws
          .map(
            d =>
              `${club(S.po.d[d].w).nm} won the ${DIV[d]} play-off final and are promoted to ${theDiv(d - 1)}.`
          )
          .join('\n'),
        null,
        'm'
      );
  }
  return any;
}
const score = r => `${r.hg}-${r.ag}${r.et ? ' aet' : ''}${r.pen ? ` (${r.pen[0]}-${r.pen[1]} pens)` : ''}`;
function report(d, t, res, what, pz) {
  const r = t.r[t.r.length - 1],
    home = r.h === S.hc,
    side = home ? 0 : 1,
    away = r.h === t.h ? t.a : t.h,
    opp = home ? away : r.h,
    mine = res.sc.filter(x => x[2] === side).map(x => `${x[0]} ${x[1]}'`),
    g = agg(t),
    leg1 = t.r.length === 1 && what.includes('first leg');
  let out = '';
  if (leg1) out = `The second leg is on ${fmtD(wkDate(S.yr, PO.s2))}.`;
  else if (t.w === S.hc)
    out =
      what === 'Play-off final'
        ? `${me().nm} are promoted to ${theDiv(d - 1)}!`
        : `Through to the play-off final on ${fmtD(wkDate(S.yr, PO.f))}.`;
  else out = `Out of the play-offs. ${club(t.w).nm} go through.`;
  msg(
    `${what}: ${club(r.h).nm} ${score(r)} ${club(away).nm}`,
    `${what === 'Play-off final' ? 'Played at a neutral ground' : home ? 'Played at home' : 'Played away'} on ${fmtD(wkDate(S.yr, S.wk))}.${t.r.length === 2 ? ` Aggregate: ${club(t.h).nm} ${g[t.h]}-${g[t.a]} ${club(t.a).nm}.` : ''} ${out}${mine.length ? '\nYour scorers: ' + mine.join(', ') : ''}${cardLines(res.cd, side, club(opp).nm)}${shotLine(res.st, side)}\nAttendance: ${res.att.toLocaleString('en-GB')}\nYour share of the gate: ${money(res.gate)}${pz && t.w === S.hc ? `\nPrize money: ${money(pz)}` : ''}`,
    res.cid ? { k: 'cm', id: res.cid } : null,
    'm'
  );
}
