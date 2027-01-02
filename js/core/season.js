import { awardLines, seasonRecord, tally, trimTally } from './history.js';
import { aiFr, frAt, frG, sides } from './friendly.js';
import {
  A,
  AT,
  BG,
  DIV,
  DM,
  END,
  FIXED,
  GKONLY,
  LW,
  PRICE,
  PZ,
  REP,
  START,
  theDiv,
  TRN,
  TV,
  W,
  FR,
  GRAD,
  RENEW,
  VET
} from './data.js';
import { bgRenew, bgSummer, bgWeek, genBg, missing } from './bg.js';
import { poG, poOf, poWinner, startPo } from './playoff.js';
import { scoutWeek } from './scout.js';
import { notePeak, regenDue, retireNote, takeRegens } from './regen.js';
import { assist, initStaff, staffSummer, staffWeek } from './staff.js';
import { aiSurplus, aiWeek, bidReject, bidsForMe, listAt, overW, pending, SELL } from './market.js';
import { ccSummer, clauses, honBonus, setExtras } from './contract.js';
import { play, playG, setHT, standings } from './match.js';
import {
  base,
  bill,
  blankF,
  club,
  coA,
  coF,
  deF,
  demand,
  divs,
  fiRec,
  gemRoll,
  isBg,
  kr,
  locked,
  me,
  msg,
  newsClose,
  newsOpen,
  nm,
  od,
  posS,
  rate,
  repStep,
  rich,
  rusty,
  seasonRows,
  setC,
  sharpWeek,
  sQ,
  squad,
  toFree,
  wageFor,
  willing,
  yrsPref
} from './model.js';
import { clamp, gauss, pick, r50, rnd } from './rng.js';
import { S } from './state.js';
import { cardSummer } from './cards.js';
import { moWeek } from './morale.js';
import { poachWeek, riseWeek } from './ambition.js';
import { heal, summer } from './injury.js';
import { loanSummer, loanWeek } from './loan.js';
import { inGame, sackMe } from './jobs.js';
import { MC, earn, endY, mgOf, mgSummer, mgW, mgWeek, repSummer, startRep } from './manager.js';
import { euDue, euG, euIntro, euLines, euNext, euQual, euSummer, startEu } from './europe.js';
import {
  CUP,
  cupDue,
  cupIntro,
  cupLines,
  cupG,
  fin,
  midweek,
  myNext,
  rnOf,
  startCups,
  venue
} from './cup.js';
import { endWeek, planWeek, setTactics } from './tactics.js';
import { clearKC, fixSel, key, starMid, xi } from './team.js';
import { age, andList, fmtD, money, now, ord, roundFee, wkDate } from './util.js';
import { addYouth, genDiv, genFree, genFx } from './world.js';
import {
  afford,
  autoKit,
  autoSpon,
  book,
  fcast,
  odWeeks,
  startFin,
  summerSpon,
  summerWks,
  weekly,
  wkIncome
} from './finance.js';

// Your next match, the one the next advance() plays: a midweek cup tie, a league match or a
// play-off. { k: c/l/p, h, a (null at a neutral ground: a final), o the opponent, t date, lab }, or
// null when the next step has no match of yours.
export function upNext() {
  if (S.over || S.hc < 0 || (S.wk >= END && !S.hw)) return null;
  const w = S.hw ? S.wk : S.wk + 1;
  if (!S.hw) {
    const en = euNext();
    if (en && en.wk === w) return { k: 'e', h: en.h, a: en.a, o: en.o, t: midweek(w), lab: en.lab };
    const cn = myNext();
    if (cn && cn.wk === w) {
      const [h, a] = venue(cn.t),
        f = cn.i === fin(), // a final: at a neutral ground
        rp = !f && cn.t.r && cn.t.r.length ? cn.t.r[cn.t.r.length - 1] : null; // the drawn match before
      return {
        k: 'c',
        h: f ? null : h,
        a: f ? null : a,
        o: h === S.hc ? a : h,
        t: midweek(w),
        lab: `${CUP[cn.k].n}, ${f ? 'final' : rnOf(cn.i)}${rp ? ' replay' : ''}`,
        ...(rp ? { rp } : {})
      };
    }
  }
  const fr = frAt(w);
  if (fr && !fr.r) {
    const [h, a] = sides(fr);
    return { k: 'f', h, a, o: fr.o, t: wkDate(S.yr, w), lab: 'Friendly' };
  }
  const rd = w - 4,
    d = me().d;
  if (rd >= 0 && w <= LW) {
    const f = S.fx[d][rd].find(m => m.includes(S.hc));
    return f ? { k: 'l', h: f[0], a: f[1], t: wkDate(S.yr, w), lab: DIV[d] } : null;
  }
  const po = poOf(S.hc);
  if (po && w > LW) {
    const { t, k } = po,
      leg = t.r.length;
    if (w !== (k === 'f' ? END : LW + 1 + leg)) return null;
    return {
      k: 'p',
      h: k === 'f' ? null : leg ? t.h : t.a, // the first leg at the lower-placed club (t.a)
      a: k === 'f' ? null : leg ? t.a : t.h,
      o: t.h === S.hc ? t.a : t.h,
      t: wkDate(S.yr, w),
      lab: k === 'f' ? 'Play-off final' : `Play-off semi-final, ${leg ? 'second' : 'first'} leg`
    };
  }
  return null;
}
// The opponent in upNext's match.
export const oppOf = m => m.o ?? (m.h === S.hc ? m.a : m.h);
// The week. With { half: true } (the game, when you want to see each match coming), a week with
// your midweek cup tie and another match of yours on Saturday stops after the cup tie (S.hw)
// and the next call plays the rest; tests and the golden run play the week in one go, with the
// same results.
// With {ht: true} your league and cup matches also stop at half-time (playG in match.js): the
// result is {ok: true, ht: what you can change}, and the next call, advance({hc: your changes}),
// plays on. Nothing is saved meanwhile (S.htp; see save.js), so a reload goes back to the start
// of the week, which plays out the same again. Without ht a week never stops at half-time, and
// gives the same result as stopping and changing nothing.
let WG = null;
export const atHT = () => !!WG;
export function advance(o = {}) {
  if (WG) {
    const g = WG,
      r = g.next(o.hc || null);
    if (!r.done) return { ok: true, ht: r.value };
    WG = null;
    setHT(false);
    delete S.htp;
    return r.value;
  }
  setHT(!!o.ht);
  const g = weekG(o),
    r = g.next();
  if (!r.done) {
    WG = g;
    S.htp = 1;
    return { ok: true, ht: r.value };
  }
  setHT(false);
  return r.value;
}
// Leave a week stopped at half-time (a new or loaded career): S is no longer that week.
export const dropHT = () => {
  WG = null;
  setHT(false);
};
function* weekG(o) {
  if (S.over || !inGame()) return { ok: false, why: 'over' };
  if (S.hw) {
    delete S.hw;
    planWeek();
    fixSel();
    return yield* restG();
  }
  const pd = pending();
  if (pd.length) return { ok: false, why: 'offers', m: pd[pd.length - 1] };
  clearKC();
  planWeek();
  if (S.wk >= END) {
    endWeek();
    rollover();
    prep();
    return { ok: true, rollover: true };
  }
  if (S.hc >= 0 && squad(S.hc).length < 13) {
    endWeek();
    return { ok: false, why: 'squad' };
  }
  for (const m of S.msg) if (!(m.act && m.act.k === 'bid' && !m.act.done)) m.rd = true;
  S.bc = {};
  fixSel();
  S.wk++;
  if (S.wk === 4) {
    autoSpon();
    autoKit();
  }
  // Midweek cup ties first (European or English: they never share a week); anyone hurt in them
  // misses Saturday.
  const eu = yield* euG();
  if ((yield* cupG()) || eu) {
    recover(3); // Wednesday to Saturday
    endWeek();
    planWeek();
    fixSel();
    if (o.half && (S.cm || []).some(e => e.wk === S.wk && e.k === 'c')) {
      S.hw = 1;
      if (upNext()) {
        prep();
        return { ok: true, half: true };
      }
      delete S.hw;
    }
  }
  return yield* restG();
}
function* restG() {
  const rd = S.wk - 4,
    mw = rd >= 0 && rd < 38;
  // Weeks 42-44: the play-offs (after any cup tie that week).
  yield* poG();
  if (mw) {
    setTactics(rd);
    // Your match last, so the other scores are in when it is played (and shown with it).
    let mine = null;
    const os = [];
    for (let d = 0; d < S.fx.length; d++)
      for (const [h, a] of S.fx[d][rd]) {
        if (h === S.hc || a === S.hc) mine = [h, a, d];
        else {
          const r = play(h, a, rd, d);
          if (S.hc >= 0 && d === me().d)
            os.push([
              h,
              a,
              r.sc.filter(x => x[2] === 0).map(x => x[1]),
              r.sc.filter(x => x[2] === 1).map(x => x[1])
            ]);
        }
      }
    if (mine) yield* playG(mine[0], mine[1], rd, mine[2], undefined, os);
  } else if (FR.wks.includes(S.wk)) {
    yield* frG(); // a pre-season friendly, if you arranged one
    aiFr(); // and the AI clubs' own
  }
  bgWeek(mw ? rd : -1);
  // Condition back up to the next match day: Wednesday if cup ties are due next week (the rest
  // comes after them), otherwise next Saturday.
  recover(cupDue(S.wk + 1) || euDue(S.wk + 1) ? 4 : 7);
  if (mw) sharpWeek(); // sharpness fades a little each league week (model.js SH)
  endWeek();
  newsOpen();
  heal();
  moWeek(listAt);
  // A quarter of the year's development (the last quarter comes in the summer).
  if (DEVW.includes(S.wk)) {
    const su = Date.UTC(S.yr + 1, 6, 12);
    for (const p of S.pl) develop(p, 0.25, age(p, su));
    clearKC();
  }
  staffWeek();
  scoutWeek();
  for (const c of S.cl) weekly(c, mw);
  for (const m of S.msg)
    if (m.act && m.act.k === 'bid' && !m.act.done && S.wk > m.act.exp) bidReject(m, 'The bid has lapsed.');
  aiWeek(mw || S.wk > LW); // play-off weeks: the in-season market, not the summer's
  // Clubs now sign the free agents who would improve them, so the pool can run low before the
  // summer: one new free agent a week while it is under VET.low.
  if (S.pl.filter(p => p.c < 0).length < VET.low) genFree();
  loanWeek();
  newsClose();
  mgWeek();
  if (S.hc >= 0) {
    // Yours alone: bids for your players, the board and your contracts (none out of work).
    bidsForMe();
    clauses();
    riseWeek();
    poachWeek();
    humanChecks();
  }
  if (S.wk === LW) startPo();
  if (S.wk === END) review();
  prep();
  return { ok: true };
}
// Your assistant manager's report on the next opponent (staff.js assist).
const prep = () => {
  const u = upNext();
  if (u) assist(oppOf(u));
};
export function humanChecks() {
  const c = me(),
    mo = new Date(now()).getUTCMonth() + 1;
  if (mo === 1 && S.janY !== S.yr) {
    S.janY = S.yr;
    const ex = squad(S.hc).filter(p => p.ce === S.yr + 1 && p.pre == null);
    msg(
      'Contracts and the Bosman rule',
      `${ex.length ? `These players' contracts run out on 30 June. Offer new terms or they leave on a free:\n${ex.map(p => `${nm(p)} (${posS(p)}, ${age(p)})`).join('\n')}\n\n` : ''}You can now agree pre-contracts with other clubs' players whose deals expire this summer. Look for "Contracts expiring" in Transfers.`,
      null,
      't'
    );
  }
  if (mo >= 1 && mo <= 4) {
    const s = xi(S.hc).str;
    for (const p of squad(S.hc))
      if (p.ce === S.yr + 1 && p.pre == null && !p.lo && !locked(p) && kr(p) >= s - 1 && rnd() < 0.04) {
        const cs = S.cl.filter(x => x.id !== S.hc && x.d <= c.d && willing(p, x));
        if (cs.length) {
          const to = pick(cs);
          p.pre = to.id;
          p.pw = demand(p, to);
          p.py = yrsPref(p);
          p.ls = false;
          msg(
            `${nm(p)} agrees to join ${to.nm}`,
            `${nm(p)} has signed a pre-contract with ${to.nm}. He will leave on a free transfer when his contract ends on 30 June.`,
            { k: 'pl', pid: p.id },
            't'
          );
        }
      }
  }
  if (c.bal < -od(c)) {
    S.conf = clamp(S.conf - 3, 0, 100);
    if (S.wk - S.odw >= 4 || S.wk < S.odw) {
      S.odw = S.wk;
      msg(
        'Board warning: overdraft',
        `The bank balance of ${money(c.bal)} is past the agreed overdraft limit of ${money(-od(c))}. The board expect you to raise money quickly. At this rate they will lose patience in about ${odWeeks()} week${odWeeks() > 1 ? 's' : ''}.`,
        null,
        'c'
      );
    }
  } else if (c.bal < -od(c) * 0.75 && (S.wk - (S.odv ?? -99) >= 6 || S.wk < S.odv)) {
    S.odv = S.wk;
    msg(
      'Board concern: overdraft',
      `The bank balance of ${money(c.bal)} is close to the agreed overdraft limit of ${money(-od(c))}. Go past it and the board's confidence will fall every week until the balance recovers. The Finances screen shows where the balance should be after the summer.`,
      null,
      'c'
    );
  }
  if (S.conf <= 0)
    sackMe(`The board of ${c.nm} have lost confidence in you and you have been relieved of your duties.`);
}
// The lowest division (older saves gain it at their next summer, so relegation into it is shown).
const LAST = DIV.length - 1;
// Promoted this season: top two, or the play-off winner. Older seasons with no play-offs: top three.
const upOf = (d, t) => {
  if (d === 0) return [];
  const w = poWinner(d);
  return w != null ? [...t.slice(0, 2), club(w)] : t.slice(0, 3);
};
// Did you meet the board's target? Promotion always counts when promotion was the target.
// Your honours this season, for your reputation: a title, promotion, a cup, a European cup.
function honPts(c, pos, pro) {
  let n = pos === 1 ? [2, 1.5, 1][c.d] || 1 : pro ? 1.5 : 0;
  if (S.cup) for (const k of ['l', 'c']) if (S.cup[k] && S.cup[k].rd[fin()]?.[0]?.w === S.hc) n += 1;
  if (S.eu && S.eu.yr === S.yr && S.eu.w === S.hc) n += 2;
  if (S.cw && S.cw.yr === S.yr && S.cw.w === S.hc) n += 1.5;
  return n;
}
const metT = (pos, pro) => pos <= S.tgt || (pro && S.tgt <= 3);
// Condition (p.fi; FIT in model.js) comes back by fiRec a day, for everyone, so between rounds
// each player's condition reads as at his next match.
export function recover(days) {
  for (const p of S.pl)
    if (p.fi != null) {
      const v = p.fi + fiRec(p) * days;
      if (v >= 100) delete p.fi;
      else p.fi = Math.round(v);
    }
}
export function review() {
  const h = seasonRecord(
      divs().map(d => standings(d)),
      upOf
    ),
    champs = `Champions: ${divs()
      .map(d => `${standings(d)[0].nm} (${DIV[d]})`)
      .join(', ')}.${[...cupLines(), ...euLines()].map(l => '\n' + l).join('')}`;
  if (S.hc < 0) {
    msg(
      'Season review',
      `A season out of the game. ${champs}\n\nThe awards:\n${awardLines(h).join('\n')}\n\nPress Start next season to move to the summer. Clubs change managers over the summer too: keep an eye on the Jobs list.`,
      null,
      'n'
    );
    return;
  }
  const c = me(),
    t = standings(c.d),
    pos = t.findIndex(x => x.id === S.hc) + 1,
    top = squad(S.hc).sort((a, b) => b.sg - a.sg)[0],
    pro = upOf(c.d, t).includes(c);
  msg(
    'Season review',
    `${c.nm} finished ${ord(pos)} in ${theDiv(c.d)}.\nThe board's target was: ${S.tgtT}. ${metT(pos, pro) ? 'They are pleased.' : 'They are disappointed.'}\nThere are no gates or TV money over the summer. If nothing changes, the bank balance will be about ${money(fcast())} when the new season starts (overdraft limit ${money(-od(c))}).${pro ? `\nPROMOTED to ${theDiv(c.d - 1)}${pos > 2 ? ' through the play-offs' : ''}!` : c.d > 0 && pos <= 6 ? '\nBeaten in the play-offs.' : ''}${c.d < LAST && pos >= 18 ? `\nRelegated to ${DIV[c.d + 1]}.` : ''}\nChampions: ${divs()
      .map(d => `${standings(d)[0].nm} (${DIV[d]})`)
      .join(', ')}.${[...cupLines(), ...euLines()]
      .map(l => '\n' + l)
      .join(
        ''
      )}${top && top.sg ? `\nYour top scorer: ${nm(top)} with ${top.sg}.` : ''}\n\nThe awards:\n${awardLines(h).join('\n')}\n\nEvery season is kept on the History screen (Table, History).\n\nPress Start next season to move to the summer. Contracts end on 30 June.`,
    null,
    'n'
  );
}
export function setTarget() {
  if (S.hc < 0) return;
  const c = me(),
    rk = S.cl
      .filter(x => x.d === c.d)
      .map(x => ({ id: x.id, s: xi(x.id).str }))
      .sort((a, b) => b.s - a.s),
    pr = rk.findIndex(x => x.id === c.id) + 1;
  const T =
    c.d > 0
      ? [
          [3, 2, 'Win promotion (top two)'],
          [8, 6, 'Reach the play-offs (top six)'],
          [14, 10, 'Finish in the top half'],
          [20, 17, 'Finish 17th or higher']
        ]
      : [
          [2, 1, 'Win the league'],
          [7, 6, 'Finish in the top six'],
          [14, 12, 'Finish 12th or higher'],
          [20, 17, 'Avoid relegation (17th or higher)']
        ];
  const x = T.find(r => pr <= r[0]);
  S.tgt = x[1];
  S.tgtT = x[2];
}
// Next season's budgets. Your board won't raise the wage budget past what the club can afford at
// ordinary crowds (if the bill is already above that, the budget stays at the bill).
// AI wage budgets: at most this share of what the club can afford.
export const AIW = 0.95;
// Summer pay rise at a rich club: this share of its rich() premium.
export const RAISE = 0.25;
// Promotion money: the board of a promoted club lift its wage budget to at least PROMO.wb of the
// new division's median and add PROMO.tv of a season's TV money there to the transfer budget.
export const PROMO = { wb: 0.85, tv: 0.25 };
function promoMoney(notes) {
  for (const x of S.cl) {
    if (x.pu !== S.yr) continue; // rollover has moved S.yr on by now
    const ws = S.cl
        .filter(o => o.d === x.d && o.pu !== S.yr)
        .map(o => o.wb)
        .sort((a, b) => a - b),
      med = ws[ws.length >> 1] || x.wb,
      wb0 = x.wb,
      add = roundFee(TV[x.d] * 38 * PROMO.tv);
    x.wb = Math.max(x.wb, r50(med * PROMO.wb));
    x.tb += add;
    if (x.id === S.hc)
      notes.push(
        `Promotion money: the board have added ${money(add)} to the transfer budget${x.wb > wb0 ? ` and raised the wage budget from ${money(wb0)} to ${money(x.wb)} a week` : ''} for life in ${theDiv(x.d)}.`
      );
  }
}
export function budgets(c) {
  const att = Math.min(c.cap, base(c)),
    b = bill(c.id),
    wb = Math.max(r50(b * (c.id === S.hc ? 1.06 : 1.02)), r50(wkIncome(c, att, PRICE[c.d]) * 0.6));
  // AI clubs: no more than they can afford, so a bill can't ratchet up summer after summer.
  c.wb =
    c.id === S.hc
      ? Math.max(r50(b), Math.min(wb, r50(afford(c, att, PRICE[c.d]))))
      : Math.min(r50(wb * (1 + rich(c))), r50(afford(c, att, PRICE[c.d]) * AIW));
  c.tb = c.bal > 0 ? roundFee(c.bal * (c.id === S.hc ? 0.45 : 0.5)) : 0;
}
export function rollover() {
  const eq = euQual(); // the champions, before the tables are cleared
  delete S.fs; // a new season's money counts in full
  // Older saves: Division Two is formed now, from 20 new clubs. They haven't played, so they're
  // ranked by reputation and the three strongest are elected to Division One.
  const fresh = !S.cl.some(x => x.d === LAST);
  if (fresh) genDiv(LAST);
  // Loans end: players go back before the summer's contracts and clauses (setC keeps the
  // season's games at the club he played for).
  // Your club's appearances and goals under you (before loans end: a loan player counts for you).
  const em = S.hc >= 0; // in a job (out of work, the summer is the world's alone)
  if (em) {
    for (const p of squad(S.hc)) tally(p, S.hc);
    trimTally(S.hc);
  }
  loanSummer();
  const notes = [];
  honBonus(notes); // last season's promotion and trophy bonuses (contract.js)
  const c = em ? me() : null,
    d0 = em ? c.d : 0,
    T = divs().map(d =>
      fresh && d === LAST ? S.cl.filter(x => x.d === d).sort((a, b) => b.rep - a.rep) : standings(d)
    ),
    pos = em ? T[c.d].findIndex(x => x.id === S.hc) + 1 : 0,
    pro = em && upOf(c.d, T[c.d]).includes(c),
    rel = em && c.d < LAST && pos >= 18,
    gap = summerWks(S.yr),
    qs = {};
  T.forEach((t, d) => t.forEach((x, i) => (qs[x.id] = (19 - i) / 19)));
  T.forEach((t, d) => {
    if (d < LAST) t.slice(17).forEach(x => (qs[x.id] = 0.85));
    upOf(d, t).forEach(x => (qs[x.id] = 0.15));
  });
  summer(gap);
  T.forEach((t, d) => {
    if (fresh && d === LAST) return;
    t.forEach((x, i) => {
      const pz = (20 - i) * PZ[d];
      x.bal += pz;
      if (x.id === S.hc) S.f.prize += pz;
      x.rep = clamp(x.rep + (10.5 - (i + 1)) * 0.05, 1, 20);
    });
  });
  if (em && c.sp && c.sp.k === 't' && metT(pos, pro)) {
    c.bal += c.sp.b;
    book('spon', c.sp.b);
    notes.push(`${c.sp.nm} paid a bonus of ${money(c.sp.b)} for meeting the board's target.`);
  }
  for (const x of S.cl) for (let i = 0; i < gap; i++) weekly(x, false);
  if (em)
    S.conf = clamp(
      S.conf +
        (metT(pos, pro) ? 10 + Math.max(0, S.tgt - pos) * 2 : -5 - (pos - S.tgt) * 5) +
        (pro ? 25 : 0) -
        (rel ? 10 : 0),
      0,
      100
    );
  // Managers: AI boards' summer verdicts, and your reputation from the season (manager.js).
  if (S.mg) mgSummer(T, upOf);
  earn(gap); // your wage (and any pay-off owed) over the summer
  repSummer(c, em ? S.tgt - pos : 0, em ? honPts(c, pos, pro) : 0);
  // A relegated manager the board keep gets a fresh start (they decide below whether to keep you).
  if (rel && S.conf > 0) S.conf = Math.max(S.conf, 30);
  for (const x of S.cl) if (x.pc && !--x.pc) delete x.pc;
  // Three down and three up between each pair of divisions. Relegation clauses: every contract at
  // a relegated club pays 25% less. Only clubs leaving the Premier Division get parachute payments.
  const down = T.map((t, d) => (d < LAST ? t.slice(17) : [])),
    up = T.map((t, d) => upOf(d, t));
  down.forEach((l, d) =>
    l.forEach(x => {
      const b0 = bill(x.id);
      for (const p of squad(x.id)) p.w = r50(p.w * 0.75);
      if (x.id === S.hc)
        notes.push(
          `Relegation clauses: every contract pays 25% less in ${DIV[d + 1]}, so the wage bill falls from ${money(b0)} to ${money(bill(x.id))} a week.`
        );
      if (d === 0) x.pc = 2;
      else delete x.pc;
      x.d = d + 1;
      x.rep = Math.max(1, x.rep - 1);
      x.tp = Math.min(x.tp, PRICE[d + 1] + 4);
    })
  );
  up.forEach((l, d) =>
    l.forEach(x => {
      delete x.pc;
      x.d = d - 1;
      x.rep = Math.min(20, x.rep + 1.2);
      x.pu = S.yr + 1; // promoted for this season (promotion money, first pick in the market)
      x.tp = Math.max(x.tp, PRICE[d - 1] - 4);
    })
  );
  if (fresh)
    msg(
      `${DIV[LAST]} is formed`,
      `The league has grown to three divisions. Twenty clubs make up the new ${DIV[LAST]}; ${andList(up[LAST].map(x => x.nm))} have been elected to ${DIV[LAST - 1]} in place of ${andList(down[LAST - 1].map(x => x.nm))}. Three clubs now go up and three come down between each division, and both cups take in all 60 clubs.`,
      null,
      'n'
    );
  for (const m of S.msg)
    if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'The bid lapsed over the summer.';
  // The season's record: a row for each club he played for (seasonRows; a player released during
  // it and still unsigned keeps his, under the club that let him go). Twelve seasons are kept.
  for (const p of S.pl)
    if (p.sa || p.rn) {
      const rs = seasonRows(p);
      if (!rs.length) continue;
      (p.ss || (p.ss = [])).push(
        ...rs.map(([c, a, g, v, as]) => [S.yr, c, a, g, Math.round(v * 10) / 10, as])
      );
      while (p.ss[0][0] <= S.yr - 12) p.ss.shift();
    }
  const ends = new Map(); // AI clubs' ending contracts, decided below
  for (const p of S.pl) {
    if (p.pre != null) {
      const to = p.pre,
        from = p.c,
        y = p.py || 2,
        w = p.pw || demand(p, club(to));
      if (to === S.hc) notes.push(`${nm(p)} arrives on a free transfer from ${club(from).nm}.`);
      if (from === S.hc) notes.push(`${nm(p)} leaves for ${club(to).nm} on a free transfer.`);
      (p.h || (p.h = [])).push({
        d: '1.7.' + String(S.yr + 1).slice(2),
        f: from >= 0 ? club(from).nm : '',
        to: club(to).nm,
        fee: 0,
        b: 1
      });
      setC(p, to);
      p.w = w;
      p.ce = S.yr + 1 + y;
      p.js = S.yr + 1;
      p.jd = Date.UTC(S.yr + 1, 6, 1);
      if (to === S.hc && S.sl) S.sl = S.sl.filter(id => id !== p.id);
      // Your extras: those agreed in a pre-contract with you start now; leaving you ends yours.
      if (to === S.hc || from === S.hc) setExtras(p, to === S.hc ? p.px || null : null);
      delete p.pre;
      delete p.pw;
      delete p.px;
      delete p.py;
      p.ls = false;
      continue;
    }
    if (p.c >= 0 && p.ce <= S.yr + 1) {
      if (p.c === S.hc) {
        notes.push(`${nm(p)} leaves at the end of his contract.`);
        toFree(p, 'end');
      } else if (isBg(club(p.c))) bgRenew(p);
      else {
        if (!ends.has(p.c)) ends.set(p.c, []);
        ends.get(p.c).push(p);
      }
    }
  }
  // AI clubs decide on their ending contracts together, best first. A club that can't pay its way
  // lets fringe players go rather than renew them. A veteran (VET.age) still up to the squad's
  // middle gets a year at a time; while the club would otherwise have fewer than SELL.keep
  // players it keeps anyone within VET.short of the middle (up to VET.max).
  for (const [cid, ps] of ends) {
    const c = club(cid),
      all = squad(cid),
      sq = all.map(x => x.r).sort((a, b) => a - b),
      med = sq[sq.length >> 1] || 0,
      poor = overW(c);
    let n = all.length - ps.length;
    for (const p of ps.sort((a, b) => b.r - a.r)) {
      const ag = age(p),
        ok =
          (ag < VET.age ? p.r >= med - 0.5 : ag <= VET.max && p.r >= med) ||
          (n < SELL.keep && ag <= VET.max && p.r >= med - VET.short);
      if (ok && rnd() < 0.85 && !(poor && !key(p))) {
        p.ce = ag >= VET.age ? S.yr + 2 : S.yr + 3 + (rnd() < 0.5 ? 1 : 0);
        p.w = r50(Math.max(p.w * RENEW.cut, wageFor(kr(p)) * DM[c.d] * (1 + rich(c))));
        n++;
      } else toFree(p, 'end');
    }
  }
  S.yr++;
  S.wk = 0;
  for (const p of S.pl) develop(p, 0.25);
  // The season's biggest improvers at your club, then a fresh count for the new season.
  const imp = S.pl.filter(p => p.c === S.hc && p.dv >= 0.25).sort((a, b) => b.dv - a.dv);
  if (imp.length)
    notes.push(
      `Most improved: ${imp
        .slice(0, 3)
        .map(p => `${nm(p)} (+${p.dv.toFixed(1)})`)
        .join(', ')}.`
    );
  for (const p of S.pl) {
    delete p.dv;
    delete p.sf; // friendlies played (friendly.js)
  }
  const bar = starMid(0),
    gone = [];
  S.pl = S.pl.filter(p => {
    const ag = age(p);
    const pr =
      ag >= 34 ? 0.35 + (ag - 34) * 0.2 : p.c < 0 && ag >= 32 ? 0.3 : p.c < 0 && p.r < 7.5 ? 0.25 : 0;
    if (rnd() < pr) {
      if (p.c === S.hc) notes.push(`${nm(p)} has retired.`);
      gone.push(p);
      return false;
    }
    return true;
  });
  // Regens: the best of them come back as youngsters (regen.js), in place of a graduate.
  const rg = regenDue(gone, bar);
  if (rg.length) notes.push(retireNote(rg));
  for (const x of S.cl) {
    const due = takeRegens(x.id),
      k = Math.max(due.length, GRAD.n + (rnd() < GRAD.p ? 1 : 0));
    for (let i = 0; i < k; i++) {
      const y = addYouth(x, due[i]);
      if (x.id === S.hc) notes.push(`Youth team graduate: ${nm(y)} (${posS(y)}, ${age(y)}).`);
    }
  }
  // Background leagues: their summer, or (older saves) they start now.
  if (S.bg) bgSummer();
  const add = missing();
  if (add.length) {
    genBg(add);
    if (add.includes('SCO'))
      notes.push(
        'Scottish football: the four Scottish divisions are now followed too. Their players can be scouted and signed, but little is known about them in England. Send a scout to find out more.'
      );
    const sc = add.filter(lg => lg !== 'SCO').map(lg => BG.lg[lg].nm);
    if (sc.length)
      notes.push(
        `${andList(sc)}: their leagues are now followed too, 14 clubs each with no promotion or relegation. Their players are cheap and you know a little about them; a scout there costs more and takes a week longer.`
      );
  }
  euSummer(notes); // after the leagues, so an older save's Scottish clubs keep their usual ids
  // Too many free agents: those still unsigned at VET.free or over retire first, oldest first,
  // then the weakest. (Cutting only the weakest made the summer a talent filter: the English
  // game grew about 2.5 points stronger and much younger over ten seasons.)
  const old = p => age(p) >= VET.free,
    fr = S.pl
      .filter(p => p.c < 0)
      .sort((a, b) => old(b) - old(a) || (old(a) ? age(b) - age(a) : 0) || a.r - b.r);
  if (fr.length > VET.pool) {
    const cut = new Set(fr.slice(0, fr.length - VET.pool).map(p => p.id));
    S.pl = S.pl.filter(p => !cut.has(p.id));
  }
  let fa = Math.min(fr.length, VET.pool);
  while (fa++ < VET.gen) genFree();
  rusty(); // a new season: everyone back to pre-season sharpness
  const newSp = summerSpon(qs);
  for (const x of S.cl) {
    x.t = [0, 0, 0, 0, 0, 0, 0];
    if (x.id !== S.hc) {
      const sq = squad(x.id).sort((a, b) => a.r - b.r);
      while (sq.length > 28) toFree(sq.shift(), 'rel');
    }
    budgets(x);
  }
  promoMoney(notes);
  staffSummer(notes);
  for (const x of S.cl) if (x.id !== S.hc) aiSurplus(x);
  // Money sink: players at a rich Premier club want a share of its money (see rich()).
  for (const x of S.cl) {
    const k = rich(x) * RAISE;
    if (k) for (const p of S.pl) if (p.c === x.id && !p.lo) p.w = r50(p.w * (1 + k));
  }
  // Gems: a few overlooked players become under-rated (playing gets them noticed: repStep).
  for (const p of S.pl) if (p.sa < 10 && gemRoll(p, S.yr)) p.pr = Math.min(kr(p), p.r - REP.gem);
  for (const p of S.pl) {
    delete p.sp; // after the summer's moves, which would cut last season's totals again
    p.sa = 0;
    p.sg = 0;
    delete p.as;
    delete p.cs;
    p.rt = 0;
    p.rn = 0;
    delete p.ca;
    delete p.cg;
    delete p.cu;
    delete p.fi; // fresh after the summer
  }
  cardSummer();
  S.lf = S.f;
  S.f = blankF();
  S.my = [];
  S.cm = [];
  genFx();
  startCups();
  startEu(eq);
  clearKC();
  if (em) ccSummer(rel, pro, d0); // relegation and no-promotion release clauses (contract.js)
  setTarget();
  if (em && S.conf <= 0)
    sackMe(
      `After finishing ${ord(pos)}, the board of ${c.nm} have decided to make a change. You have been sacked.`
    );
  // Your contract has run out (no new one offered, or you turned it down): you leave, your name intact.
  if (S.hc >= 0 && S.mc && S.mc.ce <= S.yr)
    sackMe(
      `Your contract at ${c.nm} ran out on ${endY(S.mc.ce)}${S.mc.no ? ' and you turned down the new one' : ', and the board did not offer a new one'}. You leave with your reputation intact.`,
      'end'
    );
  if (S.hc < 0) {
    msg(
      `The ${S.yr}/${String(S.yr + 1).slice(2)} season`,
      `A new season starts, and you are still out of work. Clubs that make a bad start often change their manager in the autumn: watch the Jobs list.${notes.length ? '\n\nSummer news:\n' + notes.join('\n') : ''}`,
      null,
      'n'
    );
    return;
  }
  const att = Math.min(c.cap, base(c)),
    ok = afford(c, att, PRICE[c.d]),
    bl = bill(S.hc),
    money2 = [];
  if (rel && c.pc === 2)
    money2.push(
      `Relegation brings a parachute payment of ${money(TV[0] / 2)} for each league match this season and ${money(TV[0] / 4)} next season. The overdraft limit starts at ${money(-od(c))} and steps down evenly to ${money(-(1.5e5 + c.rep * 3e4))} by the end of the season, so there's time to bring the wage bill down.`
    );
  if (bl > ok)
    money2.push(
      `The wage bill of ${money(bl)} a week is above the ${money(r50(ok))} the club can afford at ordinary crowds, so the board won't raise the wage budget. Sell or release players before you add wages.`
    );
  if (newSp)
    money2.push(
      `${S.so && S.ko ? 'Sponsorship and kit supplier offers are' : S.so ? 'Three sponsorship offers are' : 'Three kit supplier offers are'} waiting on the Finances screen.`
    );
  msg(
    `Welcome to the ${S.yr}/${String(S.yr + 1).slice(2)} season`,
    `${pro ? `${c.nm} have been promoted to ${theDiv(c.d)}.\n` : ''}${rel ? `${c.nm} have been relegated to ${DIV[c.d]}.\n` : ''}The board have set a transfer budget of ${money(c.tb)} and a wage budget of ${money(c.wb)} a week.\nTarget: ${S.tgtT}.\nBoard confidence: ${Math.round(S.conf)}/100.${money2.length ? '\n\n' + money2.join('\n') : ''}${notes.length ? '\n\nSummer news:\n' + notes.join('\n') : ''}`,
    null,
    'n'
  );
  const wid = S.mid;
  cupIntro();
  euIntro();
  S.ui.open = wid;
}
export const DEV = { games: 15, pt: 1.15 };
// Development comes a quarter of a year at a time (s = 0.25): in the season at DEVW and in the
// summer. Young players close a share k of the gap to their potential a year, taken so that four
// quarters close the same share as one whole year did; the coach (coF, deF, coA) moves it.
export const DEVW = [14, 24, 34];
// ag: his age at the coming summer, when the yearly step used to come, so the in-season
// quarters follow the same age curve.
// The training focus a player works under: yours for your squad, Balanced everywhere else.
export const focusOf = p => (S.hc >= 0 && p.c === S.hc && TRN[S.tf] ? S.tf : 'B');
export function develop(p, s = 1, ag = age(p)) {
  const q = sQ(p.c, 'co'),
    r0 = p.r,
    T = TRN[focusOf(p)];
  let g;
  if (ag <= 23) {
    let k = ag <= 20 ? 0.3 + rnd() * 0.25 : 0.2 + rnd() * 0.25;
    // Playing time: 15 or more league games (in the season so far, pro rata) develops faster.
    const sf = S.wk >= 4 && S.wk <= LW ? (S.wk - 3) / (LW - 3) : 1;
    if (p.rn >= DEV.games * sf) k *= DEV.pt;
    if (T.young && ag <= 21) k *= T.young;
    k = Math.min(0.95, k * coF(q));
    g = (p.pa - p.r) * (1 - (1 - k) ** s);
  } else {
    // A part-season step: the year's trend times s, its random swing times the square root of s,
    // so four quarters spread players as widely as one yearly step did.
    const [m, sd] =
      ag <= 28
        ? [coA(q), 0.35]
        : ag <= 30
          ? [-0.2 * deF(q), 0.3]
          : ag <= 32
            ? [-0.6 * deF(q), 0.3]
            : [-1.1 * deF(q), 0.4];
    g = (T.prime ? m * (m > 0 ? T.prime : T.old) : m) * s + gauss() * sd * Math.sqrt(s);
  }
  g += (p.a[A.det] - 11) * 0.02 * s;
  const w = W[p.p],
    ok = i => !FIXED.includes(i) && !(GKONLY.includes(i) && p.p !== 'G'),
    base = i => (w[i] > 0 ? 1.15 : 0.5);
  // A focus: its attributes by TRN.up, the rest by ko, chosen so that his expected ability change
  // (the attributes weighted for his position, W) is as under Balanced: the focus reshapes a
  // player rather than making him better. Attributes his position doesn't weigh grow freely.
  let ko = 1;
  if (T.at) {
    let all = 0,
      foc = 0;
    for (let i = 0; i < AT.length; i++)
      if (ok(i)) {
        all += base(i) * w[i];
        if (T.at.includes(i)) foc += base(i) * w[i];
      }
    ko = all > foc ? Math.max(0.2, (all - TRN.up * foc) / (all - foc)) : 1;
  }
  for (let i = 0; i < AT.length; i++) {
    if (!ok(i)) continue;
    let d = g * base(i) * (T.at ? (T.at.includes(i) ? TRN.up : ko) : 1) * (0.5 + rnd());
    if (ag >= 30 && (i === A.pac || i === A.sta)) d -= rnd() * 1.2 * s * deF(q) * (T.dec || 1);
    if (ag >= 32 && i === A.str) d -= rnd() * 0.6 * s * deF(q);
    const f = Math.floor(d);
    p.a[i] = clamp(p.a[i] + f + (rnd() < d - f ? 1 : 0), 1, 20);
  }
  p.r = rate(p);
  if (p.c === S.hc) p.dv = Math.round(((p.dv || 0) + p.r - r0) * 100) / 100;
  if (ag >= 24) p.pa = p.r;
  else p.pa = Math.max(p.pa, p.r);
  notePeak(p);
  repStep(p, s, S.wk >= 4 && S.wk <= LW ? (S.wk - 3) / (LW - 3) : 1);
}
// Your name as manager (shown in the header and the board's messages). Empty names are refused.
export function setMgr(name) {
  const n = String(name || '')
    .trim()
    .slice(0, 24);
  if (!n) return false;
  S.mgr = n;
  return true;
}
export const classicTb = c => roundFee(c.rep * START.classic.tbRep);
// mode 'classic': the original small-club start (see START); 'club': any club, on its own money.
export function startCareer(cid, name, mode = 'classic') {
  const n = String(name || '').trim() || 'The Gaffer';
  S.hc = cid;
  S.mgr = n.slice(0, 24);
  const c = me();
  S.hi = []; // history starts now (an older save has none; see migrate)
  // The club's manager makes way (manager.js); your name is as good as the club you start at.
  const m0 = mgOf(cid);
  if (m0) m0.c = -1;
  startRep(c);
  S.sp = [{ c: cid, n: c.nm, y0: S.yr, w0: S.wk }];
  S.mc = { w: mgW(c, S.mrep), ce: S.yr + MC.yb }; // your contract (manager.js)
  S.ern = 0;
  delete S.pof;
  initStaff();
  if (mode === 'classic') {
    c.tb = classicTb(c);
    c.bal = Math.max(c.bal, roundFee(c.tb * START.classic.balX));
  }
  c.wb = r50(bill(cid) * START.wbX);
  setTarget();
  startFin();
  S.fv = 1;
  msg(
    `Welcome to ${c.nm}`,
    `Welcome, ${S.mgr}. The board have given you a transfer budget of ${money(c.tb)} and a wage budget of ${money(c.wb)} a week. The current wage bill is ${money(bill(cid))}.\nTheir target for the season: ${S.tgtT}.\nThe first match is on ${fmtD(wkDate(S.yr, 4))}, so use pre-season to strengthen the squad. Free agents can be signed at any time, and players in the last year of their contracts come cheap.\nKeep the bank balance above ${money(-od(c))} or the board will run out of patience. Your contract runs to ${endY(S.mc.ce)} at ${money(S.mc.w)} a week.\n\nBefore the first match:\n- Finances: pick one of the three sponsorship offers (the board choose for you if you don't).${S.st && !S.st.as ? '\n- Staff: hire an assistant manager for a report on each opponent.' : ''}\n- Squad: check the team and its weakest spot, then look on Transfers for players within your budget.\n- Continue plays the week; each match day shows your opponent before kick-off.`,
    null,
    'c'
  );
  S.hv = 1;
  S.ui.td = c.d;
  const wid = S.mid;
  cupIntro();
  euIntro(true);
  S.ui.v = 'inbox';
  S.ui.open = wid;
}
