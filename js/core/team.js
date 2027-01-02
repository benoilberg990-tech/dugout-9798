import { A, BENCH, FS, LINE, POS, SIDEP } from './data.js';
import {
  FIT,
  byId,
  club,
  fiEff,
  fiOf,
  fmOf,
  lead,
  moEff,
  msg,
  myD,
  nm,
  rateAs,
  settle,
  shEff,
  squad
} from './model.js';
import { S } from './state.js';

export let KC = null;
export const clearKC = () => {
  KC = null;
};
export function key(p) {
  if (p.c < 0) return false;
  if (!KC) {
    KC = new Set();
    for (const c of [...S.cl, ...(S.bg || [])]) for (const s of xi(c.id).xi) if (s.p) KC.add(s.p.id);
  }
  return KC.has(p.id);
}

// How much a player loses by playing on the wrong side of the pitch.
export function sideCost(p, sl) {
  const a = p.s || '',
    b = sl.s;
  if (!a || !b || a === b) return 0;
  if (a === 'C') return SIDEP.CW;
  if (b === 'C') return SIDEP.WC;
  return SIDEP.LR;
}
// Natural in a slot: his own position, or a wing-back slot for a full-back or wide midfielder of
// that side.
const natIn = (p, sl) =>
  (p.p === sl.pos && (!sl.s || !p.s || p.s === sl.s)) ||
  (sl.wb && p.s === sl.s && (p.p === 'D' || p.p === 'M'));
// One of his second positions (p.x).
const secIn = (p, sl) => !!p.x && p.x.includes(sl.pos === 'F' ? 'F' : sl.pos + sl.s);
// His rating in a slot before settling in and morale: his ability where he is natural; in a second
// position POS.x off (rated on that line's attributes if it is another line); anywhere else a
// tenth off for the wrong line and less for the wrong side.
function rawAt(p, sl) {
  if (natIn(p, sl)) return p.r;
  const v = (p.p === sl.pos ? p.r : rateAs(p, sl.pos) * 0.9) - sideCost(p, sl);
  return secIn(p, sl) ? Math.max(v, (p.p === sl.pos ? p.r : rateAs(p, sl.pos)) - POS.x) : v;
}
// A player's rating in a slot, less while he settles in, with his morale and condition.
export const effAt = (p, sl) => rawAt(p, sl) - settle(p) + moEff(p) - fiEff(p) - shEff(p);
// What playing him there costs against his natural position (0 when he is in position).
export const outOf = (p, sl) => p.r - rawAt(p, sl);
// How well he fits a slot, for the squad screen: n natural, x a second position, a (amber) a
// small cost up to POS.amber, r (red) more.
export const fitOf = (p, sl) =>
  natIn(p, sl) ? 'n' : secIn(p, sl) ? 'x' : outOf(p, sl) <= POS.amber ? 'a' : 'r';
// Can he play this line without a big cost: his own, a second position on it, or a wing-back.
const onLine = (x, sl) =>
  x.p === sl[0].pos ||
  (x.x && x.x.some(c => c[0] === sl[0].pos)) ||
  sl.some(s => s.wb && x.s === s.s && (x.p === 'D' || x.p === 'M'));

// The side's rating: the eleven's average, a little for the captain's lead (lead in model.js) and
// the set-piece taker. cid: the captain you chose (S.cpt), if he is on the pitch; otherwise the
// best leader there wears the armband.
function finish(out, cid = null) {
  const ps = out.map(s => s.p).filter(Boolean),
    cap = ps.find(x => x.id === cid) || ps.reduce((m, x) => (!m || lead(x) > lead(m) ? x : m), null),
    spt = ps.reduce((m, x) => (!m || x.a[A.set] > m.a[A.set] ? x : m), null),
    sum = out.reduce((t, s) => t + s.eff, 0);
  return {
    xi: out,
    cap,
    spt,
    str: sum / 11 + (cap ? (lead(cap) - 10) * 0.015 : 0) + (spt ? (spt.a[A.set] - 10) * 0.015 : 0)
  };
}

// Fill one line's slots from the pool. A small exact search over a short list of candidates:
// the best natural for each slot's side, then the best naturals overall, and players from
// other positions only when there are not enough naturals.
const dp = new Float64Array(1 << 10),
  from = new Int8Array(1 << 10),
  cnt = new Int8Array(1 << 10);
function fillLine(sl, pool, used) {
  const n = sl.length,
    pos = sl[0].pos,
    nat = pool.filter(x => !used.has(x.id) && onLine(x, sl)),
    cand = [];
  if (sl[0].s)
    for (const s of sl) {
      const p = nat.find(x => (natIn(x, s) || secIn(x, s)) && !cand.includes(x));
      if (p) cand.push(p);
    }
  for (const p of nat) {
    if (cand.length >= n + 2) break;
    if (!cand.includes(p)) cand.push(p);
  }
  if (nat.length < n)
    pool
      .filter(x => !used.has(x.id) && !onLine(x, sl))
      .map(x => [x, rateAs(x, pos)])
      .sort((a, b) => b[1] - a[1])
      .slice(0, n - nat.length + 1)
      .forEach(([x]) => cand.push(x));
  while (cand.length < n) cand.push(null);
  const k = cand.length,
    E = sl.map(s => cand.map(p => (p ? effAt(p, s) : 3)));
  // Goalkeepers and forwards have no side, so the best n by rating is already right.
  if (sl.every(s => !s.s) && !cand.some(p => p && p.p !== pos))
    return sl.map((s, j) => {
      const p = cand[j];
      if (p) used.add(p.id);
      return { ...s, p, eff: E[j][j] };
    });
  // dp[mask] = best total with the first popcount(mask) slots filled by the candidates in mask.
  const M = 1 << k;
  dp.fill(-Infinity, 0, M);
  dp[0] = 0;
  let best = -1;
  for (let m = 0; m < M; m++) {
    if (m) cnt[m] = cnt[m & (m - 1)] + 1;
    if (dp[m] === -Infinity) continue;
    const j = cnt[m];
    if (j === n) {
      if (best < 0 || dp[m] > dp[best] + 1e-9) best = m;
      continue;
    }
    for (let i = 0; i < k; i++)
      if (!(m & (1 << i))) {
        const t = m | (1 << i),
          v = dp[m] + E[j][i];
        if (v > dp[t] + 1e-9) {
          dp[t] = v;
          from[t] = i;
        }
      }
  }
  const pick = [];
  for (let m = best; m; m &= ~(1 << from[m])) pick.unshift(from[m]);
  return pick.map((i, j) => {
    const p = cand[i];
    if (p) used.add(p.id);
    return { ...sl[j], p, eff: E[j][i] };
  });
}
// The coach's strongest eleven from a pool of players in a formation.
export function bestXI(pool, fm) {
  const sq = pool.slice().sort((a, b) => b.r - a.r),
    used = new Set(),
    out = [];
  for (const L of FL[fm]) out.push(...fillLine(L, sq, used));
  return finish(out);
}
// The men on the pitch placed in a shape by the coach's best fit (reshaping during a match,
// match.js): each man short leaves a slot empty, the first in line short (D, M or F; missing =
// wherever it costs least), the rest wherever they cost least; never the goalkeeper's. Returns
// FS[fm]'s slots in order with p and eff (an empty one p null, eff 0).
export function placeXI(ps, fm, short) {
  const sl = FS[fm].map((s, i) => ({ ...s, i })),
    sq = ps.slice().sort((a, b) => b.r - a.r || a.id - b.id),
    need = Math.max(0, 11 - ps.length),
    out = sl.filter(s => s.pos !== 'G'),
    sig = s => s.pos + s.s + s.lab,
    opts = [];
  // Which slots to leave empty: one of each kind of slot (two centre backs are the same).
  const pickFrom = (list, at, k, got) => {
    if (!k) return opts.push(got);
    const seen = new Set();
    for (let j = at; j < list.length; j++) {
      if (seen.has(sig(list[j])) || got.includes(list[j])) continue;
      seen.add(sig(list[j]));
      pickFrom(list, j + 1, k - 1, [...got, list[j]]);
    }
  };
  if (!need) opts.push([]);
  else {
    const first = short && out.some(s => s.pos === short) ? out.filter(s => s.pos === short) : out,
      seen = new Set();
    for (const f of first) {
      if (seen.has(sig(f))) continue;
      seen.add(sig(f));
      pickFrom(
        out.filter(s => s !== f),
        0,
        need - 1,
        [f]
      );
    }
  }
  let best = null,
    bv = -Infinity;
  for (const drop of opts) {
    const used = new Set(),
      res = [];
    for (const pos of ['G', 'D', 'M', 'F']) {
      const L = sl.filter(s => s.pos === pos && !drop.includes(s));
      if (L.length) res.push(...fillLine(L, sq, used));
    }
    const v = res.reduce((t, s) => t + (s.p ? s.eff : 0), 0);
    if (v > bv + 1e-9) {
      bv = v;
      best = res;
    }
  }
  const at = new Map(best.map(s => [s.i, s]));
  return sl.map(({ i, ...s }) => {
    const x = at.get(i);
    return x && x.p ? { ...s, p: x.p, eff: x.eff } : { ...s, p: null, eff: 0 };
  });
}
// The shape as it stands: men in defence, midfield and attack ('4-4-1' with a forward short).
export const shapeOf = now =>
  ['D', 'M', 'F'].map(pos => now.filter(s => s.pos === pos && s.p).length).join('-');
// Each formation's slots split into lines (goalkeeper, defence, midfield, attack).
const FL = Object.fromEntries(
  Object.keys(FS).map(k => [k, ['G', 'D', 'M', 'F'].map(pos => FS[k].filter(s => s.pos === pos))])
);
// Players who can be picked: fit and not suspended. A club with fewer than eleven has to use
// the injured players closest to fitness; a suspended player can never play.
// Cup-tied: while a cup tie is played (CT = its cup, l or c), a player who has already played in
// that cup this season for another club (p.cu[CT], cleared each summer) can't be picked.
let CT = null;
export const setCT = k => {
  CT = k;
};
export const cupTied = (p, k = CT) => !!k && !!p.cu && p.cu[k] != null && p.cu[k] !== p.c;
export const tiedAt = (cid, k) => squad(cid).some(p => cupTied(p, k));
export function pool(cid) {
  const sq = squad(cid).filter(p => !p.sb && !cupTied(p)),
    fit = sq.filter(p => !p.iw);
  if (fit.length >= 11) return fit;
  return fit.concat(
    sq
      .filter(p => p.iw)
      .sort((a, b) => a.iw - b.iw)
      .slice(0, 11 - fit.length)
  );
}
export const xi = (cid, fm) => bestXI(pool(cid), fm || fmOf(club(cid)));
// The shape with the best rating; a later shape must beat an earlier one by 0.05.
export function bestFm(str) {
  let b = '4-4-2',
    bs = -1;
  for (const k in FS)
    if (str[k] > bs + 0.05) {
      bs = str[k];
      b = k;
    }
  return b;
}
export function pickFm(c) {
  const str = {};
  for (const k in FS) str[k] = xi(c.id, k).str;
  c.fm = bestFm(str);
}

// --- Your own team selection ---------------------------------------------------------------
// S.sel = { cid, auto, fm, xi: [player id per slot], b: [up to five substitutes] }.
// Missing, or auto, means the coach picks each week, as before this feature.
export const mySel = () => (S.sel && S.sel.cid === S.hc && !S.sel.auto ? S.sel : null);

// Five substitutes for any club: a goalkeeper if there is one, then the best fit players left.
function benchP(X, sq) {
  const inXI = new Set(X.xi.filter(s => s.p).map(s => s.p.id)),
    rest = sq.filter(p => !inXI.has(p.id) && !p.iw && !p.sb && !cupTied(p)).sort((a, b) => b.r - a.r),
    gk = rest.find(p => p.p === 'G'),
    b = gk ? [gk] : [];
  for (const p of rest) if (b.length < BENCH && p !== gk) b.push(p);
  return b;
}
export const benchFor = (cid, X) => benchP(X, squad(cid));
const autoBench = (X, sq) => benchP(X, sq).map(p => p.id);
// Your selection made good against the current squad: anyone who has left or is injured is
// replaced by the best player available for that slot (so is anyone suspended), substitutes first. Does not change S.
export function resolve(sel, fm) {
  const sq = squad(S.hc),
    at = new Map(sq.map(p => [p.id, p])),
    can = new Set(pool(S.hc).map(p => p.id)),
    F = FS[fm];
  let ids = sel.xi || [];
  if (sel.fm !== fm || ids.length !== F.length)
    ids = bestXI(ids.map(i => at.get(i)).filter(Boolean), fm).xi.map(s => (s.p ? s.p.id : null));
  const used = new Set(),
    out = [],
    gone = [],
    fills = [];
  F.forEach((sl, i) => {
    const p = at.get(ids[i]);
    if (p && can.has(p.id) && !used.has(p.id)) {
      used.add(p.id);
      out[i] = { ...sl, p, eff: effAt(p, sl) };
    } else if (ids[i] != null && (!p || !can.has(p.id))) gone.push(ids[i]);
  });
  const subs = new Set((sel.b || []).filter(i => can.has(i)));
  F.forEach((sl, i) => {
    if (out[i]) return;
    let b = null,
      be = -Infinity;
    for (const x of sq)
      if (can.has(x.id) && !used.has(x.id)) {
        // A substitute gets the place unless a reserve is clearly better (by a point).
        const e = effAt(x, sl) + (subs.has(x.id) ? 1 : 0);
        if (e > be) {
          be = e;
          b = x;
        }
      }
    if (b) {
      used.add(b.id);
      fills.push([sl.lab, b, ids[i] ?? null]);
    }
    out[i] = { ...sl, p: b, eff: b ? effAt(b, sl) : 3 };
  });
  const b = [];
  for (const i of sel.b || [])
    if (can.has(i) && !used.has(i) && !b.includes(i) && b.length < BENCH) b.push(i);
  return { X: finish(out, S.cpt), b, gone, fills };
}
// The eleven that plays: your selection for your club, the coach's best for everyone else.
export function lineup(cid, fm) {
  fm = fm || fmOf(club(cid));
  const sel = cid === S.hc && mySel();
  if (sel) return resolve(sel, fm).X;
  const X = xi(cid, fm);
  return cid === S.hc && S.cpt != null ? finish(X.xi, S.cpt) : X;
}
// Your captain: the one you named (S.cpt) while he is still yours, else the best leader in the
// eleven. Missing S.cpt = leave it to the coach.
export function capId() {
  if (S.cpt != null && squad(S.hc).some(p => p.id === S.cpt)) return S.cpt;
  const c = lineup(S.hc).cap;
  return c ? c.id : null;
}
// Your substitutes as players (the coach's choice when he picks the team).
export function bench() {
  const sel = mySel(),
    fm = fmOf(club(S.hc));
  if (!sel) return autoBench(xi(S.hc, fm), squad(S.hc)).map(i => squad(S.hc).find(p => p.id === i));
  const sq = squad(S.hc);
  return resolve(sel, fm).b.map(i => sq.find(p => p.id === i));
}
// Start picking the team yourself from the coach's current choice (or reset to it).
export function pickForMe() {
  const fm = fmOf(club(S.hc)),
    X = xi(S.hc, fm);
  S.sel = {
    cid: S.hc,
    auto: false,
    fm,
    xi: X.xi.map(s => (s.p ? s.p.id : null)),
    b: autoBench(X, squad(S.hc))
  };
}
export function setAuto(on) {
  if (on) S.sel = { cid: S.hc, auto: true };
  else if (!mySel()) pickForMe();
}
// Keep the stored selection in step with the squad. Run each week before the matches; tells
// you in the inbox when the coach had to fill a gap.
export function fixSel() {
  if (S.cpt != null && !squad(S.hc).some(p => p.id === S.cpt)) delete S.cpt; // he has left
  const sel = mySel();
  if (!sel) return;
  const fm = fmOf(club(S.hc)),
    r = resolve(sel, fm),
    ids = r.X.xi.map(s => (s.p ? s.p.id : null));
  Object.assign(sel, { fm, xi: ids, b: r.b });
  if (r.fills.length)
    msg(
      'Team changes',
      `The coach has filled gaps in your chosen team:\n${r.fills
        .map(([lab, p, was]) => {
          const o = was != null ? byId(was) : null;
          return `${nm(p)} at ${lab}${o ? (o.c === S.hc ? ` (${nm(o)} is ${o.sb ? 'suspended' : 'injured'})` : ` (${nm(o)} has left)`) : ''}`;
        })
        .join('\n')}\nChange the team on the Squad screen.`,
      null,
      'm'
    );
}
// Change formation; your chosen eleven are moved to the best slots in the new shape.
export function setFm(fm) {
  const c = club(S.hc);
  c.fm = fm;
  const sel = mySel();
  if (sel) {
    const sq = squad(S.hc),
      pool = sel.xi.map(i => sq.find(p => p.id === i)).filter(Boolean),
      X = bestXI(pool, fmOf(c));
    Object.assign(sel, { fm: fmOf(c), xi: X.xi.map(s => (s.p ? s.p.id : null)) });
    fixSel();
  }
  clearKC();
}
// Swap two places in your team. A place is { k: 'x', i } (slot i of the eleven),
// { k: 'b', i } (substitute i) or { k: 'p', id } (a player, wherever he is).
export function swap(a, b) {
  if (!mySel()) pickForMe();
  fixSel();
  const sel = S.sel,
    where = r => {
      if (r.k !== 'p') return r;
      const i = sel.xi.indexOf(r.id);
      if (i >= 0) return { k: 'x', i };
      const j = sel.b.indexOf(r.id);
      return j >= 0 ? { k: 'b', i: j } : { k: 'r', id: r.id };
    },
    get = r => (r.k === 'x' ? sel.xi[r.i] : r.k === 'b' ? (sel.b[r.i] ?? null) : r.id),
    put = (r, v) => {
      if (r.k === 'x') sel.xi[r.i] = v;
      else if (r.k === 'b') sel.b[r.i] = v;
    };
  const x = where(a),
    y = where(b);
  if (x.k === 'r' && y.k === 'r') return false;
  const rid = x.k === 'r' ? x.id : y.k === 'r' ? y.id : null;
  if (rid != null && !squad(S.hc).some(p => p.id === rid)) return false;
  if (x.k === 'b' && (x.i < 0 || x.i >= BENCH)) return false;
  if (y.k === 'b' && (y.i < 0 || y.i >= BENCH)) return false;
  const u = get(x),
    v = get(y),
    hurt = id => id != null && !!(byId(id)?.iw || byId(id)?.sb),
    picked = r => r.k === 'x' || r.k === 'b';
  if ((x.k === 'x' && v == null) || (y.k === 'x' && u == null)) return false;
  if ((picked(x) && hurt(v)) || (picked(y) && hurt(u))) return false;
  put(x, v);
  put(y, u);
  sel.b = sel.b.filter(i => i != null);
  return true;
}
// Short slot names for the squad list.
export const ab = lab =>
  ({ goalkeeper: 'GK', striker: 'ST', midfield: 'CM' })[lab] ||
  lab
    .split(/[ -]/)
    .map(w => w[0].toUpperCase())
    .join('');
// Stars for a player's ability (the screens' stars) are against your division (myD): 2.5 stars is
// the ability of its average starter (`starMid`, the true ability of every English club's eleven
// there, kept for the week), and each star `STAR.span` / 2.5 of ability either way, so its best
// players reach five and a weak reserve none. An aggregate of the whole division, so no one
// player's truth shows. Out of work, the division you last managed in.
export const STAR = { span: 4 };
let SM = null;
export function starMid(d = myD()) {
  const k = `${S.yr}.${S.wk}.${d}.${S.rs}`;
  if (SM && SM.S === S && SM.k === k) return SM.v;
  let t = 0,
    n = 0;
  for (const c of S.cl)
    if (c.d === d)
      for (const s of xi(c.id).xi)
        if (s.p) {
          t += s.p.r;
          n++;
        }
  SM = { S, k, v: n ? t / n : 10 };
  return SM.v;
}
// Ability r as stars, 0-5 to the nearest half.
export const starsOf = r =>
  Math.min(5, Math.max(0, Math.round((2.5 + ((r - starMid()) / STAR.span) * 2.5) * 2) / 2));
export function divAvg(d) {
  const t = { G: 0, D: 0, M: 0, F: 0 },
    n = { G: 0, D: 0, M: 0, F: 0 };
  for (const c of S.cl)
    if (c.d === d && c.id !== S.hc)
      for (const s of xi(c.id).xi) {
        t[s.pos] += s.eff;
        n[s.pos]++;
      }
  for (const k in t) t[k] = n[k] ? t[k] / n[k] : 0;
  return t;
}
export function rowsOf(X) {
  const rows = { G: [], D: [], M: [], F: [] };
  X.xi.forEach((s, i) => {
    s.i = i;
    s.lab = s.lab || LINE[s.pos].toLowerCase();
    rows[s.pos].push(s);
  });
  return rows;
}

// Tiredness and your team (FIT in model.js): your starters below FIT.warn, and resting them. Each
// tired starter in your own selection makes way for the fittest-rated player not in the eleven
// who would play better in that slot today (effAt counts condition); a substitute who comes in
// swaps places with him on the bench. Returns [[tired, in], ...]; nothing changes for a player
// nobody would beat.
export const tired = X => X.xi.filter(s => s.p && fiOf(s.p) < FIT.warn).map(s => s.p);
export function restTired() {
  const sel = mySel();
  if (!sel) return [];
  const fm = fmOf(club(S.hc)),
    r = resolve(sel, fm),
    ids = r.X.xi.map(s => (s.p ? s.p.id : null)),
    b = r.b.slice(),
    can = pool(S.hc),
    done = [];
  r.X.xi.forEach((sl, i) => {
    const p = sl.p;
    if (!p || fiOf(p) >= FIT.warn) return;
    let best = null,
      be = effAt(p, sl);
    for (const x of can)
      if (!ids.includes(x.id)) {
        const e = effAt(x, sl);
        if (e > be) {
          be = e;
          best = x;
        }
      }
    if (!best) return;
    ids[i] = best.id;
    const j = b.indexOf(best.id);
    if (j >= 0) b[j] = p.id;
    done.push([p, best]);
  });
  Object.assign(sel, { fm, xi: ids, b });
  return done;
}
