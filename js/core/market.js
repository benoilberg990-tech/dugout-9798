import { DAY, WRATE } from './data.js';
import {
  ask,
  askOf,
  bill,
  byId,
  club,
  demand,
  ev,
  freeFrom,
  locked,
  me,
  msg,
  nm,
  od,
  squad,
  toFree,
  value,
  willing,
  yrsPref,
  kr
} from './model.js';
import { clamp, hsh, pick, r50, ri, rnd } from './rng.js';
import { S } from './state.js';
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
  wk = Math.min(wk, Math.floor((c.wb - bill(S.hc)) / 50) * 50);
  if (wk <= 0) return false;
  c.wb -= wk;
  c.tb += wk * WRATE;
  return true;
}
export function complete(p, to, fee, w, y) {
  const from = p.c,
    tc = club(to);
  ev(p, { f: from >= 0 ? club(from).nm : '', to: tc.nm, fee });
  if (from >= 0) {
    const fc = club(from);
    fc.bal += fee;
    fc.tb += Math.round(fee * (from === S.hc ? 0.75 : 0.5));
    if (from === S.hc) S.f.sale += fee;
  }
  tc.bal -= fee;
  tc.tb = Math.max(0, tc.tb - fee);
  if (to === S.hc) S.f.buy += fee;
  p.c = to;
  p.w = w;
  p.ce = S.yr + y;
  p.ls = false;
  p.js = S.yr;
  p.jd = now();
  if (to === S.hc && S.sl) S.sl = S.sl.filter(id => id !== p.id); // signed: off the shortlist
  delete p.pre;
  delete p.pw;
  delete p.lp;
  delete p.py;
  clearKC();
}
export function aiBuy() {
  const cs = S.cl.filter(c => c.id !== S.hc && c.tb >= 40000 && c.bal > -od(c) * 0.5);
  if (!cs.length) return null;
  const c = pick(cs),
    X = xi(c.id),
    wk = X.xi.slice().sort((x, y) => x.eff - y.eff)[0],
    sq = squad(c.id),
    out = sq.length >= 22 ? sq.filter(x => x.p === wk.pos && !x.lo).sort((a, b) => a.r - b.r)[0] : null,
    room = c.wb * 1.05 - bill(c.id) + (out ? out.w : 0);
  let best = null,
    bf = 0;
  for (let k = 0; k < 220; k++) {
    const p = pick(S.pl);
    if (
      p.iw ||
      p.lo ||
      locked(p) ||
      p.p !== wk.pos ||
      p.c === c.id ||
      p.c === S.hc ||
      p.pre != null ||
      kr(p) < wk.eff + 1 ||
      age(p) > 32
    )
      continue;
    const fee = ask(p);
    if (fee > c.tb || demand(p, c) > room) continue;
    if (p.c >= 0 && (squad(p.c).length <= 18 || (club(p.c).d < c.d && key(p)))) continue;
    if (!willing(p, c, X.str)) continue;
    if (!best || kr(p) > kr(best)) {
      best = p;
      bf = fee;
    }
  }
  if (!best) return null;
  const from = best.c,
    w = demand(best, c),
    y = yrsPref(best);
  complete(best, c.id, bf, w, y);
  if (out && out !== best) out.ls = true;
  const show = c.d === me().d || (from >= 0 && club(from).d === me().d) || bf >= 1e6;
  return show
    ? from < 0
      ? `${nm(best)} joins ${c.nm} on a free transfer.`
      : `${nm(best)} moves from ${club(from).nm} to ${c.nm} for ${money(bf)}.`
    : '';
}
export function aiFree(c) {
  const X = xi(c.id),
    wk = X.xi.slice().sort((x, y) => x.eff - y.eff)[0];
  const fa = S.pl
    .filter(p => p.c < 0 && !p.iw && p.p === wk.pos && willing(p, c, X.str))
    .sort((a, b) => b.r - a.r)[0];
  if (!fa) return '';
  complete(fa, c.id, 0, demand(fa, c), yrsPref(fa));
  return c.d === me().d ? `${nm(fa)} joins ${c.nm} on a free transfer.` : '';
}
export function aiWeek(mw) {
  const jan = new Date(now()).getUTCMonth() === 0,
    deals = [];
  let n = mw ? ri(0, 2) + (jan ? 3 : 0) : ri(6, 10);
  for (let i = 0; i < n; i++) {
    const d = aiBuy();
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
      const ls = sq.filter(p => p.ls && p.c === c.id).sort((a, b) => b.w - a.w)[0];
      if (ls && sq.length > 20) toFree(ls, 'rel');
    }
  }
  if (deals.length) msg('Transfer news', deals.slice(0, 8).join('\n'));
}
export function bidsForMe() {
  const s = xi(S.hc).str;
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
      // Listed: a bid about one week in three at or below his value, rarer above it, none at twice.
      pr = p.ls ? 0.3 * clamp(2 - lp / v, 0, 1) : kr(p) >= s + 1 ? 0.04 : kr(p) >= s ? 0.015 : 0;
    if (!pr || rnd() >= pr) continue;
    const cs = S.cl.filter(c => c.id !== S.hc && c.tb >= (p.ls ? lp : v * 0.7) && c.bal > 0);
    if (!cs.length) continue;
    const c = pick(cs),
      X = xi(c.id),
      weak = Math.min(...X.xi.filter(x => x.pos === p.p).map(x => x.eff));
    if (!p.ls && kr(p) < weak - 0.5) continue;
    // Listed: they bid 80-100% of your price and will go to your price if you counter with it.
    const fee = roundFee(Math.min(c.tb, p.ls ? lp * (0.8 + rnd() * 0.2) : v * (0.85 + rnd() * 0.35))),
      mx = p.ls
        ? Math.max(fee, lp) // they can afford your price, so a counter at it is accepted
        : roundFee(Math.min(c.tb, fee * (1.05 + rnd() * 0.25)));
    if (fee < 5000) continue;
    msg(
      `${c.nm} bid ${money(fee)} for ${nm(p)}`,
      `${c.nm} have offered ${money(fee)} for ${nm(p)}. He is valued at about ${money(v)}${p.ls ? ` and your asking price is ${money(lp)}` : ''}.\nYou need to reply before you can continue.`,
      { k: 'bid', pid: p.id, cid: c.id, fee, mx, exp: S.wk + 2 }
    );
  }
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
  if (k === 'bid' && squad(p.c).length <= 16) return `${club(p.c).nm} can't afford to lose any more players.`;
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
export function bidAccept(m, fee) {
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
  complete(p, c.id, fee, demand(p, c), yrsPref(p));
  a.done = `Deal done: ${nm(p)} has joined ${c.nm} for ${money(fee)}.`;
  m.rd = true;
}
export function bidCounter(m, v) {
  const a = m.act;
  if (v <= a.mx) bidAccept(m, v);
  else if (v <= a.mx * 1.15 && a.fee < a.mx) {
    a.fee = a.mx;
    m.t = `${club(a.cid).nm} raise their bid to ${money(a.mx)}`;
    m.b += `\n\nThey have improved their offer to ${money(a.mx)}. They say it is their final offer.`;
  } else a.done = `${club(a.cid).nm} have walked away after your counter-offer.`;
}
// Transfer listing one of your players at an asking price, never below half his value.
export const minPrice = p => roundFee(value(p) / 2);
export function listFor(p, price) {
  p.ls = true;
  p.lp = Math.max(minPrice(p), roundFee(price));
  clearKC();
}
export function unlist(p) {
  p.ls = false;
  delete p.lp;
  clearKC();
}
export function release(p) {
  const wl = Math.max(0, (Date.UTC(p.ce, 5, 30) - now()) / (7 * DAY)),
    pay = Math.round((p.w * wl * 0.5) / 100) * 100;
  me().bal -= pay;
  S.f.pay += pay;
  msg(`${nm(p)} released`, `${nm(p)} has left by mutual consent. The pay-off cost ${money(pay)}.`);
  toFree(p, 'rel');
}
export function negotiate(w, y) {
  const g = S.ng,
    p = byId(g.pid),
    c = me(),
    ren = g.k === 'renew';
  if (!ren && !willing(p, c)) {
    S.ng = null;
    p.nx = S.yr;
    return { k: 'nodeal', p, c };
  }
  const nb = bill(S.hc) - (ren ? p.w : 0) + w;
  if (nb > c.wb) {
    const need = Math.ceil((nb - c.wb) / 250) * 250,
      cost = need * WRATE;
    return { k: 'board', nb, wb: c.wb, need, cost, spare: tbFree() };
  }
  const pref = yrsPref(p),
    far = Math.abs(y - pref) > 1,
    dm = r50(demand(p, c) * (far ? 1.1 : 1)),
    fl = r50(dm * (0.88 + hsh(p.id * 31 + S.yr * 7) * 0.09));
  if (w >= fl) {
    sign(w, y);
    return { k: 'signed', p };
  }
  const close = w >= fl * 0.93;
  g.tries += close ? 1 : 2;
  if (g.tries >= 3) {
    S.ng = null;
    p.nx = S.yr;
    return { k: 'walk', p, ren };
  }
  return { k: 'counter', close, ask: r50(Math.max(fl, (w + dm) / 2)), dm, far, pref };
}
export function sign(w, y) {
  const g = S.ng,
    p = byId(g.pid);
  S.ng = null;
  if (g.k === 'renew') {
    p.w = w;
    p.ce = S.yr + 1 + y;
    msg(
      `${nm(p)} signs a new contract`,
      `${nm(p)} has agreed a new deal worth ${money(w)} a week until 30 June ${p.ce}.`,
      { k: 'pl', pid: p.id }
    );
  } else if (g.k === 'pre') {
    p.pre = S.hc;
    p.pw = w;
    p.py = y;
    msg(
      `${nm(p)} agrees a pre-contract`,
      `${nm(p)} will join on a free transfer on 1 July when his contract with ${club(p.c).nm} ends. Agreed wage: ${money(w)} a week for ${y} year${y > 1 ? 's' : ''}.`,
      { k: 'pl', pid: p.id }
    );
  } else {
    const from = p.c,
      fee = g.fee || 0;
    complete(p, S.hc, fee, w, y);
    msg(
      `${nm(p)} signs`,
      from >= 0
        ? `${nm(p)} has joined from ${club(from).nm} for ${money(fee)} on ${money(w)} a week until 30 June ${p.ce}.`
        : `${nm(p)} has joined on a free transfer on ${money(w)} a week until 30 June ${p.ce}.`,
      { k: 'pl', pid: p.id }
    );
  }
}
