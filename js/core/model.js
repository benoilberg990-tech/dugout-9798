import { A, AT, DM, FM, GKONLY, HOME, W } from './data.js';
import { clamp, hsh, r50 } from './rng.js';
import { S } from './state.js';
import { clearKC, key, xi } from './team.js';
import { age, fmtD, money, now, roundFee } from './util.js';

export const showA = p => AT.map((n, i) => i).filter(i => p.p === 'G' || !GKONLY.includes(i));
export const settle = p =>
  p.js === S.yr && !HOME.includes(p.n) ? clamp((12 - p.a[A.adp]) * 0.05, 0, 0.45) : 0;
// Morale (p.mo, 1-20, missing = 10): at the extremes it adds or takes off MOR.eff of ability in
// a match. The rules that move it are in morale.js.
export const MOR = { eff: 0.5, vlow: 5 };
export const moOf = p => p.mo ?? 10;
export const moEff = p => (p.mo == null ? 0 : clamp((p.mo - 10) / 10, -1, 1) * MOR.eff);
export const moWord = mo =>
  mo >= 16 ? 'Superb' : mo >= 12.5 ? 'Good' : mo >= 8 ? 'Fine' : mo >= MOR.vlow ? 'Low' : 'Very low';
export const fmOf = c => (FM[c.fm] ? c.fm : '4-4-2');
export const club = id => S.cl[id],
  me = () => S.cl[S.hc],
  byId = id => S.pl.find(p => p.id === id),
  nm = p => p.f + ' ' + p.l;
export const squad = cid => S.pl.filter(p => p.c === cid);
// A club's weekly wage bill. On loan: the borrowing club pays its share, his own club the rest.
export const loanW = p => Math.round(p.w * p.lo.ws);
// Weekly wage bill: players (a loan splits his wage) and, for your club, your backroom staff.
export const bill = cid =>
  S.pl.reduce(
    (s, p) => (p.c === cid ? s + (p.lo ? loanW(p) : p.w) : p.lo && p.lo.f === cid ? s + p.w - loanW(p) : s),
    cid === S.hc ? staffW() : 0
  );
// Backroom staff (hiring is in staff.js): co coach, ph physio, yo youth coach, quality 1-20.
// Your staff are S.st[role] {id, f, l, q, ag, w, ce}; an empty post works at STF.vac. AI clubs
// have no staff objects: their level comes from reputation (aiQ), and so does the typical
// staff bill (typ) inside every club's running costs. You pay your own staff instead, so with
// typical staff your money is as before.
export const ROLES = ['co', 'ph', 'yo'];
export const STF = { vac: 4, w10: 400, wg: 1.22, free: 10 };
export const sWage = q => r50(STF.w10 * STF.wg ** (q - 10));
// AI clubs' staff: better at bigger clubs, but only gently (Division Two about 8-9, Premier about
// 11-13), because all three roles push the same way and a steeper slope widened the gap between
// the divisions by about a point of team ability over four seasons.
export const aiQ = (c, k) =>
  clamp(Math.round(7.5 + c.rep * 0.3 + (hsh(c.id * 7 + ROLES.indexOf(k) + 1) - 0.5) * 4), 1, 20);
export const sQ = (cid, k) =>
  !(cid >= 0) ? STF.free : cid === S.hc && S.st ? (S.st[k] ? S.st[k].q : STF.vac) : aiQ(S.cl[cid], k);
export const typ = c => ROLES.reduce((t, k) => t + sWage(aiQ(c, k)), 0);
export const staffW = () =>
  S.st ? ROLES.reduce((t, k) => t + (S.st[k] ? S.st[k].w : 0), 0) : S.hc >= 0 ? typ(S.cl[S.hc]) : 0;
// What each role does at quality q (10 is average): coF young players' growth, deF older
// players' decline, coA ages 24-28 a year, phX a chance of an extra week healed, phS a chance a
// week's recovery stalls, phR injury risk, yoQ/yoP youth graduates' ability and potential.
export const coF = q => 1 + (q - 10) * 0.025;
export const deF = q => 1 - (q - 10) * 0.02;
export const coA = q => (q - 10) * 0.01;
export const phX = q => Math.max(0, (q - 10) * 0.03);
export const phS = q => Math.max(0, (10 - q) * 0.02);
export const phR = q => 1 - (q - 10) * 0.01;
export const yoQ = q => (q - 10) * 0.08;
export const yoP = q => (q - 10) * 0.12;
export const rateAs = (p, pos) => {
  const w = W[pos];
  let s = 0;
  for (let i = 0; i < w.length; i++) s += w[i] * p.a[i];
  return s;
};
export const rate = p => rateAs(p, p.p);
export const wageFor = r => 1200 * Math.exp(0.3 * (r - 9));
// Hidden gems: about 1 player in 100 is under-rated by the football world (g = 1.25 points of
// ability, which halves his price and takes about a third off his wage demand).
// Prices, wage demands and AI clubs go by kr, the rating everyone thinks he has; his stars and
// his play show the truth. The discount ends after a season of 15 or more league games.
export const kr = p => p.r - (p.g || 0);
export const gemRoll = (p, salt) => p.r >= 9 && p.r <= 15 && hsh(p.id * 7717 + salt) < 0.01;
// Your scout's range for a young player's potential, in ability points (null from 24, when
// potential is reached). It always contains his true potential.
export function potRange(p) {
  if (age(p) >= 24) return null;
  const est = p.pa + (hsh(p.id * 13 + S.yr) - 0.5) * 2.4;
  return [Math.max(p.r, est - 1.5), Math.min(20, est + 1.5)];
}
export const lastYear = p => p.c >= 0 && p.ce === S.yr + 1;
export function ev(p, e) {
  (p.h || (p.h = [])).push({ d: fmtD(now()), ...e });
  if (p.h.length > 20) p.h.shift();
}
export function toFree(p, w) {
  if (p.c >= 0) ev(p, { f: club(p.c).nm, to: '', fee: 0, w });
  p.c = -1;
  p.w = 0;
  p.ce = 0;
  p.ls = false;
  delete p.lp;
  delete p.lw;
  delete p.jd;
  delete p.mo;
  delete p.mx;
  delete p.mq;
  delete p.tq;
  clearKC();
}
export const avgR = p => (p.rn ? p.rt / p.rn / 10 : 0),
  fmtR = p => (p.rn ? avgR(p).toFixed(2) : '-');
export const formOf = p => {
  const m = p.mr || [];
  if (!m.length) return '';
  const a = m.reduce((t, x) => t + x, 0) / m.length;
  return a >= 7.6
    ? 'Superb'
    : a >= 7.1
      ? 'Very good'
      : a >= 6.7
        ? 'Good'
        : a >= 6.3
          ? 'Fair'
          : a >= 5.9
            ? 'Poor'
            : 'Very poor';
};
export function joined(p) {
  const c = p.c >= 0 ? club(p.c).nm : '';
  const e = (p.h || [])
    .slice()
    .reverse()
    .find(x => x.to === c && c && !x.ln);
  return e || null;
}
export function evText(e) {
  const fee = e.fee ? money(e.fee) : '';
  if (e.w === 'youth') return `Came through the youth team at ${e.to}`;
  if (e.ln === 1) return `Joined ${e.to} on loan from ${e.f}`;
  if (e.ln === 2) return `Returned to ${e.to} after a loan at ${e.f}`;
  if (!e.to) return e.w === 'end' ? `Contract with ${e.f} ended` : `Released by ${e.f}`;
  if (!e.f) return `Signed for ${e.to} as a free agent`;
  if (e.b) return `Joined ${e.to} from ${e.f} on a Bosman free transfer`;
  return `Joined ${e.to} from ${e.f}${fee ? ' for ' + fee : ' on a free transfer'}`;
}
export const blankF = () => ({
  gate: 0,
  tv: 0,
  para: 0,
  com: 0,
  spon: 0,
  prize: 0,
  cg: 0,
  cp: 0,
  sale: 0,
  wages: 0,
  run: 0,
  bld: 0,
  buy: 0,
  pay: 0
});
// The divisions in this world, top first (older saves have two until their next summer).
export const divs = () => [...new Set(S.cl.map(c => c.d))].sort((a, b) => a - b);
// Money by division: Premier, Division One, Division Two.
export const comm = c =>
  Math.round(c.d === 0 ? 14 * c.rep ** 3 : c.d === 1 ? 200 * c.rep ** 2 : 1500 + 80 * c.rep ** 2);
// Running costs, staff included; yours leave out the typical staff bill, as you pay your own
// staff through the wage bill.
export const runC = c =>
  Math.round(c.d === 0 ? 15000 + c.rep * 3500 : c.d === 1 ? 10000 + c.rep * 1000 : 3000 + c.rep * 500) -
  (c.id === S.hc ? typ(c) : 0);
// Overdraft limit. In its first season after relegation from the Premier Division (pc 2) a club's
// limit steps down evenly to Division One's, so the drop isn't overnight.
export const od = c => {
  const d0 = 2e6 + c.rep * 2e5,
    d1 = 1.5e5 + c.rep * 3e4;
  if (c.d === 2) return Math.round(5e4 + c.rep * 1e4);
  return Math.round(c.d === 0 ? d0 : c.pc >= 2 ? d0 - ((d0 - d1) * clamp(S.wk, 0, 41)) / 41 : d1);
};
export const base = c =>
  c.d === 0 ? 9000 + c.rep * 1200 : c.d === 1 ? 2500 + c.rep * 700 : 1500 + c.rep * 500;
export const posS = p => (p.p === 'G' ? 'GK' : p.p + (p.s ? ' (' + p.s + ')' : ''));
export const preOpen = () => now() >= Date.UTC(S.yr + 1, 0, 1);
// The six-month rule: a player who joins a club can't move to another for six months (every club;
// transfer listing doesn't lift it). jd is the date he joined; missing means free to move.
// Your shortlist: ids of players you're watching. Missing in older saves.
export const onShort = p => !!S.sl && S.sl.includes(p.id);
export function toggleShort(p) {
  const l = S.sl || (S.sl = []),
    i = l.indexOf(p.id);
  if (i < 0) l.push(p.id);
  else l.splice(i, 1);
}
export function freeFrom(p) {
  if (p.c < 0 || !p.jd) return 0;
  const d = new Date(p.jd);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 6, d.getUTCDate());
}
export const locked = p => now() < freeFrom(p);
export const canPre = p => p.c >= 0 && p.c !== S.hc && !p.lo && lastYear(p) && p.pre == null && preOpen();
export function msg(t, b, act) {
  S.msg.unshift({ id: ++S.mid, d: fmtD(now()), t, b, act: act || null, rd: false });
  if (S.msg.length > 150) S.msg.length = 150;
}
export function value(p) {
  const ag = age(p);
  let v = 30000 * Math.exp(0.55 * (kr(p) - 9));
  v *= ag <= 21 ? 1.2 : ag <= 27 ? 1 : ag <= 29 ? 0.85 : ag <= 31 ? 0.6 : 0.35;
  if (ag <= 23) v *= 1 + Math.max(0, p.pa - p.r) * 0.12;
  if (lastYear(p)) v *= 0.6;
  if (p.iw >= 6) v *= 0.8; // out for six weeks or more
  return roundFee(Math.max(5000, v));
}
// AI clubs: a listed player gets cheaper the longer nobody buys him (p.lw: when he was listed,
// counted in weeks across seasons; missing = just listed). A club in debt takes less too.
export const LIST = { wks: 8, early: 0.15, late: 0.3, debt: 0.15, cap: 0.35 };
export const wkAbs = () => S.yr * 52 + S.wk;
export const listedWks = p => (p.ls ? wkAbs() - (p.lw ?? wkAbs()) : 0);
export const listOff = p => (!p.ls ? 0 : listedWks(p) >= LIST.wks ? LIST.late : LIST.early);
export const offAsk = p => Math.min(LIST.cap, listOff(p) + (p.c >= 0 && club(p.c).bal < 0 ? LIST.debt : 0));
// Money sink: a Premier club with more than £10m in the bank pays more to sign and keep players,
// up to 40% more at £26m and above (AI clubs only).
export const RICH = { from: 10e6, per: 40e6, max: 0.4 };
export const rich = c =>
  c.d === 0 && c.id !== S.hc ? clamp((c.bal - RICH.from) / RICH.per, 0, RICH.max) : 0;
export function ask(p) {
  if (p.c < 0) return 0;
  let v = value(p);
  if (key(p)) v *= 1.35;
  return roundFee(v * (1 - offAsk(p)));
}
// What his club wants from you: the asking price, plus a premium when a higher-division club
// sells a first-team player down. This is the price the club answers bids against.
export function askOf(p, c = me()) {
  const a = ask(p);
  return p.c >= 0 && club(p.c).d < c.d && key(p) ? roundFee(a * 1.5) : a;
}
// Why the asking price differs from his value, in plain words (empty when it doesn't).
export function priceWhy(p, c = me()) {
  if (p.c < 0) return [];
  const sl = club(p.c),
    r = [];
  if (key(p)) r.push(`he's a regular in ${sl.nm}'s first team (+35%)`);
  if (sl.d < c.d && key(p))
    r.push(`they charge extra to sell a first-team player to a lower division (+50%)`);
  if (p.ls)
    r.push(
      listOff(p) === LIST.late
        ? `nobody has bought him in ${listedWks(p)} weeks on the transfer list (-${LIST.late * 100}%)`
        : `he's transfer listed (-${LIST.early * 100}%)`
    );
  if (sl.bal < 0) r.push(`${sl.nm} are in debt (-${LIST.debt * 100}%)`);
  if (listOff(p) + (sl.bal < 0 ? LIST.debt : 0) > LIST.cap)
    r.push(`discounts are capped at ${LIST.cap * 100}%`);
  return r;
}
// His likely wage with you, and how it sits against your wage budget.
export function wageFit(p, c = me()) {
  const w = demand(p, c),
    spare = c.wb - bill(c.id) + (p.c === c.id ? p.w : 0);
  return { w, spare, fits: w <= spare };
}
export function willing(p, c, s) {
  s = s ?? xi(c.id).str;
  let gap = kr(p) - s;
  if (p.c >= 0 && club(p.c).d < c.d) gap += 1.2;
  if (p.c < 0) gap -= 1;
  return hsh(p.id * 7919 + c.id * 104729 + S.yr * 31) >= clamp((gap - 1.5) * 0.3, 0, 0.95);
}
export function demand(p, c) {
  let b = wageFor(kr(p)) * DM[c.d];
  if (age(p) >= 32) b *= 0.85;
  if (p.c === c.id) return r50(Math.max(p.w * 1.05, b));
  const down = p.c >= 0 && club(p.c).d < c.d;
  return r50(Math.max(p.w * (down ? 0.9 : 1.1), b) * (p.c < 0 || lastYear(p) ? 1.2 : 1.05));
}
export const yrsPref = p => {
  const a = age(p);
  return a <= 23 ? 4 : a <= 28 ? 3 : a <= 31 ? 2 : 1;
};
export function scout(p) {
  const ag = age(p),
    est = p.pa + (hsh(p.id * 13 + S.yr) - 0.5) * 2.4;
  if (ag >= 30)
    return p.r >= 14
      ? 'Experienced and still a fine player, but past his peak.'
      : 'Past his best. A short-term option at most.';
  if (ag >= 25) return 'At his peak. What you see is what you get.';
  return est >= 17
    ? 'A rare talent who could become a superstar.'
    : est >= 15
      ? 'Has the potential to become a top player.'
      : est >= 13
        ? 'Could develop into a very good player.'
        : est >= 11
          ? 'Should become a decent squad player.'
          : 'Unlikely to improve much.';
}
