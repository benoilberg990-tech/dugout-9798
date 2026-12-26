// The European Cup (EU in data.js): 32 champions, one a nation, over two legs a round and a
// final at a neutral ground. The foreign clubs live in S.bg as the 'EU' league (no fixtures, no
// table, no market); England's champions, the holders and the champions of Scotland, Sweden and
// Norway join them each season. The Cup Winners' Cup (CW) is the same competition for 16 cup
// winners (S.cw), its foreign clubs marked c.cw; no club plays in both, so it shares the
// European Cup's weeks. Each function takes the competition, k: 'e' (the default) or 'w'.
// S.eu, S.cw = { yr, rd: [round 0.., the final last], w: winner, hd: holders, q: entrants }
// A tie: { h: at home in the first leg, a, r: [{h, hg, ag, et, pen, wk, g}], w }.
import { BG, CW, END, EU, KITS, NAT } from './data.js';
import { bgSquad, bgTable } from './bg.js';
import { cardLines } from './cards.js';
import { fin as cupFin, midweek } from './cup.js';
import { book } from './finance.js';
import { playG, shotLine, standings } from './match.js';
import { club, isEu, me, moved, msg, squad } from './model.js';
import { clamp, gauss, pick, rnd, shuf } from './rng.js';
import { S } from './state.js';
import { pickFm, setCT, tiedAt } from './team.js';
import { tieTactics } from './tactics.js';
import { fmtD, money } from './util.js';

export const FIN = 4; // the European Cup final's round
// The two competitions: state key, settings, name, round names, the final's round, the final's
// crowd [at least, up to this much more].
export const CO = {
  e: {
    s: 'eu',
    C: EU,
    n: 'European Cup',
    RN: ['first round', 'second round', 'quarter-finals', 'semi-finals', 'final'],
    fin: FIN,
    fa: [48000, 20000]
  },
  w: {
    s: 'cw',
    C: CW,
    n: "Cup Winners' Cup",
    RN: ['first round', 'quarter-finals', 'semi-finals', 'final'],
    fin: 3,
    fa: CW.fa
  }
};
export const EKEYS = ['e', 'w'];
const RT = (k, i) => CO[k].RN[i][0].toUpperCase() + CO[k].RN[i].slice(1).replace(/s$/, '');
export const finOf = (k = 'e') => CO[k].fin;
export const euRn = (i, k = 'e') => CO[k].RN[i];
export const euClubs = () => (S.bg || []).filter(isEu);
const champs = () => euClubs().filter(c => !c.cw),
  cwClubs = () => euClubs().filter(c => c.cw);
export const stOf = (k = 'e') => S[CO[k].s];
export const euOn = (k = 'e') => !!(stOf(k) && stOf(k).yr === S.yr);
const NA = Object.fromEntries(EU.na.map(x => [x[0], x]));
// A club's nation: its code (ENG for English clubs, the league for Scotland, Sweden, Norway).
export const natOf = c => (isEu(c) ? c.n : c.lg || 'ENG');
export const natName = c => (isEu(c) ? NAT[c.n][0] : c.lg ? BG.lg[c.lg].nm : 'England');
// How a foreign club is described: champions or cup winners of its nation.
export const euWhat = c => `${c.cw ? 'Cup winners' : 'Champions'} of ${natName(c)}`;
const coef = c => (isEu(c) ? NA[c.n][2] : (EU.coef[natOf(c)] ?? 9)) + c.rep * 0.01;
// The nations with a cup-winning club: the CW.na strongest.
const cwNations = () =>
  EU.na
    .map((x, j) => [x[0], x[2], j])
    .sort((a, b) => b[1] - a[1] || a[2] - b[2])
    .slice(0, CW.na)
    .map(x => x[0]);

// ---- The clubs ----
// A new club for nation code k (cw: its cup winners), in slot id (a club giving way) or a new one.
function newClub(k, id, cw) {
  const [, [hi0, lo0], , names] = NA[k],
    [hi, lo] = cw ? [hi0 - CW.drop, lo0 - CW.drop] : [hi0, lo0],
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
  if (cw) c.cw = 1;
  c.kit = KITS[c.id % KITS.length];
  if (id == null) S.bg.push(c);
  else S.bg[id - BG.base] = c;
  bgSquad(c);
  pickFm(c);
  return c;
}
// Every nation's champions and the cup winners (a new game, or an older save at its summer).
export function genEu() {
  if (!S.bg) S.bg = [];
  const have = new Set(champs().map(c => c.n));
  for (const [k] of EU.na) if (!have.has(k)) newClub(k);
  const haw = new Set(cwClubs().map(c => c.n));
  for (const k of cwNations()) if (!haw.has(k)) newClub(k, null, true);
}
// The summer: some nations have new champions or cup winners; the old club's players retire
// (none become free agents in England). Development, contracts, youngsters and crowded squads
// are as for any background club (bg.js, season.js).
export function euSummer(notes) {
  if (!euClubs().length) {
    genEu();
    notes.push(
      `The European Cup: the champions of England play the champions of ${EU.na.length + 3} other nations, two legs a round, with a final in May. Win the Premier Division to take part.`,
      cwNote()
    );
    return;
  }
  if (!cwClubs().length) {
    genEu();
    notes.push(cwNote());
    return;
  }
  for (const c of euClubs())
    if (rnd() < (c.cw ? CW.new : EU.new)) {
      const out = new Set(squad(c.id).map(p => p.id));
      S.pl = S.pl.filter(p => !out.has(p.id));
      moved();
      newClub(c.n, c.id, c.cw);
    }
}
const cwNote = () =>
  `The Cup Winners' Cup: ${CW.n} cup winners, two legs a round and a final in May. Win the Cup to take part (the beaten finalists go if the winners are in the European Cup).`;

// ---- Who plays ----
// At the end of a season, before the tables and cups are cleared: the champions of England and
// of each background league that has played, the Cup's two finalists, and the background
// leagues' next three clubs.
export function euQual() {
  const q = { e: standings(0)[0]?.id, b: {}, b2: {} };
  if (S.bg)
    for (const lg of Object.keys(BG.lg))
      if (!BG.lg[lg].eu) {
        const t = bgTable(lg, 0);
        if (t.length && t[0].t[0]) {
          q.b[lg] = t[0].id;
          q.b2[lg] = t.slice(1, 4).map(c => c.id);
        }
      }
  const f = S.cup && S.cup.c && S.cup.c.rd[cupFin()] && S.cup.c.rd[cupFin()][0];
  if (f && f.w != null) q.c = [f.w, f.w === f.h ? f.a : f.h];
  return q;
}
const top = cs => cs.slice().sort((x, y) => y.rep - x.rep || x.id - y.id)[0];
// The 32: England's champions (in a new game, the strongest Premier club), the holders,
// the background leagues' champions (or strongest club), every nation's club; the weakest
// nation drops out when the holders make 33.
function entrants(q, hd) {
  const ids = [q && q.e != null ? q.e : top(S.cl.filter(c => c.d === 0)).id];
  for (const lg of Object.keys(BG.lg)) {
    if (BG.lg[lg].eu) continue;
    const id = q && q.b[lg] != null ? q.b[lg] : top((S.bg || []).filter(c => c.lg === lg && c.d === 0))?.id;
    if (id != null) ids.push(id);
  }
  ids.push(...champs().map(c => c.id));
  if (hd != null && club(hd) && !ids.includes(hd)) ids.push(hd);
  return ids
    .map(club)
    .sort((x, y) => coef(y) - coef(x) || x.id - y.id)
    .slice(0, EU.n)
    .map(c => c.id);
}
// The 16 cup winners, none of them in the European Cup (ex): England's Cup winners or beaten
// finalists (in a new game, or if neither can go, the strongest Premier club left), each
// background league's best-placed club after its champions, the foreign cup winners, the holders.
function cwEntrants(q, hd, ex) {
  const ok = id => id != null && club(id) && !ex.has(id),
    ids = [],
    add = id => {
      if (ok(id) && !ids.includes(id)) ids.push(id);
    },
    eng = ((q && q.c) || []).find(ok);
  add(eng ?? top(S.cl.filter(c => c.d === 0 && ok(c.id)))?.id);
  for (const lg of Object.keys(BG.lg)) {
    if (BG.lg[lg].eu) continue;
    const t = (q && q.b2 && q.b2[lg]) || [],
      id = t.find(ok) ?? top((S.bg || []).filter(c => c.lg === lg && c.d === 0 && ok(c.id)))?.id;
    add(id);
  }
  for (const c of cwClubs()) add(c.id);
  add(hd);
  return ids
    .map(club)
    .sort((x, y) => coef(y) - coef(x) || x.id - y.id)
    .slice(0, CW.n)
    .map(c => c.id);
}
// A draw: seeded (round 0: the strongest half kept apart) and, before the semi-finals, no two
// clubs of the same nation together.
function pairUp(ids, seeded, i, k) {
  const ok = ps => i >= CO[k].fin - 1 || ps.every(t => natOf(club(t.h)) !== natOf(club(t.a)));
  let ps = [];
  for (let n = 0; n < 60; n++) {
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
// The season's draws (in the summer, after the cups'). English clubs get their entry money.
export function startEu(q) {
  if (!euClubs().length) return;
  for (const k of EKEYS) {
    if (k === 'w' && !cwClubs().length) continue;
    const C = CO[k].C,
      old = stOf(k),
      hd = old && old.w != null ? old.w : null,
      ids = k === 'e' ? entrants(q, hd) : cwEntrants(q, hd, new Set(S.eu.q));
    S[CO[k].s] = { yr: S.yr, rd: [pairUp(ids, true, 0, k)], w: null, hd, q: ids };
    for (const id of ids)
      if (!club(id).lg) {
        club(id).bal += C.pz;
        if (id === S.hc) book('eu', C.pz);
      }
  }
}
// The entry money club cid will get at the summer's draws (startEu, from the same entrants), for
// the forecast (finance.js fcast). Only once the title and the Cup final are settled (END).
export function euEntry(cid) {
  if (S.wk < END || !euClubs().length || club(cid).lg) return 0;
  const q = euQual(),
    hd = k => (stOf(k) && stOf(k).w != null ? stOf(k).w : null),
    e = entrants(q, hd('e'));
  let n = e.includes(cid) ? EU.pz : 0;
  if (cwClubs().length && cwEntrants(q, hd('w'), new Set(e)).includes(cid)) n += CW.pz;
  return n;
}
// The season's opening message, if you're in (after the cups'). first: a new career, whose entry
// money came with the world.
export function euIntro(first) {
  for (const k of EKEYS) {
    const t = myTie(0, k);
    if (!t) continue;
    const C = CO[k].C,
      E = stOf(k);
    if (first) book('eu', C.pz);
    msg(
      `The ${CO[k].n}`,
      `${me().nm} are in the ${CO[k].n}${E.hd === S.hc ? ' as holders' : k === 'e' ? ' as champions of England' : " as England's cup winners"}: ${money(C.pz)} for taking part.\n\nIn the ${CO[k].RN[0]}, ${me().nm} play ${oppName(t)}, ${legsText(t, 0, k)}.\n\n${rules(k)}`,
      null,
      'm'
    );
  }
}
const rules = k =>
  `Every round but the final is over two legs. Level on aggregate, the side with more away goals goes through; still level after the second leg, extra time (away goals count) and then penalties. The final is one match at a neutral ground on ${fmtD(midweek(euWk(CO[k].fin, 0, k)))}. Each round won brings ${money(CO[k].C.rd)}, the cup ${money(CO[k].C.win)}, and the home club keeps the whole gate.`;
const oppOf = t => (t.h === S.hc ? t.a : t.h);
const oppName = t => `${club(oppOf(t)).nm} (${natName(club(oppOf(t)))})`;
function legsText(t, i, k) {
  if (i === CO[k].fin) return `at a neutral ground on ${fmtD(midweek(euWk(i, 0, k)))}`;
  const home1 = t.h === S.hc;
  return `${home1 ? 'at home' : 'away'} on ${fmtD(midweek(euWk(i, 0, k)))} and ${home1 ? 'away' : 'at home'} on ${fmtD(midweek(euWk(i, 1, k)))}`;
}
const myTie = (i, k = 'e') =>
  euOn(k) && stOf(k).rd[i] ? stOf(k).rd[i].find(t => t.h === S.hc || t.a === S.hc) : null;

// ---- The matches ----
// The week of leg n (0, 1) of round i; the final has one.
export const euWk = (i, n, k = 'e') => (i === CO[k].fin ? CO[k].C.wk[2 * i] : CO[k].C.wk[2 * i + n]);
// The week of a tie's next match, or -1 when it's decided.
export function euTieWk(i, t, k = 'e') {
  if (t.w != null) return -1;
  return i === CO[k].fin ? (t.r.length ? -1 : euWk(i, 0, k)) : t.r.length < 2 ? euWk(i, t.r.length, k) : -1;
}
// Are European ties (either competition) due in week w?
export function euDue(w) {
  return EKEYS.some(k => {
    if (!euOn(k)) return false;
    const E = stOf(k),
      i = E.rd.length - 1;
    return E.rd[i].some(t => euTieWk(i, t, k) === w);
  });
}
// Your next European tie: { k, i, t, wk, h, a, o, lab } (h and a null at a neutral ground), or null.
export function euNext() {
  for (const k of EKEYS) {
    if (!euOn(k)) continue;
    const E = stOf(k),
      i = E.rd.length - 1,
      t = E.rd[i].find(x => x.h === S.hc || x.a === S.hc);
    if (!t) continue;
    const wk = euTieWk(i, t, k);
    if (wk < 0) continue;
    const leg = t.r.length,
      fin = i === CO[k].fin;
    return {
      k,
      i,
      t,
      wk,
      h: fin ? null : leg ? t.a : t.h,
      a: fin ? null : leg ? t.h : t.a,
      o: oppOf(t),
      lab: `${CO[k].n}, ${fin ? 'final' : `${CO[k].RN[i].replace(/s$/, '')}, ${leg ? 'second' : 'first'} leg`}`
    };
  }
  return null;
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
// The crowd away from England: from the home club's standing.
const crowdAbroad = (c, i, k) =>
  Math.round(clamp(c.rep * 2200 * CO[k].C.att[i] * (0.85 + rnd() * 0.3), 6000, 75000));
// This week's legs in both competitions, yours last; yields at your half-time like the cups (cupG).
export function* euG() {
  const todo = [];
  for (const k of EKEYS) {
    if (!euOn(k)) continue;
    const E = stOf(k),
      i = E.rd.length - 1;
    for (const t of E.rd[i]) if (euTieWk(i, t, k) === S.wk) todo.push([k, i, t]);
  }
  if (!todo.length) return false;
  const mineT = t => t.h === S.hc || t.a === S.hc;
  todo.sort((x, y) => mineT(x[2]) - mineT(y[2]));
  const done = [];
  for (const [k, i, t] of todo) {
    const leg = t.r.length,
      fin = i === CO[k].fin,
      [h, a] = leg ? [t.a, t.h] : [t.h, t.a];
    tieTactics(h, a, S.wk * 7 + 11);
    setCT(k);
    const cup = {
      eu: true,
      k,
      et: fin || leg === 1,
      f: CO[k].C.att[i],
      nm: `${CO[k].n} ${fin ? 'final' : `${RT(k, i).toLowerCase()}, ${leg ? 'second' : 'first'} leg`}`,
      ct: tiedAt(h, k) || tiedAt(a, k)
    };
    if (leg) {
      const r0 = t.r[0];
      cup.lv = r0.hg - r0.ag;
      cup.aw = r0.ag;
    }
    if (fin) {
      cup.nu = true;
      cup.att0 = Math.round(CO[k].fa[0] + rnd() * CO[k].fa[1]);
    } else if (club(h).lg) cup.att0 = crowdAbroad(club(h), i, k);
    const os = mineT(t) ? done.filter(x => x[4] === k).map(x => x.slice(0, 4)) : null,
      g = playG(h, a, 0, 0, cup, os);
    let n = g.next();
    while (!n.done) {
      setCT(null);
      const ch = yield n.value;
      setCT(k);
      n = g.next(ch);
    }
    setCT(null);
    const res = n.value;
    done.push([
      h,
      a,
      res.sc.filter(x => x[2] === 0).map(x => x[1]),
      res.sc.filter(x => x[2] === 1).map(x => x[1]),
      k
    ]);
    const r = { h, hg: res.hg, ag: res.ag, wk: S.wk, g: res.gate };
    if (res.et) r.et = 1;
    if (res.pen) r.pen = res.pen;
    t.r.push(r);
    if (fin || leg === 1) {
      t.w = decide(t, fin);
      won(t.w, i, k);
    }
    if (mineT(t)) mine(i, t, r, res, k);
  }
  for (const k of new Set(todo.map(x => x[0]))) {
    const E = stOf(k),
      i = E.rd.length - 1;
    if (!E.rd[i].every(t => t.w != null)) continue;
    if (i < CO[k].fin) draw(i + 1, k);
    else finalNews(E.rd[i][0], k);
  }
  return true;
}
// A round won: prize money, reputation and (yours) the board's view.
function won(w, i, k) {
  const c = club(w),
    C = CO[k].C,
    f = i === CO[k].fin;
  if (f) stOf(k).w = w;
  if (c.lg) return; // foreign clubs have no money here
  const pz = C.rd + (f ? C.win : 0);
  c.bal += pz;
  c.rep = clamp(c.rep + C.rep * (f ? 2 : 1), 3, 20);
  if (w === S.hc) {
    book('eu', pz);
    S.conf = clamp(S.conf + C.conf * (f ? 3 : 1), 0, 100);
  }
}
function draw(i, k) {
  const E = stOf(k),
    ids = E.rd[i - 1].map(t => t.w),
    f = i === CO[k].fin;
  E.rd.push(f ? [{ h: ids[0], a: ids[1], r: [] }] : pairUp(ids, false, i, k));
  const t = myTie(i, k);
  if (t)
    msg(
      `${CO[k].n} ${CO[k].RN[i]} draw`,
      `${f ? 'In the final' : `In the ${CO[k].RN[i]}`}, ${me().nm} play ${oppName(t)}, ${legsText(t, i, k)}.\nWinning the tie: ${money(CO[k].C.rd + (f ? CO[k].C.win : 0))}.`,
      null,
      'm'
    );
}
const score = r =>
  `${r.hg}-${r.ag}${r.pen ? ` (${r.pen[0]}-${r.pen[1]} on penalties)` : r.et ? ' after extra time' : ''}`;
function aggLine(t) {
  const { g, aw } = aggOf(t),
    [x, y] = t.w === t.a ? [t.a, t.h] : [t.h, t.a]; // the winner first
  return `${club(x).nm} ${g[x]}-${g[y]} ${club(y).nm} on aggregate${g[x] === g[y] && aw[x] !== aw[y] ? `, ${club(aw[x] > aw[y] ? x : y).nm} through on away goals` : ''}`;
}
function finalNews(t, k) {
  const r = t.r[0],
    l = t.w === t.h ? t.a : t.h;
  msg(
    `${CO[k].n} final: ${club(t.w).nm} win`,
    `${club(r.h).nm} ${score(r)} ${club(oppIn(t, r)).nm}. ${club(t.w).nm} (${natName(club(t.w))}) beat ${club(l).nm} to win the ${CO[k].n}.`,
    null,
    'm'
  );
}
function mine(i, t, r, res, k) {
  const home = r.h === S.hc,
    side = home ? 0 : 1,
    opp = home ? oppIn(t, r) : r.h,
    fin = i === CO[k].fin,
    C = CO[k].C,
    leg = t.r.length,
    sc = res.sc.filter(x => x[2] === side).map(x => `${x[0]} ${x[1]}'`),
    inj = res.inj.filter(x => x[3] === side),
    what =
      t.w == null
        ? `The second leg is ${home ? 'away' : 'at home'} on ${fmtD(midweek(euWk(i, 1, k)))}.`
        : t.w === S.hc
          ? fin
            ? `${me().nm} have won the ${CO[k].n}!`
            : `${aggLine(t)}. Through to the ${CO[k].RN[i + 1]}.`
          : `${fin ? '' : aggLine(t) + '. '}Out of the ${CO[k].n}.`,
    lab = `${CO[k].n} ${fin ? 'final' : `${RT(k, i).toLowerCase()}, ${leg === 2 ? 'second' : 'first'} leg`}`;
  msg(
    `${lab}: ${club(r.h).nm} ${score(r)} ${club(oppIn(t, r)).nm}`,
    `Played on ${fmtD(midweek(S.wk))} ${fin ? 'at a neutral ground' : home ? 'at home' : 'away'}. ${what}${sc.length ? '\nYour scorers: ' + sc.join(', ') : ''}${inj.length ? '\nInjured: ' + inj.map(([n, mi, sub]) => `${n} ${mi}' (${sub ? 'replaced by ' + sub : 'no substitute, played with ten'})`).join(', ') : ''}${cardLines(res.cd, side, club(opp).nm)}${shotLine(res.st, side)}${res.mom ? `\nPlayer of the match: ${res.mom[0]}${res.mom[2] === S.hc ? '' : ` (${club(opp).nm})`}, rated ${res.mom[1].toFixed(1)}` : ''}\nAttendance: ${res.att.toLocaleString('en-GB')}${home && res.gate ? `\nGate receipts: ${money(res.gate)}` : ''}${t.w === S.hc ? `\nPrize money: ${money(C.rd + (fin ? C.win : 0))}` : ''}`,
    res.cid ? { k: 'cm', id: res.cid } : null,
    'm'
  );
}
// For the season review: the winners and how far you went.
export function euLines() {
  const out = [];
  for (const k of EKEYS) {
    if (!euOn(k)) continue;
    const E = stOf(k),
      F = CO[k].fin,
      f = E.rd[F] && E.rd[F][0];
    let i = -1;
    E.rd.forEach((r, j) => {
      if (r.some(t => t.h === S.hc || t.a === S.hc)) i = j;
    });
    const you =
      i < 0
        ? ''
        : i === F
          ? f.w === S.hc
            ? ' You won it.'
            : ' You lost in the final.'
          : ` You went out in the ${CO[k].RN[i]}.`;
    out.push(
      `${CO[k].n} winners: ${f && f.w != null ? `${club(f.w).nm} (${natName(club(f.w))})` : 'not decided'}.${you}`
    );
  }
  return out;
}
