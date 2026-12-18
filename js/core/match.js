import { A, FM, MT, PRICE } from './data.js';
import { base, byId, club, fmOf, me, msg, nm } from './model.js';
import { clamp, gauss, ri, rnd } from './rng.js';
import { S } from './state.js';
import { physio, injure, length, risk } from './injury.js';
import { bench, benchFor, effAt, lineup } from './team.js';
import { mtOf, weekXI } from './tactics.js';
import { money } from './util.js';

export function rateGame(X, O, gf, ga, sc, side) {
  const res = gf > ga ? 0.5 : gf === ga ? 0 : -0.4;
  let best = null;
  for (const s of X.xi) {
    const p = s.p;
    if (!p) continue;
    const g = sc.filter(x => x[0] === p.id && x[2] === side).length,
      back = s.pos === 'G' || s.pos === 'D';
    let v =
      6.2 +
      (s.eff - O.str) * 0.22 +
      res +
      g * 0.8 +
      (back && ga === 0 ? 0.5 : 0) -
      (back ? Math.max(0, ga - 1) * 0.25 : 0) +
      gauss() * 0.55;
    v = Math.round(clamp(v, 3, 10) * 10) / 10;
    (p.mr || (p.mr = [])).push(v);
    if (p.mr.length > 5) p.mr.shift();
    p.rt = (p.rt || 0) + Math.round(v * 10);
    p.rn = (p.rn || 0) + 1;
    if (!best || v > best[1]) best = [p, v];
  }
  return best;
}
export function pois(l) {
  const L = Math.exp(-l);
  let k = 0,
    p = rnd();
  while (p > L) {
    k++;
    p *= rnd();
  }
  return k;
}
// Who scored g goals, from the players on the pitch (slots), at minutes between from and to.
export function scorers(xs, g, from = 1, to = 90) {
  const ws = xs.map(s =>
      s.p
        ? { G: 0.02, D: 0.35, M: 1.2, F: 3.2 }[s.pos] *
          (0.4 + (s.p.a[A.sho] * 0.6 + s.p.a[A.otb] * 0.4) / 10) *
          (1 + (s.p.a[A.fla] - 10) * 0.02)
        : 0
    ),
    tot = ws.reduce((a, b) => a + b, 0),
    out = [];
  for (let k = 0; k < g; k++) {
    let x = rnd() * tot,
      j = 0;
    while (j < ws.length - 1 && (x -= ws[j]) > 0) j++;
    out.push([xs[j].p ? xs[j].p.id : 0, ri(from, to)]);
  }
  return out;
}
export function tab(c, f, a) {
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
export function crowdEst(c, o) {
  const t = c.t,
    form = t[0] ? (t[6] / t[0] - 1.35) * 0.12 : 0,
    big = o ? (o.rep - c.rep) * 0.012 : 0;
  return base(c) * (1 + form + big) * Math.pow(PRICE[c.d] / c.tp, 1.3);
}
export const crowd = (c, o) => Math.round(clamp(crowdEst(c, o) * (0.94 + rnd() * 0.12), 800, c.cap));
// Expected goals for the home and away sides, from the rating gap, both shapes and both
// mentalities.
export function expGoals(df, fh, fa, mh, ma) {
  const FH = FM[fh],
    FA = FM[fa],
    MH = MT[mh],
    MA = MT[ma];
  return [
    Math.min(4.5, 1.42 * Math.exp(0.19 * df) * FH.a * FA.c * MH.a * MA.c),
    Math.min(4.5, 1.08 * Math.exp(-0.19 * df) * FA.a * FH.c * MA.a * MH.c)
  ];
}
// One side's match: the slots on the pitch now, substitutes left, everyone who played.
function sideOf(cid, X) {
  const inXI = new Set(X.xi.filter(s => s.p).map(s => s.p.id)),
    subs = (cid === S.hc ? bench() : benchFor(cid, X)).filter(p => p && !p.iw && !inXI.has(p.id));
  return { X, now: X.xi.slice(), subs, used: 0, played: X.xi.slice(), inj: [] };
}
// Rating of a side as it stands: its starting rating moved by the changes since kick-off.
export const strNow = o =>
  o.X.str + (o.now.reduce((t, s) => t + s.eff, 0) - o.X.xi.reduce((t, s) => t + s.eff, 0)) / 11;
// A starter is hurt in minute m: the best-fitting substitute comes on (three at most),
// otherwise the side plays on a man short.
function hurt(o, i, m) {
  const sl = o.now[i],
    p = sl.p,
    w = injure(p, length());
  let sub = null,
    be = -Infinity;
  if (o.used < 3)
    for (const x of o.subs) {
      const e = effAt(x, sl);
      if (e > be) {
        be = e;
        sub = x;
      }
    }
  if (sub) {
    o.used++;
    o.subs = o.subs.filter(x => x !== sub);
    o.now[i] = { ...sl, p: sub, eff: be };
    o.played.push(o.now[i]);
  } else o.now[i] = { ...sl, p: null, eff: 0 };
  o.inj.push([p, w, m, sub]);
}
export function play(h, a, rd, d) {
  const fh = fmOf(club(h)),
    fa = fmOf(club(a)),
    mh = mtOf(club(h)),
    ma = mtOf(club(a)),
    sd = [sideOf(h, weekXI(h, fh) || lineup(h)), sideOf(a, weekXI(a, fa) || lineup(a))],
    ev = [];
  // Each fit starter may be injured once, at a random minute.
  sd.forEach((o, k) =>
    o.X.xi.forEach((s, i) => {
      if (s.p && !s.p.iw && rnd() < risk(s.p)) ev.push([ri(1, 89), k, i]);
    })
  );
  ev.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  // Goals come period by period between injuries, at the scoring rates of the sides on the pitch.
  let t = 0,
    hg = 0,
    ag = 0;
  const sc = [],
    period = to => {
      if (to <= t) return;
      const [lh, la] = expGoals(strNow(sd[0]) - strNow(sd[1]), fh, fa, mh, ma),
        k = (to - t) / 90,
        gh = pois(lh * k),
        ga = pois(la * k);
      sc.push(
        ...scorers(sd[0].now, gh, t + 1, to).map(x => [...x, 0]),
        ...scorers(sd[1].now, ga, t + 1, to).map(x => [...x, 1])
      );
      hg += gh;
      ag += ga;
      t = to;
    };
  for (const [m, k, i] of ev) {
    period(m);
    hurt(sd[k], i, m);
  }
  period(90);
  sc.sort((x, y) => x[1] - y[1]);
  const H = { xi: sd[0].played, str: sd[0].X.str },
    A = { xi: sd[1].played, str: sd[1].X.str };
  const ch = club(h),
    ca = club(a),
    att = crowd(ch, ca),
    gate = Math.round(att * (ch.tp + (h === S.hc && S.gr ? S.gr.ct * 1.5 : 0)));
  ch.bal += gate;
  tab(ch, hg, ag);
  tab(ca, ag, hg);
  if (hg !== ag) winBonus(hg > ag ? ch : ca);
  for (const X of [H, A]) for (const s of X.xi) if (s.p) s.p.sa++;
  for (const [pid] of sc) {
    const p = byId(pid);
    if (p) p.sg++;
  }
  const b1 = rateGame(H, A, hg, ag, sc, 0),
    b2 = rateGame(A, H, ag, hg, sc, 1),
    mom = !b1 ? b2 : !b2 ? b1 : b1[1] >= b2[1] ? b1 : b2;
  S.res[d][rd].push([h, a, hg, ag]);
  if (h === S.hc || a === S.hc) {
    S.my[rd] = {
      h,
      a,
      hg,
      ag,
      att,
      mom: mom ? [nm(mom[0]), mom[1], mom[0].c === S.hc] : null,
      sc: sc.map(([pid, m, s]) => [byId(pid)?.l || 'Own goal', m, s, pid]),
      inj: sd.flatMap((o, k) =>
        o.inj.map(([p, w, m, sub]) => [p.l, m, sub ? sub.l : null, k, p.id, sub ? sub.id : null])
      )
    };
    if (h === S.hc) S.f.gate += gate;
    myResult(rd);
    physio(sd[h === S.hc ? 0 : 1].inj, club(h === S.hc ? a : h).nm);
  }
}
// A sponsor's win bonus (the deal every AI club signs, and one of yours to choose from).
function winBonus(c) {
  if (!c.sp || c.sp.k !== 'w') return;
  c.bal += c.sp.b;
  if (c.id === S.hc) S.f.spon = (S.f.spon || 0) + c.sp.b;
}
export function myResult(rd) {
  const m = S.my[rd],
    home = m.h === S.hc,
    mf = home ? m.hg : m.ag,
    of = home ? m.ag : m.hg,
    opp = club(home ? m.a : m.h);
  const pos = standings(me().d).findIndex(x => x.id === S.hc) + 1;
  S.conf = clamp(
    S.conf + (mf > of ? 1 : mf === of ? 0.2 : -0.6) + (rd >= 8 ? clamp((S.tgt - pos) * 0.15, -0.6, 0.4) : 0),
    0,
    100
  );
  const mine = m.sc.filter(x => x[2] === (home ? 0 : 1)).map(x => `${x[0]} ${x[1]}'`);
  const inj = (m.inj || []).filter(x => x[3] === (home ? 0 : 1));
  msg(
    `${club(m.h).nm} ${m.hg}-${m.ag} ${club(m.a).nm}`,
    `You ${mf > of ? 'beat' : mf === of ? 'drew with' : 'lost to'} ${opp.nm} ${home ? 'at home' : 'away'}. You played ${fmOf(me())} (${MT[mtOf(me())].n.toLowerCase()}); they played ${fmOf(opp)} (${MT[mtOf(opp)].n.toLowerCase()}).${mine.length ? '\nYour scorers: ' + mine.join(', ') : ''}${inj.length ? '\nInjured: ' + inj.map(([n, mi, sub]) => `${n} ${mi}' (${sub ? 'replaced by ' + sub : 'no substitute, played with ten'})`).join(', ') : ''}${m.mom ? `\nPlayer of the match: ${m.mom[0]}${m.mom[2] ? '' : ` (${opp.nm})`}, rated ${m.mom[1].toFixed(1)}` : ''}\nAttendance: ${m.att.toLocaleString('en-GB')}${home ? '\nGate receipts: ' + money(m.att * (me().tp + (S.gr ? S.gr.ct * 1.5 : 0))) : ''}${mf > of && me().sp && me().sp.k === 'w' ? `\nWin bonus from ${me().sp.nm}: ${money(me().sp.b)}` : ''}`
  );
}
export const standings = d =>
  S.cl
    .filter(c => c.d === d)
    .sort(
      (a, b) =>
        b.t[6] - a.t[6] || b.t[4] - b.t[5] - (a.t[4] - a.t[5]) || b.t[4] - a.t[4] || a.nm.localeCompare(b.nm)
    );
