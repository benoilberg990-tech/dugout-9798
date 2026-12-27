// Cups: the Cup (a draw means a replay at the other ground) and the League Cup (extra time and
// penalties on the night). All 60 clubs enter both, in seven rounds: the 40 Division One and Two
// clubs play the first round; the 16 lowest-ranked of the 20 winners play the second round, and
// everyone else left (the Premier clubs among them) joins in the last 32. Ties are played midweek,
// on the Wednesday before the week's league match, so a player hurt in the cup misses Saturday.
// Both finals are at a neutral ground (NF); the Cup final comes after the last league round.
//
// S.cup = { yr, n rounds, c: { rd, wt }, l: { rd, wt } }: rd[i] is round i's ties { h, a, r, w }.
// r holds the results played so far ({ h home club, hg, ag, et, pen, wk, g each club's gate
// share }) and w is the winner once decided. wt: clubs waiting to join at the next draw.
// Cups from before Division Two (40 clubs, six rounds) have no n or wt and finish as they began.
// Missing (older saves) or null: no cups this season; they start the next summer.
import { cardLines } from './cards.js';
import { DAY } from './data.js';
import { crowdEst, playG, shotLine } from './match.js';
import { club, me, msg } from './model.js';
import { clamp, rnd, shuf } from './rng.js';
import { S } from './state.js';
import { setCT, tiedAt } from './team.js';
import { tieTactics } from './tactics.js';
import { fmtD, money, wkDate } from './util.js';

// w: the week each round's first matches are played (replays the week after). pz: prize money
// for winning each round. att: crowds compared with a league match (early League Cup rounds
// drew poorly; finals sell out). cf: board confidence for lifting the trophy.
export const CUP = {
  l: {
    n: 'League Cup',
    sn: 'League Cup',
    w: [6, 10, 15, 20, 23, 30],
    rp: false,
    pz: [5e3, 1e4, 15e3, 25e3, 5e4, 125e3],
    att: [0.55, 0.6, 0.65, 0.75, 0.9, 1.3],
    w7: [3, 6, 10, 15, 19, 24, 31],
    pz7: [3e3, 5e3, 1e4, 15e3, 25e3, 5e4, 125e3],
    att7: [0.5, 0.55, 0.6, 0.65, 0.75, 0.9, 1.3],
    rep: 0.15,
    cf: 4
  },
  c: {
    n: 'The Cup',
    sn: 'Cup',
    w: [25, 28, 31, 34, 37, 41],
    rp: true,
    pz: [1e4, 15e3, 25e3, 5e4, 1e5, 25e4],
    att: [0.8, 0.85, 0.95, 1.05, 1.15, 1.3],
    w7: [22, 26, 29, 32, 35, 38, 43],
    pz7: [5e3, 1e4, 15e3, 25e3, 5e4, 1e5, 25e4],
    att7: [0.75, 0.8, 0.85, 0.95, 1.05, 1.15, 1.3],
    rep: 0.3,
    cf: 6
  }
};
const RN6 = ['preliminary round', 'last 32', 'last 16', 'quarter-finals', 'semi-finals', 'final'],
  RN7 = ['first round', 'second round', ...RN6.slice(1)],
  RT6 = ['Preliminary round', 'Last 32', 'Last 16', 'Quarter-final', 'Semi-final', 'Final'],
  RT7 = ['First round', 'Second round', ...RT6.slice(1)];
// This season's shape: seven rounds, or six for a cup begun before Division Two.
const n7 = () => !!(S.cup && S.cup.n === 7);
export const fin = () => (n7() ? 6 : 5); // the final's round
export const rnOf = i => (n7() ? RN7 : RN6)[i];
const rtOf = i => (n7() ? RT7 : RT6)[i];
export const wkOf = (k, i) => (n7() ? CUP[k].w7 : CUP[k].w)[i];
export const pzOf = (k, i) => (n7() ? CUP[k].pz7 : CUP[k].pz)[i];
const attOf = (k, i) => (n7() ? CUP[k].att7 : CUP[k].att)[i];
export const KEYS = ['l', 'c'];
// A final's neutral ground: the crowd at least min, at most cap.
export const NF = { min: 25000, cap: 80000 };
export const midweek = w => wkDate(S.yr, w) - 3 * DAY; // the Wednesday before that Saturday
export const on = () => !!(S.cup && S.cup.yr === S.yr);

const pairs = ids => {
  const s = shuf(ids.slice()),
    out = [];
  for (let i = 0; i + 1 < s.length; i += 2) out.push({ h: s[i], a: s[i + 1] });
  return out;
};
// The m lowest-ranked of these clubs: lowest division first, then lowest reputation.
export const lowest = (ids, m) =>
  ids
    .map(club)
    .sort((x, y) => y.d - x.d || x.rep - y.rep || x.id - y.id)
    .slice(0, m)
    .map(c => c.id);

// A new season's first-round draws: everyone below the Premier Division; Premier clubs wait.
export function startCups() {
  S.cup = { yr: S.yr, n: 7 };
  for (const k of KEYS)
    S.cup[k] = {
      rd: [pairs(S.cl.filter(c => c.d > 0).map(c => c.id))],
      wt: S.cl.filter(c => c.d === 0).map(c => c.id)
    };
}
// The week a tie's next match is played (first match or replay), or -1 when it's decided.
export function tieWeek(k, i, t) {
  if (t.w != null) return -1;
  return t.r && t.r.length ? t.r[t.r.length - 1].wk + 1 : wkOf(k, i);
}
const won = (r, h) => {
  const a = r.h === h ? 0 : 1, // which side of this match h was
    g = [r.hg, r.ag],
    x = r.pen ? r.pen : g;
  return x[a] > x[1 - a];
};
export const winnerOf = (t, r) => (r.hg === r.ag && !r.pen ? null : won(r, t.h) ? t.h : t.a);
// Clubs still in a cup.
export function alive(k) {
  if (!on()) return [];
  const rd = S.cup[k].rd,
    last = rd[rd.length - 1];
  return last.flatMap(t => (t.w == null ? [t.h, t.a] : [t.w]));
}
// Your next cup tie in either cup: { k, i, t, wk } or null.
export function myNext() {
  if (!on()) return null;
  let best = null;
  for (const k of KEYS) {
    const rd = S.cup[k].rd,
      i = rd.length - 1,
      t = rd[i].find(x => x.h === S.hc || x.a === S.hc);
    if (!t) continue;
    const wk = tieWeek(k, i, t);
    if (wk > S.wk && (!best || wk < best.wk)) best = { k, i, t, wk };
  }
  return best;
}
// Where a tie's next match is: replays go to the other ground.
export const venue = t => (t.r && t.r.length ? [t.a, t.h] : [t.h, t.a]);
const label = (k, i, replay) => `${CUP[k].n} ${rtOf(i).toLowerCase()}${replay ? ' replay' : ''}`;
const lowerDiv = (x, y) => club(x).d > club(y).d;

// Are there cup ties in week w (for anyone)? The rounds drawn so far, as cupG would play them.
export function cupDue(w) {
  if (!on()) return false;
  return KEYS.some(k => {
    const rd = S.cup[k].rd,
      i = rd.length - 1;
    return i >= 0 && rd[i].some(t => tieWeek(k, i, t) === w);
  });
}
// Play this week's cup matches. Run in advance() before the league round, after planWeek().
// Returns true if any were played (the week's elevens then need building again).
export function cupWeek() {
  const g = cupG();
  let r = g.next();
  while (!r.done) r = g.next(null);
  return r.value;
}
// The week's ties, yours last (so the other scores are in when it is played); yields at your
// half-time when half-time changes are on (playG in match.js).
const mineT = t => t.h === S.hc || t.a === S.hc;
export function* cupG() {
  if (!on()) return false;
  const todo = [];
  for (const k of KEYS) {
    const rd = S.cup[k].rd,
      i = rd.length - 1;
    for (const t of rd[i]) if (tieWeek(k, i, t) === S.wk) todo.push([k, i, t]);
  }
  if (!todo.length) return false;
  todo.sort((x, y) => mineT(x[2]) - mineT(y[2]));
  const done = [];
  for (const [k, i, t] of todo) {
    const replay = !!(t.r && t.r.length),
      [h, a] = venue(t);
    tieTactics(h, a, S.wk * 7 + i);
    setCT(k);
    const cup = {
        et: !CUP[k].rp || replay || i === fin(),
        f: attOf(k, i),
        nm: label(k, i, replay),
        k,
        ct: tiedAt(h, k) || tiedAt(a, k)
      },
      os = mineT(t) ? done.filter(x => x[4] === k).map(x => x.slice(0, 4)) : null;
    if (i === fin()) {
      // A neutral ground: no home side, a crowd from both clubs' support and the gate shared.
      cup.nu = cup.ng = true;
      cup.att0 = Math.round(
        clamp(
          (crowdEst(club(h), club(a)) + crowdEst(club(a), club(h))) * cup.f * (0.94 + rnd() * 0.12),
          NF.min,
          NF.cap
        )
      );
    }
    const g = playG(h, a, 0, 0, cup, os);
    let n = g.next();
    while (!n.done) {
      setCT(null);
      const ch = yield n.value;
      setCT(k);
      n = g.next(ch);
    }
    const res = n.value;
    setCT(null);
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
    (t.r || (t.r = [])).push(r);
    const w = winnerOf(t, r);
    if (w != null) {
      t.w = w;
      club(w).bal += pzOf(k, i);
      if (i === fin()) club(w).rep = clamp(club(w).rep + CUP[k].rep, 3, 20);
    }
    if (h === S.hc || a === S.hc) mine(k, i, t, r, res);
    else if (i === fin()) final(k, t, r);
  }
  for (const k of KEYS) {
    const rd = S.cup[k].rd,
      i = rd.length - 1;
    if (i < fin() && rd[i].every(t => t.w != null)) draw(k, i + 1);
  }
  return true;
}
const score = r =>
  `${r.hg}-${r.ag}${r.pen ? ` (${r.pen[0]}-${r.pen[1]} on penalties)` : r.et ? ' after extra time' : ''}`;
function final(k, t, r) {
  if (t.w == null) return;
  const l = t.w === t.h ? t.a : t.h;
  msg(
    `${CUP[k].n} final: ${club(t.w).nm} win`,
    `${club(r.h).nm} ${score(r)} ${club(r.h === t.h ? t.a : t.h).nm}. ${club(t.w).nm} beat ${club(l).nm} to win the ${CUP[k].sn}.`,
    null,
    'm'
  );
}
// Your result: the message, prize money and the board's view.
function mine(k, i, t, r, res) {
  const home = r.h === S.hc,
    opp = home ? (r.h === t.h ? t.a : t.h) : r.h,
    w = t.w,
    side = home ? 0 : 1,
    pz = w === S.hc ? pzOf(k, i) : 0;
  if (pz) S.f.cp = (S.f.cp || 0) + pz;
  let cf = 0;
  if (w === S.hc) cf = 1 + (lowerDiv(S.hc, opp) ? 1 : 0) + (i === fin() ? CUP[k].cf : 0);
  else if (w === opp) cf = -0.5 - (lowerDiv(opp, S.hc) ? 1.5 : 0);
  S.conf = clamp(S.conf + cf, 0, 100);
  const sc = res.sc.filter(x => x[2] === side).map(x => `${x[0]} ${x[1]}'`),
    inj = res.inj.filter(x => x[3] === side),
    what =
      w == null
        ? `There will be a replay at ${home ? club(opp).nm : 'your ground'} on ${fmtD(midweek(S.wk + 1))}.`
        : w === S.hc
          ? i === fin()
            ? `${me().nm} have won the ${CUP[k].sn}!`
            : `Through to the ${rnOf(i + 1)}. The draw is made once every tie in this round is settled.`
          : `Out of the ${CUP[k].sn}.`;
  msg(
    `${label(k, i, t.r.length > 1)}: ${club(r.h).nm} ${score(r)} ${club(r.h === t.h ? t.a : t.h).nm}`,
    `Played on ${fmtD(midweek(S.wk))} ${i === fin() ? 'at a neutral ground' : home ? 'at home' : 'away'}. ${what}${sc.length ? '\nYour scorers: ' + sc.join(', ') : ''}${inj.length ? '\nInjured: ' + inj.map(([n, mi, sub]) => `${n} ${mi}' (${sub ? 'replaced by ' + sub : 'no substitute, played with ten'})`).join(', ') : ''}${cardLines(res.cd, side, club(opp).nm)}${shotLine(res.st, side)}${res.mom ? `\nPlayer of the match: ${res.mom[0]}${res.mom[2] === S.hc ? '' : ` (${club(opp).nm})`}, rated ${res.mom[1].toFixed(1)}` : ''}\nAttendance: ${res.att.toLocaleString('en-GB')}\nYour share of the gate: ${money(res.gate)}${pz ? `\nPrize money: ${money(pz)}` : ''}`,
    res.cid ? { k: 'cm', id: res.cid } : null,
    'm'
  );
}
// Draw round i from the winners of the round before and the clubs waiting to join. While more
// than 32 are left, only the lowest-ranked play, enough to bring it down to 32; the rest wait.
export function draw(k, i) {
  const C = S.cup[k],
    rd = C.rd,
    win = rd[i - 1].map(t => t.w);
  if (!C.wt) {
    // A six-round cup from before Division Two: the clubs given a bye join the last 32.
    const byes = i === 1 ? S.cl.map(c => c.id).filter(id => !rd[0].some(t => t.h === id || t.a === id)) : [];
    rd.push(pairs([...win, ...byes]));
  } else {
    const pool = [...win, ...C.wt],
      m = Math.max(0, pool.length - 32) * 2,
      go = m ? lowest(pool, m) : pool;
    C.wt = pool.filter(id => !go.includes(id));
    rd.push(pairs(go));
  }
  const t = rd[i].find(x => x.h === S.hc || x.a === S.hc);
  if (t)
    msg(
      `${CUP[k].n} ${rnOf(i)} draw`,
      `${i === fin() ? 'In the final' : 'In the ' + rnOf(i)}, ${me().nm} will play ${club(t.h === S.hc ? t.a : t.h).nm} ${i === fin() ? 'at a neutral ground' : t.h === S.hc ? 'at home' : 'away'} on ${fmtD(midweek(wkOf(k, i)))}.${CUP[k].rp && i < fin() ? ' A draw means a replay at the other ground.' : ' If it is level after 90 minutes, there will be extra time and penalties.'}\nPrize money for winning: ${money(pzOf(k, i))}.`,
      null,
      'm'
    );
}
// The season's opening cup message for you.
export function cupIntro() {
  if (!on()) return;
  const lines = KEYS.map(k => {
    const t = S.cup[k].rd[0].find(x => x.h === S.hc || x.a === S.hc);
    return t
      ? `${CUP[k].n}: ${rnOf(0)}, ${t.h === S.hc ? 'at home to' : 'away at'} ${club(t.h === S.hc ? t.a : t.h).nm} on ${fmtD(midweek(wkOf(k, 0)))}.`
      : `${CUP[k].n}: straight into the last 32, drawn later in the season.`;
  });
  msg(
    'The cups',
    `${lines.join('\n')}\n\nCup ties are played midweek. Each club keeps 45% of the gate, and every round won brings prize money. The League Cup is settled on the night with extra time and penalties; in the Cup a draw means a replay, and replays and the final go to extra time and penalties. Both finals are at a neutral ground, the Cup final after the last league match.`,
    null,
    'm'
  );
}
// For the season review: each cup's winners and how far you went.
export function cupLines() {
  if (!on()) return [];
  return KEYS.map(k => {
    const rd = S.cup[k].rd,
      f = rd[fin()] && rd[fin()][0];
    let i = -1;
    rd.forEach((r, j) => {
      if (r.some(t => t.h === S.hc || t.a === S.hc)) i = j;
    });
    const t = i >= 0 ? rd[i].find(x => x.h === S.hc || x.a === S.hc) : null,
      you = !t
        ? ''
        : i === fin()
          ? t.w === S.hc
            ? ' You won it.'
            : ' You lost in the final.'
          : ` You went out in the ${rnOf(i)}.`;
    return `${CUP[k].n} winners: ${f && f.w != null ? club(f.w).nm : 'not decided'}.${you}`;
  });
}
