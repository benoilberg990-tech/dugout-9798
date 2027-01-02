import { genEu, startEu } from './europe.js';
import { genMgrs } from './manager.js';
import { A, CN, DM, FOREIGN, GRAD, NOGO, GKLOW, GKONLY, KITS, NAT, PERS, PRICE, REP, W } from './data.js';
import {
  bill,
  blankF,
  divs,
  ev,
  gemRoll,
  kr,
  rate,
  sQ,
  wageFor,
  yoP,
  yoQ,
  moved,
  setC,
  secondPos,
  fwdSide,
  rusty
} from './model.js';
import { clamp, gauss, pick, r50, ri, rnd, shuf } from './rng.js';
import { S, setS } from './state.js';
import { clearKC, pickFm } from './team.js';
import { roundFee } from './util.js';
import { startCups } from './cup.js';
import { genBg } from './bg.js';
import { regenOf } from './regen.js';

// Names already taken: those of the players in S.pl. Rebuilt whenever the game state has changed
// since the last name (a new world, a loaded or restored save, players removed), so a name, and
// the random draws spent finding it, depend on the game alone, not on what ran before it.
export let USED = new Set();
let UK = [];
export const setUsed = x => {
  USED = x;
  UK = [];
};
function used() {
  if (UK[0] !== S || UK[1] !== S.pl || UK[2] !== S.pl.length || UK[3] !== S.nid)
    USED = new Set(S.pl.map(p => p.f + p.l));
  return USED;
}
export function genAttrs(pos, q) {
  return W[pos].map((x, i) => {
    let v;
    if (i === A.inj) v = 7 + gauss() * 3.5;
    else if (GKONLY.includes(i) && pos !== 'G') v = 1 + rnd() * 4;
    else if (pos === 'G' && GKLOW.includes(i)) v = q - 7 + gauss() * 2;
    else if (x >= 0.1) v = q + 1 + gauss() * 1.4;
    else if (PERS.includes(i)) v = 11 + gauss() * 3.5 + (q - 11) * 0.3;
    else if (x > 0) v = q - 1 + gauss() * 1.7;
    else v = q - 2.5 + gauss() * 2.2;
    return Math.round(clamp(v, 1, 20));
  });
}
export function genPA(r, ag) {
  if (ag >= 24) return r;
  let pa = r + (24 - ag) * (0.25 + rnd() * 0.75) * 0.9 + Math.abs(gauss()) * 0.5;
  if (rnd() < 0.03) pa += 3;
  return Math.min(20, pa);
}
export function pname(n) {
  const [, F, L] = NAT[n];
  for (let k = 0; k < 8; k++) {
    const f = pick(F),
      l = pick(L);
    if (f !== l && !used().has(f + l) && !NOGO.has(`${f} ${l}`)) {
      USED.add(f + l);
      // genPlayer adds him to S.pl next, under the next id, so the set stays up to date.
      UK = [S, S.pl, S.pl.length + 1, S.nid + 1];
      return [f, l];
    }
  }
  const f = pick(F),
    l = pick(L.filter(x => x !== f));
  return [f, l];
}
export function pickNat(d, youth) {
  if (rnd() < (youth ? 0.04 : [0.26, 0.12, 0.05][d])) return pick(FOREIGN);
  const r = rnd();
  return r < 0.74 ? 'ENG' : r < 0.84 ? 'SCO' : r < 0.93 ? 'IRL' : 'WAL';
}
export function genPlayer(pos, q, ag, nat) {
  const [f, l] = pname(nat),
    bm = ri(1, 12),
    bd = ri(1, 28);
  const p = {
    id: ++S.nid,
    f,
    l,
    n: nat,
    by: S.yr - ag - (bm > 6 ? 1 : 0),
    bm,
    bd,
    p: pos,
    s: pos === 'D' || pos === 'M' ? pick(['L', 'C', 'C', 'R']) : '',
    a: genAttrs(pos, q),
    r: 0,
    pa: 0,
    c: -1,
    w: 0,
    ce: 0,
    ls: false,
    sa: 0,
    sg: 0
  };
  if (pos === 'F') fwdSide(p);
  p.r = rate(p);
  p.pa = genPA(p.r, ag);
  // His reputation starts at his ability; a hidden gem starts under-rated (see kr()).
  p.pr = gemRoll(p, 0) ? p.r - REP.gem : p.r;
  secondPos(p);
  S.pl.push(p);
  moved();
  return p;
}
export const TPL = 'GGGDDDDDDDDMMMMMMMMFFFFF',
  START = { G: 1, D: 4, M: 4, F: 2 };
// A new world's squads below the Premier start LIFT above the reputation scale, at the level their
// divisions settle to once graduates and development have run a few seasons (npm run drift: at
// 0 they rose 8% and 9% over ten seasons and then levelled off, whatever the start). Wages are
// set as before the lift, so clubs don't shed players over budget at once.
export const LIFT = [0, 1, 1];
export function genSquad(c) {
  const lift = LIFT[c.d] || 0,
    q = 5 + c.rep * 0.58 + lift,
    cnt = {};
  for (const pos of TPL) {
    cnt[pos] = (cnt[pos] || 0) + 1;
    const starter = cnt[pos] <= START[pos];
    let ag = Math.round(clamp(26.5 + gauss() * 3.8, 18, 35)),
      pq = q + gauss() * 1.1 - (starter ? 0 : 1.4);
    if (!starter && rnd() < 0.3) ag = ri(17, 20);
    pq -= young(ag); // a youngster grows into that standard (GRAD.grow)
    const p = genPlayer(pos, pq, ag, pickNat(c.d, false));
    setC(p, c.id);
    p.w = r50(wageFor(kr(p) - lift) * DM[c.d] * (0.8 + rnd() * 0.4));
    p.ce = S.yr + 1 + (rnd() < 0.2 ? 0 : ri(1, 3));
  }
}
// A player generated at a standard q under 24 starts below it by the growth still to come (genPA
// gives about half a point a year to 24), so the world's youngsters grow into its standard
// rather than past it. Before, each new world's young players ended about two points above it.
export const young = ag => (ag < 24 ? (24 - ag) * GRAD.grow : 0);
export function genFree() {
  const pos = pick(['G', 'D', 'D', 'D', 'M', 'M', 'M', 'F', 'F']),
    ag = rnd() < 0.25 ? ri(18, 22) : ri(23, 34);
  // Free agents come from all three levels, most of them Division Two standard.
  const u = rnd(),
    q = u < 0.45 ? 6.6 : u < 0.85 ? 8.3 : 9.8;
  return genPlayer(
    pos,
    q + gauss() * 1.3 + (ag > 29 ? 0.8 : 0) - young(ag),
    ag,
    pickNat(u < 0.45 ? 2 : 1, false)
  );
}
// A youth team graduate; src (regen.js) makes him the regen of a player who has just retired.
export function addYouth(c, src) {
  const q = sQ(c.id, 'yo'),
    pos = src ? src.p : pick(['G', 'D', 'D', 'M', 'M', 'F', 'F']),
    p = genPlayer(
      pos,
      5 + c.rep * 0.58 - 3.5 - Math.max(0, c.rep - GRAD.piv) * GRAD.flat + yoQ(q) + gauss() * 1.2,
      ri(16, 17),
      src ? src.n : pickNat(c.d, true)
    );
  if (src) regenOf(p, src);
  else p.pa = clamp(p.pa - GRAD.e + yoP(q), p.r, 20);
  setC(p, c.id);
  p.w = r50(Math.max(150, wageFor(kr(p)) * 0.5));
  p.ce = S.yr + 3;
  ev(p, { f: '', to: c.nm, fee: 0, w: 'youth' });
  return p;
}
export function genFx() {
  for (const d of divs()) {
    const arr = shuf(S.cl.filter(c => c.d === d).map(c => c.id)),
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
    S.fx[d] = [...R, ...R.map(rd => rd.map(([h, a]) => [a, h]))];
    S.res[d] = S.fx[d].map(() => []);
  }
}
// A division's 20 clubs with their squads, strongest first. Reputation bands: Premier 18-12,
// Division One 12-6, Division Two 6.5-1.
export function genDiv(d, names = shuf(CN[d].slice())) {
  for (let i = 0; i < 20; i++) {
    const rep = +([18, 12, 6.5][d] - i * [0.3, 0.3, 0.27][d] + gauss() * 0.3).toFixed(1),
      id = S.cl.length;
    const c = {
      id,
      nm: names[i],
      d,
      rep: Math.max(1, rep),
      bal: 0,
      tb: 0,
      wb: 0,
      cap: 0,
      tp: PRICE[d],
      kit: KITS[id % KITS.length],
      t: [0, 0, 0, 0, 0, 0, 0]
    };
    const g = gauss(),
      u = rnd();
    c.cap =
      d === 0
        ? Math.round((26000 + c.rep * 1000 + g * 5000) / 500) * 500
        : d === 1
          ? Math.max(5500, Math.round((5500 + c.rep * 800 + g * 2000) / 500) * 500)
          : Math.max(3500, Math.round((4000 + c.rep * 600 + g * 1200) / 500) * 500);
    c.bal = Math.round(
      d === 0
        ? c.rep * c.rep * 15000 * (0.6 + u * 0.8)
        : d === 1
          ? c.rep * c.rep * 4000 * (0.5 + u)
          : 25000 + c.rep * c.rep * 3000 * (0.5 + u)
    );
    S.cl.push(c);
    genSquad(c);
    c.tb = c.bal > 0 ? roundFee(c.bal * 0.5) : 0;
    c.wb = r50(bill(c.id) * (1.03 + rnd() * 0.06));
    pickFm(c);
  }
}
export function genWorld(seed) {
  setUsed(new Set());
  clearKC();
  setS({
    v: 2,
    xv: 1,
    rs: seed | 0,
    yr: 1997,
    wk: 0,
    cl: [],
    pl: [],
    msg: [],
    mid: 0,
    nid: 0,
    hc: -1,
    mgr: '',
    fx: [],
    res: [],
    my: [],
    f: blankF(),
    lf: null,
    conf: 60,
    tgt: 20,
    tgtT: '',
    over: false,
    odw: -9,
    janY: 0,
    ng: null,
    ui: {
      v: 'inbox',
      prev: 'squad',
      pid: -1,
      tf: { pos: '', mx: 'b', ag: '', ty: 'all', q: '' },
      td: 1,
      open: 0
    }
  });
  for (let d = 0; d < CN.length; d++) genDiv(d);
  for (let i = 0; i < 70; i++) genFree();
  genFx();
  startCups();
  genBg();
  genEu();
  startEu(null);
  genMgrs();
  rusty();
}
