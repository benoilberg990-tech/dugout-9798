// Tactics: formation and mentality. AI clubs pick the shape that suits their players and a
// mentality for each match from the strength gap: clearly weaker sides defend, clearly
// stronger sides attack.
import { FM, HOMEADV, MT } from './data.js';
import { club, fmOf } from './model.js';
import { hsh } from './rng.js';
import { S } from './state.js';
import { bestFm, bestXI, lineup, pool } from './team.js';

export const mtOf = c => (MT[c.mt] ? c.mt : 'N');

// This week's elevens for every AI club in every shape, so choosing tactics and playing the
// match build each eleven once. Valid only from planWeek() until endWeek(): nobody joins or
// leaves a club in between.
let WK = null;
export const weekXI = (cid, fm) => (WK && WK.has(cid) ? WK.get(cid)[fm] : null);
export const endWeek = () => {
  WK = null;
};
export function planWeek() {
  WK = new Map();
  for (const c of S.cl)
    if (c.id !== S.hc) {
      const X = {},
        str = {},
        ps = pool(c.id);
      for (const k in FM) {
        X[k] = bestXI(ps, k);
        str[k] = X[k].str;
      }
      WK.set(c.id, X);
      c.fm = bestFm(str);
      c.mt = 'N';
    }
}
// The rating a club is expected to field: the AI's best shape, or your actual team.
// A club outside the week's cache (a European one) picks its best eleven there and then.
const strOf = cid =>
  cid === S.hc ? lineup(cid).str : (weekXI(cid, fmOf(club(cid))) || bestXI(pool(cid), fmOf(club(cid)))).str;
// Mentality from the strength gap (home advantage included). The threshold varies a little by
// club and round, so the AI is not perfectly predictable.
export const AIT = { t: 1.5, j: 0.6 };
export function chooseMt(cid, gap, rd) {
  const t = AIT.t + (hsh(cid * 7919 + S.yr * 31 + rd * 104729) - 0.5) * AIT.j;
  return gap < -t ? 'D' : gap > t ? 'A' : 'N';
}
// AI clubs keep the shape that suits their players best and set the tempo with mentality.
export function aiTactics(cid, gap, rd) {
  club(cid).mt = chooseMt(cid, gap, rd);
}
// Choose tactics for every AI club playing in round rd. Run after planWeek().
export function setTactics(rd) {
  for (let d = 0; d < S.fx.length; d++)
    for (const [h, a] of S.fx[d][rd]) {
      const g = strOf(h) - strOf(a) + HOMEADV;
      if (h !== S.hc) aiTactics(h, g, rd);
      if (a !== S.hc) aiTactics(a, -g, rd);
    }
}
// Tactics for one cup tie (salt stands in for the league round in the mentality threshold).
export function tieTactics(h, a, salt) {
  const g = strOf(h) - strOf(a) + HOMEADV;
  if (h !== S.hc) aiTactics(h, g, 100 + salt);
  if (a !== S.hc) aiTactics(a, -g, 100 + salt);
}
