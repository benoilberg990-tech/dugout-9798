import { bonusWk, budB } from './contract.js';
import { A, ABR, AT, BG, CPT, DM, FM, FR, FWD, GKONLY, HOME, POS, REP, SC, TRN, W } from './data.js';
import { clamp, hsh, r50 } from './rng.js';
import { S } from './state.js';
import { clearKC, key, xi } from './team.js';
import { age, fmtD, money, now, roundFee } from './util.js';

export const showA = p => AT.map((n, i) => i).filter(i => p.p === 'G' || !GKONLY.includes(i));
// Settling in: a new arrival from abroad plays below himself in his first season, less with
// Adaptability, and a third less for each pre-season friendly he played (p.sf, friendly.js).
export const settle = p =>
  p.js === S.yr && !HOME.includes(p.n)
    ? clamp((12 - p.a[A.adp]) * 0.05, 0, 0.45) * (1 - Math.min(FR.settle, p.sf || 0) / FR.settle)
    : 0;
// Morale (p.mo, 1-20, missing = 10): at the extremes it adds or takes off MOR.eff of ability in
// a match. The rules that move it are in morale.js.
export const MOR = { eff: 0.5, vlow: 5 };
export const moOf = p => p.mo ?? 10;
// How well he leads: his Influence, moved CPT.mo a point of morale from 10.
export const lead = p => clamp(p.a[A.inf] + (moOf(p) - 10) * CPT.mo, 1, 20);
export const moEff = p => (p.mo == null ? 0 : clamp((p.mo - 10) / 10, -1, 1) * MOR.eff);
// Morale in talks with you (MOT), a point of morale from 10: your own player asks happy less a
// week, unhappy sad more, and at Very low won't renew (noRenew, market.js); another club's player
// unhappy there asks keen less to move and is keener (will off the gap in willing), a happy one
// stay more. Nothing changes for AI clubs' talks. rate: on his match rating (rateGame).
export const MOT = { happy: 0.008, sad: 0.012, keen: 0.008, stay: 0.005, will: 0.05, rate: 0.02 };
export function moTalk(p, c) {
  if (!c || c.id !== S.hc || p.mo == null || p.c < 0) return 1;
  const d = p.mo - 10;
  if (p.c === c.id) return 1 - d * (d >= 0 ? MOT.happy : MOT.sad);
  return 1 + d * (d < 0 ? MOT.keen : MOT.stay);
}
// Condition (p.fi, 0-100, missing = 100): fitness for his next match. Every match takes FIT.d
// less FIT.ds a point of Stamina off it for 90 minutes (26 at Stamina 0, 14 at 20), pro rata;
// each day back FIT.r plus FIT.rs a point of Stamina (a week is always enough after one match). Recovery is applied up to the next match
// day as soon as a round is played (recover in season.js), so p.fi always reads as at his next
// kick-off. Below 100 he plays FIT.k of ability a point lower (85% costs 0.75). During a match
// he tires at the same rate (strNow in match.js). FIT.warn: Match day warns below it.
export const FIT = { d: 26, ds: 0.6, r: 3.5, rs: 0.2, k: 0.05, min: 30, warn: 85 };
export const fiOf = p => p.fi ?? 100;
export const fiDrop = p => FIT.d - FIT.ds * p.a[A.sta];
// Recovery a day; your squad's a tenth faster under the Fitness training focus (TRN).
export const fiRec = p =>
  (FIT.r + FIT.rs * p.a[A.sta]) * (S.tf === 'F' && S.hc >= 0 && p.c === S.hc ? TRN.F.rec : 1);
export const fiEff = p => (p.fi == null ? 0 : (100 - p.fi) * FIT.k);
// Match sharpness (p.sh, 0-100, missing = sharp): SH.st at the start of each season, SH.g for 90
// minutes played (pro rata, friendlies too; tire in match.js), SH.l lost each league week
// (sharpWeek in season.js) down to SH.lo. Below 100 he plays SH.k of ability a point lower
// (70, the start and the floor, costs 0.3). Background and foreign clubs' players are not followed: always sharp.
export const SH = { st: 70, g: 10, l: 3, lo: 70, k: 0.01 };
export const shOf = p => p.sh ?? 100;
export const shEff = p => (p.sh == null ? 0 : (100 - p.sh) * SH.k);
export const shWord = sh => (sh >= 92 ? 'Sharp' : sh >= 78 ? 'Fairly sharp' : 'Rusty');
export function sharpen(p, mins) {
  if (p.sh == null) return;
  const v = p.sh + (SH.g * mins) / 90;
  if (v >= 100) delete p.sh;
  else p.sh = Math.round(v * 10) / 10;
}
// Every English and free player starts the season rusty (a new world, and each summer); one
// league week's lost edge (sharpWeek).
export function rusty() {
  for (const p of S.pl) if (p.c < 0 || !isBg(club(p.c))) p.sh = SH.st;
}
export function sharpWeek() {
  for (const p of S.pl) if (p.c < 0 || !isBg(club(p.c))) p.sh = Math.max(SH.lo, shOf(p) - SH.l);
}
export const moWord = mo =>
  mo >= 16 ? 'Superb' : mo >= 12.5 ? 'Good' : mo >= 8 ? 'Fine' : mo >= MOR.vlow ? 'Low' : 'Very low';
export const fmOf = c => (FM[c.fm] ? c.fm : '4-4-2');
// English clubs are S.cl[id]; background clubs (bg.js) S.bg[id - BG.base].
export const club = id => (id >= BG.base ? S.bg[id - BG.base] : S.cl[id]),
  me = () => S.cl[S.hc],
  // The division whose news you follow: yours, or out of work the one you last managed in (S.ld).
  myD = () => (S.hc >= 0 ? S.cl[S.hc].d : (S.ld ?? 0)),
  byId = id => ix().id.get(id),
  nm = p => p.f + ' ' + p.l;
// Who plays for whom, so squad(), bill() and byId() needn't scan every player. Built from S.pl
// when first wanted, in S.pl's order, and built again after a player changes club or loan
// (setC, or moved() after any other change) or the list itself changes (a new S or S.pl, or
// another length). Anything that sets p.c or p.lo, or adds or removes players, must use setC or
// call moved(); `tests/index.test.mjs` checks the lists against a full scan.
let IX = null;
export const moved = () => {
  IX = null;
};
export function setC(p, to) {
  if (p.c >= 0 && to !== p.c) cutSeason(p);
  p.c = to;
  IX = null;
}
// The season split by club. On every move, p.sp gains a row of his season totals so far
// [club, apps, goals, rating x10, rated games, assists] under the club he leaves ("(loan)" if he
// was there on loan); a row only if he has played since the last one. Cleared each summer
// (missing = no move this season). History only: nothing reads it for a result.
const LOANW = ' (loan)';
const atNm = p => club(p.c).nm + (p.lo && p.lo.f !== p.c ? LOANW : '');
const tot = p => [p.sa || 0, p.sg || 0, p.rt || 0, p.rn || 0, p.as || 0];
function cutSeason(p) {
  const t = tot(p),
    l = p.sp && p.sp.at(-1);
  if (t[0] === (l ? l[1] : 0) && t[3] === (l ? l[4] : 0)) return; // nothing played since
  (p.sp || (p.sp = [])).push([atNm(p), ...t]);
}
// This season's rows [club, apps, goals, average rating (0 = none; unrounded), assists], oldest first: one a
// club he played for, the last for his club now (or, a free agent, the club that let him go, if
// he played after his last recorded move: a save from before the split). `now` keeps a row for
// his current club with no games yet (the player screen).
export function seasonRows(p, now) {
  const out = [],
    row = (c, a, b) => {
      const rn = a[3] - b[3];
      out.push([c, a[0] - b[0], a[1] - b[1], rn ? (a[2] - b[2]) / rn / 10 : 0, a[4] - b[4]]);
    };
  let last = [0, 0, 0, 0, 0];
  for (const [c, ...t] of p.sp || []) {
    row(c, t, last);
    last = t;
  }
  const t = tot(p),
    more = t[0] > last[0] || t[3] > last[3],
    rel = p.c < 0 && (p.h || []).findLast(e => e.f && e.to === '');
  if (p.c >= 0 ? more || now : more && rel) row(p.c >= 0 ? atNm(p) : rel.f, t, last);
  return out;
}
function ix() {
  if (IX && IX.pl === S.pl && IX.n === S.pl.length) return IX;
  const by = new Map(),
    lo = new Map(),
    id = new Map(),
    add = (m, k, p) => {
      const a = m.get(k);
      if (a) a.push(p);
      else m.set(k, [p]);
    };
  for (const p of S.pl) {
    id.set(p.id, p);
    add(by, p.c, p);
    if (p.lo) add(lo, p.lo.f, p);
  }
  return (IX = { pl: S.pl, n: S.pl.length, by, lo, id });
}
// A copy: callers sort and change it.
export const squad = cid => (ix().by.get(cid) || []).slice();
// A background club (bg.js): in a league you can't play in.
export const isBg = c => !!c && !!c.lg;
// A European club (europe.js; c.cw a Cup Winners' Cup club): no fixtures, no transfers, no loans.
export const isEu = c => !!c && c.lg === 'EU';
// The English division a club's money and standing compare with: its own for English clubs; for
// a background club, its league's fixed tier, or else by reputation (Premier from 12, Division
// One from 6.5).
export const tier = c => (c.lg ? (BG.lg[c.lg].tier ?? (c.rep >= 12 ? 0 : c.rep >= 6.5 ? 1 : 2)) : c.d);
// A club's weekly wage bill. On loan: the borrowing club pays its share, his own club the rest.
export const loanW = p => Math.round(p.w * p.lo.ws);
// Weekly wage bill: players (a loan splits his wage) and, for your club, your backroom staff.
export function bill(cid) {
  const I = ix();
  let s = cid === S.hc ? staffW() + scoutW() : 0;
  for (const p of I.by.get(cid) || []) s += p.lo ? loanW(p) : p.w;
  for (const p of I.lo.get(cid) || []) if (p.c !== cid) s += p.w - loanW(p);
  return s;
}

// Backroom staff (hiring is in staff.js): co coach, ph physio, yo youth coach, quality 1-20.
// Your staff are S.st[role] {id, f, l, q, ag, w, ce}; an empty post works at STF.vac. AI clubs
// have no staff objects: their level comes from reputation (aiQ), and so does the typical
// staff bill (typ) inside every club's running costs. You pay your own staff instead, so with
// typical staff your money is as before.
// Your staff posts: coach, physio, youth coach and assistant manager. AIR are the three every club
// has and pays for in running costs; the assistant is an extra you choose to hire.
export const ROLES = ['co', 'ph', 'yo', 'as', 'cm'];
export const AIR = ['co', 'ph', 'yo'];
export const STF = { vac: 4, w10: 400, wg: 1.22, free: 10 };
export const sWage = q => r50(STF.w10 * STF.wg ** (q - 10));
// AI clubs' staff: better at bigger clubs, but only gently (Division Two about 8-9, Premier about
// 11-13), because all three roles push the same way and a steeper slope widened the gap between
// the divisions by about a point of team ability over four seasons.
export const aiQ = (c, k) =>
  clamp(Math.round(7.5 + c.rep * 0.3 + (hsh(c.id * 7 + ROLES.indexOf(k) + 1) - 0.5) * 4), 1, 20);
export const sQ = (cid, k) =>
  !(cid >= 0) ? STF.free : cid === S.hc && S.st ? (S.st[k] ? S.st[k].q : STF.vac) : aiQ(club(cid), k);
// The typical staff bill includes the scouts a club of that division employs (SC.slots).
export const typ = c =>
  AIR.reduce((t, k) => t + sWage(aiQ(c, k)), 0) + (SC.slots[c.d] ?? 1) * sWage(aiQ(c, 'sc'));
// Your scouts' wages (scout.js); they count in the wage bill like other staff.
export const scoutW = () => (S.sc || []).reduce((t, s) => t + s.w, 0);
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
// His reputation: the ability the football world thinks he has (p.pr, set at birth).
// Prices, wage demands, whether he'd join and AI clubs' interest go by it; AI clubs judge his
// play by the truth. It closes part of the gap each development step (repStep), faster at
// bigger clubs and for regulars. Hidden gems (about 1 in 100, gemRoll) start REP.gem under.
export const kr = p => p.pr ?? p.r;
export function repStep(p, s, sf) {
  const cl = p.c >= 0 ? club(p.c) : null,
    pl = Math.min(1, (p.rn || 0) / Math.max(1, REP.games * sf)),
    c = (!cl ? REP.free : cl.lg ? BG.lg[cl.lg].close : REP.close[cl.d]) * (1 - REP.play + REP.play * pl),
    pr = kr(p);
  p.pr = Math.round((pr + (p.r - pr) * (1 - (1 - c) ** s)) * 100) / 100;
}
// He leaves your club: you knew him exactly, and that fades from here (see knowledge.js).
export function wasMine(p) {
  p.k = 100;
  p.kw = wkAbs();
  p.kj = 20;
}
export const gemRoll = (p, salt) => p.r >= 9 && p.r <= 15 && hsh(p.id * 7717 + salt) < 0.01;
export const lastYear = p => p.c >= 0 && p.ce === S.yr + 1;
export function ev(p, e) {
  (p.h || (p.h = [])).push({ d: fmtD(now()), ...e });
  if (p.h.length > 20) p.h.shift();
}
export function toFree(p, w) {
  if (p.c === S.hc && S.hc >= 0) wasMine(p);
  if (p.c >= 0) ev(p, { f: club(p.c).nm, to: '', fee: 0, w });
  setC(p, -1);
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
// Commercial income before the kit deal and merchandise split (finance.js comm).
export const comB = c =>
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
// Positions as codes: GK, DL/DC/DR, ML/MC/MR, F. pc is one position; posS his main one and then
// his second positions (DR/DC).
export const pc = p =>
  p.p === 'G' ? 'GK' : p.p === 'F' ? (p.s === 'L' || p.s === 'R' ? 'F' + p.s : 'F') : p.p + (p.s || '');
// A forward's side, fixed per player through hsh (no draw from rnd, so worlds come out as before
// apart from it): L, C or R by FWD. Older saves' forwards get theirs in migrate.
export function fwdSide(p) {
  const u = hsh(p.id * 6151 + 911);
  p.s = u < FWD.L ? 'L' : u > 1 - FWD.R ? 'R' : 'C';
}
export const posS = p => [pc(p), ...(p.x || [])].join('/');
// A position code's words, for sentences: 'right back', 'centre midfield', 'forward'.
const PW = { G: 'goalkeeper', D: 'back', M: 'midfield', F: 'forward' },
  SW = { L: 'left', C: 'centre', R: 'right' };
export const posW = c =>
  c === 'GK'
    ? 'goalkeeper'
    : c === 'F'
      ? 'forward'
      : c[0] === 'F'
        ? `${SW[c[1]]}-sided forward`
        : `${SW[c[1]]} ${PW[c[0]]}`;
// His second positions (see POS in data.js), fixed per player through hsh and his attributes at
// the time. A position on another line needs his rating there within POS.near of his ability.
export function secondPos(p) {
  if (p.p === 'G') return;
  const u = hsh(p.id * 7919 + 4243),
    want = u < POS.none ? 0 : u < POS.none + POS.one ? 1 : 2,
    opts = Object.entries(POS.nb[p.p === 'F' ? 'F' : pc(p)]).filter(
      ([c]) => c[0] === p.p || rateAs(p, c[0]) >= p.r - POS.near
    ),
    out = [];
  for (let i = 0; i < want && opts.length; i++) {
    const tot = opts.reduce((t, o) => t + o[1], 0);
    let v = hsh(p.id * 104729 + i * 613 + 17) * tot,
      j = 0;
    while (j < opts.length - 1 && (v -= opts[j][1]) >= 0) j++;
    out.push(opts.splice(j, 1)[0][0]);
  }
  if (out.length) p.x = out;
  else delete p.x;
}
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
// g: the Inbox tab it goes under (MSGG: t transfers, m matches, c club, n news; missing in an
// older save's messages, guessed by msgG).
export const MSGG = { t: 'Transfers', m: 'Matches', c: 'Club', n: 'News' };
const ACTG = { bid: 't', loan: 't', pl: 't', pls: 't', treq: 't', rise: 'c', cm: 'm', job: 'c', poach: 'c' };
export const msgG = m =>
  m.g ||
  (m.act && ACTG[m.act.k]) ||
  (/^Transfer news|lose their manager|appoint |sack |^Season review|^Welcome to the |^The \d{4}\/\d\d season/.test(
    m.t
  )
    ? 'n'
    : /draw$|final|Physio|Suspension|^The cups|play-offs|\d-\d/i.test(m.t)
      ? 'm'
      : 'c');
// The week's routine news gathered into one message (wkNews): newsOpen() before heal() in restG (season.js),
// newsClose() after the loan round writes 'Week round-up' (News) with a part for each kind (fit
// again, transfers, loans). Called outside a week (a test running heal() alone), each part is a
// message of its own as before.
let WN = null;
export const newsOpen = () => (WN = []);
export function wkNews(h, b, t, g) {
  if (WN) WN.push([h, b]);
  else msg(t, b, null, g);
}
export function newsClose() {
  const w = WN;
  WN = null;
  if (w && w.length) msg('Week round-up', w.map(([h, b]) => `${h}\n${b}`).join('\n\n'), null, 'n');
}
export function msg(t, b, act, g) {
  S.msg.unshift({ id: ++S.mid, d: fmtD(now()), t, b, act: act || null, rd: false, g: g || 'c' });
  if (S.msg.length > 150) S.msg.length = 150;
}
export function value(p) {
  const ag = age(p);
  let v = 30000 * Math.exp(0.55 * (kr(p) - 9));
  v *= ag <= 21 ? 1.2 : ag <= 27 ? 1 : ag <= 29 ? 0.85 : ag <= 31 ? 0.6 : 0.35;
  // Young players: the growth the market expects at his age, not his own (hidden) potential.
  if (ag <= 23) v *= 1 + (REP.pot * (24 - ag) + REP.pot0) * 0.12;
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
  if (abroad(p)) v *= 1 + ABR.prem;
  return roundFee(v * (1 - offAsk(p)));
}
// A player at a foreign club (the European cups'): dearer to buy, and he wants more to move.
export const abroad = p => p.c >= 0 && isEu(club(p.c));
// What his club wants from you: the asking price, plus a premium when a higher-division club
// sells a first-team player down. This is the price the club answers bids against.
export function askOf(p, c = me()) {
  const a = ask(p);
  return p.c >= 0 && tier(club(p.c)) < c.d && key(p) ? roundFee(a * 1.5) : a;
}
// Why the asking price differs from his value, in plain words (empty when it doesn't).
export function priceWhy(p, c = me()) {
  if (p.c < 0) return [];
  const sl = club(p.c),
    r = [];
  if (key(p)) r.push(`he's a regular in ${sl.nm}'s first team (+35%)`);
  if (abroad(p)) r.push(`clubs abroad charge more to sell to England (+${ABR.prem * 100}%)`);
  if (tier(sl) < c.d && key(p))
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
    spare = c.wb - budB(c.id) + (p.c === c.id ? p.w + bonusWk(p) : 0);
  return { w, spare, fits: w <= spare };
}
export function willing(p, c, s) {
  s = s ?? xi(c.id).str;
  let gap = kr(p) - s;
  if (p.c >= 0 && tier(club(p.c)) < c.d) gap += 1.2;
  if (p.c < 0) gap -= 1;
  // Unhappy at his club and it's you asking: keener to go (MOT).
  if (c.id === S.hc && p.c >= 0 && p.c !== c.id && p.mo != null) gap -= Math.max(0, 10 - p.mo) * MOT.will;
  return hsh(p.id * 7919 + c.id * 104729 + S.yr * 31) >= clamp((gap - 1.5) * 0.3, 0, 0.95);
}
export function demand(p, c) {
  let b = wageFor(kr(p)) * DM[c.d];
  if (age(p) >= 32) b *= 0.85;
  const mf = moTalk(p, c);
  // Your own player: never less than he earns now, however happy.
  if (p.c === c.id) return r50(Math.max(p.w, Math.max(p.w * 1.05, b) * mf));
  const down = p.c >= 0 && tier(club(p.c)) < c.d;
  return r50(
    Math.max(p.w * (down ? 0.9 : 1.1), b) *
      (p.c < 0 || lastYear(p) ? 1.2 : 1.05) *
      (abroad(p) ? 1 + ABR.wage : 1) *
      mf
  );
}
export const yrsPref = p => {
  const a = age(p);
  return a <= 23 ? 4 : a <= 28 ? 3 : a <= 31 ? 2 : 1;
};
// Where a club's standing says it should finish (1 = top), from reputation within its division
// (t, its table): AI boards (manager.js) and the manager of the season (history.js).
export const expOf = (c, t) =>
  t
    .slice()
    .sort((a, b) => b.rep - a.rep || a.id - b.id)
    .findIndex(x => x.id === c.id) + 1;
