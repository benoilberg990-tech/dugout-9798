// What you know about other clubs' players. Every player has a knowledge score for your club,
// 0-100: a baseline by where he plays (KN), plus what you have learned (p.k, at week p.kw,
// fading after KN.hold weeks without news). Attributes show as ranges around a perceived value
// that narrow as knowledge rises: '?' below KN.q, one number when the view is sure (a good judge at full knowledge).
// The perceived value is the truth plus an error: a fixed pattern for each player and attribute
// (from hsh, never re-rolled), sized by the judging behind it (p.kj, missing = KN.baseJ) and
// shrinking with knowledge, though never to nothing for a poor judge.
// The screens must show only what comes from here (or public facts and the player's reputation),
// never p.a, p.r or p.pa directly, for anyone outside your squad.
import { BG, KN, RG, W } from './data.js';
import { club, rateAs, wkAbs } from './model.js';
import { clamp, hsh } from './rng.js';
import { S } from './state.js';
import { xi } from './team.js';
import { age } from './util.js';

// Your players, players on loan to you and yours out on loan: known exactly.
export const mine = p => (S.hc < 0 && S.ue == null) || p.c === S.hc || (!!p.lo && p.lo.f === S.hc);
export function kBase(p) {
  if (mine(p)) return KN.own;
  if (p.c < 0) return KN.other;
  const c = club(p.c);
  // Background leagues (bg.js): their own baselines, most of them nothing at all.
  if (c.lg) return BG.lg[c.lg].kn[c.d];
  return S.hc >= 0 && c.d === club(S.hc).d ? KN.div : KN.other;
}
// What you learned, after fading.
export const kGot = p =>
  p.k ? Math.max(0, p.k - KN.fade * Math.max(0, wkAbs() - (p.kw ?? wkAbs()) - KN.hold)) : 0;
export const kOf = p => Math.round(Math.max(kBase(p), kGot(p)));
export const known = p => kOf(p) >= KN.q;
// New information: knowledge rises by gain, up to cap, and the clock for fading restarts.
// j is the judging behind it (KN.baseJ when it is general knowledge).
export function learn(p, gain, cap = 100, j) {
  if (mine(p)) return;
  // Store what is known now (faded), so restarting the clock can't bring back what had faded.
  p.k = Math.round(Math.max(kGot(p), Math.min(cap, kOf(p) + gain)) * 10) / 10;
  p.kw = wkAbs();
  // The better judge's view stands: a poor scout can't spoil a good one's report.
  if (j != null) p.kj = p.kj == null ? j : Math.max(p.kj, j);
}
// Every player of a side you have just played.
export function seen(cid) {
  if (S.hc < 0 || cid === S.hc) return;
  for (const p of S.pl) if (p.c === cid) learn(p, KN.match, KN.matchCap);
}

// The attributes that count most for each position (the KN.keyN largest weights in W; ties go
// to the earlier attribute).
export const KEY = Object.fromEntries(
  Object.entries(W).map(([pos, w]) => [
    pos,
    w
      .map((x, i) => [x, i])
      .sort((a, b) => b[0] - a[0] || a[1] - b[1])
      .slice(0, KN.keyN)
      .map(e => e[1])
  ])
);
export const isKey = (p, i) => KEY[p.p].includes(i);
// Knowledge of one attribute: key ones as if known at KN.head, once he is known at all.
const kAt = (p, i, k = kOf(p)) => (k >= KN.q && isKey(p, i) ? Math.max(k, KN.head) : k);

// A fixed error pattern: about one standard deviation, the same every time for him.
const z = (p, i) =>
  (hsh(p.id * 977 + i * 131 + 7) + hsh(p.id * 613 + i * 71 + 3) + hsh(p.id * 389 + i * 53 + 11) - 1.5) * 2;
const left = k => 1 - Math.min(k, KN.exact) / KN.exact;
const errOf = (p, k) =>
  mine(p) ? 0 : ((KN.errMax * (20 - (p.kj ?? KN.baseJ))) / 19) * (KN.resid + (1 - KN.resid) * left(k));
// His perceived attributes (decimals), or null when you know too little.
export function pvA(p) {
  if (mine(p)) return p.a;
  const k = kOf(p);
  if (k < KN.q) return null;
  return p.a.map((v, i) => clamp(v + z(p, i) * errOf(p, kAt(p, i, k)), 1, 20));
}
// An attribute's range [low, high], or null for '?'.
export function attrR(p, i) {
  const v = pvA(p);
  if (!v) return null;
  if (mine(p)) return [p.a[i], p.a[i]];
  // One number only when the view is that sure: full knowledge from a good judge.
  const h = Math.max(0, KN.cov * errOf(p, kAt(p, i)) - KN.rnd);
  return [clamp(Math.round(v[i] - h), 1, 20), clamp(Math.round(v[i] + h), 1, 20)];
}
export const attrT = (p, i) => {
  const r = attrR(p, i);
  return !r ? '?' : r[0] === r[1] ? String(r[0]) : `${r[0]}-${r[1]}`;
};
// The perceived value of one attribute, for filters (null when unknown).
export const pvAt = (p, i) => {
  const v = pvA(p);
  return v ? v[i] : null;
};
// Perceived ability, and its range [low, high] (null when unknown).
export function estR(p) {
  if (mine(p)) return p.r;
  const v = pvA(p);
  return v ? rateAs({ a: v }, p.p) : null;
}
export function estRange(p) {
  const e = estR(p);
  if (e == null) return null;
  if (mine(p)) return [e, e];
  // His attributes' errors are his own and independent, so his ability (their weighted sum) is
  // off by the square root of the weighted squares.
  const k = kOf(p),
    sd = Math.sqrt(W[p.p].reduce((t, w, i) => t + (w * errOf(p, kAt(p, i, k))) ** 2, 0)),
    h = KN.cov * sd;
  return [clamp(e - h, 1, 20), clamp(e + h, 1, 20)];
}
// A young player's potential as you see it, [low, high], or null (24 and over, or too little
// known). Your own players get the coach's view, as before.
export function potEst(p) {
  if (age(p) >= 24) return null;
  const k = kOf(p);
  if (!mine(p) && k < KN.potK) return null;
  const est = mine(p) ? p.pa + (hsh(p.id * 13 + S.yr) - 0.5) * 2.4 : p.pa + z(p, 40) * errOf(p, k) * 1.5,
    w = 1.5 + KN.wMax * left(k) * 0.4,
    now = estR(p);
  return [clamp(Math.max(now, est - w), 1, 20), clamp(Math.max(now, est + w), 1, 20)];
}
// A club's team rating as you see it: its true rating moved by the errors in your view of its
// eleven, or null when you know too little about them.
export function clubEst(cid) {
  const X = xi(cid);
  if (cid === S.hc) return X.str;
  const ps = X.xi.map(s => s.p).filter(Boolean);
  if (!ps.length || ps.reduce((t, p) => t + kOf(p), 0) / ps.length < KN.q) return null;
  return X.str + ps.reduce((t, p) => t + (estR(p) ?? p.r) - p.r, 0) / ps.length;
}
// A regen (regen.js): once you know him well enough, the scouts see who he takes after.
export const likeness = p =>
  p.rg && (mine(p) || kOf(p) >= RG.k) ? ` He reminds the scouts of ${p.rg}.` : '';
// The scout's line on the player screen, from what you know.
export function scoutLine(p) {
  if (!known(p)) return 'We know too little about him to judge.';
  const ag = age(p),
    e = estR(p),
    pr = potEst(p);
  if (ag >= 30)
    return e >= 14
      ? 'Experienced and still a fine player, but past his peak.'
      : 'Past his best. A short-term option at most.';
  if (ag >= 24) return 'At his peak. What you see is what you get.';
  if (!pr) return 'Young, but we have not seen enough of him to judge his potential.';
  const m = (pr[0] + pr[1]) / 2;
  return m >= 17
    ? 'A rare talent who could become a superstar.'
    : m >= 15
      ? 'Has the potential to become a top player.'
      : m >= 13
        ? 'Could develop into a very good player.'
        : m >= 11
          ? 'Should become a decent squad player.'
          : 'Unlikely to improve much.';
}
