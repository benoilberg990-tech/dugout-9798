// Backroom staff: your coach, physio and youth coach (S.st), your scouts (S.sc, a list of up to
// SC.slots for your division; their work is in scout.js), the candidates for each post (S.sm),
// hiring, sacking, renewing, and the summer (contracts ending, retirements, new candidates).
// What the roles do, wages and AI clubs' levels are in model.js (ROLES, sQ, sWage, aiQ).
// k is a role, or 'sc' for a scout with i his place in S.sc.
import { budB } from './contract.js';
import { CMX, DAY, HOMEADV, KN, SC, STA, theDiv } from './data.js';
import { AIT, chooseIns } from './tactics.js';
import { lineup } from './team.js';
import { estR, kOf, learn } from './knowledge.js';
import { AIR, ROLES, aiQ, coF, deF, me, msg, phR, phS, phX, sWage, squad, yoP, yoQ } from './model.js';
import { clamp, r50, ri, rnd } from './rng.js';
import { S } from './state.js';
import { money, now } from './util.js';
import { pname } from './world.js';

export const RN = {
  co: 'Coach',
  ph: 'Physio',
  yo: 'Youth coach',
  as: 'Assistant manager',
  cm: 'Commercial manager',
  sc: 'Scout'
};
export const POSTS = [...ROLES, 'sc'];
// How many scouts you may employ now.
export const scSlots = () => SC.slots[me().d] ?? SC.slots[SC.slots.length - 1];
// How many candidates for each post; the best quality that will join you is base + per x your
// reputation (about 11-14 in Division Two, 17-20 in the Premier, a few points above AI clubs of your
// size); retirement age; a new candidate for each post every so many weeks.
export const SM = { n: 5, base: 11, per: 0.5, ret: 65, every: 8 };
export const reach = c => Math.min(20, SM.base + c.rep * SM.per);
export const snm = s => `${s.f} ${s.l}`;
function person(q) {
  const [f, l] = pname('ENG');
  S.sid = (S.sid || 0) + 1;
  return { id: S.sid, f, l, q, ag: ri(32, 60), w: sWage(q) };
}
const candidate = () => person(clamp(Math.round(2 + rnd() * 17), 1, 20));
export function market() {
  S.sm = {};
  for (const k of POSTS) fillPost(k);
}
// A full list of candidates for post k (also for a post an older save's list lacks; see migrate).
export function fillPost(k) {
  S.sm[k] = Array.from({ length: SM.n }, candidate).sort((a, b) => b.q - a.q);
}
// A new career, or an older save: staff of the standard a club of yours would have.
export function initStaff() {
  S.st = {};
  for (const k of AIR) S.st[k] = { ...person(aiQ(me(), k)), ce: S.yr + 1 + ri(1, 2) };
  S.st.as = null; // an extra post: vacant until you hire one
  S.st.cm = null; // likewise
  initScouts();
  market();
}
// One scout of your club's standard, watching your own division. Other posts start vacant.
export function initScouts() {
  S.sc = [{ ...person(aiQ(me(), 'sc')), ce: S.yr + 1 + ri(1, 2), as: { k: 'd', d: me().d, i: 0 } }];
}
const held = (k, i) => (k === 'sc' ? (S.sc || [])[i] || null : S.st[k]);
// Why a candidate won't join (or '' if he will): your standing and the wage budget.
export function hireWhy(k, s) {
  const c = me(),
    old = k === 'sc' ? null : S.st[k],
    nb = budB() - (old ? old.w : 0) + s.w;
  if (s.q > reach(c)) return `${snm(s)} doesn't think ${c.nm} are big enough for him yet.`;
  if (k === 'sc' && (S.sc || []).length >= scSlots())
    return `You already have ${(S.sc || []).length === 1 ? 'a scout' : `${S.sc.length} scouts`}, the most a club in ${theDiv(c.d)} can employ. Sack one to make room.`;
  if (nb > c.wb)
    return `The board won't allow it: the wage bill would rise to ${money(nb)} a week against a budget of ${money(c.wb)}.`;
  return '';
}
// Paying off the rest of a contract, as with a player: half the wages still due.
export const payOff = s =>
  Math.round((s.w * Math.max(0, (Date.UTC(s.ce, 5, 30) - now()) / (7 * DAY)) * 0.5) / 100) * 100;
// Compensation when another club takes him: his wages for the rest of his contract, a year at
// most (STA.comp weeks).
export const compOf = s =>
  Math.round((s.w * clamp((Date.UTC(s.ce, 5, 30) - now()) / (7 * DAY), 0, STA.comp)) / 100) * 100;
// pay: false when another club takes him (poached, ambition.js): nothing to pay off, and they
// pay you compensation instead.
function leave(k, why, i, pay0 = true) {
  const s = held(k, i);
  if (!s) return 0;
  const pay = pay0 ? payOff(s) : 0,
    cmp = why === 'poached' ? compOf(s) : 0;
  me().bal += cmp - pay;
  S.f.pay = (S.f.pay || 0) + pay;
  if (cmp) S.f.stc = (S.f.stc || 0) + cmp;
  if (k === 'sc') S.sc.splice(i, 1);
  else S.st[k] = null;
  msg(
    `${RN[k]} ${why}`,
    `${snm(s)} has left the club.${pay ? ` The pay-off cost ${money(pay)}.` : ''}${cmp ? ` His new club paid ${money(cmp)} in compensation for the rest of his contract.` : ''}`,
    null,
    'c'
  );
  return pay;
}
// Hire candidate id for post k on a contract of y years (to 30 June). Replaces whoever is there.
export function hire(k, id, y) {
  const s = (S.sm[k] || []).find(x => x.id === id);
  if (!s) return 'No longer available.';
  const why = hireWhy(k, s);
  if (why) return why;
  const n = { ...s, ce: S.yr + clamp(y, 1, 3) };
  if (k === 'sc') {
    n.as = { k: 'd', d: me().d, i: 0 };
    (S.sc ||= []).push(n);
  } else {
    leave(k, 'replaced');
    S.st[k] = n;
  }
  S.sm[k] = S.sm[k].filter(x => x !== s);
  msg(
    `New ${RN[k].toLowerCase()}: ${snm(s)}`,
    `${snm(s)} has joined as ${RN[k].toLowerCase()} on ${money(s.w)} a week, until 30.6.${String(n.ce).slice(2)}.${k === 'sc' ? ' He starts by watching your own division; change his assignment on the Staff screen.' : ''}`,
    null,
    'c'
  );
  return '';
}
export const sack = (k, i) => leave(k, 'sacked', i);
export const poached = (k, i) => leave(k, 'poached', i, false);
// What he wants to renew: the going rate, plus STA.per a point of quality above 10.
export const renW = s => r50(sWage(s.q) * (1 + Math.max(0, s.q - 10) * STA.per));
// Why he won't renew ('' if he will): beyond your club's reach now, as a candidate would be.
export const renWhy = s =>
  s.q > reach(me()) ? `${snm(s)} wants to move on to a bigger club than ${me().nm}.` : '';
// In his final year (contract ends this coming 30 June) you can give him 1-3 more years, at
// renW (more for a better man), unless he has outgrown your club (renWhy).
export const finalYear = s => !!s && s.ce === S.yr + 1;
export function renew(k, y, i) {
  const s = held(k, i),
    c = me();
  if (!finalYear(s)) return 'He has more than a year left.';
  const why = renWhy(s);
  if (why) return why;
  const w = renW(s),
    nb = budB() - s.w + w;
  if (nb > c.wb)
    return `The board won't allow it: the wage bill would rise to ${money(nb)} a week against a budget of ${money(c.wb)}.`;
  s.w = w;
  s.ce += clamp(y, 1, 3);
  msg(
    `${snm(s)} stays`,
    `${snm(s)} has signed a new contract as ${RN[k].toLowerCase()} until 30.6.${String(s.ce).slice(2)}.`,
    null,
    'c'
  );
  return '';
}
// Every few weeks one new candidate for each post.
export function staffWeek() {
  if (!S.sm || S.wk % SM.every) return;
  for (const k of POSTS) {
    const L = (S.sm[k] ||= []);
    if (L.length >= SM.n) L.splice(Math.floor(rnd() * L.length), 1);
    L.push(candidate());
    L.sort((a, b) => b.q - a.q);
  }
}
// The summer (after S.yr has moved on): a year older, contracts that ended on 30 June, retirements,
// and a fresh list of candidates. Notes go in the summer message.
export function staffSummer(notes) {
  if (!S.st) return;
  for (const k of ROLES) {
    const s = S.st[k];
    if (!s) continue;
    s.ag++;
    if (s.ag >= SM.ret) {
      S.st[k] = null;
      notes.push(`${snm(s)}, your ${RN[k].toLowerCase()}, has retired. Hire a new one on the Staff screen.`);
    } else if (s.ce <= S.yr) {
      S.st[k] = null;
      notes.push(
        `${snm(s)}, your ${RN[k].toLowerCase()}, has left: his contract ended. Hire a new one on the Staff screen.`
      );
    } else if (finalYear(s))
      notes.push(`${snm(s)}, your ${RN[k].toLowerCase()}, is in the last year of his contract.`);
  }
  for (const s of [...(S.sc || [])]) {
    s.ag++;
    const gone = s.ag >= SM.ret ? 'has retired' : s.ce <= S.yr ? 'has left: his contract ended' : '';
    if (gone) {
      S.sc.splice(S.sc.indexOf(s), 1);
      notes.push(`${snm(s)}, one of your scouts, ${gone}.`);
    } else if (finalYear(s))
      notes.push(`${snm(s)}, one of your scouts, is in the last year of his contract.`);
  }
  if ((S.sc || []).length > scSlots())
    notes.push(
      `You have more scouts than a club in your division would employ. They stay until their contracts end, but you can't hire more.`
    );
  market();
}
export const vacant = () => (S.st ? ROLES.filter(k => !S.st[k]) : []);
// What a member of staff of quality q does, in words, against an average one (10).
const pc = x => `${Math.round(Math.abs(x) * 100)}%`;
export function effText(k, q) {
  if (k === 'co')
    return q === 10
      ? 'An average coach.'
      : `Young players develop about ${pc(coF(q) - 1)} ${q > 10 ? 'faster' : 'slower'}; older players decline about ${pc(deF(q) - 1)} ${q > 10 ? 'slower' : 'faster'}.`;
  if (k === 'ph')
    return q === 10
      ? 'An average physio.'
      : q > 10
        ? `Injured players miss about ${pc(phX(q) / (1 + phX(q)))} fewer weeks, and injuries are ${pc(1 - phR(q))} less likely.`
        : `Injured players miss about ${pc(phS(q) / (1 - phS(q)))} more weeks, and injuries are ${pc(phR(q) - 1)} more likely.`;
  if (k === 'cm')
    return `Commercial income about ${Math.round((CMX * q * 100) / 20)}% higher: shirt sales, the shop, hospitality deals.`;
  if (k === 'as')
    return `Reports on each opponent before you play them: you will know their players to at least ${asK(q)}%, judged ${q >= 15 ? 'very well' : q >= 11 ? 'soundly' : q >= 8 ? 'fairly' : 'poorly'}, with their danger man and a suggested mentality.`;
  if (k === 'sc')
    return `${q >= 15 ? 'A fine judge of a player' : q >= 11 ? 'A sound judge of a player' : q >= 8 ? 'An average judge of a player' : 'A poor judge of a player: his reports can be badly wrong'}. A report on one player takes ${q >= SC.wk[0] ? 'a week' : q >= SC.wk[1] ? 'two weeks' : 'three weeks'}.`;
  return q === 10
    ? 'An average youth coach.'
    : `Youth team graduates come through ${q > 10 ? 'better' : 'weaker'} than average (about ${Math.abs(yoQ(q)).toFixed(1)} ability and ${Math.abs(yoP(q)).toFixed(1)} potential).`;
}

// The assistant manager (S.st.as): before each of your matches, what you know of the opponent's
// players rises to at least asK(q), judged at his quality, and he names their danger man and
// suggests a mentality from the expected gap (as AI clubs choose theirs: AIT in tactics.js).
export const AS = { base: 20, per: 3, cap: 80 };
export const asK = q => Math.min(AS.cap, AS.base + AS.per * q);
export function assist(cid) {
  const s = S.st && S.st.as;
  if (!s || cid == null || cid < 0) return;
  for (const p of squad(cid)) if (kOf(p) < asK(s.q)) learn(p, 100, asK(s.q), s.q);
}
// The report: null without an assistant. str: your team's rating; est: theirs as you know it;
// home: 1 at home, -1 away, 0 neutral.
export function asReport(cid, str, est, home) {
  const s = S.st && S.st.as;
  if (!s) return null;
  const known = squad(cid).filter(p => kOf(p) >= KN.q),
    dm = known.sort((a, b) => estR(b) - estR(a))[0],
    gap = est == null ? null : str - est + home * HOMEADV,
    mt = gap == null ? null : gap < -AIT.t ? 'D' : gap > AIT.t ? 'A' : 'N',
    // His instructions: the AI's rule for your side and today's eleven (tactics.js chooseIns).
    ins = gap == null ? null : chooseIns(S.hc, gap, S.wk, lineup(S.hc));
  return { s, dm, gap, mt, ins };
}
