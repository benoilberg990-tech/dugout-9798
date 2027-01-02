import { feeRec } from './history.js';
import { bonusWk, budB, extraW, hasRc, insists, sellOn, setExtras, soFee } from './contract.js';
import { ABR, DAY, DM, REP, RISE, TS, WRATE } from './data.js';
import { tsOf } from './tactics.js';
import { afford, estCrowd } from './finance.js';
import {
  abroad,
  ask,
  askOf,
  bill,
  byId,
  club,
  demand,
  ev,
  fiEff,
  freeFrom,
  isBg,
  kr,
  locked,
  me,
  moEff,
  MOR,
  msg,
  myD,
  nm,
  od,
  rich,
  setC,
  shEff,
  squad,
  tier,
  toFree,
  value,
  wageFor,
  wasMine,
  willing,
  wkAbs,
  wkNews,
  yrsPref
} from './model.js';
import { clamp, gauss, hsh, pick, r50, ri, rnd } from './rng.js';
import { S } from './state.js';
import { MO, push } from './morale.js';
import { clearKC, key, xi } from './team.js';
import { age, fmtD, money, now, roundFee } from './util.js';

export const tbFree = () => Math.max(0, me().tb - (S.ng && S.ng.k === 'buy' ? S.ng.fee : 0));
export function topUp(wk) {
  const c = me(),
    cost = wk * WRATE;
  if (wk <= 0 || tbFree() < cost) return false;
  c.tb -= cost;
  c.wb += wk;
  return true;
}
export function topDown(wk) {
  const c = me();
  wk = Math.min(wk, Math.floor((c.wb - budB()) / 50) * 50);
  if (wk <= 0) return false;
  c.wb -= wk;
  c.tb += wk * WRATE;
  return true;
}
export function complete(p, to, fee, w, y) {
  const from = p.c,
    tc = club(to);
  if (from === S.hc && S.hc >= 0) wasMine(p);
  ev(p, { f: from >= 0 ? club(from).nm : '', to: tc.nm, fee });
  feeRec(p, from, to, fee);
  // A sell-on clause takes its share out of what the selling club receives (contract.js).
  const kept = from >= 0 ? sellOn(p, from, to, fee) : fee;
  // Foreign clubs have no money: the fee leaves England and goes nowhere.
  if (from >= 0 && !abroad(p)) {
    const fc = club(from);
    fc.bal += kept;
    fc.tb += Math.round(kept * (from === S.hc ? 0.75 : 0.5));
    if (from === S.hc) S.f.sale += kept;
  }
  // Bonuses and a release clause are for your contracts only; sign() sets yours afresh.
  delete p.ab;
  delete p.gb;
  delete p.pb;
  delete p.rcl;
  delete p.cc;
  tc.bal -= fee;
  tc.tb = Math.max(0, tc.tb - fee);
  if (to === S.hc) S.f.buy += fee;
  setC(p, to);
  p.w = w;
  p.ce = S.yr + y;
  p.ls = false;
  delete p.lw;
  p.js = S.yr;
  p.jd = now();
  if (to === S.hc && S.sl) S.sl = S.sl.filter(id => id !== p.id); // signed: off the shortlist
  delete p.pre;
  delete p.pw;
  delete p.px;
  delete p.lp;
  delete p.py;
  // A new club: he starts happy, with any old grievance forgotten.
  p.mo = MO.start;
  p.mx = 'new';
  delete p.mq;
  delete p.tq;
  clearKC();
}
// A starter as the club judges him for buying and selling: without his morale or tiredness: AI clubs buy on ability, not mood or fitness.
const base0 = s => (s.p ? s.eff - moEff(s.p) + fiEff(s.p) + shEff(s.p) : s.eff);
// Players AI clubs have signed from abroad this season (S.abr {yr, n}; missing = none).
export const abN = () => (S.abr && S.abr.yr === S.yr ? S.abr.n : 0);
// One AI club (c, or one picked at random) tries to sign someone better than its weakest starter.
// Only Premier clubs buy abroad, ABR.ai a season between them.
export function aiBuy(c0) {
  const cs = c0 ? [c0] : S.cl.filter(c => c.id !== S.hc && c.tb >= 40000 && c.bal > -od(c) * 0.5);
  if (!cs.length || (c0 && (c0.tb < 40000 || c0.bal <= -od(c0) * 0.5))) return null;
  const c = c0 || pick(cs),
    X = xi(c.id),
    wk = X.xi.slice().sort((x, y) => base0(x) - base0(y))[0],
    sq = squad(c.id),
    out = sq.length >= 22 ? sq.filter(x => x.p === wk.pos && !x.lo).sort((a, b) => a.r - b.r)[0] : null,
    room = c.wb * 1.05 - bill(c.id) + (out ? out.w : 0);
  // AI clubs judge a player by his true ability, but only notice him by reputation and chance,
  // and rank the ones they notice the same way: cheap, little-known players last longer.
  const need = base0(wk) + 1,
    abOk = c.d === 0 && abN() < ABR.ai,
    ts = TS[tsOf(c.id)],
    old = ts ? ts.to : 32;
  let best = null,
    bs = 0,
    bf = 0;
  for (let k = 0; k < 220; k++) {
    const p = pick(S.pl);
    if (
      p.iw ||
      p.lo ||
      locked(p) ||
      p.p !== wk.pos ||
      (abroad(p) && !abOk) ||
      p.c === c.id ||
      p.c === S.hc ||
      p.pre != null ||
      p.r < need ||
      age(p) > old
    )
      continue;
    if (rnd() >= clamp(REP.see + REP.seePer * (kr(p) - need), REP.seeMin, 1)) continue;
    const fee = ask(p);
    if (fee > c.tb || demand(p, c) > room) continue;
    if (p.c >= 0 && (squad(p.c).length <= ABR.keep || (tier(club(p.c)) < c.d && key(p)))) continue;
    if (!willing(p, c, X.str)) continue;
    const sc = kr(p) + gauss() * REP.noise + (ts ? tsAdd(ts, p, fee, c, need) : 0);
    if (!best || sc > bs) {
      best = p;
      bs = sc;
      bf = fee;
    }
  }
  if (!best) return null;
  const from = best.c,
    w = r50(demand(best, c) * (1 + rich(c))),
    y = yrsPref(best);
  if (abroad(best)) S.abr = { yr: S.yr, n: abN() + 1 };
  complete(best, c.id, bf, w, y);
  if (out && out !== best) listAt(out);
  const show = c.d === myD() || (from >= 0 && !isBg(club(from)) && club(from).d === myD()) || bf >= 1e6;
  return show
    ? from < 0
      ? `${nm(best)} joins ${c.nm} on a free transfer.`
      : `${nm(best)} moves from ${club(from).nm} to ${c.nm} for ${money(bf)}.`
    : '';
}
// What a manager's transfer style (TS) adds to a player's ranking.
export function tsAdd(t, p, fee, c, need) {
  const ag = age(p);
  if (t.y) return t.y * clamp(t.yo - ag, -4, 6);
  if (t.v) return t.v * 10 * (1 - fee / Math.max(1, value(p)));
  if (t.b) return t.b * (kr(p) - need);
  return ag >= t.sa && ag <= t.sb ? t.s : ag < t.sa - 3 ? -t.s : 0;
}
// How well a listed player suits a style, for the buyer's pick in aiSales: -1, 0 or 1.
const TSW = 4;
export function tsFit(t, p, fee, need) {
  if (!t) return 0;
  const ag = age(p);
  if (t.y) return ag <= 23 ? 1 : ag >= t.to ? -1 : 0;
  if (t.v) return fee <= value(p) * 0.85 ? 1 : fee >= value(p) * 0.95 ? -1 : 0;
  if (t.b) return kr(p) >= need + 1.5 ? 1 : kr(p) < need + 0.5 ? -1 : 0;
  return ag >= t.sa && ag <= t.sb ? 1 : ag < t.sa - 2 ? -1 : 0;
}
const FREECUT = 0.75;
export function aiFree(c) {
  const X = xi(c.id),
    wk = X.xi.slice().sort((x, y) => base0(x) - base0(y))[0];
  // Within the wage budget, unless the squad is too thin to wait (then the cheapest will do). A
  // free agent takes up to a quarter less to find a club.
  const room = c.wb * 1.05 - bill(c.id),
    ok = S.pl.filter(p => p.c < 0 && !p.iw && p.p === wk.pos && willing(p, c, X.str)),
    fits = ok.filter(p => demand(p, c) * FREECUT <= room),
    fa =
      fits.sort((a, b) => b.r - a.r)[0] ||
      (squad(c.id).length < 16 ? ok.sort((a, b) => demand(a, c) - demand(b, c))[0] : null);
  if (!fa) return '';
  const d = demand(fa, c);
  complete(fa, c.id, 0, r50(Math.max(d * FREECUT, Math.min(d, room))), yrsPref(fa));
  return c.d === myD() ? `${nm(fa)} joins ${c.nm} on a free transfer.` : '';
}
// ---- AI clubs: surplus players, selling the listed, and wages ----
// keep: squad size an AI club lists down to; bench and young: kept beyond the eleven; sale: chance
// a week a listed player finds a buyer; wait: weeks unsold before a club over its wage budget
// releases him; gap: weeks between such releases; max: squad size a buyer must be under.
export const SELL = { keep: 22, bench: 7, young: 2, sale: 0.15, wait: 6, gap: 8, max: 28, over: 1.05 };
export function listAt(p) {
  if (!p.ls) {
    p.lw = wkAbs();
    push(p, -MO.list, 'list');
  }
  p.ls = true;
}
// Can't pay its way: wage bill above what the club earns at ordinary crowds.
export const overW = c => bill(c.id) > afford(c, estCrowd(c), c.tp);
const own = (c, sq) => sq.filter(p => !p.lo && p.c === c.id);
// Paid more than his ability is worth here: lowest first.
const vfm = (p, c) => (wageFor(kr(p)) * DM[c.d]) / Math.max(50, p.w);
// List the players beyond the best eleven, a bench and a couple of youngsters, down to 22.
export function aiSurplus(c) {
  const sq = own(c, squad(c.id));
  let n = sq.length - SELL.keep;
  if (n <= 0) return 0;
  const inXI = new Set(xi(c.id).xi.map(s => s.p && s.p.id)),
    rest = sq.filter(p => !inXI.has(p.id)).sort((a, b) => b.r - a.r),
    yg = new Set(
      rest
        .slice(SELL.bench)
        .filter(p => age(p) <= 21)
        .slice(0, SELL.young)
        .map(p => p.id)
    ),
    go = rest
      .slice(SELL.bench)
      .filter(p => !yg.has(p.id) && p.pre == null)
      .sort((a, b) => vfm(a, c) - vfm(b, c));
  let k = 0;
  for (const p of go) {
    if (n-- <= 0) break;
    if (!p.ls) k++;
    listAt(p);
  }
  return k;
}
// A club over its wage bill lists its biggest earners outside the eleven. Well over it (5%), it
// releases one unsold for six weeks with a pay-off (at most one every eight weeks).
function aiWages(c) {
  if (!overW(c)) return;
  const sq = own(c, squad(c.id)),
    inXI = new Set(xi(c.id).xi.map(s => s.p && s.p.id)),
    out = sq.filter(p => !inXI.has(p.id) && p.pre == null).sort((a, b) => b.w - a.w);
  for (const p of out.slice(0, 2)) listAt(p);
  if (sq.length <= 20 || wkAbs() - (c.rl ?? -99) < SELL.gap) return;
  if (bill(c.id) <= afford(c, estCrowd(c), c.tp) * SELL.over) return; // only well over budget
  const p = out.find(x => x.ls && wkAbs() - (x.lw ?? wkAbs()) >= SELL.wait);
  if (!p) return;
  const wl = Math.max(0, (Date.UTC(p.ce, 5, 30) - now()) / (7 * DAY));
  c.bal -= Math.round((p.w * wl * 0.5) / 100) * 100;
  c.rl = wkAbs();
  toFree(p, 'rel');
}
// Each week some listed AI players are sold to a club he'd get into the team at.
function aiSales() {
  const deals = [],
    weak = new Map(), // the weakest starter at each position, per club, worked out once a week
    weakAt = (c, pos) => {
      if (!weak.has(c.id)) {
        const m = {};
        for (const s of xi(c.id).xi) m[s.pos] = Math.min(m[s.pos] ?? 99, base0(s));
        weak.set(c.id, m);
      }
      return weak.get(c.id)[pos] ?? 99;
    },
    // Squad sizes and wage bills, worked out once and updated after each deal (they are read for
    // every club for every listed player).
    sz = new Map(),
    bl = new Map(),
    keep = id => {
      sz.set(id, squad(id).length);
      bl.set(id, bill(id));
    };
  for (const c of S.cl) keep(c.id);
  for (const p of S.pl) {
    if (!p.ls || p.c < 0 || p.c === S.hc || p.lo || p.iw || p.pre != null || locked(p)) continue;
    if (p.lw == null) p.lw = wkAbs(); // listed before this rule: start counting now
    if (rnd() >= SELL.sale) continue;
    const fee = ask(p),
      from = p.c,
      cs = S.cl.filter(
        c =>
          c.id !== from &&
          c.id !== S.hc &&
          c.tb >= fee &&
          c.bal > 0 &&
          sz.get(c.id) < SELL.max &&
          c.wb * 1.05 - bl.get(c.id) >= demand(p, c) &&
          p.r >= weakAt(c, p.p) &&
          willing(p, c)
      );
    if (!cs.length) continue;
    // A listed player goes to one of the clubs that want him, likelier one whose manager's transfer
    // style suits him (TS.w a step of tsFit; one rnd draw, as a plain pick).
    const wt = cs.map(c => TSW ** tsFit(TS[tsOf(c.id)], p, fee, weakAt(c, p.p))),
      tot = wt.reduce((a, b) => a + b, 0);
    let x = rnd() * tot,
      j = 0;
    while (j < cs.length - 1 && (x -= wt[j]) > 0) j++;
    const c = cs[j];
    complete(p, c.id, fee, r50(demand(p, c) * (1 + rich(c))), yrsPref(p));
    weak.delete(c.id);
    keep(c.id);
    if (club(from)) keep(from);
    if (c.d === myD() || club(from).d === myD() || fee >= 1e6)
      deals.push(`${nm(p)} moves from ${club(from).nm} to ${c.nm} for ${money(fee)}.`);
  }
  return deals;
}
export const PBUY = { n: 3 }; // extra pre-season tries a week for a promoted AI club
export function aiWeek(mw) {
  const jan = new Date(now()).getUTCMonth() === 0,
    deals = [];
  // January: clubs look again at who they don't need.
  if (jan && S.sj !== S.yr) {
    S.sj = S.yr;
    for (const c of S.cl) if (c.id !== S.hc) aiSurplus(c);
  }
  let n = mw ? ri(0, 2) + (jan ? 3 : 0) : ri(6, 10);
  for (let i = 0; i < n; i++) {
    const d = aiBuy();
    if (d) deals.push(d);
  }
  // Pre-season: newly promoted AI clubs get first pick, with PBUY.n extra tries each week.
  if (S.wk < 4)
    for (const c of S.cl)
      if (c.id !== S.hc && c.pu === S.yr)
        for (let i = 0; i < PBUY.n; i++) {
          const d = aiBuy(c);
          if (d) deals.push(d);
        }
  for (const c of S.cl) {
    if (c.id === S.hc) continue;
    const sq = squad(c.id);
    if (sq.length < 20) {
      const d = aiFree(c);
      if (d) deals.push(d);
    }
    if (sq.length > 30) {
      toFree(sq.filter(p => !p.lo).sort((a, b) => a.r - b.r)[0], 'rel');
    }
    if (c.bal < -od(c)) {
      c.tb = 0;
      const ls = sq.filter(p => p.ls && p.c === c.id && !p.lo).sort((a, b) => b.w - a.w)[0];
      if (ls && sq.length > 20) toFree(ls, 'rel');
    }
    aiWages(c);
  }
  deals.push(...aiSales());
  if (deals.length) wkNews('Transfers', deals.slice(0, 8).join('\n'), 'Transfer news', 'n');
}
// Your player listed below his value (lp < v): bids come more often, up to 1 + CHEAP.more times as
// often at half his value, and a second club may bid the same week (CHEAP.rival at half value).
export const CHEAP = { more: 1, rival: 0.5 };
export const cheapBy = (lp, v) => clamp(2 * (1 - lp / v), 0, 1); // 0 at his value, 1 at half
// Bids for your players you haven't listed (UNL): any English AI club no more than UNL.below
// divisions below you that would start him (his reputation within half a point of its weakest
// starter in his position) and has UNL.tb of his value to spend may bid. A player's weekly chance
// is UNL.p times the share of UNL.cap such clubs that want him, UNL.bench times that if he isn't
// in your eleven. So your squad hears one every 8-10 weeks or so, spread across it.
export const UNL = { p: 0.005, cap: 4, bench: 1.5, below: 1, tb: 0.7 };
export function bidsForMe() {
  const X = xi(S.hc),
    mine = new Set(X.xi.map(x => x.p && x.p.id)),
    cl = S.cl.filter(c => c.id !== S.hc && c.bal > 0),
    near = cl.filter(c => c.d <= me().d + UNL.below),
    wk = new Map(),
    // A club's weakest starter in each position, worked out once a week at most.
    weak = (c, pos) => {
      if (!wk.has(c.id)) {
        const m = {};
        for (const x of xi(c.id).xi) if (x.p) m[x.pos] = Math.min(m[x.pos] ?? 99, x.eff);
        wk.set(c.id, m);
      }
      return wk.get(c.id)[pos] ?? 0;
    };
  for (const p of squad(S.hc)) {
    if (
      p.iw ||
      p.lo ||
      locked(p) ||
      p.pre != null ||
      S.msg.some(m => m.act && m.act.k === 'bid' && m.act.pid === p.id && !m.act.done)
    )
      continue;
    const v = value(p),
      lp = p.ls ? (p.lp ?? v) : 0, // your asking price (older saves listed without one: his value)
      cb = p.ls ? cheapBy(lp, v) : 0;
    if (!p.ls) {
      const want = near.filter(c => c.tb >= v * UNL.tb && kr(p) >= weak(c, p.p) - 0.5);
      if (!want.length) continue;
      const pr = ((UNL.p * Math.min(want.length, UNL.cap)) / UNL.cap) * (mine.has(p.id) ? 1 : UNL.bench);
      if (rnd() >= pr) continue;
      bidMsg(p, pick(want), v, 0);
      continue;
    }
    // Listed: a bid about one week in three at his value, rarer above it, none at twice; more
    // often below it.
    const pr = 0.3 * clamp(2 - lp / v, 0, 1) * (1 + CHEAP.more * cb);
    if (!pr || rnd() >= pr) continue;
    const cs = cl.filter(c => c.tb >= lp);
    if (!cs.length) continue;
    const c = pick(cs),
      m1 = bidMsg(p, c, v, lp);
    if (!m1 || !cb || rnd() >= CHEAP.rival * cb) continue;
    // A rival bid: another club wants him at that price too.
    const cs2 = cs.filter(x => x.id !== c.id);
    if (!cs2.length) continue;
    const c2 = pick(cs2),
      m2 = bidMsg(p, c2, v, lp, c);
    if (m2) m1.b += `\n\n${c2.nm} have bid for him as well, so you can choose between the offers.`;
  }
}
// One club's bid for your player (r: the club that bid first this week). Listed: 80-100% of your
// price, and they will go to your price if you counter with it.
function bidMsg(p, c, v, lp, r) {
  const fee = roundFee(Math.min(c.tb, p.ls ? lp * (0.8 + rnd() * 0.2) : v * (0.85 + rnd() * 0.35))),
    mx = p.ls
      ? Math.max(fee, lp) // they can afford your price, so a counter at it is accepted
      : roundFee(Math.min(c.tb, fee * (1.05 + rnd() * 0.25)));
  if (fee < 5000) return null;
  msg(
    `${c.nm} bid ${money(fee)} for ${nm(p)}`,
    `${c.nm} have offered ${money(fee)} for ${nm(p)}. He is valued at about ${money(v)}${p.ls ? ` and your asking price is ${money(lp)}` : ''}.${r ? ` ${r.nm} have bid for him too.` : ''}\nYou need to reply before you can continue.`,
    { k: 'bid', pid: p.id, cid: c.id, fee, mx, exp: S.wk + 2 },
    't'
  );
  return S.msg[0];
}
// Why you can't sign him at all right now, before any fee or wage (null when you can try).
// k: 'bid' for a player at another club, 'free' for a free agent, 'pre' for a pre-contract.
export function noDeal(p, k = p.c < 0 ? 'free' : 'bid') {
  if (p.lo)
    return p.lo.f === S.hc
      ? `${nm(p)} is your player, on loan at ${club(p.c).nm}.`
      : `${nm(p)} is on loan${p.c === S.hc ? '' : ` at ${club(p.c).nm}`} from ${club(p.lo.f).nm}. Nobody can buy him until he goes back.`;
  if (p.pre != null) return `${nm(p)} has already agreed to join ${club(p.pre).nm} in the summer.`;
  if (k !== 'free' && locked(p))
    return `${nm(p)} only joined ${club(p.c).nm} on ${fmtD(p.jd)}. He can't move again until ${fmtD(freeFrom(p))}.`;
  if (p.nx === S.yr) return `${nm(p)} won't talk to us again this season.`;
  if (!willing(p, me()))
    return k === 'bid'
      ? `${nm(p)} has no interest in joining a club of our standing, so ${club(p.c).nm} won't discuss a fee.`
      : `${nm(p)} has no interest in joining a club of our standing.`;
  if (k === 'bid' && squad(p.c).length <= (abroad(p) ? ABR.keep : 16))
    return `${club(p.c).nm} can't afford to lose any more players.`;
  return null;
}
export function offerResp(p, fee) {
  const sl = club(p.c),
    why = noDeal(p, 'bid');
  if (why) return { k: 'no', t: why };
  if (fee > me().tb) return { k: 'no', t: `That's more than your transfer budget of ${money(me().tb)}.` };
  const need = askOf(p);
  if (fee >= roundFee(need * (0.9 + hsh(p.id * 17 + S.wk * 3) * 0.1))) return { k: 'yes' };
  if (fee >= need * 0.75)
    return { k: 'ctr', v: need, t: `${sl.nm} reject the bid but would accept ${money(need)}.` };
  return {
    k: 'no',
    t: `${fee < need * 0.5 ? `${sl.nm} laugh off the bid.` : `${sl.nm} reject the bid.`} Their asking price is ${money(need)}.`
  };
}
export function pending() {
  return S.msg.filter(m => {
    if (!(m.act && m.act.k === 'bid' && !m.act.done)) return false;
    const p = byId(m.act.pid);
    if (!p || p.c !== S.hc) {
      m.act.done = 'He is no longer your player.';
      return false;
    }
    return true;
  });
}
// pc: a sell-on share you ask for (CT.so); the club takes some of it off its bid (soFee).
export function bidAccept(m, fee, pc) {
  const a = m.act,
    p = byId(a.pid),
    c = club(a.cid);
  if (!p || p.c !== S.hc) {
    a.done = 'He is no longer your player.';
    return;
  }
  if (c.tb < fee) {
    a.done = `${c.nm} can no longer afford the deal.`;
    return;
  }
  if (pc) fee = soFee(fee, pc);
  complete(p, c.id, fee, demand(p, c), yrsPref(p));
  if (pc) p.so = { c: S.hc, pc };
  a.done = `Deal done: ${nm(p)} has joined ${c.nm} for ${money(fee)}${pc ? ` with a ${Math.round(pc * 100)}% sell-on clause` : ''}.`;
  m.rd = true;
  // Any rival bid for him lapses: he's gone.
  for (const o of S.msg)
    if (o !== m && o.act && o.act.k === 'bid' && o.act.pid === p.id && !o.act.done) {
      o.act.done = `${nm(p)} joined ${c.nm} instead.`;
      o.rd = true;
    }
}
// Two clubs bidding for the same player (rival bids, CHEAP): the other open bids for him.
export const rivals = m =>
  S.msg.filter(
    o => o !== m && o.act && o.act.k === 'bid' && o.act.pid === m.act.pid && !o.act.done && !m.act.done
  );
// Ask every club bidding for him for its best offer (BEST). Each raises once, to between your
// asking price (his value if he isn't listed) and BEST.top more, within its transfer budget, or,
// with chance BEST.firm, stands by its bid. The best offer stands as final (a counter above it ends
// the talks); ties go to the first bidder, and the others walk away. rnd only on the ask.
export const BEST = { top: 0.2, firm: 0.2 };
// Down to £5k (£25k from £1m), finer than roundFee, so close offers rarely tie and none passes the top.
const bestRound = x => {
  const u = x < 1e6 ? 5e3 : 25e3;
  return Math.floor(x / u) * u;
};
export function bestOffers(m) {
  const all = [m, ...rivals(m)].sort((x, y) => x.id - y.id),
    p = byId(m.act.pid);
  if (all.length < 2 || !p || p.c !== S.hc) return null;
  const lp = p.ls ? (p.lp ?? value(p)) : value(p);
  for (const o of all) {
    const a = o.act,
      c = club(a.cid),
      up = rnd() < BEST.firm ? a.fee : bestRound(Math.min(c.tb, lp * (1 + BEST.top * rnd())));
    a.of = a.fee; // what they offered before
    a.fee = Math.max(a.fee, up);
    a.mx = a.fee;
    a.bo = 1;
  }
  const win = all.reduce((b, o) => (o.act.fee > b.act.fee ? o : b)),
    wc = club(win.act.cid);
  for (const o of all) {
    const a = o.act,
      c = club(a.cid);
    if (o === win) {
      o.t = `${c.nm}: best offer ${money(a.fee)} for ${nm(p)}`;
      o.b += `

Asked for their best offer, ${c.nm} ${a.fee > a.of ? `raised their bid to ${money(a.fee)}` : `stood by their bid of ${money(a.fee)}`}. It is the best one, and they say it is final.`;
    } else {
      a.done =
        a.fee < win.act.fee
          ? `${wc.nm} offered more (${money(win.act.fee)} against ${money(a.fee)}), so ${c.nm} have dropped out.`
          : `Both offered ${money(a.fee)} and ${wc.nm} bid first, so ${c.nm} have dropped out.`;
      o.rd = true;
    }
  }
  return win;
}
// A bid you turn down (rejected, lapsed, or they walk away after your counter).
// A bigger club (a higher division, or RISE.rep more reputation) he would join: he's unsettled.
export function unsettle(m) {
  const p = byId(m.act.pid),
    c = club(m.act.cid),
    my = S.hc >= 0 ? me() : null;
  if (!p || !c || !my || p.c !== S.hc) return;
  if ((tier(c) < my.d || c.rep >= my.rep + RISE.rep) && willing(p, c)) push(p, -RISE.bid, 'bid');
}
export function bidReject(m, why = 'You rejected the bid.') {
  m.act.done = why;
  unsettle(m);
}

export function bidCounter(m, v) {
  const a = m.act;
  if (v <= a.mx) bidAccept(m, v);
  else if (v <= a.mx * 1.15 && a.fee < a.mx) {
    a.fee = a.mx;
    m.t = `${club(a.cid).nm} raise their bid to ${money(a.mx)}`;
    m.b += `\n\nThey have improved their offer to ${money(a.mx)}. They say it is their final offer.`;
  } else
    bidReject(
      m,
      a.bo
        ? `${club(a.cid).nm} said that was their final offer, and have walked away.`
        : `${club(a.cid).nm} have walked away after your counter-offer.`
    );
}
// Transfer listing one of your players at an asking price, never below half his value.
export const minPrice = p => roundFee(value(p) / 2);
export function listFor(p, price) {
  if (!p.ls) push(p, -MO.list, 'list');
  p.ls = true;
  p.lp = Math.max(minPrice(p), roundFee(price));
  clearKC();
}
export function unlist(p) {
  if (p.ls) push(p, MO.unlist, 'unlist');
  p.ls = false;
  delete p.lw;
  delete p.lp;
  clearKC();
}
export function release(p) {
  const wl = Math.max(0, (Date.UTC(p.ce, 5, 30) - now()) / (7 * DAY)),
    pay = Math.round((p.w * wl * 0.5) / 100) * 100;
  me().bal -= pay;
  S.f.pay += pay;
  msg(`${nm(p)} released`, `${nm(p)} has left by mutual consent. The pay-off cost ${money(pay)}.`, null, 't');
  toFree(p, 'rel');
}
// x: the contract extras offered {sf signing-on fee, ab, gb bonuses, rc release clause multiple}.
// Your player too unhappy to talk about a new contract (MOR.vlow, MOT); null when he will.
export const noRenew = p =>
  p.mo != null && p.mo < MOR.vlow
    ? `${nm(p)} is too unhappy to talk about a new contract. Lift his morale first.`
    : null;
export function negotiate(w, y, x) {
  // A pre-contract takes no signing-on fee: it would be paid a season before he arrives.
  if (x && S.ng && S.ng.k === 'pre' && x.sf) x = { ...x, sf: 0 };
  const g = S.ng,
    p = byId(g.pid),
    c = me(),
    ren = g.k === 'renew';
  if (!ren && !willing(p, c)) {
    S.ng = null;
    p.nx = S.yr;
    return { k: 'nodeal', p, c };
  }
  // The wage bill with his expected bonuses (contract.js); a renewal replaces his old ones.
  const nb =
    budB() - (ren ? p.w + bonusWk(p) : 0) + w + (x ? bonusWk(p, x.ab || 0, x.gb || 0, x.pb || 0) : 0);
  if (nb > c.wb) {
    const need = Math.ceil((nb - c.wb) / 250) * 250,
      cost = need * WRATE;
    return { k: 'board', nb, wb: c.wb, need, cost, spare: tbFree() };
  }
  if (x && x.sf > tbFree()) return { k: 'tb', spare: tbFree() };
  // A player well above your level won't join without a way out (contract.js insists); it costs
  // no try.
  if (!ren && insists(p) && !hasRc(x)) return { k: 'insist', p, d: c.d };
  const pref = yrsPref(p),
    far = Math.abs(y - pref) > 1,
    dm = r50(demand(p, c) * (far ? 1.1 : 1)),
    fl = r50(dm * (0.88 + hsh(p.id * 31 + S.yr * 7) * 0.09)),
    // The extras count as wage to him (contract.js), so he takes less a week with them.
    ex = extraW(p, x, y, dm),
    v = w + ex;
  if (v >= fl) {
    sign(w, y, x);
    return { k: 'signed', p };
  }
  const close = v >= fl * 0.93;
  g.tries += close ? 1 : 2;
  if (g.tries >= 3) {
    S.ng = null;
    p.nx = S.yr;
    if (ren) push(p, -MO.talks, 'talks');
    return { k: 'walk', p, ren };
  }
  return {
    k: 'counter',
    close,
    ask: r50(Math.max(fl, (v + dm) / 2) - ex),
    dm: r50(dm - ex),
    far,
    pref,
    ex: ex > 0
  };
}
export function sign(w, y, x) {
  const g = S.ng,
    p = byId(g.pid);
  S.ng = null;
  if (g.k === 'renew') {
    push(p, MO.ctr, 'ctr');
    p.w = w;
    p.ce = S.yr + 1 + y;
    setExtras(p, x);
    msg(
      `${nm(p)} signs a new contract`,
      `${nm(p)} has agreed a new deal worth ${money(w)} a week until 30 June ${p.ce}.`,
      { k: 'pl', pid: p.id },
      't'
    );
  } else if (g.k === 'pre') {
    p.pre = S.hc;
    p.pw = w;
    p.py = y;
    // His extras start when he arrives (rollover); no signing-on fee on a pre-contract.
    if (x && (x.ab || x.gb || x.pb || x.rc || x.cc)) p.px = { ...x, sf: 0 };
    else delete p.px;
    msg(
      `${nm(p)} agrees a pre-contract`,
      `${nm(p)} will join on a free transfer on 1 July when his contract with ${club(p.c).nm} ends. Agreed wage: ${money(w)} a week for ${y} year${y > 1 ? 's' : ''}.`,
      { k: 'pl', pid: p.id },
      't'
    );
  } else {
    const from = p.c,
      fee = g.fee || 0;
    complete(p, S.hc, fee, w, y);
    setExtras(p, x);
    msg(
      `${nm(p)} signs`,
      from >= 0
        ? `${nm(p)} has joined from ${club(from).nm} for ${money(fee)} on ${money(w)} a week until 30 June ${p.ce}.`
        : `${nm(p)} has joined on a free transfer on ${money(w)} a week until 30 June ${p.ce}.`,
      { k: 'pl', pid: p.id },
      't'
    );
  }
}
