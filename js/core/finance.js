// Club money beyond gates and TV: sponsorship deals, parachute payments, ground improvements and
// the summer forecast. Every club has a sponsor and gets parachute payments when relegated;
// ground improvements are yours alone.
import { DAY, END, PZ, TV } from './data.js';
import { crowdEst, standings } from './match.js';
import { bill, comm, me, msg, od, runC, scoutW, staffW } from './model.js';
import { clamp, hsh } from './rng.js';
import { S } from './state.js';
import { money, roundFee, seasonStart, wkDate } from './util.js';

const r250 = v => Math.round(v / 250) * 250;
// Add to this season's accounts (older saves lack the newer keys).
export const book = (k, v) => {
  S.f[k] = (S.f[k] || 0) + v;
};

// ---- Sponsorship ----
// q runs from 1 (champions) to 0 (bottom). Promoted clubs count as near the bottom of their new
// division, relegated clubs as near the top of theirs.
export function sponV(c, q) {
  return r250(
    c.d === 0
      ? 6000 + 12000 * q + 250 * clamp(c.rep - 12, 0, 8)
      : c.d === 1
        ? 1500 + 3500 * q + 100 * clamp(c.rep - 6, 0, 8)
        : 600 + 1400 * q + 50 * clamp(c.rep - 2, 0, 6)
  );
}
export const SK = {
  f: { n: 'Steady deal', y: 3 },
  w: { n: 'Win bonus deal', y: 2 },
  t: { n: 'Target bonus deal', y: 1 }
};
const SPN = [
  'Halden Breweries',
  'Corrie Motors',
  'Brightwater Insurance',
  'Penmore Electrics',
  'Ashcombe Building Society',
  'Kestrel Computers',
  'Norland Foods',
  'Tidewell Travel',
  'Greyfield Paints',
  'Marlow Mobile',
  'Sutton Vale Dairies',
  'Orbit Video'
];
export function offers(c, q) {
  const v = sponV(c, q),
    s0 = Math.floor(hsh(c.id * 977 + S.yr * 31) * SPN.length),
    nm = i => SPN[(s0 + i * 5) % SPN.length]; // three different sponsors
  return [
    { k: 'f', w: v, b: 0, n: 3, nm: nm(0) },
    { k: 'w', w: r250(v * 0.6), b: r250(v * 1.5), n: 2, nm: nm(1) },
    { k: 't', w: r250(v * 0.7), b: roundFee(v * 30), n: 1, nm: nm(2) }
  ];
}
export function signSpon(c, o) {
  c.sp = { k: o.k, w: o.w, b: o.b, y: S.yr + o.n - 1, d: c.d, nm: o.nm };
}
// What a deal pays, in plain words.
export function sponText(o) {
  return o.k === 'f'
    ? `${money(o.w)} a week`
    : o.k === 'w'
      ? `${money(o.w)} a week, plus ${money(o.b)} for every league win`
      : `${money(o.w)} a week, plus ${money(o.b)} if you meet the board's target`;
}
export function chooseSpon(i) {
  const o = S.so && S.so[i];
  if (!o) return false;
  signSpon(me(), o);
  S.so = null;
  msg(
    `${o.nm} sponsorship signed`,
    `${o.nm} will sponsor the club until 30 June ${me().sp.y + 1}: ${sponText(o)}. Promotion or relegation ends the deal early, and new offers follow in the summer.`
  );
  return true;
}
// The season is about to start and you haven't chosen: the board take the steady deal.
export function autoSpon() {
  if (!S.so) return;
  const o = S.so[0];
  signSpon(me(), o);
  S.so = null;
  msg(
    `${o.nm} sponsorship signed`,
    `You hadn't chosen a sponsor, so the board signed the steady deal with ${o.nm}: ${sponText(o)} until 30 June ${me().sp.y + 1}.`
  );
}
const repQ = c => {
  const r = S.cl.filter(x => x.d === c.d).sort((a, b) => b.rep - a.rep || a.id - b.id);
  return (19 - r.indexOf(c)) / 19;
};
// A new career (or an older save): every AI club signs the win bonus deal, you get three offers.
export function startFin() {
  for (const c of S.cl) {
    if (c.id === S.hc) S.so = offers(c, repQ(c));
    else signSpon(c, offers(c, repQ(c))[1]);
  }
}
// Summer: deals that have run out, or whose club changed division, are replaced. qs maps club id
// to q from the season just finished. Returns true when you have new offers to look at.
export function summerSpon(qs) {
  let mine = false;
  for (const c of S.cl) {
    if (c.sp && S.yr <= c.sp.y && c.sp.d === c.d) continue;
    delete c.sp;
    const os = offers(c, qs[c.id] ?? repQ(c));
    if (c.id === S.hc) {
      S.so = os;
      mine = true;
    } else signSpon(c, os[1]);
  }
  return mine;
}

// ---- Parachute payments ----
// A relegated club gets half the Premier Division's TV money for each match in its first season
// down and a quarter in its second. pc is the seasons left (missing = none).
export const para = c => (c.d === 1 && c.pc ? (c.pc >= 2 ? TV[0] / 2 : TV[0] / 4) : 0);

// ---- Ground improvements (yours only) ----
export const PJ = {
  bx: { n: 'Executive boxes', max: 3, wks: 16 },
  ct: { n: 'Catering and club shop', max: 3, wks: 8 },
  st: { n: 'New stand', max: 3, wks: 26 }
};
export const SEATS = 2000;
const gr = () => S.gr || { bx: 0, ct: 0, st: 0, up: 0 };
const boxW = c => [8000, 2500, 1000][c.d];
export const boxes = c => (c.id === S.hc ? gr().bx * boxW(c) : 0); // a week
export const head = c => (c.id === S.hc ? gr().ct * 1.5 : 0); // a spectator
export const upkeep = c => (c.id === S.hc ? gr().up : 0); // a week, for finished work
export const level = k => gr()[k];
export const estCrowd = c => Math.round(clamp(crowdEst(c, null), 800, c.cap));
export function pjCost(k) {
  const c = me(),
    m = 1 + 0.25 * level(k);
  if (k === 'bx') return roundFee(120 * boxW(c) * m);
  if (k === 'ct') return roundFee(2.5 * estCrowd(c) * 19 * 1.5 * m);
  return roundFee(SEATS * 250 * m);
}
// What it would add, in plain words.
export function pjGain(k) {
  const c = me();
  if (k === 'bx') return `${money(boxW(c))} a week in hospitality income`;
  if (k === 'ct') return `£1.50 a spectator, about ${money(estCrowd(c) * 1.5)} a home game at today's crowds`;
  return `${SEATS.toLocaleString('en-GB')} more seats`;
}
// Why a project can't start now (empty when it can).
export function pjWhy(k) {
  const c = me(),
    cost = pjCost(k);
  if (S.bld)
    return S.bld.k === k
      ? `Being built now: ${S.bld.wl} week${S.bld.wl > 1 ? 's' : ''} to go.`
      : `Work on the ${PJ[S.bld.k].n.toLowerCase()} must finish first.`;
  if (level(k) >= PJ[k].max) return 'Already fully built.';
  if (fcast() - cost < -od(c))
    return `The board won't allow it: after the summer the balance would be ${money(fcast() - cost)}, past the overdraft limit of ${money(-od(c))}.`;
  return '';
}
// 20% now, the rest in equal weekly payments while it's built.
export function startPj(k) {
  if (pjWhy(k)) return false;
  const c = me(),
    cost = pjCost(k),
    dep = Math.round(cost * 0.2),
    wks = PJ[k].wks;
  c.bal -= dep;
  book('bld', dep);
  S.bld = { k, cost, left: cost - dep, wl: wks };
  msg(
    `Building work starts: ${PJ[k].n.toLowerCase()}`,
    `The board have approved ${PJ[k].n.toLowerCase()} for ${money(cost)}. You paid ${money(dep)} today, and the rest comes out at about ${money(Math.round((cost - dep) / wks))} a week for ${wks} weeks, when the work is finished.`
  );
  return true;
}
function buildWeek(c) {
  const b = S.bld,
    pay = Math.round(b.left / b.wl);
  c.bal -= pay;
  book('bld', pay);
  b.left -= pay;
  if (--b.wl > 0) return;
  const g = (S.gr = gr());
  g[b.k]++;
  g.up += Math.round((b.cost * 0.02) / 52);
  if (b.k === 'st') c.cap += SEATS;
  S.bld = null;
  msg(
    `Building work finished: ${PJ[b.k].n.toLowerCase()}`,
    b.k === 'st'
      ? `The new stand is open. The ground now holds ${c.cap.toLocaleString('en-GB')}.`
      : `The ${PJ[b.k].n.toLowerCase()} ${b.k === 'bx' ? 'are' : 'is'} open and earning: ${pjGainDone(b.k, c)}.`
  );
}
const pjGainDone = (k, c) =>
  k === 'bx' ? `${money(boxes(c))} a week in all` : `£${head(c).toFixed(2)} a spectator in all`;

// ---- The week's money ----
// Everything except gates and win bonuses (paid in the match). mw: a league match week.
export function weekly(c, mw) {
  const w = bill(c.id),
    cm = comm(c) + boxes(c),
    sp = c.sp ? c.sp.w : 0,
    rn = runC(c) + upkeep(c),
    tv = mw ? TV[c.d] : 0,
    pa = mw ? para(c) : 0;
  c.bal += cm + sp + tv + pa - w - rn;
  if (c.id !== S.hc) return;
  book('com', cm);
  book('spon', sp);
  book('tv', tv);
  book('para', pa);
  const sw = staffW(),
    scw = scoutW();
  book('wages', w - sw - scw);
  book('stf', sw);
  book('sco', scw);
  book('run', rn);
  if (S.bld) buildWeek(c);
}
// Average weekly income over a year at a given crowd and price: what the board budget from.
export function wkIncome(c, att, price) {
  return (
    comm(c) +
    boxes(c) +
    (c.sp ? c.sp.w : 0) +
    ((TV[c.d] + para(c)) * 38) / 52 +
    (att * (price + head(c)) * 19) / 52
  );
}
// The wage bill the club can carry week to week at that crowd and price.
export const afford = (c, att, price) => wkIncome(c, att, price) - runC(c) - upkeep(c);

// ---- Forecast ----
export const summerWks = y => Math.round((seasonStart(y + 1) - wkDate(y, END)) / (7 * DAY));
// Your bank balance once the summer is paid for, if nothing changes: same wages, ordinary crowds,
// prize money for where you are now. Win bonuses aren't counted.
export function fcast() {
  const c = me(),
    w = bill(c.id),
    per = estCrowd(c) * (c.tp + head(c)),
    pos = standings(c.d).findIndex(x => x.id === c.id) + 1;
  let b = c.bal,
    bl = S.bld ? { ...S.bld } : null;
  const wk = (mw, home) => {
    b += comm(c) + boxes(c) + (c.sp ? c.sp.w : 0) - w - runC(c) - upkeep(c);
    if (mw) b += TV[c.d] + para(c) + (home ? per : 0);
    if (bl && bl.wl > 0) {
      const p = Math.round(bl.left / bl.wl);
      b -= p;
      bl.left -= p;
      bl.wl--;
    }
  };
  for (let x = S.wk + 1; x <= END; x++) {
    const rd = x - 4,
      mw = rd >= 0 && rd < 38;
    wk(mw, mw && S.fx[c.d][rd].some(([h]) => h === c.id));
  }
  b += (21 - pos) * PZ[c.d];
  if (c.sp && c.sp.k === 't' && pos <= S.tgt) b += c.sp.b;
  for (let i = summerWks(S.yr); i > 0; i--) wk(false, false);
  return Math.round(b);
}
// Weeks until the board give up, at three points of confidence lost each week past the limit.
export const odWeeks = () => Math.max(1, Math.ceil(S.conf / 3));
