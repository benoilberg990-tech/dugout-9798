// Scouts at work (hiring them is in staff.js; the numbers are SC in data.js). Each scout has one
// assignment, s.as:
//   {k: 'd', d, i}  a division: perWk of its clubs a week, in turn (i = the next one)
//   {k: 'f', i}     free agents, a tenth at a time
//   {k: 'e', i}     the European cups' clubs still in them (all of Europe's before the draws)
//   {k: 'p', id, due, back}  one player: a report in week due (wkAbs), then back to 'back'
//     with ql (and sl): your shortlist, one at a time: after each report the next id in ql still
//     on it and worth a look, a report as quick as a single one; then back to 'back'
// What a scout sees goes into your knowledge (knowledge.js learn) with his judging, so a poor
// judge's report can be confidently wrong. Reports, finds and the monthly recommendations use
// only what you know (estR), never a player's true ability.
import { budB } from './contract.js';
import { A, AT, BG, DIV, PN, SC, W, theDiv } from './data.js';
import { bgClubs, LGS } from './bg.js';
import { attrT, estR, kOf, learn, likeness, mine, potEst, pvAt, scoutLine } from './knowledge.js';
import { noDeal } from './market.js';
import { askOf, byId, club, demand, divs, isEu, me, msg, nm, posS, wkAbs } from './model.js';
import { EKEYS, euClubs, euOn, natName, stOf } from './europe.js';
import { snm } from './staff.js';
import { S } from './state.js';
import { xi } from './team.js';
import { age, money } from './util.js';

// Weeks a report on one player takes, by judging.
export const repWks = q => (q >= SC.wk[0] ? 1 : q >= SC.wk[1] ? 2 : 3);
// The league an assignment takes a scout to ('ENG' for England and free agents).
export function lgOf(a) {
  if (!a) return null;
  if (a.k === 'b') return a.lg;
  if (a.k === 'e') return 'EU';
  if (a.k === 'p') {
    const p = byId(a.id),
      c = p && p.c >= 0 ? club(p.c) : null;
    return c && c.lg ? c.lg : 'ENG';
  }
  return 'ENG';
}
// The weekly cost of the scouts' travel: England is free, a background league costs its travel.
export const travel = () =>
  (S.sc || []).reduce((t, s) => {
    const lg = lgOf(s.as);
    return t + (!lg ? 0 : lg === 'ENG' ? SC.travel.ENG || 0 : BG.lg[lg].travel);
  }, 0);
export const own = () => ({ k: 'd', d: me().d, i: 0 });

export function asText(a) {
  if (!a) return 'Nothing';
  if (a.k === 'd') return `Watching ${theDiv(a.d)}`;
  if (a.k === 'b') return `Watching the ${BG.lg[a.lg].div[a.d]}`;
  if (a.k === 'f') return 'Watching free agents';
  if (a.k === 'e') return 'Watching the European cup clubs';
  const p = byId(a.id),
    n = Math.max(0, a.due - wkAbs());
  const q = (a.ql || []).length;
  return `Watching ${p ? nm(p) : 'a player'}: report ${n ? `in ${n} week${n > 1 ? 's' : ''}` : 'this week'}${q ? `, then ${q} more from your shortlist` : ''}`;
}
// The scout watching this player for you, if any.
export const scouting = p => (S.sc || []).find(s => s.as && s.as.k === 'p' && s.as.id === p.id) || null;
// Give scout i a division ('d0'-'d2'), a background division ('b:SCO:0') or free agents ('f'). A
// player assignment it replaces is dropped.
export function assign(i, v) {
  const s = (S.sc || [])[i];
  if (!s) return 'No such scout.';
  if (v === 'f') s.as = { k: 'f', i: 0 };
  else if (v === 'e') {
    if (!euClubs().length) return 'There is no European Cup yet.';
    s.as = { k: 'e', i: 0 };
  } else if (String(v).startsWith('b:')) {
    const [, lg, d] = String(v).split(':');
    if (!BG.lg[lg] || !bgClubs(lg, +d).length) return 'No such division.';
    s.as = { k: 'b', lg, d: +d, i: 0 };
  } else {
    const d = +String(v).slice(1);
    if (!divs().includes(d)) return 'No such division.';
    s.as = { k: 'd', d, i: 0 };
  }
  return '';
}
// Send scout i to watch player p. He goes back to his league work after the report.
// How far a report takes what you know of him, and the week it comes (abroad can be slower).
const plTo = s => Math.min(SC.plMax, SC.plCap + SC.plJ * s.q);
export const wksFor = (s, p) => repWks(s.q) + (p.c >= 0 && club(p.c).lg ? BG.lg[club(p.c).lg].slow : 0);
const dueFor = (s, p) => wkAbs() + wksFor(s, p);
// Where a scout goes back to after watching players: what he was doing, unless that was a player.
const backOf = s => (s.as && s.as.k !== 'p' ? s.as : s.as?.back || own());
export function sendTo(i, p) {
  const s = (S.sc || [])[i];
  if (!s) return 'No such scout.';
  if (!p || mine(p)) return 'He is your player: you know all about him.';
  const was = scouting(p);
  if (was) return `${snm(was)} is already watching ${nm(p)}.`;
  s.as = { k: 'p', id: p.id, due: dueFor(s, p), back: backOf(s) };
  return '';
}
// Worth a report from scout s: still about, not yours, nobody watching him already, and known
// less well than a report from s would leave him.
export const worth = (s, p) => !!p && !mine(p) && !scouting(p) && kOf(p) < plTo(s);
// Players already queued for a scout's shortlist run.
export const queued = p =>
  (S.sc || []).find(s => s.as && s.as.k === 'p' && (s.as.ql || []).includes(p.id)) || null;
// Send scout i through these players (your shortlist) one at a time.
export function sendList(i, ids) {
  const s = (S.sc || [])[i];
  if (!s) return 'No such scout.';
  const ps = [...new Set(ids)].map(byId).filter(p => worth(s, p));
  if (!ps.length)
    return 'Your scouts already know everyone on your shortlist as well as a report would tell you.';
  s.as = {
    k: 'p',
    id: ps[0].id,
    due: dueFor(s, ps[0]),
    back: backOf(s),
    ql: ps.slice(1).map(p => p.id),
    sl: 1
  };
  return '';
}
// After a report (or a player gone): the next on the list still on your shortlist and worth a
// look, else back to his usual work.
function nextUp(s, a) {
  const ql = [...(a.ql || [])],
    on = new Set(S.sl || []);
  while (ql.length) {
    const p = byId(ql.shift());
    if (on.has(p?.id) && worth(s, p)) {
      s.as = { k: 'p', id: p.id, due: dueFor(s, p), back: a.back, ql, sl: 1 };
      return true;
    }
  }
  s.as = a.back || own();
  return false;
}

// Your weakest starter in each line (your own players, so known exactly), and his ability.
export function weakXI() {
  const m = {};
  for (const s of xi(S.hc).xi) if (s.p && (!m[s.pos] || s.p.r < m[s.pos].r)) m[s.pos] = s.p;
  return m;
}
export function weakest() {
  const m = {};
  for (const [k, p] of Object.entries(weakXI())) m[k] = p.r;
  return m;
}
export const VT = { imp: 'Would improve your first team', sq: 'Squad player', no: 'Not good enough' };
// The verdict on a player from what you know of him (null when you know too little).
export function verdict(p, W = weakest()) {
  const e = estR(p);
  if (e == null) return null;
  const w = W[p.p];
  if (w == null) return 'imp';
  const d = e - w;
  return d >= SC.imp ? 'imp' : d >= -SC.sq ? 'sq' : 'no';
}
// The scout's view of another club's player, judged against your own team rather than the
// whole football world: how he compares with your weakest starter in his line (who he would
// replace), then what his age or potential means for you. Only what you know (estR, potEst).
// Your own players, and anyone you know too little about, get scoutLine as before.
export function scoutView(p, wk = weakXI()) {
  const e = mine(p) ? null : estR(p);
  if (e == null) return scoutLine(p) + likeness(p);
  const w = wk[p.p],
    v = verdict(p, { [p.p]: w ? w.r : null }),
    ln = PN[p.p].toLowerCase(),
    ag = age(p),
    fit = !w
      ? `You have no ${ln} in your first team: he would walk in.`
      : v === 'imp'
        ? `Better than ${nm(w)}, your weakest ${ln} in the first team.`
        : v === 'sq'
          ? `About the level of ${nm(w)}, your weakest ${ln}: a squad player for you.`
          : `Not good enough for your first team.`;
  let out;
  if (ag >= 30)
    out =
      v === 'imp'
        ? `At ${ag} he is past his peak, but should be worth his place for a season or two.`
        : `At ${ag} he is past his best.`;
  else if (ag >= 24) out = 'At his peak: what you see is what you get.';
  else {
    const pr = potEst(p),
      m = pr && (pr[0] + pr[1]) / 2,
      wr = w ? w.r : 0;
    out = !pr
      ? 'Young, but we have not seen enough of him to judge his potential.'
      : m >= 17
        ? 'A rare talent who could become a superstar.'
        : m >= 15
          ? 'Has the potential to become a top player.'
          : v === 'imp'
            ? m >= e + 1
              ? 'Young, and should get better still.'
              : 'Young, but unlikely to improve much more.'
            : m >= wr + SC.imp
              ? 'Could grow into a first-team player for you.'
              : m >= wr - SC.sq
                ? 'Could grow into a squad player for you.'
                : 'Unlikely to become good enough for your first team.';
  }
  return `${fit} ${out}${likeness(p)}`;
}
// Could you sign him now: he'd talk, his club would sell, the fee and wage fit.
export function gettable(p) {
  const c = me();
  if (mine(p) || noDeal(p)) return false;
  if (p.c >= 0 && askOf(p) > c.tb) return false;
  return demand(p, c) <= c.wb - budB();
}
const who = p =>
  `${nm(p)} (${posS(p)}, ${age(p)}, ${p.c < 0 ? 'free agent' : club(p.c).nm}${p.c >= 0 && isEu(club(p.c)) ? `, ${natName(club(p.c))}` : ''}${p.c >= 0 ? `, about ${money(askOf(p))}` : ''}, wants about ${money(demand(p, me()))} a week)`;
// The clubs a European assignment covers: those still in this season's European cups, not yours
// (every European club before the draws).
function euWatch() {
  if (!EKEYS.some(k => euOn(k))) return euClubs();
  const ids = EKEYS.filter(k => euOn(k)).flatMap(k => {
    const E = stOf(k);
    return E.rd[E.rd.length - 1].flatMap(t => (t.w == null ? [t.h, t.a] : [t.w]));
  });
  return [...new Set(ids)].filter(id => id !== S.hc).map(club);
}

// The players a league assignment covers this week (and moves it on).
function watch(a) {
  if (a.k === 'f') {
    const fa = S.pl.filter(p => p.c < 0).sort((x, y) => x.id - y.id),
      n = Math.ceil(fa.length / SC.faShare);
    if (a.i >= fa.length) a.i = 0;
    const out = fa.slice(a.i, a.i + n);
    a.i += n;
    return out;
  }
  const cs = (
    a.k === 'e'
      ? euWatch()
      : a.k === 'b'
        ? bgClubs(a.lg, a.d)
        : S.cl.filter(c => c.d === a.d && c.id !== S.hc)
  ).sort((x, y) => x.id - y.id);
  if (!cs.length) return [];
  const pick = [];
  for (let k = 0; k < Math.min(SC.perWk, cs.length); k++) pick.push(cs[(a.i + k) % cs.length]);
  a.i = (a.i + SC.perWk) % cs.length;
  const ids = new Set(pick.map(c => c.id));
  return S.pl.filter(p => ids.has(p.c) && !mine(p));
}

// His two best and two worst attributes among those that count for his position, as the scout
// now sees them (pvAt, with the range): never the truth.
export function sw(p) {
  const is = W[p.p]
    .map((w, i) => [w, i])
    .filter(([w, i]) => w > 0 && i !== A.inj && pvAt(p, i) != null)
    .map(([, i]) => i)
    .sort((a, b) => pvAt(p, b) - pvAt(p, a) || a - b);
  if (is.length < 4) return '';
  const t = l => l.map(i => `${AT[i]} ${attrT(p, i)}`).join(', ');
  return `Strengths: ${t(is.slice(0, 2))}. Weaknesses: ${t(is.slice(-2).reverse())}.`;
}
function report(s, p, W, last = '') {
  const v = verdict(p, W);
  msg(
    `Scout report: ${nm(p)}`,
    `${snm(s)} has watched ${who(p)}.\nVerdict: ${v ? VT[v] : 'He could not get a proper look at him'}.\n${sw(p) ? `${sw(p)}\n` : ''}${scoutView(p)}\nWe now know about ${kOf(p)}% of his game.${last}`,
    { k: 'pl', pid: p.id },
    'c'
  );
}

// The week's scouting: reports, league work, travel and, every SC.rec weeks, the recommendations.
// League work writes nothing itself: what it learns reaches you through the recommendations.
export function scoutWeek() {
  if (S.hc < 0 || !S.sc) return;
  const W = weakest();
  for (const s of S.sc) {
    const a = s.as;
    if (!a) continue;
    if (a.k === 'p') {
      const p = byId(a.id);
      if (!p || mine(p)) {
        nextUp(s, a);
        continue;
      }
      if (wkAbs() < a.due) continue;
      learn(p, 100, plTo(s), s.q);
      const more = nextUp(s, a);
      report(
        s,
        p,
        W,
        !a.sl
          ? ''
          : more
            ? `\nNext on your shortlist: ${nm(byId(s.as.id))}.`
            : `\nThat was the last of your shortlist: he is back to ${asText(s.as).replace(/^Watching/, 'watching')}.`
      );
      continue;
    }
    const cap = Math.min(SC.lgMax, SC.lgCap + SC.lgJ * s.q);
    for (const p of watch(a)) learn(p, SC.lgGain, cap, s.q);
  }
  const t = travel();
  if (t) {
    me().bal -= t;
    S.f.sco = (S.f.sco || 0) + t;
  }
  if (S.sc.length && S.wk % SC.rec === 0) recommend(W);
}
// Up to SC.recN players you know well enough who'd improve the squad and are within reach,
// best first by what you know of them.
// How a scout ranks a player for you: what he adds over your weakest starter in his position,
// less SC.old a year past 29, plus SC.young of the room to grow your scouts see in a player
// under 24 (the middle of potEst less his ability now, at most SC.grow).
export function recScore(p, W) {
  const a = age(p),
    pe = potEst(p),
    up = pe ? Math.min(SC.grow, (pe[0] + pe[1]) / 2 - estR(p)) : 0;
  return estR(p) - (W[p.p] ?? 0) - SC.old * Math.max(0, a - 29) + SC.young * Math.max(0, up);
}
export function recs(W = weakest()) {
  return S.pl
    .filter(p => !mine(p) && kOf(p) >= SC.recK)
    .map(p => ({ p, v: verdict(p, W) }))
    .filter(x => (x.v === 'imp' || x.v === 'sq') && gettable(x.p))
    .map(x => ({ ...x, s: recScore(x.p, W) }))
    .sort((x, y) => y.s - x.s || x.p.id - y.p.id)
    .slice(0, SC.recN);
}
// Players not in the last list (S.scf) are marked new.
function recommend(W) {
  const r = recs(W),
    last = new Set(S.scf || []);
  S.scf = r.map(x => x.p.id);
  msg(
    'Scouting recommendations',
    r.length
      ? `Your scouts recommend ${r.length === 1 ? 'one player' : `these ${r.length} players`}, all within reach of your budgets:\n${r.map(x => `${last.has(x.p.id) ? '' : 'New: '}${who(x.p)} - ${VT[x.v]}`).join('\n')}`
      : `None of the players your scouts know well enough would improve the squad and are within reach of your budgets right now. Send them to watch another division, or more players, to widen the search.`,
    r.length ? { k: 'pls', ids: r.map(x => x.p.id) } : null,
    'c'
  );
}
// For the Staff screen's assignment list.
export const asOpts = () => [
  ...divs().map(d => [`d${d}`, DIV[d]]),
  ['f', 'Free agents'],
  ...(euClubs().length ? [['e', 'European cup clubs']] : []),
  ...(S.bg ? LGS.flatMap(lg => BG.lg[lg].div.map((n, d) => [`b:${lg}:${d}`, n])) : [])
];
