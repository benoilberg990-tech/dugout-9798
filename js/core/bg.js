// Background leagues: leagues you can't play in, whose players you can scout and buy (BG in
// data.js). Their clubs are S.bg (ids from BG.base, club() finds them); their players are in
// S.pl like everyone else's. Each week's results come from the two elevens' strength, not the
// full match engine: no injuries, cards or morale. The clubs have no money. They never buy,
// renew their players' contracts automatically and top up thin squads with local youngsters;
// a fee for one of their players goes nowhere. S.bgf[lg][d] are each division's rounds.
import { A, BG, BGN, DM, FOREIGN, GRAD, KITS, REP, RG } from './data.js';
import { regenOf, takeRegens } from './regen.js';
import { club, ev, kr, squad, tier, wageFor, moved, setC } from './model.js';
import { clamp, gauss, hsh, pick, r50, ri, rnd, shuf } from './rng.js';
import { S } from './state.js';
import { age } from './util.js';
import { pickFm, xi } from './team.js';
import { genPlayer, TPL, START as XI0, young } from './world.js';

// The leagues (the European clubs, BG.lg.EU, are kept in S.bg too but are no league).
export const LGS = Object.keys(BG.lg).filter(lg => !BG.lg[lg].eu);
export const bgClubs = (lg, d) => (S.bg || []).filter(c => c.lg === lg && (d == null || c.d === d));
export const bgDiv = c => BG.lg[c.lg].div[c.d];
// A league's divisions, top first.
export const bgDivs = lg => BG.lg[lg].div.map((n, d) => d);

function nat(L, home = L.home) {
  const u = rnd();
  if (u < L.nat) return home;
  if (L.eu) return pick(FOREIGN); // a European champion's few foreigners
  const v = (u - L.nat) / (1 - L.nat);
  return v < 0.45 ? 'ENG' : v < 0.7 ? 'IRL' : pick(FOREIGN);
}
// Less known than English players: reputation starts under ability, and gems are commoner.
function underRate(p, L) {
  const gem = p.r >= 8 && p.r <= 15 && hsh(p.id * 7717 + 911) < 0.01 * L.gem;
  p.pr = Math.round((p.r - L.under - (gem ? REP.gem : 0)) * 100) / 100;
}
const wageAt = (p, c) => r50(Math.max(150, wageFor(kr(p)) * DM[tier(c)] * (0.8 + rnd() * 0.4)));
// A player for background club c: q his standard, ag his age.
function bgPlayer(c, pos, q, ag, n) {
  const L = BG.lg[c.lg],
    p = genPlayer(pos, q, ag, n || nat(L, c.n || L.home));
  underRate(p, L);
  setC(p, c.id);
  p.w = wageAt(p, c);
  p.ce = S.yr + 1 + ri(1, 3);
  return p;
}
const qOf = c => 5 + c.rep * 0.58;
export function bgSquad(c) {
  const cnt = {};
  for (const pos of TPL) {
    cnt[pos] = (cnt[pos] || 0) + 1;
    const starter = cnt[pos] <= XI0[pos];
    let ag = Math.round(clamp(26.5 + gauss() * 3.8, 18, 35)),
      pq = qOf(c) + gauss() * 1.1 - (starter ? 0 : 1.4);
    if (!starter && rnd() < 0.3) ag = ri(17, 20);
    pq -= young(ag); // a youngster grows into that standard (GRAD.grow)
    bgPlayer(c, pos, pq, ag);
  }
}
// A local youngster: a little under the club's standard, as English youth graduates are.
// src (regen.js) makes him the regen of a player who has just retired.
export function bgYouth(c, src) {
  const p = bgPlayer(
    c,
    src ? src.p : pick(['G', 'D', 'D', 'M', 'M', 'F', 'F']),
    qOf(c) - 3 + gauss() * 1.2,
    ri(17, 19),
    src && src.n
  );
  if (src) regenOf(p, src);
  else p.pa = clamp(p.pa - GRAD.b, p.r, 20);
  p.ce = S.yr + 3;
  ev(p, { f: '', to: c.nm, fee: 0, w: 'youth' });
  return p;
}
// Leagues' clubs and squads: all of them in a new game; in an older save, at its next summer,
// the ones it doesn't have yet (missing()).
export const missing = () => LGS.filter(lg => !(S.bg || []).some(c => c.lg === lg));
export function genBg(lgs = LGS) {
  if (!S.bg) S.bg = [];
  for (const lg of lgs) {
    const L = BG.lg[lg],
      names = shuf(BGN[lg].slice());
    let k = 0;
    L.rep.forEach(([hi, lo], d) => {
      for (let i = 0; i < L.n; i++) {
        const big = d === 0 && i < (L.big || []).length,
          rep = big
            ? L.big[i] + gauss() * 0.2
            : hi - ((hi - lo) * (i - (d === 0 ? (L.big || []).length : 0))) / (L.n - 1) + gauss() * 0.3,
          id = BG.base + S.bg.length,
          c = {
            id,
            nm: names[k++],
            lg,
            d,
            rep: +clamp(rep, 1, 20).toFixed(1),
            kit: KITS[id % KITS.length],
            t: [0, 0, 0, 0, 0, 0, 0],
            bal: 0,
            tb: 0,
            wb: 0
          };
        S.bg.push(c);
        bgSquad(c);
        pickFm(c);
      }
    });
  }
  bgFx();
}
// Double round robin for every background division.
export function bgFx() {
  S.bgf = {};
  for (const lg of LGS)
    S.bgf[lg] = bgDivs(lg).map(d => {
      const arr = shuf(bgClubs(lg, d).map(c => c.id)),
        n = arr.length,
        R = [];
      for (let r = 0; r < n - 1; r++) {
        const rd = [];
        for (let i = 0; i < n / 2; i++) {
          let h = arr[i],
            a = arr[n - 1 - i];
          if (i === 0 ? r % 2 === 1 : i % 2 === 1) [h, a] = [a, h];
          rd.push([h, a]);
        }
        R.push(rd);
        arr.splice(1, 0, arr.pop());
      }
      const two = [...R, ...R.map(rd => rd.map(([h, a]) => [a, h]))];
      // Ten clubs play each other four times (36 rounds); larger leagues twice.
      return n <= 10 ? [...two, ...two.map(rd => rd.map(([h, a]) => [a, h]))] : two;
    });
}
// The background round played in English league round rd (null in a week off).
export function bgRound(lg, rd) {
  const L = BG.lg[lg];
  if (rd < 0 || L.off.includes(rd)) return null;
  return rd - L.off.filter(x => x < rd).length;
}
// A Poisson draw.
function goals(lam) {
  const L = Math.exp(-lam);
  let k = 0,
    p = rnd();
  while (p > L && k < 9) {
    p *= rnd();
    k++;
  }
  return k;
}
const SCW = { G: 0, D: 0.6, M: 2.5, F: 4.5 };
function scorer(X) {
  const ps = X.xi.filter(s => s.p),
    w = ps.map(s => SCW[s.pos] * (s.p.a[A.sho] + s.p.a[A.otb]) * 0.05),
    t = w.reduce((a, b) => a + b, 0);
  let u = rnd() * t;
  for (let i = 0; i < ps.length; i++) if ((u -= w[i]) <= 0) return ps[i].p;
  return ps[ps.length - 1]?.p;
}
function rec(c, f, a) {
  const t = c.t;
  t[0]++;
  t[4] += f;
  t[5] += a;
  if (f > a) {
    t[1]++;
    t[6] += 3;
  } else if (f === a) {
    t[2]++;
    t[6]++;
  } else t[3]++;
}
// One match: the score from strength, appearances, goals and ratings for the elevens.
export function bgPlay(h, a) {
  const H = xi(h),
    Aw = xi(a),
    hg = goals(BG.g * BG.home * Math.exp(BG.k * (H.str - Aw.str))),
    ag = goals((BG.g / BG.home) * Math.exp(BG.k * (Aw.str - H.str)));
  const gl = new Map();
  for (let i = 0; i < hg; i++) {
    const p = scorer(H);
    if (p) gl.set(p, (gl.get(p) || 0) + 1);
  }
  for (let i = 0; i < ag; i++) {
    const p = scorer(Aw);
    if (p) gl.set(p, (gl.get(p) || 0) + 1);
  }
  for (const [X, f, g, str] of [
    [H, hg, ag, H.str],
    [Aw, ag, hg, Aw.str]
  ])
    for (const s of X.xi) {
      const p = s.p;
      if (!p) continue;
      const n = gl.get(p) || 0;
      p.sa = (p.sa || 0) + 1;
      p.sg = (p.sg || 0) + n;
      const rt = clamp(6.6 + (s.eff - str) * 0.2 + (f - g) * 0.15 + n * 0.6 + gauss() * 0.45, 3, 10);
      p.rt = (p.rt || 0) + Math.round(rt * 10);
      p.rn = (p.rn || 0) + 1;
      (p.mr || (p.mr = [])).push(Math.round(rt * 10) / 10);
      if (p.mr.length > 5) p.mr.shift();
    }
  rec(club(h), hg, ag);
  rec(club(a), ag, hg);
  return [hg, ag];
}
// The week: each league's round (rd = English round), then thin squads are topped up.
export function bgWeek(rd) {
  if (!S.bg) return;
  for (const lg of LGS) {
    const r = bgRound(lg, rd);
    if (r == null) continue;
    for (const D of S.bgf[lg]) if (D[r]) for (const [h, a] of D[r]) bgPlay(h, a);
  }
  for (const c of S.bg) {
    let n = squad(c.id).length;
    while (n++ < BG.n) bgYouth(c);
  }
}
export const bgTable = (lg, d) =>
  bgClubs(lg, d).sort(
    (a, b) =>
      b.t[6] - a.t[6] || b.t[4] - b.t[5] - (a.t[4] - a.t[5]) || b.t[4] - a.t[4] || a.nm.localeCompare(b.nm)
  );
// The summer: up and down, youngsters in, the weakest out of a crowded squad, new fixtures.
export function bgSummer() {
  if (!S.bg) return;
  for (const lg of LGS) {
    const L = BG.lg[lg],
      T = bgDivs(lg).map(d => bgTable(lg, d)),
      last = T.length - 1;
    if (L.up)
      T.forEach((t, d) => {
        if (d < last) for (const c of t.slice(-L.up)) c.nd = d + 1;
        if (d > 0) for (const c of t.slice(0, L.up)) c.nd = d - 1;
      });
    for (const c of bgClubs(lg)) {
      if (c.nd != null) {
        // A club moving takes the standing of the division it joins, within its bounds.
        const [hi, lo] = L.rep[c.nd];
        c.rep = +clamp(c.rep + (c.nd < c.d ? 1 : -1), lo - 0.5, c.nd === 0 ? 20 : hi + 0.5).toFixed(1);
        c.d = c.nd;
        delete c.nd;
      }
      c.t = [0, 0, 0, 0, 0, 0, 0];
    }
  }
  for (const c of S.bg) {
    // A crowded squad loses its weakest: they retire, rather than join the English free agents.
    // Young regens are spared: they are meant to be found.
    const sq = squad(c.id)
      .filter(p => !(p.rg && age(p) <= RG.keep))
      .sort((a, b) => a.r - b.r);
    let n = squad(c.id).length;
    for (; n > BG.max - 2 && sq.length; n--) S.pl.splice(S.pl.indexOf(sq.shift()), 1);
    moved();
    const rg = takeRegens(c.id),
      k = Math.max(rg.length, 2 + (rnd() < 0.5 ? 1 : 0));
    for (let i = 0; i < k; i++) bgYouth(c, rg[i]);
    pickFm(c);
  }
  bgFx();
}
// Contracts at a background club are renewed: no free agents come from these leagues.
export function bgRenew(p) {
  const c = club(p.c);
  p.ce = S.yr + 3 + (rnd() < 0.5 ? 1 : 0);
  p.w = r50(Math.max(p.w, wageFor(kr(p)) * DM[tier(c)]));
}
