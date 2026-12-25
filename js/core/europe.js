// The European Cup (EU in data.js): 32 champions, one a nation, over two legs a round and a
// final at a neutral ground. The foreign clubs live in S.bg as the 'EU' league (no fixtures, no
// table, no market); England's champions, the holders and the champions of Scotland, Sweden and
// Norway join them each season.
// S.eu = { yr, rd: [round 0..3: [ties], round 4: [the final]], w: winner, hd: holders, q: entrants }
// A tie: { h: at home in the first leg, a, r: [{h, hg, ag, et, pen, wk, g}], w }.
import { BG, EU, KITS, NAT } from './data.js';
import { bgSquad, bgTable } from './bg.js';
import { cardLines } from './cards.js';
import { midweek } from './cup.js';
import { book } from './finance.js';
import { playG, shotLine, standings } from './match.js';
import { club, isEu, me, moved, msg, squad } from './model.js';
import { clamp, gauss, pick, rnd, shuf } from './rng.js';
import { S } from './state.js';
import { pickFm, setCT, tiedAt } from './team.js';
import { tieTactics } from './tactics.js';
import { fmtD, money } from './util.js';

export const FIN = 4; // the final's round
const RN = ['first round', 'second round', 'quarter-finals', 'semi-finals', 'final'],
  RT = ['First round', 'Second round', 'Quarter-final', 'Semi-final', 'Final'];
export const euRn = i => RN[i];
export const euClubs = () => (S.bg || []).filter(isEu);
export const euOn = () => !!(S.eu && S.eu.yr === S.yr);
const NA = Object.fromEntries(EU.na.map(x => [x[0], x]));
// A club's nation: its code (ENG for English clubs, the league for Scotland, Sweden, Norway).
export const natOf = c => (isEu(c) ? c.n : c.lg || 'ENG');
export const natName = c => (isEu(c) ? NAT[c.n][0] : c.lg ? BG.lg[c.lg].nm : 'England');
const coef = c => (isEu(c) ? NA[c.n][2] : (EU.coef[natOf(c)] ?? 9)) + c.rep * 0.01;

// ---- The clubs ----
// A new champion for nation code k, in slot id (a club giving way) or a new one.
function newClub(k, id) {
  const [, [hi, lo], , names] = NA[k],
    used = new Set(euClubs().map(c => c.nm)),
    free = names.filter(n => !used.has(n)),
    c = {
      id: id ?? BG.base + S.bg.length,
      nm: pick(free.length ? free : names),
      lg: 'EU',
      d: 0,
      n: k,
      rep: +clamp(lo + rnd() * (hi - lo) + gauss() * 0.2, 1, 20).toFixed(1),
      t: [0, 0, 0, 0, 0, 0, 0],
      bal: 0,
      tb: 0,
      wb: 0
    };
  c.kit = KITS[c.id % KITS.length];
  if (id == null) S.bg.push(c);
  else S.bg[id - BG.base] = c;
  bgSquad(c);
  pickFm(c);
  return c;
}
// Every nation's club (a new game, or an older save at its summer).
export function genEu() {
  if (!S.bg) S.bg = [];
  const have = new Set(euClubs().map(c => c.n));
  for (const [k] of EU.na) if (!have.has(k)) newClub(k);
}
// The summer: some nations have new champions; the old club's players retire (none become free
// agents in England). Development, contracts, youngsters and crowded squads are as for any
// background club (bg.js, season.js).
export function euSummer(notes) {
  if (!euClubs().length) {
    genEu();
    notes.push(
      `The European Cup: the champions of England play the champions of ${EU.na.length + 3} other nations, two legs a round, with a final in May. Win the Premier Division to take part.`
    );
    return;
  }
  for (const c of euClubs())
    if (rnd() < EU.new) {
      const out = new Set(squad(c.id).map(p => p.id));
      S.pl = S.pl.filter(p => !out.has(p.id));
      moved();
      newClub(c.n, c.id);
    }
}

// ---- Who plays ----
// At the end of a season, before the tables are cleared: the champions of England and of each
// background league that has played.
export function euQual() {
  const q = { e: standings(0)[0]?.id, b: {} };
  if (S.bg)
    for (const lg of Object.keys(BG.lg))
      if (!BG.lg[lg].eu) {
        const t = bgTable(lg, 0);
        if (t.length && t[0].t[0]) q.b[lg] = t[0].id;
      }
  return q;
}
// The 32: England's champions (in a new game, the strongest Premier club), the holders,
// the background leagues' champions (or strongest club), every nation's club; the weakest
// nation drops out when the holders make 33.
function entrants(q, hd) {
  const top = cs => cs.slice().sort((x, y) => y.rep - x.rep || x.id - y.id)[0],
    ids = [q && q.e != null ? q.e : top(S.cl.filter(c => c.d === 0)).id];
  for (const lg of Object.keys(BG.lg)) {
    if (BG.lg[lg].eu) continue;
    const id = q && q.b[lg] != null ? q.b[lg] : top((S.bg || []).filter(c => c.lg === lg && c.d === 0))?.id;
    if (id != null) ids.push(id);
  }
  ids.push(...euClubs().map(c => c.id));
  if (hd != null && club(hd) && !ids.includes(hd)) ids.push(hd);
  return ids
    .map(club)
    .sort((x, y) => coef(y) - coef(x) || x.id - y.id)
    .slice(0, EU.n)
    .map(c => c.id);
}
// A draw: seeded (round 0: the 16 strongest nations kept apart) and, before the semi-finals,
// no two clubs of the same nation together.
function pairUp(ids, seeded, i) {
  const ok = ps => i >= 3 || ps.every(t => natOf(club(t.h)) !== natOf(club(t.a)));
  let ps = [];
  for (let k = 0; k < 60; k++) {
    if (seeded) {
      const s = ids.slice(0, ids.length / 2),
        u = shuf(ids.slice(ids.length / 2));
      ps = s.map((x, j) => (rnd() < 0.5 ? { h: x, a: u[j], r: [] } : { h: u[j], a: x, r: [] }));
    } else {
      const s = shuf(ids.slice());
      ps = [];
      for (let j = 0; j + 1 < s.length; j += 2) ps.push({ h: s[j], a: s[j + 1], r: [] });
    }
    if (ok(ps)) break;
  }
  return shuf(ps);
}
// The season's draw (in the summer, after the cups'). English clubs get their entry money.
export function startEu(q) {
  if (!euClubs().length) return;
  const hd = S.eu && S.eu.w != null ? S.eu.w : null,
    ids = entrants(q, hd);
  S.eu = { yr: S.yr, rd: [pairUp(ids, true, 0)], w: null, hd, q: ids };
  for (const id of ids)
    if (!club(id).lg) {
      club(id).bal += EU.pz;
      if (id === S.hc) book('eu', EU.pz);
    }
}
// The season's opening message, if you're in (after the cups'). first: a new career, whose entry
// money came with the world.
export function euIntro(first) {
  const t = myTie(0);
  if (!t) return;
  if (first) book('eu', EU.pz);
  msg(
    'The European Cup',
    `${me().nm} are in the European Cup${S.eu.hd === S.hc ? ' as holders' : ' as champions of England'}: ${money(EU.pz)} for taking part.\n\nIn the ${RN[0]}, ${me().nm} play ${oppName(t)}, ${legsText(t, 0)}.\n\n${rules()}`
  );
}
const rules = () =>
  `Every round but the final is over two legs. Level on aggregate, the side with more away goals goes through; still level after the second leg, extra time (away goals count) and then penalties. The final is one match at a neutral ground on ${fmtD(midweek(EU.wk[8]))}. Each round won brings ${money(EU.rd)}, the cup ${money(EU.win)}, and the home club keeps the whole gate.`;
const oppOf = t => (t.h === S.hc ? t.a : t.h);
const oppName = t => `${club(oppOf(t)).nm} (${natName(club(oppOf(t)))})`;
function legsText(t, i) {
  if (i === FIN) return `at a neutral ground on ${fmtD(midweek(EU.wk[8]))}`;
  const home1 = t.h === S.hc;
  return `${home1 ? 'at home' : 'away'} on ${fmtD(midweek(EU.wk[2 * i]))} and ${home1 ? 'away' : 'at home'} on ${fmtD(midweek(EU.wk[2 * i + 1]))}`;
}
const myTie = i => (euOn() && S.eu.rd[i] ? S.eu.rd[i].find(t => t.h === S.hc || t.a === S.hc) : null);

// ---- The matches ----
// The week of leg n (0, 1) of round i; the final has one.
export const euWk = (i, n) => (i === FIN ? EU.wk[8] : EU.wk[2 * i + n]);
// The week of a tie's next match, or -1 when it's decided.
export function euTieWk(i, t) {
  if (t.w != null) return -1;
  return i === FIN ? (t.r.length ? -1 : EU.wk[8]) : t.r.length < 2 ? euWk(i, t.r.length) : -1;
}
// Are European ties due in week w?
export function euDue(w) {
  if (!euOn()) return false;
  const i = S.eu.rd.length - 1;
  return S.eu.rd[i].some(t => euTieWk(i, t) === w);
}
// Your next European tie: { i, t, wk, h, a } (h and a null at a neutral ground), or null.
export function euNext() {
  if (!euOn()) return null;
  const i = S.eu.rd.length - 1,
    t = S.eu.rd[i].find(x => x.h === S.hc || x.a === S.hc);
  if (!t) return null;
  const wk = euTieWk(i, t);
  if (wk < 0) return null;
  const leg = t.r.length;
  return {
    i,
    t,
    wk,
    h: i === FIN ? null : leg ? t.a : t.h,
    a: i === FIN ? null : leg ? t.h : t.a,
    o: oppOf(t),
    lab: `European Cup, ${i === FIN ? 'final' : `${RN[i].replace(/s$/, '')}, ${leg ? 'second' : 'first'} leg`}`
  };
}
// Goals in a tie so far: { [club]: goals }, and away goals.
export function aggOf(t) {
  const g = { [t.h]: 0, [t.a]: 0 },
    aw = { [t.h]: 0, [t.a]: 0 };
  for (const r of t.r) {
    const o = r.h === t.h ? t.a : t.h;
    g[r.h] += r.hg;
    g[o] += r.ag;
    aw[o] += r.ag;
  }
  return { g, aw };
}
// Who went through, from the legs played (the second leg's penalties if it came to that).
export function decide(t, fin) {
  const r = t.r[t.r.length - 1];
  if (fin) return r.pen ? (r.pen[0] > r.pen[1] ? r.h : oppIn(t, r)) : r.hg > r.ag ? r.h : oppIn(t, r);
  const { g, aw } = aggOf(t);
  if (g[t.h] !== g[t.a]) return g[t.h] > g[t.a] ? t.h : t.a;
  if (aw[t.h] !== aw[t.a]) return aw[t.h] > aw[t.a] ? t.h : t.a;
  return r.pen[0] > r.pen[1] ? r.h : oppIn(t, r);
}
const oppIn = (t, r) => (r.h === t.h ? t.a : t.h);
// The crowd away from England (or at the final): from the home club's standing.
const crowdAbroad = (c, i) => Math.round(clamp(c.rep * 2200 * EU.att[i] * (0.85 + rnd() * 0.3), 6000, 75000));
// This week's legs, yours last; yields at your half-time like the cups (cupG).
export function* euG() {
  if (!euOn()) return false;
  const i = S.eu.rd.length - 1,
    todo = S.eu.rd[i].filter(t => euTieWk(i, t) === S.wk);
  if (!todo.length) return false;
  const mineT = t => t.h === S.hc || t.a === S.hc;
  todo.sort((x, y) => mineT(x) - mineT(y));
  const done = [];
  for (const t of todo) {
    const leg = t.r.length,
      fin = i === FIN,
      [h, a] = leg ? [t.a, t.h] : [t.h, t.a];
    tieTactics(h, a, S.wk * 7 + 11);
    setCT('e');
    const cup = {
      eu: true,
      k: 'e',
      et: fin || leg === 1,
      f: EU.att[i],
      nm: `European Cup ${fin ? 'final' : `${RT[i].toLowerCase()}, ${leg ? 'second' : 'first'} leg`}`,
      ct: tiedAt(h, 'e') || tiedAt(a, 'e')
    };
    if (leg) {
      const r0 = t.r[0];
      cup.lv = r0.hg - r0.ag;
      cup.aw = r0.ag;
    }
    if (fin) {
      cup.nu = true;
      cup.att0 = Math.round(48000 + rnd() * 20000);
    } else if (club(h).lg) cup.att0 = crowdAbroad(club(h), i);
    const os = mineT(t) ? done.slice() : null,
      g = playG(h, a, 0, 0, cup, os);
    let n = g.next();
    while (!n.done) {
      setCT(null);
      const ch = yield n.value;
      setCT('e');
      n = g.next(ch);
    }
    setCT(null);
    const res = n.value;
    done.push([
      h,
      a,
      res.sc.filter(x => x[2] === 0).map(x => x[1]),
      res.sc.filter(x => x[2] === 1).map(x => x[1])
    ]);
    const r = { h, hg: res.hg, ag: res.ag, wk: S.wk, g: res.gate };
    if (res.et) r.et = 1;
    if (res.pen) r.pen = res.pen;
    t.r.push(r);
    if (fin || leg === 1) {
      t.w = decide(t, fin);
      won(t.w, i);
    }
    if (mineT(t)) mine(i, t, r, res);
  }
  if (S.eu.rd[i].every(t => t.w != null)) {
    if (i < FIN) draw(i + 1);
    else finalNews(S.eu.rd[FIN][0]);
  }
  return true;
}
// A round won: prize money, reputation and (yours) the board's view.
function won(w, i) {
  const c = club(w);
  if (i === FIN) S.eu.w = w;
  if (c.lg) return; // foreign clubs have no money here
  const pz = EU.rd + (i === FIN ? EU.win : 0);
  c.bal += pz;
  c.rep = clamp(c.rep + EU.rep * (i === FIN ? 2 : 1), 3, 20);
  if (w === S.hc) {
    book('eu', pz);
    S.conf = clamp(S.conf + EU.conf * (i === FIN ? 3 : 1), 0, 100);
  }
}
function draw(i) {
  const ids = S.eu.rd[i - 1].map(t => t.w);
  S.eu.rd.push(i === FIN ? [{ h: ids[0], a: ids[1], r: [] }] : pairUp(ids, false, i));
  const t = myTie(i);
  if (t)
    msg(
      `European Cup ${RN[i]} draw`,
      `${i === FIN ? 'In the final' : `In the ${RN[i]}`}, ${me().nm} play ${oppName(t)}, ${legsText(t, i)}.\nWinning the tie: ${money(EU.rd + (i === FIN ? EU.win : 0))}.`
    );
}
const score = r =>
  `${r.hg}-${r.ag}${r.pen ? ` (${r.pen[0]}-${r.pen[1]} on penalties)` : r.et ? ' after extra time' : ''}`;
function aggLine(t) {
  const { g, aw } = aggOf(t),
    [x, y] = t.w === t.a ? [t.a, t.h] : [t.h, t.a]; // the winner first
  return `${club(x).nm} ${g[x]}-${g[y]} ${club(y).nm} on aggregate${g[x] === g[y] && aw[x] !== aw[y] ? `, ${club(aw[x] > aw[y] ? x : y).nm} through on away goals` : ''}`;
}
function finalNews(t) {
  const r = t.r[0],
    l = t.w === t.h ? t.a : t.h;
  msg(
    `European Cup final: ${club(t.w).nm} win`,
    `${club(r.h).nm} ${score(r)} ${club(oppIn(t, r)).nm}. ${club(t.w).nm} (${natName(club(t.w))}) beat ${club(l).nm} to win the European Cup.`
  );
}
function mine(i, t, r, res) {
  const home = r.h === S.hc,
    side = home ? 0 : 1,
    opp = home ? oppIn(t, r) : r.h,
    fin = i === FIN,
    leg = t.r.length,
    sc = res.sc.filter(x => x[2] === side).map(x => `${x[0]} ${x[1]}'`),
    inj = res.inj.filter(x => x[3] === side),
    what =
      t.w == null
        ? `The second leg is ${home ? 'away' : 'at home'} on ${fmtD(midweek(euWk(i, 1)))}.`
        : t.w === S.hc
          ? fin
            ? `${me().nm} have won the European Cup!`
            : `${fin ? '' : aggLine(t) + '. '}Through to the ${RN[i + 1]}.`
          : `${fin ? '' : aggLine(t) + '. '}Out of the European Cup.`,
    lab = `European Cup ${fin ? 'final' : `${RT[i].toLowerCase()}, ${leg === 2 ? 'second' : 'first'} leg`}`;
  msg(
    `${lab}: ${club(r.h).nm} ${score(r)} ${club(oppIn(t, r)).nm}`,
    `Played on ${fmtD(midweek(S.wk))} ${fin ? 'at a neutral ground' : home ? 'at home' : 'away'}. ${what}${sc.length ? '\nYour scorers: ' + sc.join(', ') : ''}${inj.length ? '\nInjured: ' + inj.map(([n, mi, sub]) => `${n} ${mi}' (${sub ? 'replaced by ' + sub : 'no substitute, played with ten'})`).join(', ') : ''}${cardLines(res.cd, side, club(opp).nm)}${shotLine(res.st, side)}${res.mom ? `\nPlayer of the match: ${res.mom[0]}${res.mom[2] === S.hc ? '' : ` (${club(opp).nm})`}, rated ${res.mom[1].toFixed(1)}` : ''}\nAttendance: ${res.att.toLocaleString('en-GB')}${home && res.gate ? `\nGate receipts: ${money(res.gate)}` : ''}${t.w === S.hc ? `\nPrize money: ${money(EU.rd + (fin ? EU.win : 0))}` : ''}`,
    res.cid ? { k: 'cm', id: res.cid } : null
  );
}
// For the season review: the winners and how far you went.
export function euLines() {
  if (!euOn()) return [];
  const f = S.eu.rd[FIN] && S.eu.rd[FIN][0];
  let i = -1;
  S.eu.rd.forEach((r, j) => {
    if (r.some(t => t.h === S.hc || t.a === S.hc)) i = j;
  });
  const you =
    i < 0
      ? ''
      : i === FIN
        ? f.w === S.hc
          ? ' You won it.'
          : ' You lost in the final.'
        : ` You went out in the ${RN[i]}.`;
  return [
    `European Cup winners: ${f && f.w != null ? `${club(f.w).nm} (${natName(club(f.w))})` : 'not decided'}.${you}`
  ];
}
