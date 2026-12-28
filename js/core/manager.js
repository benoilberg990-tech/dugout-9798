// Managers: every English club's (S.mg), the AI boards that sack them, vacancies (S.vac) and
// who fills them; your reputation as a manager (S.mrep) and the job market (offers, applications).
// AI managers are names and reputations only: they never change a result.
// A manager: {id, f, l, rep (1-20), by (year of birth), c (club id, -1 = out of work), s (wkAbs he
// started), w (weekly wage) and ce (the year his contract ends, 30 June) while in a job}. A vacancy: {c, o (wkAbs it opened), f (wkAbs it is filled), np (no poaching: it
// was left by a manager poached from it)}. S.ap your applications [{c, due}].
import { DIV, LW, NAT, NOGO, END, STY, TS } from './data.js';

const STYK = Object.keys(STY),
  TSK = Object.keys(TS);
import { club, expOf, me, msg, myD, tier, wkAbs } from './model.js';
import { standings } from './match.js';
import { clamp, hsh, r50, ri, rnd } from './rng.js';
import { money, now } from './util.js';
import { S } from './state.js';
import { takeOver } from './jobs.js';
import { upNext } from './season.js';

export const MGR = {
  pool: 16, // managers out of work the game keeps on hand
  from: 12, // AI boards judge from this week
  every: 4, // ... every four weeks
  grace: 12, // weeks a new manager is safe
  gap: 4, // places below where his club's standing says it should be before he's at risk
  per: 0.02, // chance of the sack per check for each place past that
  cap: 0.25,
  bot: 0.05, // and more in the bottom three after Christmas
  rel: 0.35, // the summer: relegated
  far: 0.3, // the summer: well below expectation (gap + 2 places)
  fill: [2, 4], // weeks a vacancy stays open
  poach: 0.35, // chance a club looks for an employed manager first
  retire: 66,
  // You: considered for a job within `look` of its club's reputation; approached by a club at
  // least `up` above yours; a summer moves your reputation `w` of the way to your club's plus
  // your record.
  look: 2,
  up: 1,
  w: 0.4,
  sack: 2, // reputation lost when sacked
  offer: 2, // weeks an offer stays open
  apN: 3, // applications at once
  wide: 2, // weeks out of work before smaller clubs come in (twice that: the smallest vacancy will)
  make: 5, // weeks out of work with no offer before a struggling club makes room for you
  remake: 4 // ... and weeks before another does, if you turn it down
};
// Contracts (yours S.mc {w, ce, of: season a renewal was offered, no: you turned it down}; AI
// managers' m.w, m.ce). Wages are an earnings figure only: AI running costs already cover staff,
// and the board pays yours out of the same. A sacking costs the club the rest of the contract from
// its bank balance (AI: at once; you: half now, then your wage weekly until it is paid, S.pof), so
// AI boards weigh it (payK: a pay-off the size of the balance halves the chance; never below payMin).
// Your final season: from week rnw, with confidence conf+, the board offer a new deal (longer and
// better paid the higher it is), open exp weeks. With none, or turned down, you leave in the summer.
export const MC = {
  base: [9000, 3000, 1300],
  lo: 0.6,
  k: 0.02,
  y: 2,
  yb: 3,
  rnw: 30,
  conf: 50,
  exp: 4,
  payK: 0.5,
  payMin: 0.4
};
// The wage club c pays a manager of reputation r.
export const mgW = (c, r) => r50(MC.base[Math.min(tier(c), 2)] * (MC.lo + MC.k * (c.rep + r)));
// Weeks left on a contract ending 30 June of year ce.
export const wksTo = ce => Math.max(0, (Date.UTC(ce, 5, 30) - now()) / (7 * 864e5));
// What sacking him would cost: the rest of his contract.
export const payOf = m => (m && m.w && m.ce ? Math.round((wksTo(m.ce) * m.w) / 50) * 50 : 0);
export const endY = ce => `30 June ${ce}`;
function conAI(m, c, y) {
  m.w = mgW(c, m.rep);
  m.ce = S.yr + y;
}
// Every manager in a job has a contract (a new world, an older save, a club's new manager).
function mgCons() {
  for (const m of S.mg || [])
    if (m.c >= 0 && m.ce == null && S.cl[m.c]) conAI(m, S.cl[m.c], 1 + Math.floor(hsh(m.id * 7 + 5) * 3));
}
// The board's weighing: how much of the chance of a sacking is left after the cost.
const costK = (c, m) => clamp(1 - (MC.payK * payOf(m)) / Math.max(c.bal, 1), MC.payMin, 1);
const YRS = 1997;
// A name from the English pool, by seed (no rnd: the same world makes the same managers whether
// it is new or an older save gaining them).
function mname(seed) {
  const [, F, L] = NAT.ENG,
    used = new Set((S.mg || []).map(m => m.f + ' ' + m.l));
  for (let k = 0; k < 20; k++) {
    const f = F[Math.floor(hsh(seed * 31 + k) * F.length)],
      l = L[Math.floor(hsh(seed * 37 + k + 7) * L.length)],
      n = f + ' ' + l;
    if (f !== l && !used.has(n) && !NOGO.has(n)) return [f, l];
  }
  return [F[seed % F.length], L[(seed * 7) % L.length]];
}
function newMgr(rep, c = -1) {
  S.mgid = (S.mgid || 0) + 1;
  const id = S.mgid,
    [f, l] = mname(id + 5000),
    m = {
      id,
      f,
      l,
      rep: +clamp(rep, 1, 20).toFixed(1),
      by: (S.yr || YRS) - 36 - Math.floor(hsh(id + 99) * 22),
      c,
      s: wkAbs(),
      // His style (STY, tactics.js styOf): fixed now, from the world's generator state, so the
      // same club order does not give the same styles in every world. No rnd draw.
      st: STYK[Math.floor(hsh(id * 2654435761 + S.rs) * STYK.length)],
      // His transfer style (TS, tactics.js tsOf), the same way from another hash.
      ts: TSK[Math.floor(hsh(id * 40503 + S.rs + 977) * TSK.length)]
    };
  (S.mg ||= []).push(m);
  return m;
}
export const mgName = m => (m ? m.f + ' ' + m.l : '');
export const mgOf = cid => (S.mg || []).find(m => m.c === cid) || null;
export const vacOf = cid => (S.vac || []).find(v => v.c === cid) || null;
const pool = () => (S.mg || []).filter(m => m.c < 0);
const spread = id => (hsh(id * 13 + 1) - 0.5) * 2; // -1 to 1
// Every English club's manager, and a pool out of work (a new world, or an older save).
export function genMgrs() {
  S.mg = [];
  S.vac = [];
  for (const c of S.cl) if (c.id !== S.hc) newMgr(c.rep - 0.5 + spread(c.id), c.id);
  for (let i = 0; i < MGR.pool; i++) newMgr(2 + hsh(i * 17 + 3) * 11);
  mgCons();
}

// ---- Your reputation ----
// A new career: just below the club you start at.
export function startRep(c) {
  S.mrep = +clamp(c.rep - MGR.sack, 1, 20).toFixed(1);
}
// An older save: your club's level, and a little for each title or promotion on record.
export function oldRep() {
  if (S.mrep != null) return;
  const hon = (S.hi || []).reduce(
    (t, h) => t + (h.me ? h.me.hon.filter(x => /champions|Promoted|winners/.test(x)).length : 0),
    0
  );
  S.mrep = +clamp((S.hc >= 0 ? me().rep : 5) - 1 + Math.min(2, hon), 1, 20).toFixed(1);
}
export const repWord = r =>
  r >= 17
    ? 'World class'
    : r >= 14
      ? 'Highly rated'
      : r >= 11
        ? 'Respected'
        : r >= 8
          ? 'Known'
          : r >= 5
            ? 'Promising'
            : 'Unknown';
// The summer: your club's level plus your record (hon: honours this season, gap: places above
// the target, out: out of work all season).
export function repSummer(c, gap, hon) {
  if (S.mrep == null) oldRep();
  if (!c) {
    S.mrep = +clamp(S.mrep - 0.5, 1, 20).toFixed(1);
    return;
  }
  const rec = clamp(gap * 0.2, -2, 2) + hon;
  S.mrep = +clamp(S.mrep + MGR.w * (c.rep + rec - S.mrep), 1, 20).toFixed(1);
}
export const hurt = () => {
  if (S.mrep == null) oldRep();
  S.mrep = +clamp(S.mrep - MGR.sack, 1, 20).toFixed(1);
};

// ---- AI boards ----
export function open(cid, np = false) {
  const m = mgOf(cid);
  if (m) m.c = -1;
  if (vacOf(cid)) return;
  (S.vac ||= []).push({ c: cid, o: wkAbs(), f: wkAbs() + ri(MGR.fill[0], MGR.fill[1]), np });
}
// News of your division (or the Premier Division).
const news = c => c.d === myD() || c.d === 0;
function sackAI(c, m, why) {
  const pay = payOf(m);
  c.bal -= pay;
  delete m.w;
  delete m.ce;
  open(c.id);
  m.rep = +clamp(m.rep - 0.5, 1, 20).toFixed(1);
  if (news(c))
    msg(
      `${c.nm} sack ${mgName(m)}`,
      `${c.nm} have sacked their manager, ${mgName(m)}, ${why}${pay ? `, at a cost of ${money(pay)} in compensation` : ''}. The job is on the Jobs list.`,
      null,
      'n'
    );
}
// Once a month in the season: boards of clubs well below where they should be may act.
function boards() {
  if (S.wk < MGR.from || S.wk > LW || (S.wk - MGR.from) % MGR.every) return;
  for (const d of [...new Set(S.cl.map(c => c.d))]) {
    const t = standings(d);
    t.forEach((c, i) => {
      const m = mgOf(c.id);
      if (!m || c.id === S.hc || wkAbs() - m.s < MGR.grace) return;
      const gap = i + 1 - expOf(c, t) - MGR.gap,
        p = clamp(gap * MGR.per, 0, MGR.cap) + (i >= 17 && S.wk >= 24 ? MGR.bot : 0);
      if (p > 0 && rnd() < p * costK(c, m)) sackAI(c, m, `with the club ${ordS(i + 1)} in ${DIV[d]}`);
    });
  }
}
const ordS = n =>
  n +
  (n % 10 === 1 && n !== 11
    ? 'st'
    : n % 10 === 2 && n !== 12
      ? 'nd'
      : n % 10 === 3 && n !== 13
        ? 'rd'
        : 'th');
// The summer, from the final tables T (before clubs move): sackings, managers' reputations,
// retirements.
export function mgSummer(T, upOf) {
  T.forEach((t, d) => {
    const last = d === T.length - 1;
    t.forEach((c, i) => {
      const m = mgOf(c.id);
      if (!m) return;
      const exp = expOf(c, t),
        rel = !last && i >= 17,
        up = upOf(d, t).includes(c);
      m.rep = +clamp(m.rep + (exp - (i + 1)) * 0.05 + (i === 0 ? 0.8 : up ? 0.5 : 0), 1, 20).toFixed(1);
      if (S.yr - m.by >= MGR.retire) {
        m.c = -2; // retired
        open(c.id);
        return;
      }
      const p = wkAbs() - m.s < MGR.grace / 2 ? 0 : rel ? MGR.rel : i + 1 - exp >= MGR.gap + 2 ? MGR.far : 0;
      if (p && rnd() < p * costK(c, m)) {
        sackAI(c, m, rel ? 'after relegation' : `after finishing ${ordS(i + 1)}`);
        return;
      }
      // His contract ends this summer: renewed for two seasons, unless the club finished well
      // below where it should.
      if (m.ce != null && m.ce <= S.yr + 1) {
        if (i + 1 - exp < MGR.gap) conAI(m, c, 3);
        else {
          delete m.w;
          delete m.ce;
          open(c.id);
          if (news(c))
            msg(
              `${mgName(m)} leaves ${c.nm}`,
              `${mgName(m)}'s contract at ${c.nm} has run out and the board have not renewed it. The job is on the Jobs list.`,
              null,
              'n'
            );
        }
      }
    });
  });
  // Retired and too many: the pool keeps its best.
  S.mg = S.mg.filter(m => m.c !== -2);
  const pl = pool().sort((a, b) => b.rep - a.rep);
  if (pl.length > MGR.pool * 2) {
    const cut = new Set(pl.slice(MGR.pool * 2).map(m => m.id));
    S.mg = S.mg.filter(m => !cut.has(m.id));
  }
  for (const m of pool()) if (S.yr - m.by >= MGR.retire) m.c = -2;
  S.mg = S.mg.filter(m => m.c !== -2);
}
// A vacancy due to be filled: the best manager who'd come, from the pool or (one level only) from
// a smaller club. Held while an offer to you is open.
function fill(v) {
  const c = club(v.c),
    best = a => a.sort((x, y) => y.rep - x.rep || x.id - y.id)[0],
    free = best(pool().filter(m => m.rep <= c.rep + 1.5));
  let m = free;
  if (!v.np && rnd() < MGR.poach) {
    const emp = best(
      S.mg.filter(
        x =>
          x.c >= 0 &&
          x.rep <= c.rep + 1.5 &&
          club(x.c).rep < c.rep - 2 &&
          !vacOf(x.c) &&
          (!free || x.rep > free.rep - 0.5)
      )
    );
    if (emp) {
      const from = club(emp.c);
      m = emp;
      open(from.id, true);
      if (news(from))
        msg(
          `${from.nm} lose their manager`,
          `${mgName(emp)} has left ${from.nm} to take over at ${c.nm}.`,
          null,
          'n'
        );
    }
  }
  if (!m) m = newMgr(c.rep - 1 + spread(c.id + S.yr));
  m.c = c.id;
  m.s = wkAbs();
  conAI(m, c, MC.y + (hsh(m.id * 3 + S.yr) < 0.5 ? 1 : 0));
  S.vac = S.vac.filter(x => x !== v);
  if (news(c))
    msg(
      `${c.nm} appoint ${mgName(m)}`,
      `${c.nm} have appointed ${mgName(m)} as their new manager.`,
      null,
      'n'
    );
  while (pool().length < MGR.pool) newMgr(2 + rnd() * 11);
}

// ---- You and the market ----
// Why you can't move now ('' if you can): matches still to play at the end of the season, or a
// match stopped half-way.
export function noMove() {
  if (S.htp || S.hw) return 'Finish the week first.';
  if (S.hc >= 0 && S.wk > LW && S.wk <= END && upNext())
    return 'You still have matches to play this season. Talk to clubs once they are over.';
  return '';
}
// Would club c consider you? ('' = yes.)
// A club that sacked you (or that you walked out on) won't have you back within two seasons.
function barred(c) {
  const g = (S.sp || []).find(
    s => s.c === c.id && s.y1 != null && S.yr - s.y1 < 2 && (s.why === 'sack' || s.why === 'resign')
  );
  return !g ? '' : g.why === 'sack' ? `${c.nm} sacked you.` : `You walked out on ${c.nm}.`;
}
// Out of work for a while with nothing on the table: the club in your range doing worst against
// its standing (or, in pre-season, with the weakest manager for its size) sacks its manager and
// calls you. Clubs out of your range come in only if none are in it.
function makeRoom() {
  const pick = (lo, hi) =>
    S.cl
      .filter(c => {
        const m = mgOf(c.id);
        return m && !barred(c) && c.rep >= lo && c.rep <= hi && wkAbs() - m.s >= MGR.grace / 2;
      })
      .map(c => {
        const t = standings(c.d),
          i = t.findIndex(x => x.id === c.id);
        return [c, (S.wk >= 8 ? i + 1 - expOf(c, t) : 0) + c.rep - mgOf(c.id).rep];
      })
      .sort((a, b) => b[1] - a[1] || a[0].id - b[0].id)[0];
  const hit = pick(S.mrep - 4, S.mrep + 1.5) || pick(1, S.mrep + 1.5) || pick(1, 20);
  if (!hit) return;
  const c = hit[0];
  sackAI(c, mgOf(c.id), S.wk >= 8 ? 'after a poor run' : 'wanting a fresh start');
  vacOf(c.id).ask = 1;
  S.mk = outWks();
  offer(c, `${c.nm} have just parted with their manager and want you to take over.`);
}
// any: whatever your reputation (a club taking a chance on you).
export function lookWhy(c, any = false) {
  if (S.mrep == null) oldRep();
  if (c.id === S.hc) return "It's your club.";
  if (!vacOf(c.id)) return 'They have a manager.';
  const gone = barred(c);
  if (gone) return gone;
  if (!any && S.mrep < c.rep - MGR.look) return `${c.nm} want a manager with a bigger name than yours.`;
  return '';
}
const offerOpen = cid =>
  S.msg.some(m => m.act && m.act.k === 'job' && m.act.cid === cid && !m.act.done && wkAbs() <= m.act.exp);
// The contract club c offers you: two seasons and the rest of this one, three if your name is as
// big as the club's (a season more once this one's matches are over).
export const myTerms = c => ({
  w: mgW(c, S.mrep ?? c.rep),
  ce: S.yr + ((S.mrep ?? 0) >= c.rep ? MC.yb : MC.y) + (S.wk > LW ? 1 : 0)
});
function offer(c, why) {
  const t = myTerms(c);
  msg(
    `Job offer: ${c.nm}`,
    `${why} The board of ${c.nm} (${DIV[c.d]}) would like you as their manager, on a contract to ${endY(t.ce)} at ${money(t.w)} a week. The offer stands for ${MGR.offer} weeks.`,
    {
      k: 'job',
      cid: c.id,
      exp: wkAbs() + MGR.offer,
      w: t.w,
      ce: t.ce
    },
    'c'
  );
}
// Apply for the job at club cid.
export function apply(cid) {
  const c = club(cid),
    why = lookWhy(c) || noMove();
  if (why) return why;
  S.ap ||= [];
  if (S.ap.some(a => a.c === cid)) return 'You have already applied.';
  if (S.ap.length >= MGR.apN) return `You can have ${MGR.apN} applications in at once.`;
  S.ap.push({ c: cid, due: wkAbs() + 1 });
  return '';
}
// Accept an offer (from its message): you take over now.
export function accept(m) {
  const a = m.act,
    c = club(a.cid),
    why = !vacOf(c.id)
      ? `${c.nm} have appointed someone else.`
      : wkAbs() > a.exp
        ? 'The offer has lapsed.'
        : noMove();
  if (why) return why;
  a.done = 'Accepted.';
  takeOver(c.id, 'move', a.w ? { w: a.w, ce: a.ce } : null);
  S.ap = [];
  for (const x of S.msg)
    if (x.act && x.act.k === 'job' && !x.act.done) x.act.done = `You took the job at ${c.nm}.`;
  return '';
}
export function decline(m) {
  m.act.done = 'Declined.';
}
// The week: boards, vacancies filled, your applications answered, and clubs that want you.
// Every English club has a manager or a vacancy, and every manager's club exists (an older save's
// Division Two arrives at a summer; clubs never go away, but a test may take them away).
function tidy() {
  for (const m of S.mg) if (m.c >= 0 && !S.cl[m.c]) m.c = -1;
  S.vac = (S.vac || []).filter(v => S.cl[v.c] && v.c !== S.hc);
  for (const c of S.cl)
    if (c.id !== S.hc && !mgOf(c.id) && !vacOf(c.id)) newMgr(c.rep - 0.5 + spread(c.id), c.id);
  mgCons();
}
// ---- Your contract ----
const spellOf = cid => (S.sp || []).filter(s => s.c === cid).at(-1);
// n weeks of your wage, and of any pay-off still owed (from the club that sacked you).
export function earn(n = 1) {
  if (S.ern == null) return;
  if (S.hc >= 0 && S.mc) {
    S.ern += S.mc.w * n;
    const sp = spellOf(S.hc);
    if (sp) sp.e = (sp.e || 0) + S.mc.w * n;
  }
  for (const x of S.pof || []) {
    const a = Math.min(x.left, x.w * n),
      sp = spellOf(x.c);
    x.left -= a;
    S.ern += a;
    if (S.cl[x.c]) S.cl[x.c].bal -= a;
    if (sp) sp.e = (sp.e || 0) + a;
  }
  if (S.pof) S.pof = S.pof.filter(x => x.left > 0);
  if (S.pof && !S.pof.length) delete S.pof;
}
// Sacked: half the rest of your contract now, the rest at your wage each week. Returns the text.
export function payMe(c) {
  const all = payOf(S.mc);
  if (!all) return '';
  const now0 = Math.round(all / 100) * 50,
    sp = spellOf(c.id);
  c.bal -= now0;
  S.ern = (S.ern || 0) + now0;
  if (sp) sp.e = (sp.e || 0) + now0;
  if (all > now0) (S.pof ||= []).push({ c: c.id, w: S.mc.w, left: all - now0 });
  return `Your contract had until ${endY(S.mc.ce)} to run: ${c.nm} pay you ${money(all)} in compensation, ${money(now0)} now and the rest at ${money(S.mc.w)} a week.`;
}
// Your final season: the board's offer of a new contract, once, while confidence is high enough.
function renewWeek() {
  const c = S.hc >= 0 ? me() : null,
    k = S.mc;
  if (!c || !k || k.ce !== S.yr + 1 || k.of === S.yr || S.wk < MC.rnw || S.wk > LW || S.conf < MC.conf)
    return;
  k.of = S.yr;
  const y = S.conf >= 80 ? 3 : S.conf >= 65 ? 2 : 1,
    w = r50(Math.max(k.w, mgW(c, S.mrep)) * (1 + (S.conf - MC.conf) / 250)),
    ce = S.yr + 1 + y;
  msg(
    'A new contract',
    `Your contract at ${c.nm} ends on ${endY(k.ce)}. The board are pleased with your work and offer you a new one: ${y} more season${y > 1 ? 's' : ''}, to ${endY(ce)}, at ${money(w)} a week (you earn ${money(k.w)} now). The offer stands for ${MC.exp} weeks. Turn it down, or let it lapse, and you leave the club when your contract runs out in the summer.`,
    { k: 'mct', w, ce, exp: wkAbs() + MC.exp },
    'c'
  );
}
export function conYes(m) {
  const a = m.act;
  if (a.done) return a.done;
  if (wkAbs() > a.exp) return 'The offer has lapsed.';
  if (S.hc < 0 || !S.mc) return 'You are no longer at the club.';
  S.mc = { w: a.w, ce: a.ce };
  a.done = `Signed: to ${endY(a.ce)} at ${money(a.w)} a week.`;
  return '';
}
export function conNo(m) {
  m.act.done = 'Turned down. You leave when your contract runs out in the summer.';
  if (S.mc) S.mc.no = 1;
}
// Weeks played out of work (S.uw, counted in mgWeek: the summer is not 52 weeks less a season's
// 45); an older save out of work counts from S.ue. -1 = in a job.
export const outWks = () => (S.hc < 0 && S.ue != null ? (S.uw ?? wkAbs() - S.ue) : -1);
export function mgWeek() {
  if (!S.mg) return;
  if (outWks() >= 0) S.uw = outWks() + 1;
  tidy();
  earn();
  renewWeek();
  boards();
  for (const v of (S.vac || []).slice()) if (wkAbs() >= v.f && !offerOpen(v.c)) fill(v);
  for (const a of (S.ap || []).slice()) {
    if (wkAbs() < a.due) continue;
    S.ap = S.ap.filter(x => x !== a);
    const c = club(a.c);
    if (!vacOf(c.id)) {
      msg(`${c.nm}: no interview`, `${c.nm} have appointed someone else before seeing you.`, null, 'c');
      continue;
    }
    const yes = rnd() < clamp(0.4 + (S.mrep - c.rep) * 0.2, 0.1, 0.9);
    if (yes) offer(c, `${c.nm} interviewed you, and they were impressed.`);
    else
      msg(`${c.nm} turn you down`, `${c.nm} interviewed you but have decided to look elsewhere.`, null, 'c');
  }
  if (noMove() || S.wk > END) return;
  // Clubs that come to you: once for each vacancy.
  const outW = outWks();
  for (const v of S.vac || []) {
    if (v.ask || offerOpen(v.c)) continue;
    const c = club(v.c);
    if (lookWhy(c)) continue;
    // Employed: only a bigger club. Out of work: a club at your level, or after a while smaller.
    const fit =
      S.hc >= 0
        ? c.rep >= me().rep + MGR.up
        : c.rep <= S.mrep + 1.5 && (c.rep >= S.mrep - 4 || outW >= MGR.wide);
    if (!fit) continue;
    v.ask = 1;
    if (rnd() < (S.hc >= 0 ? 0.4 : 0.7))
      offer(c, S.hc >= 0 ? `${c.nm} have made an approach for you.` : `${c.nm} have been in touch.`);
  }
  // A long time out of work: the smallest club looking for a manager will take a chance on you.
  if (
    outW >= 2 * MGR.wide &&
    !S.msg.some(m => m.act && m.act.k === 'job' && !m.act.done && wkAbs() <= m.act.exp)
  ) {
    const v = (S.vac || [])
      .map(x => [x, club(x.c)])
      .filter(([x, c]) => !x.ask && !lookWhy(c, true))
      .sort((a, b) => a[1].rep - b[1].rep || a[1].id - b[1].id)[0];
    // A last resort (either kind) at most once every MGR.remake weeks.
    const due = outW - (S.mk ?? -99) >= MGR.remake;
    if (due && v) {
      v[0].ask = 1;
      S.mk = outW;
      offer(v[1], `${v[1].nm} are willing to give you a chance.`);
    } else if (due && outW >= MGR.make) makeRoom();
  }
}
