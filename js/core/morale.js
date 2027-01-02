// Morale: how a player feels, 1-20 (p.mo, missing = 10). Its effect on a match is moEff in
// model.js. Fields (all missing = none): p.mo morale, p.mx the main reason for the last big
// change, p.mq weeks in a row at Very low, p.tq week (wkAbs) before which he won't ask to leave
// again.
import { A, CPT } from './data.js';
import { MOR, byId, club, isEu, lead, moOf, msg, nm, squad, wkAbs } from './model.js';
import { clamp } from './rng.js';
import { S } from './state.js';
import { capId, key } from './team.js';
import { age } from './util.js';

// Sizes of each push. Drops are softened by the captain's Influence (cap) and every week morale
// drifts back towards 10, faster for determined players.
export const MO = {
  win: 0.9, // a win, for the whole squad
  loss: 1.0, // a loss
  margin: 0.25, // each goal of margin past the first, either way (up to three)
  upset: 1.0, // a cup win over a higher division, or a cup defeat by a lower one
  play: 0.35, // he played
  bench: 1.0, // he expects to start and didn't (half for squad players 21 or under)
  list: 3, // put on the transfer list
  unlist: 1.5, // taken off it
  ctr: 2, // a new contract
  talks: 2, // contract talks broke down
  drift: 0.1, // share of the way back to 10 each week
  det: 0.005, // extra drift per point of Determination above 10
  cap: 0.03, // drops softened by this much per point of the captain's lead above 10 (lead, model.js)
  start: 13, // a new signing
  ask: 3, // weeks at Very low before he asks to leave
  wait: 8, // weeks before he asks again after you refuse
  refuse: 2 // the drop when you refuse
};
export const REASON = {
  win: 'the team are winning',
  loss: 'the team are losing',
  play: 'playing regularly',
  bench: 'not playing',
  list: 'put on the transfer list',
  unlist: 'taken off the transfer list',
  ctr: 'a new contract',
  talks: 'contract talks broke down',
  new: 'a new signing',
  req: 'you turned down his transfer request',
  go: 'his transfer request was granted',
  rise: 'you refused him a rise',
  bid: 'a move to a bigger club was turned down',
  fr: 'a game in a friendly',
  cpt: 'losing the captaincy',
  cpu: 'being made captain'
};
// Move a player's morale by d; big changes (0.8 or more) become the reason shown.
export function push(p, d, why) {
  if (!d) return;
  p.mo = clamp(Math.round((moOf(p) + d) * 100) / 100, 1, 20);
  if (Math.abs(d) >= 0.8 || (why && !p.mx)) p.mx = why;
}
const soften = cap => clamp(1 - ((cap ? lead(cap) : 10) - 10) * MO.cap, 0.7, 1.15);
// Name a captain (null = the best leader on the pitch each match). The man who loses the armband
// takes it badly (CPT.strip morale), the new one is pleased (CPT.up).
export function pickCap(id) {
  const was = capId();
  if (id == null) delete S.cpt;
  else S.cpt = id;
  const now = capId();
  if (was === now) return;
  const o = was != null && byId(was),
    n = now != null && byId(now);
  if (o && o.c === S.hc) push(o, -CPT.strip, 'cpt');
  if (n) push(n, CPT.up, 'cpu');
}
// After a match: results and playing time for both squads. X: each side's { played, cap },
// g: [home goals, away goals], cup: the cup tie's divisions ([home, away]) or null.
export function moMatch(ids, X, g, cup) {
  ids.forEach((cid, k) => {
    const gf = g[k],
      ga = g[1 - k],
      gd = Math.min(3, Math.abs(gf - ga)),
      sf = soften(X[k].cap),
      on = new Set(X[k].played.filter(s => s.p).map(s => s.p.id));
    let r = 0,
      why = null;
    if (gf > ga) {
      r = MO.win + (gd - 1) * MO.margin;
      why = 'win';
    } else if (gf < ga) {
      r = -(MO.loss + (gd - 1) * MO.margin) * sf;
      why = 'loss';
    }
    // A cup upset: the lower division's win means more to both sides.
    if (cup && cup[k] !== cup[1 - k] && gf !== ga) {
      const lower = cup[k] > cup[1 - k];
      if (lower && gf > ga) r += MO.upset;
      if (!lower && gf < ga) r -= MO.upset * sf;
    }
    for (const p of squad(cid)) {
      if (p.iw || p.sb) {
        push(p, r * 0.5, why); // injured or banned: the result still matters, less
        continue;
      }
      let d = r,
        w = why;
      if (on.has(p.id)) d += MO.play;
      else if (key(p)) {
        d -= MO.bench * sf * (age(p) <= 21 ? 0.5 : 1);
        if (Math.abs(d) >= 0.8 || !w) w = 'bench';
      }
      push(p, d, w);
    }
  });
}
// End of each week: drift back towards 10, and players at Very low for MO.ask weeks ask to leave.
// AI clubs list theirs; you get a message with List and Refuse.
export function moWeek(listAt) {
  const now = wkAbs();
  for (const p of S.pl) {
    if (p.c < 0) continue;
    if (p.mo != null) {
      const k = clamp(MO.drift + (p.a[A.det] - 10) * MO.det, 0.03, 0.2);
      p.mo = Math.round((p.mo + (10 - p.mo) * k) * 100) / 100;
      if (Math.abs(p.mo - 10) < 0.05) {
        delete p.mo;
        delete p.mx;
      }
    }
    if (moOf(p) < MOR.vlow && !p.ls && !p.lo) p.mq = (p.mq || 0) + 1;
    else delete p.mq;
    if ((p.mq || 0) < MO.ask || (p.tq && now < p.tq)) continue;
    p.tq = now + MO.wait;
    delete p.mq;
    if (isEu(club(p.c))) continue; // a European club never lists anyone
    if (p.c !== S.hc) {
      listAt(p); // listing costs morale (list); granting the request lifts it instead
      push(p, MO.list + MO.unlist, 'go');
    } else
      msg(
        `${nm(p)} asks for a transfer`,
        `${nm(p)} is unhappy (${REASON[p.mx] || 'low morale'}) and has asked to leave ${club(p.c).nm}.\n\nPut him on the transfer list and he settles down. Refuse and he will be more unhappy, and won't ask again for ${MO.wait} weeks.`,
        { k: 'treq', pid: p.id },
        't'
      );
  }
}
// Your answer to a transfer request: 'list' or 'refuse'.
export function answerReq(m, a, listFor, price) {
  const p = S.pl.find(x => x.id === m.act.pid);
  if (!p || p.c !== S.hc) {
    m.act.done = 'He is no longer your player.';
    return;
  }
  if (a === 'list') {
    listFor(p, price);
    push(p, MO.list + MO.unlist, 'go');
    m.act.done = `${nm(p)} is on the transfer list.`;
  } else {
    push(p, -MO.refuse, 'req');
    m.act.done = `You refused. ${nm(p)} will not ask again for ${MO.wait} weeks.`;
  }
}
// Squad morale: the average of a club's players.
export const teamMo = cid => {
  const sq = squad(cid);
  return sq.length ? sq.reduce((t, p) => t + moOf(p), 0) / sq.length : 10;
};
