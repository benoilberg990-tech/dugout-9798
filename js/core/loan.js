// Loans. A player on loan plays for the club that borrowed him (p.c), so selection, matches,
// injuries and appearances work as for any player there; his own club keeps his contract.
// p.lo = {f: his own club, s: week the loan began, e: the week it ends (after that week's
// matches), ws: the share of his wage the borrowing club pays, fee: the loan fee paid (missing =
// none), ob: the price agreed for an option to buy (yours only; missing = none)}. p.la: you have made him
// available for loan. Every loan ends by the summer. Nobody can buy a player while he is on loan.
import { budB } from './contract.js';
import { END, FM } from './data.js';
import { complete } from './market.js';
import {
  askOf,
  bill,
  club,
  ev,
  fmOf,
  isBg,
  isEu,
  locked,
  me,
  msg,
  myD,
  nm,
  setC,
  squad,
  value,
  wasMine,
  wkNews
} from './model.js';
import { hsh, pick, rnd } from './rng.js';
import { S } from './state.js';
import { clearKC, key, xi } from './team.js';
import { age, fmtD, money, roundFee, wkDate } from './util.js';

export const LOAN = {
  max: 4, // players on loan in at one club at a time
  m3: 13, // weeks in a three-month loan
  last: 37, // the last week a loan can begin
  recall: 4, // weeks before a player can be recalled
  shares: [0.5, 0.75, 1], // the wage shares that can be offered
  offer: 0.3, // chance a week of an offer for a player you've made available
  // Loan fee, a share of his value by length; none for a player of 21 or under.
  fee: { m3: 0.03, end: 0.06 },
  young: 21,
  opt: 1.1 // an option to buy: his asking price now, plus a tenth
};
export const loanFee = (p, len) => (age(p) <= LOAN.young ? 0 : roundFee(value(p) * LOAN.fee[len]));
export const optPrice = p => roundFee(askOf(p) * LOAN.opt);
export const loansIn = cid => S.pl.filter(p => p.lo && p.c === cid);
export const loansOut = cid => S.pl.filter(p => p.lo && p.lo.f === cid);
export const endWk = len => Math.min(END, S.wk + (len === 'm3' ? LOAN.m3 : 99));
export const endDate = p => fmtD(wkDate(S.yr, p.lo.e));
export const pct = ws => `${Math.round(ws * 100)}%`;
export const canRecall = p => !!p.lo && S.wk - p.lo.s >= LOAN.recall;

// Why you can't borrow him (null when you can ask).
export function noLoan(p) {
  if (p.c < 0) return `${nm(p)} is a free agent: offer him a contract instead.`;
  if (p.lo) return `${nm(p)} is on loan at ${club(p.c).nm} until ${endDate(p)}.`;
  if (p.c === S.hc) return `${nm(p)} is your player.`;
  if (isBg(club(p.c)) || isEu(club(p.c))) return `${club(p.c).nm} don't loan players to English clubs.`;
  if (p.pre != null) return `${nm(p)} has agreed to join ${club(p.pre).nm} in the summer.`;
  if (S.wk > LOAN.last) return 'It is too late in the season to take a player on loan.';
  if (loansIn(S.hc).length >= LOAN.max)
    return `You already have ${LOAN.max} players on loan, the most allowed.`;
  if (p.iw) return `${nm(p)} is injured.`;
  if (key(p)) return `${club(p.c).nm} need ${nm(p)} in their team and won't loan him out.`;
  if (squad(p.c).length <= 18) return `${club(p.c).nm} can't spare any more players.`;
  return null;
}
// The smallest share of his wage his club will take: half for a young player, more for others.
export const need = p => Math.min(1, (age(p) <= 21 ? 0.5 : 0.75) + (hsh(p.id * 13 + S.yr) < 0.35 ? 0.25 : 0));
export function loanResp(p, ws, len = 'm3') {
  const why = noLoan(p);
  if (why) return { k: 'no', t: why };
  const fee = loanFee(p, len);
  if (fee > me().tb)
    return {
      k: 'no',
      t: `The loan fee of ${money(fee)} is more than your ${money(me().tb)} transfer budget.`
    };
  const n = need(p);
  if (ws < n)
    return {
      k: 'no',
      t: `${club(p.c).nm} want you to pay at least ${pct(n)} of his ${money(p.w)} a week wage.`,
      n
    };
  const add = Math.round(p.w * ws),
    spare = me().wb - budB();
  if (add > spare)
    return {
      k: 'no',
      t: `His share of wages, ${money(add)} a week, is more than the ${money(Math.max(0, spare))} a week left in your wage budget. You can move transfer money into wages on the Finances screen.`
    };
  return { k: 'yes', n };
}
// o: {fee, ob}, the loan fee the borrower pays and an agreed option to buy.
export function startLoan(p, to, ws, len, o = {}) {
  const from = p.c,
    fee = o.fee || 0;
  ev(p, { f: club(from).nm, to: club(to).nm, fee: 0, ln: 1 });
  p.lo = { f: from, s: S.wk, e: endWk(len), ws };
  if (fee) {
    p.lo.fee = fee;
    const tc = club(to),
      fc = club(from);
    tc.bal -= fee;
    tc.tb = Math.max(0, tc.tb - fee);
    fc.bal += fee;
    fc.tb += Math.round(fee * (from === S.hc ? 0.75 : 0.5));
    if (to === S.hc) S.f.buy += fee;
    if (from === S.hc) S.f.sale += fee;
  }
  if (o.ob) p.lo.ob = o.ob;
  setC(p, to);
  p.ls = false;
  delete p.lw;
  delete p.la;
  delete p.lp;
  if (to === S.hc && S.sl) S.sl = S.sl.filter(id => id !== p.id);
  clearKC();
  if (to === S.hc || from === S.hc)
    msg(
      to === S.hc ? `${nm(p)} joins on loan` : `${nm(p)} goes on loan`,
      `${nm(p)} ${to === S.hc ? `has joined on loan from ${club(from).nm}` : `has joined ${club(to).nm} on loan`} until ${endDate(p)}. ${club(to).id === S.hc ? 'You pay' : `${club(to).nm} pay`} ${pct(ws)} of his wage${fee ? `, and a loan fee of ${money(fee)}` : ''}.${o.ob ? ` You can buy him for ${money(o.ob)} at any time during the loan.` : ''}`,
      { k: 'pl', pid: p.id },
      't'
    );
}
// Using an option to buy: why not (null when you can).
export function optWhy(p) {
  if (!p.lo || p.c !== S.hc || !p.lo.ob) return 'There is no option to buy.';
  const c = me();
  if (p.lo.ob > c.tb)
    return `The agreed price of ${money(p.lo.ob)} is more than your ${money(c.tb)} transfer budget.`;
  const add = p.w - Math.round(p.w * p.lo.ws),
    spare = c.wb - budB();
  if (add > spare)
    return `His full wage would add ${money(add)} a week, more than the ${money(Math.max(0, spare))} a week left in your wage budget.`;
  return null;
}
// He joins at the agreed price, on his current contract (at least to next summer but one).
export function buyOut(p) {
  if (optWhy(p)) return false;
  const from = p.lo.f,
    fee = p.lo.ob;
  setC(p, from);
  delete p.lo;
  complete(p, S.hc, fee, p.w, Math.max(1, p.ce - S.yr));
  clearKC();
  msg(
    `${nm(p)} signs`,
    `You have used the option to buy ${nm(p)} from ${club(from).nm} for ${money(fee)}. He stays on his current wage of ${money(p.w)} a week.`,
    { k: 'pl', pid: p.id },
    't'
  );
  return true;
}
// why: 'end' (time is up), 'recall' (his own club wants him back), 'summer'.
export function endLoan(p, why) {
  const from = p.c,
    to = p.lo.f;
  ev(p, { f: club(from).nm, to: club(to).nm, fee: 0, ln: 2 });
  if (from === S.hc && to !== S.hc) wasMine(p);
  setC(p, to);
  delete p.lo;
  clearKC();
  if (why === 'summer' || (from !== S.hc && to !== S.hc)) return;
  const t =
    why === 'recall'
      ? to === S.hc
        ? `You have recalled ${nm(p)} from ${club(from).nm}.`
        : `${club(to).nm} have recalled ${nm(p)} because they are short of players.`
      : `${nm(p)}'s loan ${to === S.hc ? `at ${club(from).nm}` : `from ${club(to).nm}`} has ended and he has gone back.`;
  msg(`${nm(p)} ${why === 'recall' ? 'recalled' : 'returns from loan'}`, t, { k: 'pl', pid: p.id }, 't');
}

// Offers for players you've made available, made at the end of a week.
function offers() {
  if (S.wk > LOAN.last) return;
  const mine = me();
  for (const p of squad(S.hc)) {
    if (!p.la || p.lo || p.iw || rnd() >= LOAN.offer) continue;
    if (S.msg.some(m => m.act && m.act.k === 'loan' && m.act.pid === p.id && !m.act.done)) continue;
    const cs = S.cl.filter(c => {
      if (c.id === S.hc || c.d < mine.d || loansIn(c.id).length >= LOAN.max || squad(c.id).length >= 28)
        return false;
      const X = xi(c.id),
        weak = Math.min(...X.xi.filter(s => s.pos === p.p).map(s => s.eff));
      return p.r >= weak && c.wb * 1.05 - bill(c.id) >= p.w * 0.5;
    });
    if (!cs.length) continue;
    const c = pick(cs),
      room = c.wb * 1.05 - bill(c.id),
      ok = LOAN.shares.filter(s => p.w * s <= room),
      ws = ok[Math.floor(rnd() * ok.length)],
      len = rnd() < 0.5 ? 'm3' : 'end',
      fee = Math.min(loanFee(p, len), Math.max(0, c.tb));
    msg(
      `${c.nm} want ${nm(p)} on loan`,
      `${c.nm} would like ${nm(p)} on loan ${len === 'm3' ? 'for three months' : 'until the end of the season'}. They would pay ${pct(ws)} of his ${money(p.w)} a week wage${fee ? `, and a loan fee of ${money(fee)}` : ''}. The offer stands for two weeks.`,
      { k: 'loan', pid: p.id, cid: c.id, ws, len, exp: S.wk + 2, fee },
      't'
    );
  }
}
// Accepting an offer for one of your players.
export function loanAccept(m) {
  const a = m.act,
    p = S.pl.find(x => x.id === a.pid);
  if (!p || p.c !== S.hc || p.lo) a.done = 'He is no longer available.';
  else if (squad(S.hc).length <= 16) a.done = 'You need at least 16 players of your own to lend one out.';
  else {
    startLoan(p, a.cid, a.ws, a.len, { fee: a.fee || 0 });
    a.done = `Done: ${nm(p)} has gone on loan to ${club(a.cid).nm}.`;
  }
  m.rd = true;
}
// A club short in a player's position takes him back (after four weeks; never yours to under 15).
function short(p) {
  const c = club(p.lo.f),
    slots = p.p === 'G' ? 1 : (FM[fmOf(c)] || FM['4-4-2'])[p.p],
    fit = squad(c.id).filter(x => x.p === p.p && !x.iw).length;
  return fit < slots;
}
// AI clubs lend each other young players (AIL): a bigger English club, now and then (ch a week),
// lends one of its own players of age or under, outside its best top by ability, fit and not
// listed and not just signed (locked), to a smaller English club (lower division, or rep less) that needs cover in his position
// (fewer fit players there than its shape has slots and one more) and would play him (at least its
// weakest starter there less gap), with room for half his wage. No fee (he is 21 or under), three
// months or to the end of the season. Never your club either way. News for your division only.
export const AIL = { ch: 0.06, age: 21, top: 16, rep: 2, gap: 1, ws: 0.5 };
function aiLoans() {
  if (S.wk > LOAN.last) return [];
  const out = [],
    X = new Map(),
    xOf = id => X.get(id) || X.set(id, xi(id)).get(id);
  for (const c of S.cl) {
    if (c.id === S.hc || rnd() >= AIL.ch) continue;
    const own = squad(c.id).filter(p => !p.lo && p.c === c.id);
    if (own.length <= 20) continue;
    const fringe = own
      .slice()
      .sort((a, b) => b.r - a.r || a.id - b.id)
      .slice(AIL.top)
      .filter(p => age(p) <= AIL.age && !p.iw && !p.ls && !p.sb && p.pre == null && !locked(p));
    for (const p of fringe.sort((a, b) => b.r - a.r || a.id - b.id)) {
      const to = S.cl.filter(b => {
        if (b.id === c.id || b.id === S.hc || (b.d <= c.d && b.rep > c.rep - AIL.rep)) return false;
        if (loansIn(b.id).length >= LOAN.max || squad(b.id).length >= 28) return false;
        if (b.wb * 1.05 - bill(b.id) < p.w * AIL.ws) return false;
        const sq = squad(b.id),
          slots = p.p === 'G' ? 1 : (FM[fmOf(b)] || FM['4-4-2'])[p.p],
          fit = sq.filter(x => x.p === p.p && !x.iw && !x.sb).length;
        if (fit > slots) return false;
        const weak = Math.min(
          ...xOf(b.id)
            .xi.filter(x => x.pos === p.p && x.p)
            .map(x => x.eff)
        );
        return p.r >= weak - AIL.gap;
      });
      if (!to.length) continue;
      const b = pick(to);
      startLoan(p, b.id, AIL.ws, rnd() < 0.5 ? 'm3' : 'end');
      X.delete(b.id);
      X.delete(c.id);
      if (c.d === myD() || b.d === myD())
        out.push(`${nm(p)} joins ${b.nm} on loan from ${c.nm} until ${endDate(p)}.`);
      break;
    }
  }
  return out;
}
// End of each week: loans that are up, recalls by AI clubs, AI clubs' loans to each other, and
// offers for your players.
export function loanWeek() {
  for (const p of S.pl) {
    if (!p.lo) continue;
    if (S.wk >= p.lo.e) endLoan(p, 'end');
    else if (p.lo.f !== S.hc && canRecall(p) && short(p) && (p.c !== S.hc || squad(S.hc).length > 14))
      endLoan(p, 'recall');
  }
  for (const m of S.msg)
    if (m.act && m.act.k === 'loan' && !m.act.done && S.wk > m.act.exp) m.act.done = 'The offer has lapsed.';
  const lnews = aiLoans();
  if (lnews.length) wkNews('Loans', lnews.join('\n'), 'Loan news', 'n');
  offers();
}
// The summer: everyone goes back.
export function loanSummer() {
  for (const p of S.pl) if (p.lo) endLoan(p, 'summer');
  for (const p of S.pl) delete p.la;
}
