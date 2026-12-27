// Pre-season friendlies (FR in data.js): yours only, arranged on the Fixtures screen for the
// Saturdays of weeks FR.wks. S.fr {yr, g: [{w, k, o}]}: k h (a smaller club at your ground), a (a
// bigger club's ground, for a fee) or t (a tour: a background league's club, at your cost), o the
// opponent. The offers come from hsh, so they read the same however often the screen is drawn,
// and nothing here draws on rnd until a friendly is played: a career that arranges none plays as
// before. Nothing counts (playG's fr branch): no table, stats, form, bans or bonuses. Injuries and
// tiredness stand; each friendly a new signing plays takes 1/FR.settle off his first season's
// settling (p.sf, cleared each summer); everyone who plays gains FR.mo morale; you learn about the
// opponent's players as in any match (seen).
import { BG, DIV, FR } from './data.js';
import { crowdEst, play, playG, shotLine } from './match.js';
import { cardLines } from './cards.js';
import { byId, club, isEu, me, msg } from './model.js';
import { push } from './morale.js';
import { hsh, rnd, shuf } from './rng.js';
import { S } from './state.js';
import { tieTactics } from './tactics.js';
import { fmtD, money, wkDate } from './util.js';
import { head } from './finance.js';

export const KIND = {
  h: { n: 'At home to a smaller club', s: 'home' },
  a: { n: 'Away at a bigger club', s: 'away' },
  t: { n: 'A tour abroad', s: 'tour' }
};
const list = () => (S.fr && S.fr.yr === S.yr ? S.fr.g : []);
export const frAt = w => list().find(f => f.w === w) || null;
// Home and away sides of an arranged friendly.
export const sides = f => (f.k === 'h' ? [S.hc, f.o] : [f.o, S.hc]);
export const frFee = () => FR.fee[me().d] ?? FR.fee.at(-1);
export const frTour = () => FR.tour[me().d] ?? FR.tour.at(-1);

// The three offers for the Saturday of week w: [kind, club id] (a kind with no club is left out).
export function frOffers(w) {
  if (S.hc < 0) return [];
  const c = me(),
    used = new Set(
      list()
        .filter(f => f.w !== w)
        .map(f => f.o)
    ),
    pickOf = (cs, n) => {
      const o = cs.filter(x => x.id !== S.hc && !used.has(x.id)).sort((x, y) => x.id - y.id);
      return o.length ? o[Math.floor(hsh(S.yr * 7919 + w * 104729 + S.hc * 31 + n) * o.length)].id : null;
    },
    eng = S.cl.filter(x => x.id !== S.hc),
    small = eng.filter(x => (x.d === c.d && x.rep < c.rep) || x.d === c.d + 1),
    big = eng.filter(x => (x.d === c.d && x.rep > c.rep) || x.d === c.d - 1),
    lowest = eng
      .slice()
      .sort((x, y) => y.d - x.d || x.rep - y.rep)
      .slice(0, 5),
    highest = eng
      .slice()
      .sort((x, y) => x.d - y.d || y.rep - x.rep)
      .slice(0, 5),
    tours = (S.bg || []).filter(x => !isEu(x) && x.d === 0);
  return [
    ['h', pickOf(small.length ? small : lowest, 1)],
    ['a', pickOf(big.length ? big : highest, 2)],
    ['t', pickOf(tours, 3)]
  ].filter(([, o]) => o != null);
}
// Why the friendly for week w can't be arranged or called off now ('' if it can).
export function frWhy(w) {
  if (S.hc < 0) return "You're not managing a club.";
  if (!FR.wks.includes(w)) return 'Friendlies are for pre-season.';
  if (S.wk >= w) return 'Too late for that Saturday.';
  return '';
}
export function arrange(w, k) {
  if (frWhy(w)) return false;
  const o = frOffers(w).find(x => x[0] === k);
  if (!o) return false;
  if (!S.fr || S.fr.yr !== S.yr) S.fr = { yr: S.yr, g: [] };
  S.fr.g = S.fr.g.filter(f => f.w !== w);
  S.fr.g.push({ w, k, o: o[1] });
  S.fr.g.sort((x, y) => x.w - y.w);
  return true;
}
export function callOff(w) {
  if (frWhy(w) || !frAt(w)) return false;
  S.fr.g = S.fr.g.filter(f => f.w !== w);
  return true;
}
// What a friendly should bring in (less, a cost): the home gate at the expected crowd, the fee, or
// the tour's cost.
export function frEst(k, o) {
  const c = me();
  return k === 'a'
    ? frFee()
    : k === 't'
      ? -frTour()
      : Math.round(crowdEst(c, club(o)) * FR.crowd * (c.tp + head(c)));
}
// What friendlies still to play should bring in (the forecast, finance.js fcast): the fee, less
// the tour's cost, plus a home gate at the expected crowd.
export function frCash() {
  if (S.hc < 0) return 0;
  let n = 0;
  for (const f of list()) {
    if (f.w <= S.wk || f.r) continue;
    n += frEst(f.k, f.o);
  }
  return n;
}
// This Saturday's friendly, if there is one (season.js restG, weeks FR.wks).
// The AI clubs' friendlies: each English AI club plays one with chance FR.ai, paired at random
// (never with you or your opponent that day), through play like any match (cup.fr: no table,
// records or money there). The home club keeps the gate; whoever played gains settling, a little
// morale and, in tire, sharpness.
export function aiFr() {
  const f = S.hc >= 0 ? frAt(S.wk) : null,
    skip = new Set([S.hc, f ? f.o : -9]),
    cs = shuf(S.cl.filter(c => !skip.has(c.id) && rnd() < FR.ai));
  for (let i = 0; i + 1 < cs.length; i += 2) {
    const h = cs[i],
      a = cs[i + 1];
    tieTactics(h.id, a.id, 600 + S.wk);
    const r = play(h.id, a.id, 0, h.d, { fr: 1, nm: 'Friendly', f: FR.crowd });
    h.bal += r.gate;
    for (const id of r.pa.flat()) {
      const p = byId(id);
      if (!p) continue;
      p.sf = (p.sf || 0) + 1;
      push(p, FR.mo, 'fr');
    }
  }
}
export function* frG() {
  if (S.hc < 0) return;
  const f = frAt(S.wk);
  if (!f || f.r || !club(f.o)) return;
  const [h, a] = sides(f),
    o = club(f.o),
    c = me();
  tieTactics(h, a, 500 + S.wk);
  const cup = { fr: 1, nm: 'Friendly', f: FR.crowd };
  // Abroad: a crowd to read about, no gate for anyone.
  if (f.k === 't') cup.att0 = Math.round(1500 + o.rep * 400 * (0.8 + 0.4 * hsh(S.yr * 13 + o.id)));
  const g = playG(h, a, 0, c.d, cup);
  let n = g.next();
  while (!n.done) n = g.next(yield n.value);
  const r = n.value,
    side = h === S.hc ? 0 : 1;
  // The money: your gate at home, their fee away (paid by them), the tour's cost abroad.
  let cash = 0;
  if (f.k === 'h') {
    cash = r.gate;
    c.bal += cash;
  } else if (f.k === 'a') {
    cash = frFee();
    club(h).bal += r.gate - cash;
    c.bal += cash;
  } else {
    cash = -frTour();
    c.bal += cash;
  }
  if (cash > 0) S.f.fr = (S.f.fr || 0) + cash;
  else S.f.frt = (S.f.frt || 0) - cash;
  // Settling in and morale for the players who got a game.
  const set = [];
  for (const id of r.pl) {
    const p = S.pl.find(x => x.id === id);
    if (!p) continue;
    p.sf = (p.sf || 0) + 1;
    if (p.js === S.yr && p.sf <= FR.settle) set.push(p.l);
    push(p, FR.mo, 'fr');
  }
  f.r = [r.hg, r.ag];
  const sc = r.sc.filter(x => x[2] === side).map(x => `${x[0]} ${x[1]}'`),
    inj = r.inj.filter(x => x[3] === side),
    where =
      f.k === 'h' ? 'at home' : f.k === 'a' ? `at ${o.nm}` : `on tour in ${BG.lg[o.lg]?.nm || 'Europe'}`;
  msg(
    `Friendly: ${club(h).nm} ${r.hg}-${r.ag} ${club(a).nm}`,
    `Played on ${fmtD(wkDate(S.yr, S.wk))} ${where}. It counts for nothing in the table or the records.${sc.length ? '\nYour scorers: ' + sc.join(', ') : ''}${inj.length ? '\nInjured: ' + inj.map(([nm, mi, sub]) => `${nm} ${mi}' (${sub ? 'replaced by ' + sub : 'no substitute, played with ten'})`).join(', ') : ''}${cardLines(r.cd, side, o.nm)}${shotLine(r.st, side)}\nAttendance: ${r.att.toLocaleString('en-GB')}\n${cash >= 0 ? `${f.k === 'a' ? 'Appearance fee from ' + o.nm : 'Gate receipts'}: ${money(cash)}` : `Cost of the tour: ${money(-cash)}`}${set.length ? `\nSettling in: ${set.join(', ')}.` : ''}\nYou know more about their players now.`,
    r.cid ? { k: 'cm', id: r.cid } : null,
    'm'
  );
}
// For the Fixtures screen: the friendly's line, as text.
export const frLine = f => {
  const [h, a] = sides(f);
  return `${club(h).nm} v ${club(a).nm}${f.r ? ` ${f.r[0]}-${f.r[1]}` : ''}`;
};
export const frDiv = o => (o.lg ? BG.lg[o.lg]?.nm || '' : DIV[o.d]);
