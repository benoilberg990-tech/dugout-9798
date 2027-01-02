import { A, FM, FS, HOMEADV, INS, MT, PRICE, STY } from './data.js';
import { FIT, MOT, base, byId, club, fiDrop, fiOf, fmOf, me, msg, nm, sharpen } from './model.js';
import { clamp, gauss, hsh, ri, rnd } from './rng.js';
import { S } from './state.js';
import { cardEvents, cardFor, cardLines, discipline } from './cards.js';
import { moMatch } from './morale.js';
import { physio, injure, length, risk } from './injury.js';
import { bench, benchFor, effAt, fitOf, lineup, placeXI, shapeOf } from './team.js';
import { mtOf, styOf, weekXI } from './tactics.js';
import { money } from './util.js';
import { seen } from './knowledge.js';
import { clubRec } from './history.js';
import { head } from './finance.js';
import { payBonus } from './contract.js';

export function rateGame(X, O, gf, ga, sc, side, lg = true) {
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
      (p.mo == null ? 0 : (p.mo - 10) * MOT.rate) + // morale: a little on his rating, not the result
      gauss() * 0.55;
    v = Math.round(clamp(v, 3, 10) * 10) / 10;
    (p.mr || (p.mr = [])).push(v);
    if (p.mr.length > 5) p.mr.shift();
    if (lg) {
      p.rt = (p.rt || 0) + Math.round(v * 10);
      p.rn = (p.rn || 0) + 1;
    }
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
// Who set up a goal: a team-mate on the pitch, by passing and creativity (midfielders and wide
// players most), or nobody (a solo goal, a rebound). From hsh, never rnd, so adding assists
// changed no result.
export const AST = { none: 0.28, w: { G: 0.05, D: 0.45, M: 1.3, F: 1 } };
export function assist(xs, pid, m) {
  const seed =
    Math.imul(pid + 1, 0x9e3779b1) ^ Math.imul(m + 7, 0x85ebca6b) ^ Math.imul(S.yr * 64 + S.wk, 0x27d4eb2f);
  if (!pid || hsh(seed) < AST.none) return 0;
  const cs = xs.filter(s => s.p && s.p.id !== pid),
    ws = cs.map(
      s =>
        AST.w[s.pos] *
        (0.3 + (s.p.a[A.pas] + s.p.a[A.cre]) / 20) *
        (/^(left|right)/.test(s.lab || '') ? 1.15 : 1)
    ),
    tot = ws.reduce((a, b) => a + b, 0);
  let x = hsh(seed ^ 0x5bd1e995) * tot;
  for (let j = 0; j < cs.length; j++) if ((x -= ws[j]) <= 0) return cs[j].p.id;
  return cs.length ? cs[cs.length - 1].p.id : 0;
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
export const crowd = (c, o, f = 1) =>
  Math.round(clamp(crowdEst(c, o) * f * (0.94 + rnd() * 0.12), 800, c.cap));
// Expected goals for the home and away sides, from the rating gap, both shapes and both
// mentalities.
export function expGoals(df, fh, fa, mh, ma, nu) {
  const FH = FM[fh],
    FA = FM[fa],
    MH = MT[mh],
    MA = MT[ma];
  return [
    Math.min(4.5, (nu ? 1.25 : 1.42) * Math.exp(0.19 * df) * FH.a * FA.c * MH.a * MA.c),
    Math.min(4.5, (nu ? 1.25 : 1.08) * Math.exp(-0.19 * df) * FA.a * FH.c * MA.a * MH.c)
  ];
}
// One side's match: the slots on the pitch now, substitutes left, everyone who played.
// Chances that don't end in a goal, per side per 90 minutes: base + per x expected goals (so
// about 10-14 shots a side, a goal in about one shot in nine). Each one is saved (more often
// against a good keeper), off the woodwork, blocked or wide. They change no score: goals come
// from expGoals as before, and the chances follow the same strengths.
export const CH = { base: 6, per: 3.6, save: 0.36, kq: 0.012, post: 0.05, block: 0.22 };
const gkOf = o => o.now.find(s => s.p && s.pos === 'G')?.p;
// Header or not: fixed per player and minute through hsh (no draw from rnd), so the half-time
// commentary already reads as the full-time one will.
const headed = (p, pos, m) =>
  hsh(p.id * 7919 + m * 131 + S.wk * 17 + S.yr) <
  clamp(0.12 + (p.a[A.hea] - p.a[A.sho]) * 0.025 + (pos === 'D' ? 0.25 : 0), 0.03, 0.6);
// Half-time ratings for one side (k) from the first half: the match-rating sum without its random
// part (so stopping draws nothing from rnd, and nothing on show is noise): how well he suits his
// slot against the opposition, the score so far counting half, goals, shots on target and, for a
// keeper, saves. Only an indication: the full-time rating is worked out afresh at the end.
export const HTR = { res: 0.25, g: 0.8, ot: 0.15, sv: 0.2, cs: 0.25, con: 0.3 };
function htSheet(sd, k, gf, ga, cm, sc, at = 45) {
  const o = sd[k],
    O = sd[1 - k],
    os = strNow(O),
    res = (gf > ga ? 1 : gf < ga ? -1 : 0) * HTR.res;
  const now = o.now.map(s => {
    const p = s.p;
    if (!p) return { lab: s.lab, pos: s.pos, id: null };
    const g = sc.filter(x => x[0] === p.id && x[2] === k).length,
      mine = cm.filter(x => (x[1] === 'c' || x[1] === 'pm') && x[2] === k && x[3] === p.id),
      ot = mine.filter(x => x[4][0] === 's').length + g,
      sv =
        s.pos === 'G'
          ? cm.filter(x => (x[1] === 'c' || x[1] === 'pm') && x[2] !== k && x[4][0] === 's').length
          : 0,
      back = s.pos === 'G' || s.pos === 'D',
      r =
        6.2 +
        (s.eff - os) * 0.22 +
        res +
        g * HTR.g +
        ot * HTR.ot +
        sv * HTR.sv +
        (back ? (ga === 0 ? HTR.cs : -ga * HTR.con) : 0);
    return {
      lab: s.lab,
      pos: s.pos,
      id: p.id,
      r: Math.round(clamp(r, 3, 10) * 10) / 10,
      g,
      sh: mine.length + g,
      ot,
      sv,
      yc: o.bk.has(p.id) ? 1 : 0,
      fit: fitOf(p, s),
      fi: Math.round(Math.max(FIT.min, fiOf(p) - (fiDrop(p) * (o.tf || 1) * (at - (s.on || 0))) / 90))
    };
  });
  return {
    now,
    inj: o.inj.map(([p, , m, sub]) => ({ id: p.id, m, sub: sub ? sub.id : 0 })),
    off: o.cd.filter(([, , kd]) => kd !== 'y').map(([p, m]) => ({ id: p.id, m }))
  };
}
function outcome(def) {
  const g = gkOf(def),
    ps = g ? clamp(CH.save + ((g.a[A.han] + g.a[A.ref]) / 2 - 10) * CH.kq, 0.2, 0.5) : 0,
    r = rnd();
  return [r < ps ? 's' : r < ps + CH.post ? 'p' : r < ps + CH.post + CH.block ? 'b' : 'w', g ? g.id : 0];
}
// Shots line for a result message: your side first.
export const shotLine = (st, side) =>
  st ? `\nShots: ${st[side]} (${st[side + 2]} on target) against ${st[1 - side]} (${st[3 - side]})` : '';
// Set pieces. A side's expected goals (expGoals) are split: SP.pen, SP.fk and SP.co of them come
// from penalties, direct free kicks and corners, the rest from open play, so the total is unchanged
// for an average side. Penalties are awarded at SP.pen / SP.conv of the expected goals and scored
// with penP (the taker's shooting, set pieces and composure against the keeper); direct free kicks
// scale with the taker (spF) and corners with the heading in the box (hdF).
// Takers: yours from S.tk {p, f, c} (missing or off the pitch = the best available), every AI
// club's the best available.
export const SP = { pen: 0.1, conv: 0.77, fk: 0.04, co: 0.12, hw: { D: 1.3, M: 0.6, F: 1.2 } };
export const TAKE = {
  p: p => p.a[A.sho] * 0.5 + p.a[A.set] * 0.3 + p.a[A.tec] * 0.1 + p.a[A.det] * 0.1,
  f: p => p.a[A.set] * 0.6 + p.a[A.tec] * 0.25 + p.a[A.sho] * 0.15,
  c: p => p.a[A.set] * 0.6 + p.a[A.pas] * 0.25 + p.a[A.cre] * 0.15
};
// The best available taker of k among players (outfield first; a keeper only if nobody else).
export const bestTaker = (ps, k) =>
  ps.slice().sort((a, b) => (a.p === 'G') - (b.p === 'G') || TAKE[k](b) - TAKE[k](a) || a.id - b.id)[0];
export function taker(o, k) {
  const on = o.now.filter(s => s.p).map(s => s.p),
    my = o.cid === S.hc && S.tk && S.tk[k] != null ? on.find(p => p.id === S.tk[k]) : null;
  return my || bestTaker(on, k);
}
// How often a missed penalty is a save rather than the woodwork or wide.
export const penSave = gk =>
  gk ? clamp(0.55 + ((gk.a[A.ref] + gk.a[A.han]) / 2 - 10) * 0.03, 0.35, 0.8) : 0;
// A side's edge at set piece k: its taker against the other side's, less the other keeper's edge
// over its own. Zero on average in any division, so better players don't mean more goals overall.
export const edge = (o, O, tk, k) => TAKE[k](tk) - TAKE[k](taker(O, k) || tk) - (gkQ(gkOf(O)) - gkQ(gkOf(o)));
export const penP = e => clamp(SP.conv + e * 0.02, 0.55, 0.93);
// Against the opposition, so a division's better players don't score more set pieces than its
// better defenders stop: the free-kick taker against the keeper, the heading in each box.
const gkQ = g => (g ? (g.a[A.ref] + g.a[A.han]) / 2 : 6),
  top3 = o =>
    o.now
      .filter(s => s.p && s.pos !== 'G')
      .map(s => s.p.a[A.hea])
      .sort((a, b) => b - a)
      .slice(0, 3)
      .reduce((a, b, _, x) => a + b / x.length, 0),
  spF = e => clamp(1 + e * 0.06, 0.5, 1.6),
  hdF = (o, O) => clamp(1 + (top3(o) - top3(O)) * 0.06, 0.5, 1.6);
// Who heads in a corner: weighted by heading, defenders and forwards most.
function header(o, not) {
  const cs = o.now.filter(s => s.p && s.pos !== 'G' && s.p.id !== not),
    ws = cs.map(s => SP.hw[s.pos] * s.p.a[A.hea] ** 2),
    tot = ws.reduce((a, b) => a + b, 0);
  let x = rnd() * tot;
  for (let j = 0; j < cs.length; j++) if ((x -= ws[j]) <= 0) return cs[j].p;
  return cs.length ? cs[cs.length - 1].p : null;
}
// Team instructions (INS, data.js): a side's multipliers for its own scoring (a), the other
// side's (c) and its tiredness (t). Width also turns on wideQ: how much better its wide players
// (left or right, in midfield or attack, and wing-backs) are than its central midfielders and
// forwards in their slots.
export const insOf = c => ({ p: 'N', t: 'N', w: 'N', ...((c && c.ins) || {}) });
export function wideQ(now) {
  const of = f => {
    const e = now.filter(s => s.p && f(s)).map(s => s.eff);
    return e.length ? e.reduce((a, b) => a + b, 0) / e.length : null;
  };
  const w = of(s => /^(left|right)/.test(s.lab) && s.pos !== 'G' && (s.pos !== 'D' || /wing/.test(s.lab))),
    c = of(s => (s.pos === 'M' || s.pos === 'F') && !/^(left|right)/.test(s.lab));
  return w == null || c == null ? 0 : w - c;
}
export function insMul(ins, now) {
  let a = 1,
    c = 1,
    t = 1;
  for (const k of ['p', 't', 'w']) {
    const v = INS[k][ins[k]];
    if (!v) continue;
    a *= v.a;
    c *= v.c;
    t *= v.t;
  }
  if (ins.w !== 'N') a *= 1 + (ins.w === 'H' ? 1 : -1) * clamp(INS.w.k * wideQ(now), -0.06, 0.06);
  return { a, c, t };
}
function sideOf(cid, X, fm) {
  const inXI = new Set(X.xi.filter(s => s.p).map(s => s.p.id)),
    subs = (cid === S.hc ? bench() : benchFor(cid, X)).filter(p => p && !p.iw && !p.sb && !inXI.has(p.id));
  return {
    cid,
    fm, // the shape now (reshaping at a stop changes it)
    ins: insOf(club(cid)),
    X,
    now: X.xi.slice(),
    subs,
    used: 0,
    played: X.xi.slice(),
    inj: [],
    bk: new Set(),
    cd: [],
    hs: [],
    sh: [] // shape changes: [minute, shape as it stands]
  };
}
// Reshaping (placeXI in team.js) moves men between slots. Events still to come for side k (after
// minute at) are tied to slots, so each follows the man who was in its slot (before: the slots
// with any substitutes already in them); one on an empty slot stays on nobody (-1).
function follow(ev, k, at, before, after) {
  const to = new Map(after.map((s, j) => [s.p && s.p.id, j]));
  for (const x of ev)
    if (x[1] === k && x[0] > at && x[2] >= 0) {
      const p = before[x[2]].p;
      x[2] = p && to.has(p.id) ? to.get(p.id) : -1;
    }
}
// A side's slots replaced: each man's record of the match (played) follows him to his new slot.
function reslot(o, now) {
  const by = new Map(now.filter(s => s.p).map(s => [s.p.id, s]));
  o.now = now;
  o.played = o.played.map(s => (s.p && by.has(s.p.id) ? by.get(s.p.id) : s));
}
// AI sides at half-time, after their substitutions: their men placed again by best fit in their
// shape, a man short where it costs least, if that is worth RESLOT.min or more to the side's total.
export const RESLOT = { min: 0.05 }; // min: 1e9 turns it off (tests)
function aiPlace(o) {
  const on = o.now.filter(s => s.p),
    ps = on.map(s => s.p),
    was = on.reduce((t, s) => t + s.eff, 0);
  let best = null,
    bv = was + RESLOT.min;
  for (const sh of ps.length < 11 ? ['D', 'M', 'F'] : [undefined]) {
    const now = placeXI(ps, o.fm, sh),
      v = now.reduce((t, s) => t + s.eff, 0);
    if (v > bv + 1e-9) {
      bv = v;
      best = now;
    }
  }
  if (!best) return;
  const at = new Map(on.map(s => [s.p.id, s.on]));
  reslot(
    o,
    best.map(s => (s.p ? { ...s, on: at.get(s.p.id) } : s))
  );
}
// Rating of a side as it stands at minute t: its starting rating moved by the changes since
// kick-off, less how far each man on the pitch has tired since he came on (s.on, 0 for a
// starter; see FIT in model.js).
const fade = (s, t, tf = 1) => (s.p ? (FIT.k * fiDrop(s.p) * tf * Math.max(0, t - (s.on || 0))) / 90 : 0);
export const strNow = (o, t = 0) =>
  o.X.str +
  (o.now.reduce((n, s) => n + s.eff - fade(s, t, o.tf || 1), 0) - o.X.xi.reduce((n, s) => n + s.eff, 0)) / 11;
// After the match, each man who played loses condition for his minutes on the pitch (L: 90, or 120
// with extra time): from when he came on to when he went off (injured, substituted, sent off).
function tire(sd, L) {
  for (const o of sd) {
    const off = new Map();
    for (const [p, , m] of o.inj) off.set(p.id, m);
    for (const [p, m, kd] of o.cd) if (kd !== 'y') off.set(p.id, m);
    for (const [id, , m] of o.hs) off.set(id, m || 45);
    for (const s of o.played) {
      const p = s.p;
      if (!p) continue;
      const mins = Math.max(0, (off.get(p.id) ?? L) - (s.on || 0));
      if (!mins) continue;
      sharpen(p, mins);
      p.fi = Math.max(FIT.min, Math.round(fiOf(p) - (fiDrop(p) * (o.tf || 1) * mins) / 90));
    }
  }
}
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
    o.now[i] = { ...sl, p: sub, eff: be, on: m };
    o.played.push(o.now[i]);
  } else o.now[i] = { ...sl, p: null, eff: 0 };
  o.inj.push([p, w, m, sub]);
}
// AI half-time changes (AIH): every side but yours, in every match, decided on the first half as
// it stands (before your own changes) and without rnd, so stopping at half-time changes nothing.
// Mentality from the score and the strength gap (the manager's style, STY m, shifts the gap as
// before the match): behind, push up a step; ahead, a side sits back a step unless AIH.gap or more
// the stronger (two goals up, any side). Tempo is left alone: going all out with high tempo when
// two down made the leader score a third more and doubled the share of 10-goal cup ties. Then up to two substitutions, keeping AIH.keep for injuries: whoever a fresh man on
// the bench beats by AIH.sub over the second half, tiredness counted, best first.
// AIH.off (tests only) turns them off.
export const AIH = { keep: 1, n: 2, sub: 0.15, gap: 3 };
const UP = { D: 'N', N: 'A', A: 'A' },
  DOWN = { A: 'N', N: 'D', D: 'D' };
function aiHalf(sd, k, gd, adv, mt) {
  const o = sd[k],
    lean = strNow(o, 45) - strNow(sd[1 - k], 45) + adv + STY[styOf(o.cid)].m;
  let m = mt;
  if (gd < 0) m = UP[mt];
  else if (gd >= 2 || (gd > 0 && lean < AIH.gap)) m = DOWN[mt];
  if (m !== mt) o.tc = MT[m].a > MT[mt].a ? 'u' : 'd';
  aiSubs(o, 45, Math.min(AIH.n, 3 - o.used - AIH.keep));
  return m;
}
// Up to n substitutions at minute at: whoever a fresh man on the bench beats by AIH.sub over
// what is left (judged at its middle), tiredness counted, best first.
function aiSubs(o, at, n) {
  const mid = at > 45 ? 105 : 67.5;
  for (; n > 0; n--) {
    let best = null;
    o.now.forEach((s, i) => {
      if (!s.p || s.pos === 'G') return;
      const stay = s.eff - fade(s, mid, o.tf || 1);
      for (const q of o.subs) {
        const g = effAt(q, s) - fade({ p: q, on: at }, mid, o.tf || 1) - stay;
        if (g > AIH.sub && (!best || g > best.g)) best = { i, q, g };
      }
    });
    if (!best) break;
    const sl = o.now[best.i];
    o.used++;
    o.subs = o.subs.filter(x => x !== best.q);
    o.hs.push(at > 45 ? [sl.p.id, best.q.id, at] : [sl.p.id, best.q.id]);
    o.now[best.i] = { ...sl, p: best.q, eff: effAt(best.q, sl), on: at };
    o.played.push(o.now[best.i]);
  }
}
// AI changes before extra time (every side but yours, in every match that goes to extra time):
// the substitutions it has left, as at half-time, none kept back (no injuries come in extra
// time). The score is level, so the mentality stays.
function aiET(o) {
  aiSubs(o, 90, 3 - o.used);
}
// A penalty shoot-out: five each, then sudden death. The best finishers on the pitch take them;
// a good goalkeeper saves more. Returns [home, away] penalties scored.
export function shootout(sd, kk = []) {
  const takers = sd.map(o =>
      o.now
        .filter(s => s.p && s.pos !== 'G')
        .map(s => s.p)
        .sort(
          (x, y) =>
            (o.cid === S.hc && S.tk && y.id === S.tk.p) - (o.cid === S.hc && S.tk && x.id === S.tk.p) ||
            y.a[A.sho] + y.a[A.set] - (x.a[A.sho] + x.a[A.set])
        )
    ),
    keeper = sd.map(o => o.now.find(s => s.p && s.pos === 'G')?.p),
    goes = (k, i) => {
      const t = takers[k][i % Math.max(1, takers[k].length)],
        g = keeper[1 - k],
        q = t ? (t.a[A.sho] + t.a[A.set]) / 2 : 8;
      const ok =
        !!t && rnd() < clamp(0.76 + (q - 12) * 0.012 - (g ? (g.a[A.ref] - 12) * 0.012 : -0.1), 0.5, 0.92);
      kk.push([k, t ? t.id : 0, ok ? 1 : 0]);
      return ok;
    },
    p = [0, 0];
  for (let i = 0; i < 5; i++) {
    for (const k of [0, 1]) {
      p[k] += goes(k, i) ? 1 : 0;
      const left = [4 - i, 4 - i + (k === 0 ? 1 : 0)]; // kicks still to take
      if (p[0] + left[0] < p[1] || p[1] + left[1] < p[0]) return p;
    }
  }
  for (let i = 5; p[0] === p[1]; i++) {
    p[0] += goes(0, i) ? 1 : 0;
    p[1] += goes(1, i) ? 1 : 0;
  }
  return p;
}
// A league match (cup missing) or a cup tie (cup = { et: extra time and penalties if level,
// f: crowd compared with a league match }). Cup ties leave the table alone, give each club 45% of
// the gate (10% goes to the competition) and count apart from league games.
// Half-time changes (setHT): while on, your league, cup and play-off matches stop at half-time. playG
// yields what you need to decide (the score so far, your side on the pitch, substitutes left)
// and takes back {mt: mentality for the second half, subs: [[off, on], ...] player ids}.
// Without it, or for anyone else's match, playG runs straight through; play() does that.
let HT = false;
export const setHT = on => {
  HT = !!on;
};
export function play(h, a, rd, d, cup, os) {
  const g = playG(h, a, rd, d, cup, os);
  let r = g.next();
  while (!r.done) r = g.next(null);
  return r.value;
}
export function* playG(h, a, rd, d, cup, os) {
  const fh = fmOf(club(h)),
    fa = fmOf(club(a));
  let mh = mtOf(club(h)),
    ma = mtOf(club(a));
  const // A side with a cup-tied player picks afresh for the tie (the week's elevens include him).
    wx = (cid, f) => (cup && cup.ct ? null : weekXI(cid, f)),
    sd = [sideOf(h, wx(h, fh) || lineup(h), fh), sideOf(a, wx(a, fa) || lineup(a), fa)],
    ev = [],
    rec = h === S.hc || a === S.hc,
    cm = [],
    setTf = () => sd.forEach(o => (o.tf = insMul(o.ins, o.now).t)),
    st = [0, 0, 0, 0],
    kk = [];
  // Playing a side tells you more about its players.
  if (rec) seen(h === S.hc ? a : h);
  // Each fit starter may be injured once, at a random minute.
  sd.forEach((o, k) =>
    o.X.xi.forEach((s, i) => {
      if (s.p && !s.p.iw && rnd() < risk(s.p)) ev.push([ri(1, 89), k, i]);
    })
  );
  // Card moments for both elevens (see cards.js); a player sent off leaves his side a man short.
  sd.forEach((o, k) => ev.push(...cardEvents(o, k)));
  ev.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  // Goals come period by period between injuries, at the scoring rates of the sides on the pitch.
  let t = 0,
    hg = 0,
    ag = 0;
  const sc = [],
    period = to => {
      if (to <= t) return;
      const mid = (t + to) / 2, // tiredness as at the middle of the period
        [lh0, la0] = expGoals(
          strNow(sd[0], mid) - strNow(sd[1], mid),
          sd[0].fm,
          sd[1].fm,
          mh,
          ma,
          cup && cup.nu
        ),
        [ih, ia] = sd.map(o => insMul(o.ins, o.now)),
        lh = Math.min(4.5, lh0 * ih.a * ia.c),
        la = Math.min(4.5, la0 * ia.a * ih.c),
        k = (to - t) / 90,
        op = 1 - SP.pen - SP.fk - SP.co,
        gh = pois(lh * k * op),
        ga = pois(la * k * op);
      sc.push(
        ...scorers(sd[0].now, gh, t + 1, to).map(x => [...x, 0, assist(sd[0].now, ...x)]),
        ...scorers(sd[1].now, ga, t + 1, to).map(x => [...x, 1, assist(sd[1].now, ...x)])
      );
      [gh, ga].forEach((g, j) => {
        st[j] += g;
        st[j + 2] += g;
      });
      [lh, la].forEach((l, j) => {
        for (const [pid, m] of scorers(sd[j].now, pois((CH.base + CH.per * l) * k), t + 1, to)) {
          const sl = sd[j].now.find(s => s.p && s.p.id === pid),
            [o, gk] = outcome(sd[1 - j]),
            hd = sl && headed(sl.p, sl.pos, m);
          st[j]++;
          if (o === 's') st[j + 2]++;
          if (rec) cm.push([m, 'c', j, pid, o + (hd ? 'h' : ''), gk]);
        }
      });
      // Set pieces, side by side: [scored goals for j].
      const sp = [lh, la].map((l, j) => {
        const o = sd[j],
          O = sd[1 - j],
          lk = l * k,
          gs = [];
        for (let n = pois((lk * SP.pen) / SP.conv); n > 0; n--) {
          const m = ri(t + 1, to),
            tk = taker(o, 'p'),
            gk = gkOf(O);
          if (!tk) continue;
          st[j]++;
          const r = rnd(),
            pg = penP(edge(o, O, tk, 'p'));
          if (r < pg) {
            st[j + 2]++;
            gs.push([tk.id, m, j, 0, 'p']);
          } else {
            // A miss: saved (more often by a good keeper), off the woodwork or wide.
            const sv = penSave(gk),
              x = (r - pg) / (1 - pg),
              oc = x < sv ? 's' : x < sv + (1 - sv) * 0.3 ? 'p' : 'w';
            if (oc === 's') st[j + 2]++;
            if (rec) cm.push([m, 'pm', j, tk.id, oc, gk ? gk.id : 0]);
          }
        }
        const fk = taker(o, 'f');
        if (fk)
          for (let n = pois(lk * SP.fk * spF(edge(o, O, fk, 'f'))); n > 0; n--) {
            gs.push([fk.id, ri(t + 1, to), j, 0, 'f']);
            st[j]++;
            st[j + 2]++;
          }
        const ck = taker(o, 'c');
        for (let n = pois(lk * SP.co * hdF(o, O)); n > 0; n--) {
          const hp = header(o, null);
          if (!hp) continue;
          gs.push([hp.id, ri(t + 1, to), j, ck && ck.id !== hp.id ? ck.id : 0, 'k']);
          st[j]++;
          st[j + 2]++;
        }
        return gs;
      });
      sc.push(...sp[0], ...sp[1]);
      hg += gh + sp[0].length;
      ag += ga + sp[1].length;
      t = to;
    };
  // The commentary record of your match (S.cm): at half-time (htp, the first half only) or at the
  // end. [minute, kind, side, player, ...]: g goal (1 = header), c chance (outcome, h = header;
  // keeper), y/r/r2 cards, i injury (substitute or 0), s a half-time substitution (who came on).
  // os: the other matches of the round, [home, away, home goal minutes, away goal minutes].
  function entry(htp) {
    const ev2 = cm.slice();
    for (const [pid, m, k, as, how] of sc) {
      const sl = sd[k].played.find(s => s.p && s.p.id === pid),
        hd = how === 'k' ? 1 : how ? 0 : sl && headed(sl.p, sl.pos, m) ? 1 : 0;
      ev2.push([m, 'g', k, pid, hd, 0, as || 0, how || '']);
    }
    sd.forEach((o, k) => o.cd.forEach(([p, mi, kd]) => ev2.push([mi, kd, k, p.id])));
    sd.forEach((o, k) => o.inj.forEach(([p, , m, sub]) => ev2.push([m, 'i', k, p.id, sub ? sub.id : 0])));
    sd.forEach((o, k) => o.hs.forEach(([off, on, m]) => ev2.push([(m || 45) + 0.5, 's', k, off, on])));
    sd.forEach((o, k) => o.tc && ev2.push([45.5, 't', k, 0, o.tc]));
    sd.forEach((o, k) => o.sh.forEach(([m, f]) => ev2.push([m + 0.6, 'sh', k, 0, f])));
    const e = {
      id: `${S.yr}.${S.wk}.${h}.${a}`,
      wk: S.wk,
      k: cup ? (cup.fr ? 'f' : cup.po ? 'p' : 'c') : 'l',
      h,
      a,
      hg,
      ag,
      st: st.slice(),
      ev: ev2.sort((x, y) => x[0] - y[0])
    };
    if (htp) e.htp = htp; // stopped: 1 at half-time, 2 before extra time
    if (cup && cup.nm) e.nm = cup.nm;
    if (!cup) e.rd = rd;
    if (os) e.os = os;
    if (et) e.et = 1;
    if (pen) {
      e.pen = pen;
      e.pk = kk;
    }
    return e;
  }
  let et = false,
    pen = null;
  setTf();
  const step = ([m, k, i, c]) => {
    if (i < 0 || !sd[k].now[i].p) return; // sent off, injured with no substitute, or moved to nobody
    period(m);
    if (c) cardFor(sd[k], i, m);
    else hurt(sd[k], i, m);
  };
  // The first half, then half-time (always a break in the goal periods, paused or not).
  for (const x of ev) if (x[0] <= 45) step(x);
  period(45);
  // The AI sides decide now, on the first half alone; their changes are made after yours.
  const nu = cup && cup.nu,
    aiCh = [0, 1].map(k => {
      if (sd[k].cid === S.hc || AIH.off) return null;
      const o = {
          ...sd[k],
          ins: { ...sd[k].ins },
          now: sd[k].now.slice(),
          subs: sd[k].subs.slice(),
          hs: [],
          played: sd[k].played.slice()
        },
        mt = aiHalf(
          [k ? sd[0] : o, k ? o : sd[1]],
          k,
          k ? ag - hg : hg - ag,
          nu ? 0 : k ? -HOMEADV : HOMEADV,
          k ? ma : mh
        );
      const pre = o.now.slice();
      aiPlace(o);
      return { o, mt, pre };
    });
  // Your changes at a stop (45, or 90 before extra time): the state so far, then what you send.
  function* yours(at) {
    const me0 = h === S.hc ? 0 : 1,
      o = sd[me0];
    const e = entry(at > 45 ? 2 : 1),
      cms = S.cm || (S.cm = []),
      j = cms.findIndex(x => x.id === e.id);
    if (j >= 0)
      cms[j] = e; // the half-time record, as it now stands
    else cms.push(e);
    const ch = yield {
      id: `${S.yr}.${S.wk}.${h}.${a}`,
      side: me0,
      ...(at > 45 ? { ph: 'et' } : {}),
      ...htSheet(sd, me0, me0 ? ag : hg, me0 ? hg : ag, cm, sc, at),
      subs: o.subs.map(p => p.id),
      left: 3 - o.used,
      mt: me0 ? ma : mh,
      ins: { ...o.ins },
      fm: o.fm
    };
    if (!ch) return;
    if (ch.ins) {
      o.ins = insOf({ ins: ch.ins });
      setTf();
    }
    if (MT[ch.mt]) {
      if (me0) ma = ch.mt;
      else mh = ch.mt;
    }
    for (const [off, on] of (ch.subs || []).slice(0, 3 - o.used)) {
      const i = o.now.findIndex(s => s.p && s.p.id === off),
        q = o.subs.find(p => p.id === on);
      if (i < 0 || !q) continue;
      const sl = o.now[i];
      o.used++;
      o.subs = o.subs.filter(x => x !== q);
      o.now[i] = { ...sl, p: q, eff: effAt(q, sl), on: at };
      o.played.push(o.now[i]);
      o.hs.push(at > 45 ? [off, on, at] : [off, on]);
    }
    // A new shape or placement (pl: a player id or 0 for each slot of fm, as placeXI gives and you
    // then swap): exactly the men now on the pitch, or nothing changes.
    const fm = FM[ch.fm] ? ch.fm : o.fm,
      on = o.now.filter(s => s.p),
      by = new Map(on.map(s => [s.p.id, s])),
      got = Array.isArray(ch.pl) && ch.pl.length === 11 ? ch.pl.filter(Boolean) : null;
    if (got && got.length === by.size && new Set(got).size === got.length && got.every(id => by.has(id))) {
      const pre = o.now.slice(),
        was = o.fm + shapeOf(pre),
        now = FS[fm].map((sl, i) => {
          const s0 = ch.pl[i] && by.get(ch.pl[i]);
          return s0 ? { ...sl, p: s0.p, eff: effAt(s0.p, sl), on: s0.on } : { ...sl, p: null, eff: 0 };
        });
      reslot(o, now);
      o.fm = fm;
      follow(ev, me0, at, pre, now);
      if (fm + shapeOf(now) !== was) o.sh.push([at, shapeOf(now)]);
    }
    setTf();
  }
  if (rec && HT) yield* yours(45);
  aiCh.forEach((c, k) => {
    if (!c) return;
    const o = sd[k];
    Object.assign(o, {
      ins: c.o.ins,
      now: c.o.now,
      subs: c.o.subs,
      used: c.o.used,
      tc: c.o.tc,
      played: c.o.played
    });
    o.hs.push(...c.o.hs);
    follow(ev, k, 45, c.pre, c.o.now);
    if (k) ma = c.mt;
    else mh = c.mt;
  });
  if (aiCh.some(c => c)) setTf();
  for (const x of ev) if (x[0] > 45) step(x);
  period(90);
  // Level after 90 minutes (or, in a second leg, level on aggregate: lv is the home side's
  // goal difference that would square the tie) means extra time, then penalties. With away
  // goals (aw: the away side's goals here that would leave them level on away goals too), a tie
  // level on aggregate goes to whoever scored more away from home, in extra time as well.
  const lv = (cup && cup.lv) || 0,
    level = () => hg - ag === lv && (cup.aw == null || ag === cup.aw);
  if (cup && cup.et && level()) {
    et = true;
    // Before extra time, as at half-time: the AI sides decide first, on the match so far and
    // without rnd (substitutions only, aiET), then you, then their changes are made.
    const aiE = [0, 1].map(k => {
      if (sd[k].cid === S.hc || AIH.off) return null;
      const o = { ...sd[k], now: sd[k].now.slice(), subs: sd[k].subs.slice(), hs: [], played: [] };
      aiET(o);
      return o;
    });
    if (rec && HT) yield* yours(90);
    aiE.forEach((c, k) => {
      if (!c) return;
      const o = sd[k];
      Object.assign(o, { now: c.now, subs: c.subs, used: c.used });
      o.hs.push(...c.hs);
      o.played.push(...c.played);
    });
    setTf();
    period(120);
    if (level()) pen = shootout(sd, kk);
  }
  sc.sort((x, y) => x[1] - y[1]);
  const cd = sd.flatMap((o, k) => o.cd.map(([p, mi, kd]) => [p.l, mi, k, kd, p.id]));
  // Your matches keep their events for the commentary (cleared each summer): [minute, kind,
  // side, player, ...]. g goal (1 = header), c chance (outcome, h = header; keeper), y/r/r2
  // cards, i injury (substitute or 0).
  let cid = null;
  if (rec) {
    const e = entry(false),
      i = (S.cm || (S.cm = [])).findIndex(x => x.id === e.id);
    if (i >= 0)
      S.cm[i] = e; // replaces the half-time one
    else S.cm.push(e);
    cid = e.id;
  }
  tire(sd, et ? 120 : 90);
  if (!(cup && cup.fr)) payBonus(sd, sc); // your appearance and goal bonuses (contract.js)
  const H = { xi: sd[0].played, str: sd[0].X.str },
    A = { xi: sd[1].played, str: sd[1].X.str };
  const ch = club(h),
    ca = club(a),
    // A European tie abroad or a European final brings in no gate for an English club; a domestic
    // final at a neutral ground (ng) takes the two clubs' average ticket price.
    att = cup && cup.att0 ? cup.att0 : crowd(ch, ca, cup ? cup.f : 1),
    gate =
      cup && cup.att0
        ? cup.ng
          ? Math.round(att * ((ch.tp + ca.tp) / 2 + head(ch)))
          : 0
        : Math.round(att * (ch.tp + head(ch)));
  // A friendly (friendly.js): no records, ratings, appearances, bans or money here; the
  // injuries stand (and the physio says so).
  if (cup && cup.fr) {
    const me0 = h === S.hc ? 0 : 1;
    if (h === S.hc || a === S.hc) physio(sd[me0].inj, club(me0 ? h : a).nm);
    return {
      h,
      a,
      hg,
      ag,
      att,
      gate,
      sc: sc.map(([pid, mi, s]) => [byId(pid)?.l || 'Own goal', mi, s]),
      inj: sd.flatMap((o, k) => o.inj.map(([p, w, mi, sub]) => [p.l, mi, sub ? sub.l : null, k])),
      cd,
      st,
      cid,
      pl: sd[me0].played.filter(s => s.p).map(s => s.p.id),
      pa: sd.map(o => o.played.filter(s => s.p).map(s => s.p.id))
    };
  }
  clubRec(
    h,
    a,
    hg,
    ag,
    att,
    cup ? (cup.po ? 'po' : cup.eu && cup.nu ? (cup.k === 'w' ? 'wf' : 'ef') : cup.k) : 'lg',
    cup && cup.nu && !cup.po
  );
  const mom = (b1, b2) => (!b1 ? b2 : !b2 ? b1 : b1[1] >= b2[1] ? b1 : b2);
  if (cup) {
    // Each club keeps 45% of a cup gate; in Europe the home club keeps it all.
    const half = cup.eu ? gate : Math.round(gate * 0.45);
    ch.bal += half;
    if (!cup.eu) ca.bal += half;
    const fk = cup.eu ? 'eu' : cup.po ? 'po' : 'cg';
    if (h === S.hc || (a === S.hc && !cup.eu)) S.f[fk] = (S.f[fk] || 0) + half;
    // Play-off matches (po) count as neither league nor cup appearances.
    if (!cup.po) {
      for (const X of [H, A])
        for (const s of X.xi)
          if (s.p) {
            s.p.ca = (s.p.ca || 0) + 1;
            if (cup.k) (s.p.cu ??= {})[cup.k] ??= s.p.c;
          }
      for (const [pid] of sc) {
        const p = byId(pid);
        if (p) p.cg = (p.cg || 0) + 1;
      }
    }
    const m = mom(rateGame(H, A, hg, ag, sc, 0, false), rateGame(A, H, ag, hg, sc, 1, false));
    if (h === S.hc || a === S.hc) physio(sd[h === S.hc ? 0 : 1].inj, club(h === S.hc ? a : h).nm);
    discipline(sd, [h, a], [ca.nm, ch.nm]);
    moMatch(
      [h, a],
      sd.map(o => ({ played: o.played, cap: o.X.cap })),
      [hg, ag],
      cup.po || cup.eu ? null : [ch.d, ca.d]
    );
    return {
      h,
      a,
      hg,
      ag,
      et,
      pen,
      att,
      gate: cup.eu && h !== S.hc ? 0 : half,
      mom: m ? [nm(m[0]), m[1], m[0].c] : null,
      sc: sc.map(([pid, mi, s]) => [byId(pid)?.l || 'Own goal', mi, s]),
      inj: sd.flatMap((o, k) => o.inj.map(([p, w, mi, sub]) => [p.l, mi, sub ? sub.l : null, k])),
      cd,
      st,
      cid
    };
  }
  ch.bal += gate;
  tab(ch, hg, ag);
  tab(ca, ag, hg);
  if (hg !== ag) winBonus(hg > ag ? ch : ca);
  for (const X of [H, A]) for (const s of X.xi) if (s.p) s.p.sa++;
  for (const [pid, , , as] of sc) {
    const p = byId(pid),
      q = as && byId(as);
    if (p) p.sg++;
    if (q) q.as = (q.as || 0) + 1;
  }
  // A clean sheet for a keeper who played the whole league match without conceding.
  [ag, hg].forEach((g, k) => {
    if (g) return;
    const ks = sd[k].played.filter(s => s.p && s.pos === 'G');
    if (ks.length === 1) ks[0].p.cs = (ks[0].p.cs || 0) + 1;
  });
  const b1 = rateGame(H, A, hg, ag, sc, 0),
    b2 = rateGame(A, H, ag, hg, sc, 1),
    mom1 = mom(b1, b2);
  S.res[d][rd].push([h, a, hg, ag]);
  if (h === S.hc || a === S.hc) {
    S.my[rd] = {
      h,
      a,
      hg,
      ag,
      att,
      mom: mom1 ? [nm(mom1[0]), mom1[1], mom1[0].c === S.hc] : null,
      sc: sc.map(([pid, m, s]) => [byId(pid)?.l || 'Own goal', m, s, pid]),
      inj: sd.flatMap((o, k) =>
        o.inj.map(([p, w, m, sub]) => [p.l, m, sub ? sub.l : null, k, p.id, sub ? sub.id : null])
      ),
      cd,
      st,
      cid
    };
    if (h === S.hc) S.f.gate += gate;
    myResult(rd);
    physio(sd[h === S.hc ? 0 : 1].inj, club(h === S.hc ? a : h).nm);
  }
  discipline(sd, [h, a], [ca.nm, ch.nm]);
  moMatch(
    [h, a],
    sd.map(o => ({ played: o.played, cap: o.X.cap })),
    [hg, ag],
    null
  );
  return { h, a, hg, ag, sc: sc.map(([, m, s]) => [null, m, s]) }; // goal minutes, for other scores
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
    `You ${mf > of ? 'beat' : mf === of ? 'drew with' : 'lost to'} ${opp.nm} ${home ? 'at home' : 'away'}. You played ${fmOf(me())} (${MT[mtOf(me())].n.toLowerCase()}); they played ${fmOf(opp)} (${MT[mtOf(opp)].n.toLowerCase()}).${mine.length ? '\nYour scorers: ' + mine.join(', ') : ''}${inj.length ? '\nInjured: ' + inj.map(([n, mi, sub]) => `${n} ${mi}' (${sub ? 'replaced by ' + sub : 'no substitute, played with ten'})`).join(', ') : ''}${cardLines(m.cd, home ? 0 : 1, opp.nm)}${shotLine(m.st, home ? 0 : 1)}${m.mom ? `\nPlayer of the match: ${m.mom[0]}${m.mom[2] ? '' : ` (${opp.nm})`}, rated ${m.mom[1].toFixed(1)}` : ''}\nAttendance: ${m.att.toLocaleString('en-GB')}${home ? '\nGate receipts: ' + money(m.att * (me().tp + head(me()))) : ''}${mf > of && me().sp && me().sp.k === 'w' ? `\nWin bonus from ${me().sp.nm}: ${money(me().sp.b)}` : ''}`,
    m.cid ? { k: 'cm', id: m.cid } : null,
    'm'
  );
}
export const standings = d =>
  S.cl
    .filter(c => c.d === d)
    .sort(
      (a, b) =>
        b.t[6] - a.t[6] || b.t[4] - b.t[5] - (a.t[4] - a.t[5]) || b.t[4] - a.t[4] || a.nm.localeCompare(b.nm)
    );
// A club's last n league results, oldest first: 'W', 'D' or 'L'.
export function formLine(cid, n = 5) {
  const c = club(cid),
    out = [];
  for (const rd of (S.res && S.res[c.d]) || [])
    for (const [h, a, hg, ag] of rd || []) {
      if (h !== cid && a !== cid) continue;
      const f = h === cid ? hg - ag : ag - hg;
      out.push(f > 0 ? 'W' : f < 0 ? 'L' : 'D');
    }
  return out.slice(-n);
}
