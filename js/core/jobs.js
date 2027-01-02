// Your jobs: being sacked and out of work (S.ue), resigning, and taking over another club
// (takeOver). Out of work, S.hc is OUT (-2) and S.ue the week (wkAbs) you lost your job: the world
// plays on, nothing of yours is picked or paid, and you know about players only what you learnt.
// S.sp your spells as a manager [{c, n, y0, w0, y1, w1, why}] (why: 'sack', 'resign', 'move'; y1
// missing = the job you are in; e what you earned there, wages and any pay-off; missing list = an
// older save, which gains its current spell). why 'end': your contract ran out.
// S.mc your contract and S.ern your career earnings (manager.js; missing = an older save).
// Leaving ends your contract; a sacking pays the rest of it (payMe).
import { END } from './data.js';
import { endLoan } from './loan.js';
import { bill, blankF, club, me, moved, msg, squad, wasMine, wkAbs } from './model.js';
import { setTarget } from './season.js';
import { hurt, mgOf, mgW, MC, open, payMe } from './manager.js';
import { S } from './state.js';
import { initStaff } from './staff.js';
import { money } from './util.js';

// Out of work, S.hc is OUT: no club has that id and no player (free agents have -1), so nothing
// tests as yours. A new game, before a career starts, has -1.
export const OUT = -2;
// Is there a career (employed or out of work)? A new game has none.
export const inGame = () => S.hc >= 0 || S.ue != null;
export const out = () => S.hc < 0 && S.ue != null;
const spell = () => (S.sp || []).find(x => x.y1 == null && x.c === S.hc);
export function initSpells() {
  if (S.sp || S.hc < 0) return;
  S.sp = [{ c: S.hc, n: me().nm, y0: S.yr, w0: S.wk }];
}
// Everything of yours that belongs to the club you're leaving: it stays there, or ends.
function leave(why) {
  const c = me(),
    id = c.id;
  if (S.mg) open(id); // the club looks for a new manager
  initSpells();
  const sp = spell();
  if (sp) Object.assign(sp, { y1: S.yr, w1: S.wk, why });
  // Loans you arranged end now, both ways: his club gets him back.
  for (const p of S.pl.filter(p => p.lo && (p.lo.f === id || p.c === id))) endLoan(p, 'summer');
  for (const p of squad(id)) {
    wasMine(p); // what you knew of him as your player stays
    delete p.lp;
    delete p.la;
  }
  for (const m of S.msg)
    if (m.act && ['bid', 'loan', 'treq', 'rise', 'poach', 'mct'].includes(m.act.k) && !m.act.done)
      m.act.done = `You have left ${c.nm}.`;
  S.ng = null; // contract talks
  S.so = null; // sponsor offers
  S.ko = null; // kit offers
  S.sel = null;
  delete S.ba;
  delete S.bt;
  delete S.odw;
  delete S.odv;
  delete S.hw;
  moved();
  return c;
}
// Sacked (or resigned): out of work in the same world.
export function sackMe(text, why = 'sack') {
  const pay = why === 'sack' && S.mc ? payMe(me()) : '';
  const c = leave(why);
  delete S.mc;
  if (why === 'sack') hurt();
  S.ld = c.d;
  S.hc = OUT;
  S.ue = wkAbs();
  S.uw = 0; // weeks out of work (manager.js outWks)
  delete S.mk;
  delete S.over;
  S.st = null;
  S.sc = [];
  S.sm = null;
  msg(
    why === 'sack'
      ? `Sacked by ${c.nm}`
      : why === 'end'
        ? 'Your contract has ended'
        : `You have left ${c.nm}`,
    `${text}${pay ? ' ' + pay : ''}\n\nYou are out of work. The season goes on without you: press Continue to move through the weeks, follow the results and watch the Jobs list for vacancies. Clubs may approach you, and you can apply for any job that you're considered for. You can also start a new career from the Game screen.`,
    null,
    'c'
  );
  return c;
}
export const resign = () =>
  sackMe(
    `You have resigned as manager of ${me().nm}. There is no pay-off, but no stain on your name either.`,
    'resign'
  );
// Rebuild your league results this season (S.my) for the club you take over, from the tables.
function myResults(c) {
  S.my = [];
  (S.res[c.d] || []).forEach((rd, i) => {
    const r = rd.find(x => x[0] === c.id || x[1] === c.id);
    if (r) S.my[i] = { h: r[0], a: r[1], hg: r[2], ag: r[3] };
  });
}
// Take over club cid: now, mid-season or in the summer. Its staff and scouts stay as they are
// (the club's usual standard); the board start afresh with you.
// t: the contract agreed {w, ce} (missing: the club's usual terms, manager.js myTerms).
export function takeOver(cid, how = 'move', t = null) {
  if (S.hc >= 0) leave(how);
  delete S.fr; // friendlies were arranged for the old club
  // Its manager (if it had one) is out of work, and the vacancy is filled: by you.
  const m = mgOf(cid);
  if (m) m.c = -1;
  S.vac = (S.vac || []).filter(v => v.c !== cid);
  S.hc = cid;
  delete S.ue;
  delete S.uw;
  delete S.tk; // set-piece takers were the old club's
  delete S.cpt; // and so was the captain
  delete club(cid).ins; // and its team instructions the AI's
  delete S.mk;
  const c = me();
  S.mc = t ? { w: t.w, ce: t.ce } : { w: mgW(c, S.mrep ?? c.rep), ce: S.yr + MC.y };
  initStaff();
  S.f = blankF();
  S.fs = S.wk; // this season's money counts from now (Finances: since you took over)
  S.conf = 60;
  setTarget();
  myResults(c);
  (S.sp ||= []).push({ c: cid, n: c.nm, y0: S.yr, w0: S.wk });
  S.ui.td = c.d;
  moved();
  msg(
    `Welcome to ${c.nm}`,
    `${S.mgr}, you are the new manager of ${c.nm}. The board have a transfer budget of ${money(c.tb)} and a wage budget of ${money(c.wb)} a week; the wage bill is ${money(bill(cid))}.\nTheir target: ${S.tgtT}.\nBoard confidence: ${S.conf}/100.\nYour contract runs to 30 June ${S.mc.ce} at ${money(S.mc.w)} a week.\nThe club's coach, physio, youth coach and scout stay on; you can hire your own on the Staff screen.${S.wk >= 4 && S.wk < END ? " This season's money on the Finances screen counts from today." : ''}`,
    null,
    'c'
  );
  return c;
}
