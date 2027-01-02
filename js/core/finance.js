// Club money beyond gates and TV: sponsorship deals, parachute payments, ground improvements and
// the summer forecast. Every club has a sponsor and gets parachute payments when relegated;
// ground improvements are yours alone.
import { CMX, DAY, END, LW, PZ, TV } from './data.js';
import { crowdEst, standings } from './match.js';
import { bonusBill, honCost } from './contract.js';
import { euEntry } from './europe.js';
import { frCash } from './friendly.js';
import { bill, comB, kr, me, msg, od, runC, scoutW, squad, staffW } from './model.js';
import { clamp, hsh, r50 } from './rng.js';
import { S } from './state.js';
import { money, ord, roundFee, seasonStart, wkDate } from './util.js';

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
    `${o.nm} will sponsor the club until 30 June ${me().sp.y + 1}: ${sponText(o)}. Promotion or relegation ends the deal early, and new offers follow in the summer.`,
    null,
    'c'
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
    `You hadn't chosen a sponsor, so the board signed the steady deal with ${o.nm}: ${sponText(o)} until 30 June ${me().sp.y + 1}.`,
    null,
    'c'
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
  startKit();
}
// Summer: deals that have run out, or whose club changed division, are replaced. qs maps club id
// to q from the season just finished. Returns true when you have new offers to look at.
export function summerSpon(qs) {
  let mine = false;
  for (const c of S.cl) {
    if (c.kd && S.yr <= c.kd.y && c.kd.d === c.d) continue;
    delete c.kd;
    const os = kitOffers(c, qs[c.id] ?? repQ(c));
    if (c.id === S.hc) {
      S.ko = os;
      mine = true;
    } else signKit(c, os[0]);
  }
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

// ---- Commercial income ----
// MER: of the commercial income a club's division and reputation bring in (comB), kit is now the
// share its kit deal pays instead, and sh the share that moves with the club (merchandise): its
// three best-known players against the division's usual (star a point of reputation), its place
// in the league (pos, from top to bottom, level halfway) and cup ties won this season (cup each,
// cupN at most); the factor mf stays within lo and hi. Every club, so no money appears from
// nowhere: the star and league terms average out across a division.
export const MER = { kit: 0.15, sh: 0.4, star: 0.08, pos: 0.5, cup: 0.03, cupN: 6, lo: 0.5, hi: 1.6 };
const top3 = cid => {
  const r = squad(cid)
    .map(kr)
    .sort((a, b) => b - a)
    .slice(0, 3);
  return r.length ? r.reduce((a, b) => a + b, 0) / r.length : 0;
};
const divTop = d => {
  const l = S.cl.filter(x => x.d === d).map(x => top3(x.id));
  return l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
};
export const cupWins = id => {
  let n = 0;
  const all = [S.cup && S.cup.l, S.cup && S.cup.c, S.eu, S.cw];
  for (const k of all)
    for (const rd of (k && k.rd) || []) for (const t of [].concat(rd)) if (t && t.w === id) n++;
  return n;
};
// The parts of the merchandise factor: [stars, league, cups], each a change from 1.
export function merchParts(c) {
  const pl = c.t[0] > 0,
    pos = pl ? standings(c.d).indexOf(c) : 9.5;
  return [
    MER.star * (top3(c.id) - divTop(c.d)),
    MER.pos * ((19 - pos) / 19 - 0.5),
    MER.cup * Math.min(cupWins(c.id), MER.cupN)
  ];
}
export const mf = c => clamp(1 + merchParts(c).reduce((a, b) => a + b, 0), MER.lo, MER.hi);
export const cmF = c => (c.id === S.hc && S.st && S.st.cm ? 1 + (CMX * S.st.cm.q) / 20 : 1);
const comX = c => comB(c) * (1 - MER.kit - MER.sh + MER.sh * mf(c));
export const comm = c => Math.round(comX(c) * cmF(c));
// What a commercial manager of quality q adds to your commercial income a week, as things stand.
export const cmGain = q => Math.round((comX(me()) * CMX * q) / 20);

// ---- Kit deals ----
// Every club has a kit supplier (c.kd {k, w, s, y, d, nm}; missing = none): a fixed fee, a
// smaller fee plus a share of shirt sales (s, scaled by the merchandise factor, so it pays more
// when the club is doing well) or a one-season deal a little above the fixed fee. Worth MER.kit of
// comB at a mid-table finish (q as for sponsors), more near the top. Like the sponsor: ends with a
// change of division, AI clubs sign the fixed fee, yours are offers (S.ko) signed by the board if
// you haven't chosen by the first league match.
export const KK = {
  f: { n: 'Fixed fee', y: 3 },
  r: { n: 'Shirt sales share', y: 2 },
  s: { n: 'One-season deal', y: 1 }
};
const KITN = [
  'Harrier Sportswear',
  'Corsa Sport',
  'Fenwick Kits',
  'Tallis Leisure',
  'Northstar Sports',
  'Vantage Athletic',
  'Kingsway Sportswear',
  'Peregrine',
  'Rowan Lake',
  'Triad Sports'
];
export const kitV = (c, q) => r50(comB(c) * MER.kit * (0.7 + 0.6 * q));
export function kitOffers(c, q) {
  const v = kitV(c, q),
    s0 = Math.floor(hsh(c.id * 613 + S.yr * 17) * KITN.length),
    nm = i => KITN[(s0 + i * 3) % KITN.length];
  return [
    { k: 'f', w: v, s: 0, n: 3, nm: nm(0) },
    { k: 'r', w: r50(v * 0.5), s: r50(v * 0.6), n: 2, nm: nm(1) },
    { k: 's', w: r50(v * 1.05), s: 0, n: 1, nm: nm(2) }
  ];
}
export function signKit(c, o) {
  c.kd = { k: o.k, w: o.w, s: o.s, y: S.yr + o.n - 1, d: c.d, nm: o.nm };
}
export const kitW = c => (c.kd ? c.kd.w + (c.kd.s ? Math.round(c.kd.s * mf(c)) : 0) : 0);
export function kitText(o) {
  return o.k === 'r'
    ? `${money(o.w)} a week, plus about ${money(o.s)} a week from shirt sales (more when the club is doing well, less when it isn't)`
    : `${money(o.w)} a week`;
}
export function chooseKit(i) {
  const o = S.ko && S.ko[i];
  if (!o) return false;
  signKit(me(), o);
  S.ko = null;
  msg(
    `${o.nm} kit deal signed`,
    `${o.nm} will make the club's kit until 30 June ${me().kd.y + 1}: ${kitText(o)}. Promotion or relegation ends the deal early, and new offers follow in the summer.`,
    null,
    'c'
  );
  return true;
}
export function autoKit() {
  if (!S.ko) return;
  const o = S.ko[0];
  signKit(me(), o);
  S.ko = null;
  msg(
    `${o.nm} kit deal signed`,
    `You hadn't chosen a kit supplier, so the board signed the fixed fee with ${o.nm}: ${kitText(o)} until 30 June ${me().kd.y + 1}.`,
    null,
    'c'
  );
}
// Every club's kit deal at the start (or for an older save, where yours is signed by the board
// for the rest of the season if the league has begun).
export function startKit() {
  for (const c of S.cl) {
    const os = kitOffers(c, repQ(c));
    if (c.id !== S.hc) signKit(c, os[0]);
    else if (S.wk < 4) S.ko = os;
    else signKit(c, { ...os[0], n: 1 });
  }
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
// The work belongs to the ground: c.gr what is built {bx, ct, st, up}, c.bld what is being built
// {k, cost, left, wl} (missing = none). Only your club starts work, but a club you leave keeps
// what you built and pays for what you started. Older saves kept them in S.gr and S.bld (migrate).
const gr = c => c.gr || { bx: 0, ct: 0, st: 0, up: 0 };
const boxW = c => [8000, 2500, 1000][c.d];
export const boxes = c => gr(c).bx * boxW(c); // a week
export const head = c => gr(c).ct * 1.5; // a spectator
export const upkeep = c => gr(c).up; // a week, for finished work
export const level = k => gr(me())[k];
export const bldOf = () => me().bld || null;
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
  if (c.bld)
    return c.bld.k === k
      ? `Being built now: ${c.bld.wl} week${c.bld.wl > 1 ? 's' : ''} to go.`
      : `Work on the ${PJ[c.bld.k].n.toLowerCase()} must finish first.`;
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
  c.bld = { k, cost, left: cost - dep, wl: wks };
  msg(
    `Building work starts: ${PJ[k].n.toLowerCase()}`,
    `The board have approved ${PJ[k].n.toLowerCase()} for ${money(cost)}. You paid ${money(dep)} today, and the rest comes out at about ${money(Math.round((cost - dep) / wks))} a week for ${wks} weeks, when the work is finished.`,
    null,
    'c'
  );
  return true;
}
function buildWeek(c) {
  const b = c.bld,
    pay = Math.round(b.left / b.wl);
  c.bal -= pay;
  if (c.id === S.hc) book('bld', pay);
  b.left -= pay;
  if (--b.wl > 0) return;
  const g = (c.gr = gr(c));
  g[b.k]++;
  g.up += Math.round((b.cost * 0.02) / 52);
  if (b.k === 'st') c.cap += SEATS;
  delete c.bld;
  if (c.id !== S.hc) return;
  msg(
    `Building work finished: ${PJ[b.k].n.toLowerCase()}`,
    b.k === 'st'
      ? `The new stand is open. The ground now holds ${c.cap.toLocaleString('en-GB')}.`
      : `The ${PJ[b.k].n.toLowerCase()} ${b.k === 'bx' ? 'are' : 'is'} open and earning: ${pjGainDone(b.k, c)}.`,
    null,
    'c'
  );
}
const pjGainDone = (k, c) =>
  k === 'bx' ? `${money(boxes(c))} a week in all` : `£${head(c).toFixed(2)} a spectator in all`;

// ---- The week's money ----
// Everything except gates and win bonuses (paid in the match). mw: a league match week.
export function weekly(c, mw) {
  const w = bill(c.id),
    cm = comm(c) + boxes(c),
    kt = kitW(c),
    sp = c.sp ? c.sp.w : 0,
    rn = runC(c) + upkeep(c),
    tv = mw ? TV[c.d] : 0,
    pa = mw ? para(c) : 0;
  c.bal += cm + kt + sp + tv + pa - w - rn;
  if (c.id !== S.hc) {
    if (c.bld) buildWeek(c); // work you started at a club you've left
    return;
  }
  book('com', cm);
  book('kit', kt);
  book('spon', sp);
  book('tv', tv);
  book('para', pa);
  const sw = staffW(),
    scw = scoutW();
  book('wages', w - sw - scw);
  book('stf', sw);
  book('sco', scw);
  book('run', rn);
  if (c.bld) buildWeek(c);
}
// Average weekly income over a year at a given crowd and price: what the board budget from. As
// with crowds, commercial income at normal merchandise sales (mf 1), so a poor spell doesn't
// force a club to shed wages, nor a good one let it take on more.
export function wkIncome(c, att, price) {
  return (
    Math.round(comB(c) * (1 - MER.kit) * cmF(c)) +
    boxes(c) +
    kitW(c) +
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
// prize money for where you are now, and your players' bonuses (contract.js) for each league
// match left as he would expect them, and the summer's promotion and trophy bonuses (honCost:
// expected until the season is over). Win bonuses and cup matches aren't counted.
export function fcast() {
  const c = me(),
    w = bill(c.id),
    bn = bonusBill(),
    per = estCrowd(c) * (c.tp + head(c)),
    pos = standings(c.d).findIndex(x => x.id === c.id) + 1,
    cm = comm(c) + kitW(c); // as things stand now
  let b = c.bal,
    bl = c.bld ? { ...c.bld } : null;
  const wk = (mw, home) => {
    b += cm + boxes(c) + (c.sp ? c.sp.w : 0) - w - runC(c) - upkeep(c);
    if (mw) b += TV[c.d] + para(c) + (home ? per : 0) - bn;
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
  b += euEntry(c.id); // a European place, once it is settled
  b += frCash(); // pre-season friendlies still to play
  b -= honCost(); // promotion and trophy bonuses, paid at the start of the summer (contract.js)
  for (let i = summerWks(S.yr); i > 0; i--) wk(false, false);
  return Math.round(b);
}
// Weeks until the board give up, at three points of confidence lost each week past the limit.
export const odWeeks = () => Math.max(1, Math.ceil(S.conf / 3));

// ---- Asking the board for money ----
// The board consider each budget once in pre-season (before the first league match) and once in
// January (S.ba: {t, w}, the window last asked in, as 'yr.s' or 'yr.j'; an older save's numbers
// count as never). They say yes only with confidence at ASK.conf or more and, in January, with
// the team at or above the board's target. Transfer money comes from cash in the bank beyond the
// transfer budget and a reserve of ASK.res weeks' wages, and only ASK.lo of it at confidence 50,
// rising to ASK.hi at 100 (at least ASK.min to be worth giving); not while more than half of what
// they gave last time (S.bt {n, add}: the budget it made) is unspent. Wages up by ASK.wb, never past
// ASK.cap of what the club can afford at ordinary crowds (AI clubs' limit too), and only once the
// bill is within ASK.near of the budget. A refusal costs ASK.cost confidence.
export const ASK = {
  conf: 50,
  lo: 0.1,
  hi: 0.25,
  res: 13,
  min: 5e4,
  wb: 0.1,
  cap: 0.95,
  near: 0.9,
  cost: 3
};
const ASKN = { t: 'transfer funds', w: 'a bigger wage budget' };
// The window open now ('yr.s' pre-season, 'yr.j' January), or null.
export const askWin = () =>
  S.wk < 4
    ? `${S.yr}.s`
    : S.wk <= LW && new Date(wkDate(S.yr, S.wk)).getUTCMonth() === 0
      ? `${S.yr}.j`
      : null;
// Why you can't ask for budget k now ('' when you can).
export function askWhen(k) {
  const w = askWin();
  if (!w)
    return S.wk < 4 + 20
      ? 'The board look at budgets in pre-season and in January. You can ask again in January.'
      : 'The board look at budgets in pre-season and in January. You can ask again next pre-season.';
  if (S.ba && S.ba[k] === w)
    return `You've asked once ${w.endsWith('s') ? 'this pre-season' : 'this January'}. The board look at budgets again ${w.endsWith('s') ? 'in January' : 'next pre-season'}.`;
  return '';
}
export const askShare = () => ASK.lo + ((ASK.hi - ASK.lo) * clamp(S.conf - ASK.conf, 0, 50)) / 50;
// What the board would do: {n} the new budget, or {why} their reason for saying no.
export function boardView(k) {
  const c = me();
  if (S.conf < ASK.conf)
    return {
      why: 'Results first: the board want to see the team doing better before they put in more money.'
    };
  if (askWin() && askWin().endsWith('j')) {
    const pos = standings(c.d).findIndex(x => x.id === c.id) + 1;
    if (pos > S.tgt)
      return {
        why: `You're ${ord(pos)}, below the target they set (${S.tgtT.charAt(0).toLowerCase() + S.tgtT.slice(1)}). Get there first.`
      };
  }
  if (k === 't') {
    if (S.bt && S.bt.n - c.tb < S.bt.add / 2)
      return {
        why: `Use what you have first: most of the ${money(S.bt.add)} they gave you last time is still in the transfer budget.`
      };
    const res = ASK.res * bill(c.id),
      add = roundFee((c.bal - c.tb - res) * askShare());
    return add >= ASK.min
      ? { n: c.tb + add, add }
      : {
          why: `There is no spare money: the board keep ${money(res)} in the bank (three months' wages), and the rest is already in your transfer budget${c.bal < 0 ? ', or the club is in debt' : ''}.`
        };
  }
  const ok = r50(afford(c, estCrowd(c), c.tp) * ASK.cap),
    bl = bill(c.id);
  if (bl < c.wb * ASK.near)
    return {
      why: `You already have room in the wage budget: the bill is ${money(bl)} of ${money(c.wb)} a week.`
    };
  const n = Math.min(r50(c.wb * (1 + ASK.wb)), ok);
  return n > c.wb
    ? { n, add: n - c.wb }
    : {
        why: `The club can't afford more: the board keep wages to ${money(ok)} a week, ${Math.round(ASK.cap * 100)}% of what ordinary crowds bring in, and the budget is already ${money(c.wb)}.`
      };
}
// Ask: changes the budget or confidence, records the ask and posts the answer. Returns the answer.
export function askBoard(k) {
  if (askWhen(k)) return null;
  const c = me(),
    v = boardView(k);
  (S.ba ??= {})[k] = askWin();
  if (v.n != null) {
    if (k === 't') {
      c.tb = v.n;
      S.bt = { n: v.n, add: v.add };
    } else c.wb = v.n;
  } else S.conf = clamp(S.conf - ASK.cost, 0, 100);
  msg(
    `The board on ${ASKN[k]}`,
    v.n != null
      ? k === 't'
        ? `The board have agreed to add ${money(v.add)} to the transfer budget, which is now ${money(v.n)}.`
        : `The board have agreed to raise the wage budget to ${money(v.n)} a week.`
      : `The board have said no. ${v.why}\nThey didn't enjoy being asked: confidence is down a little. ${askWhen(k)}`,
    null,
    'c'
  );
  return v;
}
