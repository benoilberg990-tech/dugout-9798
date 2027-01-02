// Contract extras for your own players' contracts: a signing-on fee, appearance and goal bonuses,
// a promotion and trophy bonus, release clauses (always, or only on relegation or no promotion),
// and a sell-on clause when you sell. AI-to-AI deals stay plain.
// Player fields: p.ab appearance bonus and p.gb goal bonus (£ a match or goal, yours only),
// p.pb promotion and trophy bonus (£ an honour), p.rcl release clause fee, p.cc {k: r/n, f: fee}
// a relegation or no-promotion release clause (all yours only), p.so {c, pc} the club owed a share
// pc of his next fee.
import { CT } from './data.js';
import { book } from './finance.js';
import { complete } from './market.js';
import {
  bill,
  byId,
  club,
  demand,
  expOf,
  kr,
  locked,
  me,
  msg,
  nm,
  rich,
  squad,
  tier,
  value,
  willing,
  yrsPref
} from './model.js';
import { rnd } from './rng.js';
import { S } from './state.js';
import { key, starMid, xi } from './team.js';
import { money, roundFee } from './util.js';

// What he expects from bonuses a match of his club's: the share he'd play (CT.st if a regular,
// else CT.sub) and his goals a game by position (CT.gpg). A week of the year: times CT.mpw.
export function bonusM(p, ab = p.ab || 0, gb = p.gb || 0) {
  if (!ab && !gb) return 0;
  return (key(p) ? CT.st : CT.sub) * (ab + gb * (CT.gpg[p.p] || 0));
}
// The honours your club can expect a season (CT.hon by its reputation rank, expOf).
export function honP() {
  if (S.hc < 0) return CT.pbP;
  const c = me(),
    r = expOf(
      c,
      S.cl.filter(x => x.d === c.d)
    ),
    row = CT.hon.find(h => r <= h[0]) || CT.hon[CT.hon.length - 1];
  return row[c.d === 0 ? 1 : 2];
}
// With the promotion and trophy bonus at honP() honours a season.
export const bonusWk = (p, ab, gb, pb = p.pb || 0) =>
  CT.mpw * bonusM(p, ab, gb) + (pb ? (honP() * pb) / 52 : 0);
// What the extras are worth to him in wage a week: a signing-on fee spread over the contract,
// bonuses at CT.bv of what he expects to earn, a release clause as a share of his demand. The
// whole never more than CT.max of his demand, so a contract is never mostly extras.
export function extraW(p, x, y, dm) {
  if (!x) return 0;
  const rc = CT.rc.find(r => r[0] === x.rc),
    cc = ccOf(x),
    v =
      (x.sf || 0) / (52 * y) +
      CT.bv * bonusWk(p, x.ab || 0, x.gb || 0, x.pb || 0) +
      (rc ? dm * rc[1] : 0) +
      (cc ? dm * cc[1] : 0);
  return Math.min(v, dm * CT.max);
}
// A conditional clause in talks: x.cc 'r:1' (relegation at 1x value), 'n:1.5' and so on.
// No-promotion clauses only below the Premier Division.
export const ccKey = x => (x && x.cc ? x.cc.split(':') : null);
function ccOf(x) {
  const k = ccKey(x);
  if (!k || (k[0] === 'n' && me() && me().d === 0)) return null;
  return (CT.cc[k[0]] || []).find(r => r[0] === +k[1]) || null;
}
// A new signing who insists on a release clause (any: always, relegation or no promotion): his
// reputation CT.ins above your division's average starter, unless he comes from a lower one.
export function insists(p) {
  const c = me();
  if (!c || p.c === S.hc) return false;
  const from = p.c >= 0 ? club(p.c) : null;
  if (from && tier(from) > c.d) return false;
  return kr(p) >= starMid(c.d) + CT.ins;
}
export const hasRc = x => !!x && (!!x.rc || !!ccOf(x));
// The release clause fee at a multiple of his value.
export const clauseFee = (p, m) => roundFee(value(p) * m);
// Sets the extras on a contract you've just signed (a new contract replaces the old extras).
export function setExtras(p, x) {
  for (const k of ['ab', 'gb', 'pb', 'rcl', 'cc']) delete p[k];
  if (!x) return;
  if (x.ab) p.ab = x.ab;
  if (x.gb) p.gb = x.gb;
  if (x.pb) p.pb = x.pb;
  if (x.rc) p.rcl = clauseFee(p, x.rc);
  const cc = ccOf(x);
  if (cc) p.cc = { k: ccKey(x)[0], f: clauseFee(p, cc[0]) };
  if (x.sf) {
    const c = me();
    c.tb = Math.max(0, c.tb - x.sf);
    c.bal -= x.sf;
    book('sgn', x.sf);
  }
}
// Your bonuses for a match just played: sd the two sides (their played slots), sc the goals.
export function payBonus(sd, sc) {
  if (S.hc < 0) return;
  const k = sd.findIndex(o => o.cid === S.hc);
  if (k < 0) return;
  let t = 0;
  for (const s of sd[k].played) if (s.p && s.p.ab && s.p.c === S.hc) t += s.p.ab;
  for (const g of sc)
    if (g[2] === k) {
      const p = byId(g[0]);
      if (p && p.gb && p.c === S.hc) t += p.gb;
    }
  if (!t) return;
  me().bal -= t;
  book('bon', t);
}
// What the board hold against your wage budget: the wage bill plus the bonuses your players
// expect to earn a week of the year (bonusWk), so bonuses can't take you past the budget. AI
// clubs pay no bonuses: their checks use bill() alone.
export const bonusW = () => (S.hc < 0 ? 0 : Math.round(squad(S.hc).reduce((t, p) => t + bonusWk(p), 0)));
export const budB = (cid = S.hc) => bill(cid) + (cid === S.hc ? bonusW() : 0);
// What bonuses are likely to cost a match, for the forecast.
export const bonusBill = () => (S.hc < 0 ? 0 : squad(S.hc).reduce((t, p) => t + bonusM(p), 0));
// Release clauses: a club pays one only for a bargain. It would pay CT.rcV of his value for a
// player who would start, CT.rcU more a point by which he beats its weakest starter there (up to
// CT.rcM points; both by reputation, kr), and CT.rcR of its riches more (rich, model.js). The
// keenest club able to pay (in its budget, CT.rcB of it in the bank) triggers it with chance
// CT.rcP a week at a bargain of CT.rcS of his value or more, less for a smaller one. The fee is
// fixed, so you can't refuse; the six-month rule still applies.
// The keenest club for a clause at fee, and how much of a bargain it is (the chance of
// triggering it is in proportion, up to CT.rcS of his value).
function keenest(p, fee) {
  const v = value(p);
  let best = null,
    bm = 0;
  for (const c of S.cl) {
    if (c.id === S.hc || c.tb < fee || c.bal < fee * CT.rcB || squad(c.id).length >= 30) continue;
    const sl = xi(c.id).xi.filter(x => x.pos === p.p && x.p);
    if (!sl.length) continue;
    const gain = kr(p) - Math.min(...sl.map(x => kr(x.p))),
      m = v * (CT.rcV + CT.rcU * Math.min(gain, CT.rcM) + CT.rcR * rich(c)) - fee;
    if (gain >= 0 && m > bm && willing(p, c)) [best, bm] = [c, m];
  }
  return best ? [best, Math.min(1, bm / (v * CT.rcS))] : null;
}
function trigger(p, c, fee, what) {
  complete(p, c.id, fee, demand(p, c), yrsPref(p));
  msg(
    `${c.nm} trigger ${nm(p)}'s ${what}`,
    `${c.nm} have paid the ${money(fee)} ${what} in ${nm(p)}'s contract, so he has joined them. You couldn't refuse.`,
    { k: 'pl', pid: p.id },
    't'
  );
}
export function clauses() {
  if (S.hc < 0) return;
  for (const p of squad(S.hc)) {
    if (!p.rcl || p.lo || p.pre != null || locked(p)) continue;
    const k = keenest(p, p.rcl);
    if (!k || rnd() >= CT.rcP * k[1]) continue;
    trigger(p, k[0], p.rcl, 'release clause');
  }
}
// The summer's conditional clauses, once the divisions have changed: rel your club went down, pro
// it went up, d0 the division it played in. A relegation clause applies after relegation, a
// no-promotion clause below the Premier whenever the club did not go up. The keenest club
// triggers one with the chance that clauses() gives a week (no weekly CT.rcP).
export function ccSummer(rel, pro, d0) {
  if (S.hc < 0) return;
  for (const p of squad(S.hc)) {
    if (!p.cc || p.lo || p.pre != null || locked(p)) continue;
    if (!(p.cc.k === 'r' ? rel : d0 > 0 && !pro)) continue;
    const k = keenest(p, p.cc.f);
    if (!k || rnd() >= k[1]) continue;
    trigger(p, k[0], p.cc.f, p.cc.k === 'r' ? 'relegation release clause' : 'no-promotion release clause');
  }
}
// The promotion and trophy bonus, for last season's honours (the season record, history.js):
// promotion or a title counts once, each cup once. Paid in the summer by the club.
export function honBonus(notes) {
  if (S.hc < 0 || !S.hi) return;
  const h = S.hi.find(x => x.yr === S.yr && x.me && x.me.c === S.hc);
  const n = h ? h.me.hon.filter(t => t !== 'Relegated').length : 0;
  if (!n) return;
  let t = 0;
  for (const p of squad(S.hc)) if (p.pb && !p.lo) t += p.pb * n;
  if (!t) return;
  me().bal -= t;
  book('bon', t);
  notes.push(`Promotion and trophy bonuses: ${money(t)} for ${n === 1 ? 'one honour' : n + ' honours'}.`);
}
// The summer's promotion and trophy bonuses for the forecast: last season's honours once the
// season record is written, until then the honours expected (honP). Your players out on loan
// come back for the summer, so they count.
export function honCost() {
  if (S.hc < 0) return 0;
  let t = 0;
  for (const p of S.pl) if (p.pb && ((p.c === S.hc && !p.lo) || (p.lo && p.lo.f === S.hc))) t += p.pb;
  if (!t) return 0;
  const h = S.hi && S.hi.find(x => x.yr === S.yr && x.me && x.me.c === S.hc);
  return Math.round(t * (h ? h.me.hon.filter(x => x !== 'Relegated').length : honP()));
}
export const ccName = k => (k === 'r' ? 'relegation' : 'no-promotion');
// A sell-on when you accept a bid: the buying club takes CT.soCut of the share off its fee.
// Rounded to £5,000 (not roundFee's coarser steps) so each share gives a different fee.
export const soFee = (fee, pc) => Math.max(0, Math.round((fee * (1 - pc * CT.soCut)) / 5000) * 5000);
// Paid out of the fee when a player with a sell-on moves for money (in complete, market.js).
// Returns what the seller keeps.
export function sellOn(p, from, to, fee) {
  const so = p.so;
  delete p.so;
  if (!so || !fee || so.c === from || so.c === to || !club(so.c)) return fee;
  const cut = Math.round(fee * so.pc);
  club(so.c).bal += cut;
  if (so.c === S.hc) {
    me().tb += Math.round(cut * 0.75);
    book('son', cut);
    msg(
      `Sell-on: ${money(cut)} for ${nm(p)}`,
      `${nm(p)} has moved from ${club(from).nm} to ${club(to).nm} for ${money(fee)}. Your ${Math.round(so.pc * 100)}% sell-on clause brings in ${money(cut)}, three quarters of it for your transfer budget.`,
      null,
      't'
    );
  }
  return fee - cut;
}
