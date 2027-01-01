// Ambition: your players asking for a rise (a player unsettled by a bid you turn down is in
// market.js, bidReject), and your staff: dearer to renew the better they are, and approached by bigger clubs.
// Yours only (AI clubs' players and staff have no such moments). Numbers in RISE and STA (data.js).
// Fields (all missing = none): p.ry the season he last asked, p.rw week (wkAbs) before which he
// won't ask again, S.rq the weeks of recent asks, S.pw the week of the last approach for your staff.
import { budB } from './contract.js';
import { LW, RISE, STA } from './data.js';
import { MO, push } from './morale.js';
import { ROLES, byId, club, demand, me, msg, nm, squad, wkAbs } from './model.js';
import { hsh, pick, r50, rnd } from './rng.js';
import { RN, compOf, poached, reach, renW, snm } from './staff.js';
import { S } from './state.js';
import { key } from './team.js';
import { money } from './util.js';

const open = k => S.msg.filter(m => m.act && m.act.k === k && !m.act.done);
const yy = y => String(y).slice(2);

// ---- Rises ----
// Who may ask this week: a regular of yours, not on loan or listed, more than a year left, not
// asked this season, demanding RISE.gap times his wage or more.
export function riseDue(p, c = me()) {
  return (
    p.c === S.hc &&
    !p.lo &&
    !p.ls &&
    p.pre == null &&
    p.w > 0 &&
    p.ce > S.yr + 1 &&
    p.ry !== S.yr &&
    !(p.rw > wkAbs()) &&
    key(p) &&
    demand(p, c) >= p.w * RISE.gap
  );
}
const refuseRise = p => {
  push(p, -RISE.refuse, 'rise');
  p.rw = wkAbs() + RISE.wait;
};
export function riseWeek() {
  const now = wkAbs();
  for (const m of open('rise'))
    if (now > m.act.exp) {
      const p = byId(m.act.pid);
      if (p && p.c === S.hc) refuseRise(p);
      m.act.done = "You didn't answer, so he took it as a no.";
    }
  if (S.hc < 0 || S.wk > LW) return;
  S.rq = (S.rq || []).filter(w => now - w < RISE.per);
  if (S.rq.length >= RISE.n) return;
  const c = me(),
    asked = new Set(open('rise').map(m => m.act.pid)),
    p = squad(S.hc)
      .filter(x => !asked.has(x.id) && riseDue(x, c) && hsh(x.id * 613 + now * 7) < RISE.ch)
      .sort((a, b) => demand(b, c) / b.w - demand(a, c) / a.w || a.id - b.id)[0];
  if (!p) return;
  const w = demand(p, c);
  p.ry = S.yr;
  S.rq.push(now);
  msg(
    `${nm(p)} wants a rise`,
    `${nm(p)} believes he's worth more than his ${money(p.w)} a week and wants ${money(w)}, on his present contract (to 30.6.${yy(p.ce)}).\n\nGive him the rise, open contract talks, or refuse: his morale will drop and he won't ask again for ${RISE.wait} weeks. No answer within ${RISE.exp} weeks counts as a no.`,
    { k: 'rise', pid: p.id, w, exp: now + RISE.exp },
    'c'
  );
}
// Your answer: 'give', 'talk' (the contract screen opens) or 'refuse'. Returns why it can't be
// done ('' when it is).
export function answerRise(m, a) {
  const p = byId(m.act.pid);
  if (!p || p.c !== S.hc) {
    m.act.done = 'He is no longer your player.';
    return '';
  }
  if (a === 'give') {
    const c = me(),
      nb = budB() - p.w + m.act.w;
    if (nb > c.wb)
      return `The board won't allow it: the wage bill would rise to ${money(nb)} a week against a budget of ${money(c.wb)}.`;
    p.w = m.act.w;
    push(p, MO.ctr, 'ctr');
    m.act.done = `${nm(p)} is now on ${money(p.w)} a week.`;
  } else if (a === 'talk') m.act.done = 'You opened contract talks.';
  else {
    refuseRise(p);
    m.act.done = `You refused. ${nm(p)} won't ask again for ${RISE.wait} weeks.`;
  }
  return '';
}

// ---- Your staff ----
const mine = () => [...ROLES.map(k => [k, S.st && S.st[k], 0]), ...(S.sc || []).map((s, i) => ['sc', s, i])];
const find = (k, id) => mine().find(([x, s]) => x === k && s && s.id === id);
export function poachWeek() {
  const now = wkAbs();
  for (const m of open('poach'))
    if (now > m.act.exp) {
      const f = find(m.act.post, m.act.sid);
      m.act.done = f
        ? `You didn't answer, so ${snm(f[1])} has gone${compOf(f[1]) ? `, for ${money(compOf(f[1]))} in compensation` : ''}.`
        : 'He has left.';
      if (f) poached(f[0], f[2]);
    }
  if (S.hc < 0 || !S.st || S.wk > LW || now - (S.pw ?? -99) < STA.every) return;
  if (rnd() >= STA.ch) return;
  const my = me(),
    on = new Set(open('poach').map(m => m.act.sid)),
    ss = mine().filter(([, s]) => s && s.q >= STA.min && !on.has(s.id));
  if (!ss.length) return;
  const [k, s] = pick(ss),
    cs = S.cl.filter(c => c.id !== S.hc && c.rep >= my.rep + STA.up && reach(c) >= s.q);
  if (!cs.length) return;
  const c = pick(cs),
    w = r50(Math.max(s.w * 1.1, renW(s) * STA.offer));
  S.pw = now;
  msg(
    `${c.nm} want ${snm(s)}`,
    `${c.nm} have offered your ${RN[k].toLowerCase()}, ${snm(s)}, ${money(w)} a week to join them (he's on ${money(s.w)}).\n\nMatch it and he stays on a new contract to 30.6.${yy(S.yr + 3)}, or let him go for ${money(compOf(s))} in compensation (his wages for the rest of his contract, a year at most). No answer within ${STA.exp} weeks and he goes.`,
    { k: 'poach', post: k, sid: s.id, cid: c.id, w, exp: now + STA.exp },
    'c'
  );
}
// Your answer: 'match' or 'go'. Returns why it can't be done ('' when it is).
export function answerPoach(m, a) {
  const f = find(m.act.post, m.act.sid);
  if (!f) {
    m.act.done = 'He has already left.';
    return '';
  }
  const [k, s, i] = f;
  if (a === 'match') {
    const c = me(),
      nb = budB() - s.w + m.act.w;
    if (nb > c.wb)
      return `The board won't allow it: the wage bill would rise to ${money(nb)} a week against a budget of ${money(c.wb)}.`;
    s.w = m.act.w;
    s.ce = Math.max(s.ce, S.yr + 3);
    m.act.done = `${snm(s)} stays on ${money(s.w)} a week, to 30.6.${yy(s.ce)}.`;
  } else {
    const cmp = compOf(s);
    m.act.done = `${snm(s)} has joined ${club(m.act.cid).nm}${cmp ? `, who paid ${money(cmp)} in compensation` : ''}.`;
    poached(k, i);
  }
  return '';
}
