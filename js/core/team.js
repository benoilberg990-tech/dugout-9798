import { A, FM, LINE, SLOT } from './data.js';
import { club, fmOf, rateAs, settle, squad } from './model.js';
import { S } from './state.js';

export let KC = null;
export const clearKC = () => {
  KC = null;
};
export function key(p) {
  if (p.c < 0) return false;
  if (!KC) {
    KC = new Set();
    for (const c of S.cl) for (const s of xi(c.id).xi) if (s.p) KC.add(s.p.id);
  }
  return KC.has(p.id);
}
export function xi(cid, fm) {
  const F = FM[fm || fmOf(club(cid))],
    sq = squad(cid).sort((a, b) => b.r - a.r),
    used = new Set(),
    out = [];
  let sum = 0;
  for (const [pos, n] of [
    ['G', 1],
    ['D', F.D],
    ['M', F.M],
    ['F', F.F]
  ])
    for (let i = 0; i < n; i++) {
      let p = sq.find(x => !used.has(x.id) && x.p === pos),
        eff;
      if (p) eff = p.r - settle(p);
      else {
        let b = null,
          be = -1;
        for (const x of sq)
          if (!used.has(x.id)) {
            const e = rateAs(x, pos) * 0.9;
            if (e > be) {
              be = e;
              b = x;
            }
          }
        p = b;
        eff = b ? be : 3;
      }
      if (p) used.add(p.id);
      out.push({ pos, p: p || null, eff });
      sum += eff;
    }
  const ps = out.map(s => s.p).filter(Boolean),
    best = k => ps.reduce((m, x) => (!m || x.a[k] > m.a[k] ? x : m), null),
    cap = best(A.inf),
    spt = best(A.set);
  return {
    xi: out,
    cap,
    spt,
    str: sum / 11 + (cap ? (cap.a[A.inf] - 10) * 0.015 : 0) + (spt ? (spt.a[A.set] - 10) * 0.015 : 0)
  };
}
export function pickFm(c) {
  let b = '4-4-2',
    bs = -1;
  for (const k in FM) {
    const v = xi(c.id, k).str;
    if (v > bs + 0.05) {
      bs = v;
      b = k;
    }
  }
  c.fm = b;
}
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
  const ord = { L: 0, C: 1, R: 2, '': 1 },
    rows = { G: [], D: [], M: [], F: [] };
  X.xi.forEach(s => rows[s.pos].push(s));
  for (const k in rows) {
    rows[k].sort((a, b) => (ord[a.p?.s || ''] ?? 1) - (ord[b.p?.s || ''] ?? 1));
    const lab = SLOT[k === 'G' || k === 'D' ? k : k + rows[k].length] || [];
    rows[k].forEach((s, i) => (s.lab = lab[i] || LINE[k].toLowerCase()));
  }
  return rows;
}
