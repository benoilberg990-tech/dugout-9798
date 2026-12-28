// Tactics: formation and mentality. AI clubs pick the shape that suits their players and a
// mentality for each match from the strength gap: clearly weaker sides defend, clearly
// stronger sides attack.
import { A, FM, HOMEADV, MT, STY, STYF, TS } from './data.js';
import { wideQ } from './match.js';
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
      // His favourite shape, if its eleven is nearly as good.
      const f = STY[styOf(c.id)].fm;
      if (f && f !== c.fm && str[f] >= str[c.fm] - STYF) c.fm = f;
      c.mt = 'N';
      delete c.ins;
    }
}
// An AI manager's style (STY): m.st, set when he was created (manager.js newMgr); an older save's
// managers from hsh of their id. Your club and a club without a manager (a vacancy, a background
// or European club): B.
const STYK = Object.keys(STY);
export const mStyle = m => (STY[m.st] ? m.st : STYK[Math.floor(hsh(m.id * 2654435761 + 17) * STYK.length)]);
export const styOf = cid => {
  if (cid === S.hc) return 'B';
  const m = (S.mg || []).find(x => x.c === cid);
  return m ? mStyle(m) : 'B';
};
// His transfer style (TS): m.ts, or for an older save's manager from hsh of his id. A club without
// a manager, and yours: none (null), so it buys as before.
const TSK = Object.keys(TS);
export const mTs = m => (TS[m.ts] ? m.ts : TSK[Math.floor(hsh(m.id * 40503 + 977) * TSK.length)]);
export const tsOf = cid => {
  if (cid === S.hc) return null;
  const m = (S.mg || []).find(x => x.c === cid);
  return m ? mTs(m) : null;
};
// The rating a club is expected to field: the AI's best shape, or your actual team.
// A club outside the week's cache (a European one) picks its best eleven there and then.
const strOf = cid =>
  cid === S.hc ? lineup(cid).str : (weekXI(cid, fmOf(club(cid))) || bestXI(pool(cid), fmOf(club(cid)))).str;
// Mentality from the strength gap (home advantage included). The threshold varies a little by
// club and round, so the AI is not perfectly predictable.
export const AIT = { t: 1.5, j: 0.6 };
export function chooseMt(cid, gap, rd) {
  const t = AIT.t + (hsh(cid * 7919 + S.yr * 31 + rd * 104729) - 0.5) * AIT.j,
    g = gap + STY[styOf(cid)].m;
  return g < -t ? 'D' : g > t ? 'A' : 'N';
}
// Team instructions for a match (INS): the favourite raises the tempo and the underdog slows it;
// a side with the legs for it (Stamina) presses high when it is not clearly weaker, a clear
// underdog sits off; width follows its wide players against its central ones. A little hsh in
// each threshold, so the AI is not perfectly predictable.
export const AII = { st: 12.5, wq: 0.6 };
export function chooseIns(cid, gap, rd, X) {
  const j = n => (hsh(cid * 7919 + S.yr * 31 + rd * 104729 + n * 15485863) - 0.5) * AIT.j,
    t = AIT.t,
    xs = X ? X.xi.filter(s => s.p) : [],
    stam = xs.length
      ? xs.filter(s => s.pos !== 'G').reduce((a, s) => a + s.p.a[A.sta], 0) / (xs.length - 1 || 1)
      : 10,
    wq = X ? wideQ(X.xi) : 0,
    y = STY[styOf(cid)];
  return {
    p: gap + y.p < -t + j(1) ? 'L' : stam + y.p >= AII.st + j(2) && gap + y.p > -0.5 ? 'H' : 'N',
    t: gap + y.t > t + j(3) ? 'H' : gap + y.t < -t + j(4) ? 'L' : 'N',
    w: wq + y.w > AII.wq + j(5) * 0.5 ? 'H' : wq + y.w < -AII.wq + j(6) * 0.5 ? 'L' : 'N'
  };
}
// AI clubs keep the shape that suits their players best and set mentality and instructions.
export function aiTactics(cid, gap, rd) {
  const c = club(cid),
    ins = chooseIns(cid, gap, rd, weekXI(cid, fmOf(c)));
  c.mt = chooseMt(cid, gap, rd);
  if (ins.p === 'N' && ins.t === 'N' && ins.w === 'N') delete c.ins;
  else c.ins = ins;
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
