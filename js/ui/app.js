import { A, CT, DAY, DIV, END } from '../core/data.js';
import { bonusW, budB, clauseFee, insists } from '../core/contract.js';
import { answerPoach, answerRise } from '../core/ambition.js';
import {
  bestOffers,
  bidAccept,
  noRenew,
  bidCounter,
  bidReject,
  tbFree,
  listFor,
  minPrice,
  negotiate,
  offerResp,
  pending,
  release,
  topDown,
  topUp,
  unlist
} from '../core/market.js';
import { CUP, midweek, myNext, venue } from '../core/cup.js';
import { poOf } from '../core/playoff.js';
import { answerReq, pickCap } from '../core/morale.js';
import { PJ, askBoard, chooseKit, chooseSpon, fcast, pjCost, pjGain, startPj } from '../core/finance.js';
import { standings } from '../core/match.js';
import {
  askOf,
  byId,
  club,
  demand,
  moTalk,
  freeFrom,
  locked,
  me,
  msg,
  nm,
  priceWhy,
  toggleShort,
  value,
  wageFit,
  yrsPref
} from '../core/model.js';
import { clamp, r50 } from '../core/rng.js';
import { SV, clearSave, loadSave, migrate, readSave, save, saveInfo, saveName } from '../core/save.js';
import {
  LOAN,
  buyOut,
  endLoan,
  loanAccept,
  loanFee,
  loanResp,
  need,
  optPrice,
  pct,
  startLoan
} from '../core/loan.js';
import { advance, oppOf, setMgr, startCareer, upNext } from '../core/season.js';
import { vPre } from './views/pre.js';
import { S, setS } from '../core/state.js';
import { clearKC, lineup, pickForMe, restTired, setAuto, setFm, swap, tired } from '../core/team.js';
import { andList, fmtD, money, now, ord, roundFee, wkDate } from '../core/util.js';
import { genWorld, setUsed } from '../core/world.js';
import { $, closeModal, esc, modal, okBtn } from './dom.js';
import { vFin } from './views/finances.js';
import { vGame, vNew, vOver } from './views/home.js';
import { jobOffers, vJobs } from './views/jobs.js';
import { jobCard, moments, snap, vMoment } from './views/moment.js';
import { accept, apply, conNo, conYes, decline, noMove, repWord } from '../core/manager.js';
import { inGame, out, resign, sackMe } from '../core/jobs.js';
import { vInbox } from './views/inbox.js';
import { vFix, vTable } from './views/league.js';
import { vPlayer } from './views/player.js';
import { pickCard, vSquad } from './views/squad.js';
import { SPEED, htKey, htPlan, htSubs, live, vMatch } from './views/match.js';
import { vStaff } from './views/staff.js';
import { RN, hire, payOff, renW, renWhy, renew, sack, snm } from '../core/staff.js';
import { assign, sendList, sendTo } from '../core/scout.js';
import { cmOf, endOf } from '../core/commentary.js';
import {
  TFD,
  af,
  afLab,
  curSearch,
  freeSc,
  saved,
  tfDef,
  trRes,
  useTpl,
  vTransfers
} from './views/transfers.js';
import { arrange, callOff } from '../core/friendly.js';

export const NAV = [
  ['inbox', 'Inbox'],
  ['squad', 'Squad'],
  ['staff', 'Staff'],
  ['transfers', 'Transfers'],
  ['finances', 'Finances'],
  ['table', 'Table'],
  ['fixtures', 'Fixtures'],
  ['jobs', 'Jobs'],
  ['game', 'Game']
];
// Out of work: no club screens.
const NAVO = new Set(['inbox', 'table', 'fixtures', 'jobs', 'game']);
let peeked = null; // the element the squad screen's player card is showing (pickCard)
export function render() {
  const ng = !inGame() || S.over,
    lv = !ng && live(),
    ow = out();
  document.body.classList.toggle('nohelp', !!S.nhl);
  // A career not yet copied counts its days from when it was first seen (see dlDue).
  if (!ng && !(S.dk && (S.dk.t || S.dk.f))) S.dk = { f: Date.now() };
  // While your match plays out, the menu and Continue are hidden so the result isn't given away.
  $('#hd').hidden = ng;
  $('#nv').hidden = ng || lv;
  $('#cb').hidden = ng || lv;
  if (S.over) {
    $('#mn').innerHTML = vOver();
    return;
  }
  if (ng) {
    $('#mn').innerHTML = vNew();
    return;
  }
  if (ow && !NAVO.has(S.ui.v)) S.ui.v = 'jobs';
  const un = S.msg.filter(m => !m.rd).length;
  if (ow) {
    $('#cn').textContent = S.mgr;
    $('#cs').innerHTML = ['Out of work', 'Reputation: ' + repWord(S.mrep ?? 0)]
      .map(x => `<span>${esc(x)}</span>`)
      .join(' · ');
  } else {
    const c = me(),
      pos = standings(c.d).findIndex(x => x.id === S.hc) + 1;
    $('#cn').textContent = c.nm;
    $('#cs').innerHTML = [
      DIV[c.d],
      lv ? S.ui.mq.pos : S.wk >= 4 ? ord(pos) : 'Pre-season',
      'Balance ' + money(lv ? S.ui.mq.bal : c.bal),
      'Manager: ' + S.mgr
    ]
      .map(x => `<span>${esc(x)}</span>`)
      .join(' · ');
  }
  $('#dt').textContent = fmtD(now());
  $('#nvb').innerHTML = NAV.filter(([k]) => !ow || NAVO.has(k))
    .map(
      ([k, l]) =>
        `<button class="bt${S.ui.v === k || (k === 'transfers' && S.ui.v === 'player' && S.ui.prev === 'transfers') ? ' on' : ''}" data-a="view" data-v="${k}"${keyOf(k) ? ` title="Key: ${keyOf(k)}" aria-keyshortcuts="${keyOf(k)}"` : ''}>${l}${k === 'inbox' && un ? ` (${un})` : ''}</button>`
    )
    .join('');
  const nr = S.wk + 1 - 4,
    c = ow ? null : me();
  let nx = '';
  if (ow) {
    const n = jobOffers().length;
    nx = n
      ? `<b>${n} job offer${n > 1 ? 's' : ''}</b> waiting on the Jobs screen`
      : '<b>Out of work.</b> Continue to let the weeks pass while you wait for offers';
  } else if (S.wk >= END) nx = '<b>Season over.</b> Next: the summer';
  else if (nr >= 38) {
    // After the last league round: your next play-off match, or the wait for the summer.
    const po = poOf(S.hc);
    if (po) {
      const { t, k } = po,
        leg = t.r.length,
        h = k === 'f' ? null : leg ? t.h : t.a,
        opp = t.h === S.hc ? t.a : t.h;
      nx = `Next: <b>${esc(club(opp).nm)} (${h == null ? 'neutral' : h === S.hc ? 'H' : 'A'})</b> · ${k === 'f' ? 'Play-off final' : `Play-off semi-final, ${leg ? 'second' : 'first'} leg`} · ${fmtD(wkDate(S.yr, S.wk + 1))}`;
    } else nx = `<b>League season over.</b> Play-offs until ${fmtD(wkDate(S.yr, END))}, then the summer`;
  } else if (nr < 0) nx = `<b>Pre-season</b> · First match ${fmtD(wkDate(S.yr, 4))}`;
  else {
    const f = S.fx[c.d][nr].find(m => m.includes(S.hc));
    const h = f[0] === S.hc;
    nx = `Next: <b>${esc(club(h ? f[1] : f[0]).nm)} (${h ? 'H' : 'A'})</b> · ${fmtD(wkDate(S.yr, S.wk + 1))}`;
  }
  // A cup tie on the Wednesday before goes first.
  const cn = !ow && myNext();
  if (cn && cn.wk === S.wk + 1) {
    const [h, a] = venue(cn.t);
    nx = `Next: <b>${esc(club(h === S.hc ? a : h).nm)} (${h === S.hc ? 'H' : 'A'})</b> · ${CUP[cn.k].sn} · ${fmtD(midweek(cn.wk))}${nx.startsWith('Next: ') ? `<br>Then ${nx.slice(6)}` : ''}`;
  }
  // Between a midweek cup tie and Saturday (S.hw): Saturday's match.
  const up = S.hw && upNext();
  if (up)
    nx = `Next: <b>${esc(club(oppOf(up)).nm)} (${up.h == null ? 'neutral' : up.h === S.hc ? 'H' : 'A'})</b> · ${esc(up.lab)} · ${fmtD(up.t)}`;
  $('#nx').innerHTML = nx;
  {
    const n = pending().length;
    $('#go').textContent = n
      ? `Reply to ${n} offer${n > 1 ? 's' : ''}`
      : S.ui.v === 'pre'
        ? 'Kick off'
        : S.wk >= END && !S.hw
          ? 'Start next season'
          : 'Continue';
  }
  const V = {
    inbox: vInbox,
    squad: vSquad,
    player: vPlayer,
    transfers: vTransfers,
    finances: vFin,
    table: vTable,
    fixtures: vFix,
    jobs: vJobs,
    game: vGame,
    match: vMatch,
    pre: vPre,
    staff: vStaff
  };
  // A big moment (views/moment.js) fills the screen until Carry on; never over a match replay.
  if (!lv && S.ui.v !== 'match' && S.ui.bmq && S.ui.bmq.length) {
    $('#nv').hidden = true;
    $('#cb').hidden = true;
    $('#mn').innerHTML = vMoment(S.ui.bmq[0]);
    return;
  }
  $('#mn').innerHTML = (lv ? '' : saveWarn()) + (V[S.ui.v] || vInbox)();
  peeked = null;
  // The squad screen's player card sits just above the Continue bar.
  document.documentElement.style.setProperty('--cbh', `${$('#cb').hidden ? 0 : $('#cb').offsetHeight}px`);
}
// While saving fails, every screen says so (save.js SV).
// The browser keeps the only copy of a career, and some (Safari) clear a site's data after it
// goes unused for a while: every DLWAIT days without a downloaded copy, a reminder (S.dk: t the
// last download or copied code, f when this career was first seen without one, z snoozed until;
// real time, not game time, so it lives here and never in core).
const DLWAIT = 3; // days (DAY, data.js, is a day in milliseconds)
function dlDue() {
  const k = S.dk || {},
    t = Date.now();
  return inGame() && t - (k.t || k.f || t) >= DLWAIT * DAY && t >= (k.z || 0);
}
function dlNag() {
  if (!dlDue()) return '';
  const k = S.dk || {},
    d = Math.floor((Date.now() - (k.t || k.f)) / DAY);
  return `<p class="savew dln" role="status"><b>Keep a copy of your career.</b> It is stored only in this browser, and a browser can clear a site's data. ${k.t ? `Your last copy is ${d} days old.` : 'You have not downloaded a copy yet.'} <button class="bt go" data-a="dl">Download a copy</button> <button class="bt" data-a="dlz">Remind me tomorrow</button></p><p class="resp dlr" aria-live="polite"></p>`;
}
function saveWarn() {
  if (!SV.err) return dlNag();
  const last = SV.at
    ? `The last save is from ${fmtD(SV.at)}.`
    : 'Nothing from this career has been saved yet.';
  return `<p class="savew" role="alert"><b>Your game isn't being saved.</b> ${SV.err === 'full' ? "The browser's storage for this site is full." : "The browser won't store it (a private window can do this)."} ${last} Keep this tab open, or download a save file: closing it loses everything since then. <button class="bt" data-a="dl">Download save file</button></p><p class="resp dlr" aria-live="polite"></p>`;
}
export function openOffer(pid) {
  const p = byId(pid),
    c = me(),
    a = askOf(p),
    v = value(p),
    wf = wageFit(p);
  modal(
    `Bid for ${nm(p)}`,
    `<p>${esc(club(p.c).nm)} want <b class="v">${money(a)}</b> for him${a !== v ? `. His value is ${money(v)}: ${esc(andList(priceWhy(p)))}` : ''}. They might take a little less. ${a * 0.8 > c.tb ? `Even with a discount, that's beyond your ${money(c.tb)} budget.` : `Your budget is ${money(c.tb)}.`}</p><p class="small mut">He'd want about ${money(wf.w)} a week. ${wf.fits ? `That fits your wage budget (${money(wf.spare)} a week spare).` : `That's ${money(wf.w - Math.max(0, wf.spare))} a week more than your wage budget allows.`}</p><form id="f-offer" data-id="${p.id}"><label for="fee">Your bid in pounds</label><input id="fee" type="number" inputmode="numeric" min="0" step="5000" value="${Math.min(a, c.tb)}"><div class="row"><button class="bt go" type="submit">Make bid</button><button class="bt" type="button" data-a="close">Cancel</button></div><p id="fr" class="resp" aria-live="polite"></p></form>`
  );
}
export function openTerms() {
  const g = S.ng,
    p = byId(g.pid),
    c = me(),
    dm = demand(p, c),
    pref = yrsPref(p),
    ends = y => (g.k === 'renew' || g.k === 'pre' ? S.yr + 1 + y : S.yr + y),
    mf = moTalk(p, c),
    own = p.c === S.hc,
    // His morale moves the demand (MOT in model.js): say which way.
    mn =
      Math.abs(mf - 1) < 0.02
        ? ''
        : mf < 1
          ? own
            ? ' He is happy here, so he is asking a little less.'
            : ` He is unhappy at ${club(p.c).nm}, so he is asking a little less to move.`
          : own
            ? ' He is unhappy, so he is asking for more.'
            : ` He is happy at ${club(p.c).nm}, so it takes a little more to move him.`;
  modal(
    `Contract talks: ${nm(p)}`,
    `<p>${g.k === 'pre' ? 'Pre-contract: he would join on 1 July. ' : g.fee ? `Fee agreed: ${money(g.fee)}. ` : ''}His agent is asking for about <b class="v">${money(dm)}</b> a week on a ${pref}-year deal.${mn}</p><p class="mut small" id="wbl">Wage bill ${money(budB())} of ${money(c.wb)} budget${bonusW() ? ', with bonuses' : ''}${g.k === 'renew' ? `. He earns ${money(p.w)} now` : ''}.</p><form id="f-terms"><label for="tw">Weekly wage in pounds</label><input id="tw" type="number" inputmode="numeric" min="50" step="50" value="${r50(dm * 0.9)}"><label for="ty">Contract length</label><select id="ty">${[1, 2, 3, 4, 5].map(y => `<option value="${y}"${y === pref ? ' selected' : ''}>${y} year${y > 1 ? 's' : ''} (to 30.6.${String(ends(y)).slice(2)})</option>`).join('')}</select>${extrasForm(p)}<div class="row"><button class="bt go" type="submit">Offer contract</button><button class="bt" type="button" data-a="walk">Walk away</button></div><p id="tr" class="resp" aria-live="polite"></p></form>`
  );
}
const r50x = v => (v ? r50(v) : 0);
// The optional extras in contract talks (contract.js): a signing-on fee from the transfer
// budget, appearance and goal bonuses, a release clause. He takes a lower wage for them.
function extrasForm(p) {
  const x = S.ui.ngx || {},
    rc = CT.rc
      .map(
        ([m, d]) =>
          `<option value="${m}"${x.rc === m ? ' selected' : ''}>${money(clauseFee(p, m))}: ${m}x value, ${Math.round(d * 100)}% off</option>`
      )
      .join('');
  const prem = me().d === 0,
    cc = ['r', ...(prem ? [] : ['n'])]
      .flatMap(k =>
        CT.cc[k].map(
          ([m, d]) =>
            `<option value="${k}:${m}"${x.cc === `${k}:${m}` ? ' selected' : ''}>${k === 'r' ? 'If relegated' : 'If not promoted'}: ${money(clauseFee(p, m))}, ${Math.round(d * 100)}% off</option>`
        )
      )
      .join(''),
    pre = S.ng.k === 'pre',
    must = insists(p);
  return `<details class="ctx"${S.ui.ngx || must ? ' open' : ''}><summary>Extras: ${pre ? '' : 'signing-on fee, '}bonuses, release clauses</summary>${must ? `<p class="small"><b>He insists on a release clause</b> (either kind) before he will join a club at your level.</p>` : ''}<p class="small mut hlp">He takes less a week for these.${pre ? ' On a pre-contract they start when he arrives on 1 July, and there is no signing-on fee.' : ` A signing-on fee comes out of the transfer budget now (${money(tbFree())} free) and counts as wages spread over the contract.`} Bonuses are paid for each match he plays and each goal he scores, league or cup, and he values them at a little less than he expects to earn; what he expects counts against your wage budget. The promotion and trophy bonus is paid once for each honour in the summer after it: promotion or a title, and each cup won. A release clause lets another club take him without asking you, if it thinks the fee a bargain: the lower the clause, the likelier. One that applies only if you are relegated${prem ? '' : ', or are not promoted,'} is tested once, that summer. Extras can't make up more than half of what he asks for.</p><div class="ctg">${pre ? '' : `<label for="tsf">Signing-on fee</label><input id="tsf" type="number" inputmode="numeric" min="0" step="5000" value="${x.sf || 0}">`}<label for="tab">Appearance bonus</label><input id="tab" type="number" inputmode="numeric" min="0" step="50" value="${x.ab || 0}"><label for="tgb">Goal bonus</label><input id="tgb" type="number" inputmode="numeric" min="0" step="50" value="${x.gb || 0}"><label for="tpb">Promotion and trophy bonus</label><input id="tpb" type="number" inputmode="numeric" min="0" step="1000" value="${x.pb || 0}"><label for="trc">Release clause</label><select id="trc"><option value="0">None</option>${rc}</select><label for="tcc">${prem ? 'Release if relegated' : 'Release if relegated or not promoted'}</label><select id="tcc"><option value="">None</option>${cc}</select></div></details>`;
}
export function doTerms(w, y, x) {
  const r = negotiate(w, y, x),
    out = t => {
      $('#tr').textContent = t;
    };
  if (r.k === 'nodeal')
    return modal(
      'No deal',
      `<p>${esc(nm(r.p))} isn't interested in joining a club of ${esc(r.c.nm)}'s standing.</p>${okBtn()}`
    );
  if (r.k === 'board') {
    $('#tr').innerHTML =
      `The board won't allow it: the wage bill would rise to ${money(r.nb)} a week against a budget of ${money(r.wb)}. ${r.spare >= r.cost ? `<span class="row"><button class="bt" type="button" data-a="topup" data-n="${r.need}">Move ${money(r.cost)} of transfer budget into wages (+${money(r.need)} a week)</button></span>` : `Topping up the wage budget would need ${money(r.cost)} of transfer budget; you have ${money(r.spare)} spare.`}`;
    return;
  }
  if (r.k === 'tb') {
    out(`The signing-on fee is more than the ${money(r.spare)} left in your transfer budget.`);
    return;
  }
  if (r.k === 'insist') {
    out(
      `${nm(r.p)} won't sign without a release clause. Add one under Extras: always, or only if you are relegated${r.d ? ' or not promoted' : ''}.`
    );
    return;
  }
  if (r.k === 'signed') {
    delete S.ui.ngx;
    closeModal();
    save();
    render();
    return;
  }
  if (r.k === 'walk')
    return modal(
      'Talks have broken down',
      `<p>${esc(nm(r.p))} has walked away and won't negotiate with you again this season.${r.ren ? ' He will leave when his contract ends.' : ''}</p>${okBtn()}`
    );
  out(
    r.close
      ? `He's close. His agent says he would sign for ${money(r.ask)} a week${r.ex ? ' with those extras' : ''}${r.far ? `, and he'd prefer a ${r.pref}-year deal` : ''}.`
      : `His agent calls that an insult. He wants about ${money(r.dm)} a week${r.ex ? ' with those extras' : ''}.`
  );
}
// The replay clock: ticks while a live match screen is showing.
let timer = null;
function stopTick() {
  clearInterval(timer);
  timer = null;
}
function startTick() {
  stopTick();
  timer = setInterval(() => {
    const q = live() && S.ui.mq,
      e = q && cmOf(q.ids[q.i]);
    if (!e) return stopTick();
    const end = endOf(e),
      was = Math.floor(q.t);
    q.t = Math.min(end, q.t + SPEED[S.ui.msp || 'n']);
    if (q.t >= end) stopTick();
    if (q.t >= end) render();
    else if (Math.floor(q.t) !== was) paintLive();
  }, 100);
}
// A replay tick redraws only the score, the latest line and the commentary. Redrawing the whole
// screen ten times a second replaced the speed and skip buttons between a press and its release,
// so a real click (unlike a test's instant one) never landed. The buttons change only if their
// markup does.
function paintLive() {
  const t = document.createElement('div');
  t.innerHTML = vMatch();
  for (const sel of ['.msb', '.now', '.cm']) {
    const a = $('#mn ' + sel),
      b = t.querySelector(sel);
    if (!a || !b) return render();
    a.replaceWith(b);
  }
  const a = $('#mn .mbt'),
    b = t.querySelector('.mbt');
  if (!a || !b) return render();
  if (a.innerHTML !== b.innerHTML) a.replaceWith(b);
  const o = $('#mn .ost'),
    n = t.querySelector('.ost');
  if (o && n && o.innerHTML !== n.innerHTML) o.replaceWith(n);
}
export function next() {
  S.ui.rsr = null;
  // A big moment still to see comes first (after a match replay, say).
  if (S.ui.bmq && S.ui.bmq.length) {
    if (S.ui.v === 'match') S.ui.v = 'inbox';
    render();
    return;
  }
  const b0 = snap();
  // Match day first: your next match, with time to change the team (unless switched off).
  if (S.ui.v !== 'pre' && !S.pmo && !pending().length && upNext()) {
    go('pre');
    return;
  }
  const c0 = S.hc >= 0 ? me() : null,
    nx0 = c0 && S.wk < 4 ? upNext() : null,
    pos0 =
      c0 && S.wk >= 4
        ? ord(standings(c0.d).findIndex(x => x.id === S.hc) + 1)
        : nx0 && nx0.k !== 'f'
          ? 'Opening day'
          : 'Pre-season',
    bal0 = c0 ? c0.bal : 0,
    seen = new Set((S.cm || []).map(e => e.id));
  if (S.ui.v === 'pre') S.ui.v = 'inbox';
  // With the Match day screen on, your matches also stop at half-time for changes.
  const r = advance({ half: !S.pmo, ht: !S.pmo });
  if (r.why === 'offers') {
    r.m.rd = true;
    S.ui.open = r.m.id;
    S.ui.v = 'inbox';
    render();
    return;
  }
  if (r.why === 'squad') {
    modal(
      'Not enough players',
      `<p>You need at least 13 players to fulfil your fixtures. Sign some free agents first.</p>${okBtn()}`
    );
    return;
  }
  if (r.ok) {
    if (!r.ht) moments(b0);
    // Your matches this week (a midweek cup tie first) play out on the match screen.
    const ids = (S.cm || []).filter(e => !seen.has(e.id)).map(e => e.id);
    if (ids.length) {
      S.ui.mq = { ids, i: 0, t: 0, pos: pos0, bal: bal0, ht: r.ht || null };
      S.ui.htc = null;
      S.ui.v = 'match';
    }
    save(); // does nothing while stopped at half-time
    render();
    if (ids.length) startTick();
  }
}
export function go(v, back = false) {
  if (v === 'player' && S.ui.v !== 'player') S.ui.prev = S.ui.v;
  S.ui.sw = null;
  S.ui.v = v;
  // Each screen is a step in the browser's history, so Back (and a back swipe) returns to it.
  if (!back && (history.state?.v !== v || history.state?.pid !== S.ui.pid))
    history.pushState({ v, pid: S.ui.pid }, '');
  render();
  scrollTo(0, 0);
}
// Back and Forward: never during a match replay (it would give the result away) or with a big
// moment showing, nor to a screen you can't see out of work (render sends you to Jobs).
addEventListener('popstate', e => {
  const st = e.state;
  if (!st || !S || !inGame() || live() || (S.ui.bmq && S.ui.bmq.length)) {
    history.pushState({ v: S?.ui?.v, pid: S?.ui?.pid }, '');
    return;
  }
  closeModal();
  if (st.v === 'player' && st.pid != null) S.ui.pid = st.pid;
  go(st.v, true);
});
// Keyboard (on a Mac): a letter for each screen and C or Space for Continue. Never while typing,
// with a dialog open, or with Cmd, Ctrl or Alt held.
const KEYV = {
  i: 'inbox',
  s: 'squad',
  t: 'transfers',
  f: 'finances',
  l: 'table',
  x: 'fixtures',
  j: 'jobs',
  g: 'game',
  a: 'staff'
};
const keyOf = v => (Object.keys(KEYV).find(k => KEYV[k] === v) || '').toUpperCase();
function shortcut(e) {
  if (e.metaKey || e.ctrlKey || e.altKey || !$('#ov').hidden) return false;
  if (e.target.closest?.('input,select,textarea,[contenteditable]')) return false;
  const k = e.key.toLowerCase();
  if (k === 'c' || (k === ' ' && !e.target.closest?.('button,a,g[data-a]'))) {
    const g = $('#go');
    if (!g.offsetParent) {
      // With a big moment showing, Continue means Carry on.
      const ok = $('[data-a=bmok]');
      if (ok) ok.click();
      return !!ok;
    }
    g.click();
    return true;
  }
  const v = KEYV[k],
    b = v && $(`#nvb [data-v=${v}]`);
  if (!b || !b.offsetParent) return false;
  b.click();
  return true;
}
// Half-time substitutions: the choices are kept as they are made (the panel re-reads them).
document.addEventListener('change', e => {
  const t = e.target;
  if (!t.closest || !t.closest('.htp') || !S || !S.ui.htc) return;
  const i = +t.dataset.i,
    row = S.ui.htc.subs[i] || (S.ui.htc.subs[i] = [null, null]);
  row[+t.dataset.w] = t.value ? +t.value : null;
  render(); // the second-half placement follows the substitutions
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b || !S) return;
  const a = b.dataset.a,
    id = +b.dataset.id,
    p = byId(id);
  switch (a) {
    case 'view':
      go(b.dataset.v);
      break;
    case 'go':
      next();
      scrollTo(0, 0);
      break;
    case 'pl':
      if (S.ui.pid !== id) S.ui.ptab = 'skills';
      S.ui.pid = id;
      closeModal();
      go('player');
      break;
    case 'ptab':
      S.ui.ptab = b.dataset.t;
      render();
      break;
    case 'back':
      go(S.ui.prev || 'squad');
      break;
    case 'ibt':
      S.ui.ib = b.dataset.k;
      S.ui.open = 0;
      render();
      break;
    case 'msg': {
      const m = S.msg.find(x => x.id === id);
      m.rd = true;
      S.ui.open = S.ui.open === id ? 0 : id;
      save();
      render();
      break;
    }
    case 'startc':
      startCareer(id, $('#mg')?.value, b.dataset.m === 'club' ? 'club' : 'classic');
      save();
      render();
      break;
    case 'bid':
      openOffer(id);
      break;
    case 'free':
      S.ng = { pid: id, fee: 0, k: 'free', tries: 0 };
      delete S.ui.ngx;
      openTerms();
      break;
    case 'pre':
      S.ng = { pid: id, fee: 0, k: 'pre', tries: 0 };
      delete S.ui.ngx;
      openTerms();
      break;
    case 'renew':
      S.ng = { pid: id, fee: 0, k: 'renew', tries: 0 };
      delete S.ui.ngx;
      openTerms();
      break;
    case 'walk':
      if (S.ng) {
        const q = byId(S.ng.pid);
        if (S.ng.fee && q)
          msg(
            `Talks with ${nm(q)} abandoned`,
            `You walked away from contract talks with ${nm(q)}. The agreed fee no longer stands.`
          );
      }
      S.ng = null;
      closeModal();
      save();
      render();
      break;
    case 'list': {
      const v = value(p),
        lo = minPrice(p);
      modal(
        p.ls ? `Asking price for ${nm(p)}` : `Transfer list ${nm(p)}`,
        `<p>His value is ${money(v)}. Clubs bid between 80% and 100% of your asking price, and will pay it in full if you counter with it. The higher it is above his value, the fewer bids you'll get: at twice his value, almost none. The lowest you can ask is ${money(lo)}.${locked(p) ? ` He can't move until ${fmtD(freeFrom(p))}, so no bids will come before then.` : ''}</p><form id="f-list" data-id="${p.id}"><label for="lp">Asking price in pounds</label><input id="lp" type="number" inputmode="numeric" step="5000" value="${p.lp ?? v}"><div class="row"><button class="bt go" type="submit">${p.ls ? 'Change price' : 'List him'}</button><button class="bt" type="button" data-a="close">Cancel</button></div><p id="lr" class="resp" aria-live="polite"></p></form>`
      );
      break;
    }
    case 'unlist':
      unlist(p);
      save();
      render();
      break;
    case 'la':
      if (p.la) delete p.la;
      else p.la = true;
      save();
      render();
      break;
    case 'loan': {
      const n = need(p),
        f3 = loanFee(p, 'm3'),
        fe = loanFee(p, 'end');
      modal(
        `Borrow ${nm(p)}`,
        `<p>${esc(club(p.c).nm)} keep his contract. He earns ${money(p.w)} a week and you pay a share of it. ${fe ? `The loan fee, from your transfer budget, is ${money(f3)} for three months or ${money(fe)} to the end of the season.` : `No fee: he is ${LOAN.young} or under.`} You can have up to ${LOAN.max} players on loan at a time, and his club can recall him after ${LOAN.recall} weeks if they are short.</p><form id="f-loan" data-id="${p.id}"><label for="ll">How long</label><select id="ll"><option value="m3">Three months</option><option value="end">Until the end of the season</option></select><label for="lw">Share of his wage you pay</label><select id="lw">${LOAN.shares.map(s => `<option value="${s}"${s === n ? ' selected' : ''}>${pct(s)}: ${money(Math.round(p.w * s))} a week</option>`).join('')}</select><label class="chk"><input type="checkbox" id="lob"> Option to buy him for ${money(optPrice(p))} during the loan</label><div class="row"><button class="bt go" type="submit">Ask ${esc(club(p.c).nm)}</button><button class="bt" type="button" data-a="close">Cancel</button></div><p id="lnr" class="resp" aria-live="polite"></p></form>`
      );
      break;
    }
    case 'lbuy':
      if (buyOut(p)) {
        save();
        render();
      }
      break;
    case 'recall':
      endLoan(p, 'recall');
      save();
      render();
      break;
    case 'lacc': {
      const m = S.msg.find(x => x.id === id);
      loanAccept(m);
      save();
      render();
      break;
    }
    case 'shire': {
      const k = b.dataset.k,
        s = (S.sm[k] || []).find(x => x.id === id),
        old = k === 'sc' ? null : S.st[k];
      if (!s) break;
      modal(
        `Hire ${snm(s)}`,
        `<p>${esc(snm(s))} would join as ${RN[k].toLowerCase()} on <b class="v">${money(s.w)}</b> a week.${old ? ` ${esc(snm(old))} would leave${payOff(old) ? `, with a pay-off of ${money(payOff(old))}` : ''}.` : ''}</p><form id="f-hire" data-k="${k}" data-id="${s.id}"><label for="hy">Contract length</label><select id="hy">${[1, 2, 3].map(y => `<option value="${y}"${y === 2 ? ' selected' : ''}>${y} year${y > 1 ? 's' : ''} (to 30.6.${String(S.yr + y).slice(2)})</option>`).join('')}</select><div class="row"><button class="bt go" type="submit">Hire</button><button class="bt" type="button" data-a="close">Cancel</button></div><p id="hr" class="resp" aria-live="polite"></p></form>`
      );
      break;
    }
    case 'ssack': {
      const k = b.dataset.k,
        i = +b.dataset.i || 0,
        s = k === 'sc' ? (S.sc || [])[i] : S.st[k];
      if (!s) break;
      modal(
        `Sack ${snm(s)}?`,
        `<p>${esc(snm(s))} would leave now${payOff(s) ? ` with a pay-off of ${money(payOff(s))}` : ''}, and the post would be vacant until you hire someone.</p><div class="row"><button class="bt go" data-a="ssack2" data-k="${k}" data-i="${i}">Sack him</button><button class="bt" data-a="close">Cancel</button></div>`
      );
      break;
    }
    case 'ssack2':
      sack(b.dataset.k, +b.dataset.i || 0);
      closeModal();
      save();
      render();
      break;
    case 'sren': {
      const k = b.dataset.k,
        i = +b.dataset.i || 0,
        s = k === 'sc' ? (S.sc || [])[i] : S.st[k];
      if (!s) break;
      modal(
        `Renew ${snm(s)}`,
        renWhy(s)
          ? `<p>${esc(renWhy(s))}</p>${okBtn()}`
          : `<p>A new contract for ${esc(snm(s))}: he wants ${money(renW(s))} a week${renW(s) !== s.w ? ` (now ${money(s.w)})` : ''}, more the better he is.</p><form id="f-ren" data-k="${k}" data-i="${i}"><label for="ry">Extra years</label><select id="ry">${[1, 2, 3].map(y => `<option value="${y}">${y} more year${y > 1 ? 's' : ''} (to 30.6.${String(s.ce + y).slice(2)})</option>`).join('')}</select><div class="row"><button class="bt go" type="submit">Renew</button><button class="bt" type="button" data-a="close">Cancel</button></div><p id="rr" class="resp" aria-live="polite"></p></form>`
      );
      break;
    }
    case 'scp': {
      // Scout this player: send scout i.
      const why = sendTo(+b.dataset.i, byId(id));
      if (why) {
        modal(
          'Scout this player',
          `<p>${esc(why)}</p><div class="row"><button class="bt" data-a="close">OK</button></div>`
        );
        break;
      }
      save();
      render();
      break;
    }
    case 'trn':
      if (b.dataset.k === 'B') delete S.tf;
      else S.tf = b.dataset.k;
      save();
      render();
      break;
    case 'ins': {
      const c = me(),
        v = { ...(c.ins || {}), [b.dataset.k]: b.dataset.v };
      for (const k of Object.keys(v)) if (v[k] === 'N') delete v[k];
      if (Object.keys(v).length) c.ins = v;
      else delete c.ins;
      save();
      render();
      break;
    }
    case 'hti':
      if (S.ui.htc) (S.ui.htc.ins ||= {})[b.dataset.k] = b.dataset.v;
      render();
      break;
    case 'htm':
      if (S.ui.htc) S.ui.htc.mt = b.dataset.m;
      render();
      break;
    case 'htf': // a shape for the second half
      if (S.ui.htc) S.ui.htc.fm = b.dataset.f;
      render();
      break;
    case 'htq': // the line that plays a man short
      if (S.ui.htc) S.ui.htc.short = b.dataset.q;
      render();
      break;
    case 'htw': {
      // Swap two slots of the second-half placement: the first click picks, the second swaps.
      const c = S.ui.htc,
        q = S.ui.mq,
        P = c && q && q.ht && htPlan(q.ht, c),
        i = +b.dataset.i;
      if (!c) break;
      if (!P) {
        c.pl = q.ht.now.map(s => s.id || 0); // the placement as it stands, to swap in
        c.pk = htKey(q.ht, c);
      }
      if (c.sw == null) c.sw = i;
      else {
        if (c.sw !== i) [c.pl[c.sw], c.pl[i]] = [c.pl[i], c.pl[c.sw]];
        c.sw = null;
      }
      render();
      break;
    }
    case 'sh2': {
      const q = S.ui.mq;
      if (!q || !q.ht) break;
      const c = S.ui.htc || { mt: q.ht.mt, subs: [], ins: q.ht.ins },
        subs = htSubs(c),
        P = htPlan(q.ht, c);
      const seen = new Set((S.cm || []).map(e => e.id)),
        r = advance({ hc: { mt: c.mt, subs, ins: c.ins, ...(P ? { fm: P.fm, pl: P.pl } : {}) } });
      S.ui.htc = null;
      q.ht = r.ht || null;
      for (const e of S.cm || []) if (!seen.has(e.id) && !q.ids.includes(e.id)) q.ids.push(e.id);
      save();
      render();
      startTick();
      break;
    }
    case 'msp':
      S.ui.msp = b.dataset.k;
      render();
      break;
    case 'mskip': {
      const q = S.ui.mq;
      if (q) q.t = endOf(cmOf(q.ids[q.i]));
      stopTick();
      render();
      break;
    }
    case 'mnext': {
      const q = S.ui.mq;
      if (q && q.i < q.ids.length - 1) {
        q.i++;
        q.t = 0;
        render();
        startTick();
      } else {
        S.ui.mq = null;
        save();
        go('inbox');
      }
      break;
    }
    case 'fra':
      arrange(+b.dataset.w, b.dataset.k);
      save();
      render();
      break;
    case 'frc':
      callOff(+b.dataset.w);
      save();
      render();
      break;
    case 'cmv':
      S.ui.mq = null;
      S.ui.mv = b.dataset.c;
      S.ui.prev = S.ui.v;
      go('match');
      break;
    case 'rgive':
    case 'rtalk':
    case 'rref': {
      const m = S.msg.find(x => x.id === id);
      if (!m) break;
      const why = answerRise(m, a === 'rgive' ? 'give' : a === 'rtalk' ? 'talk' : 'refuse');
      if (why) modal('A rise', `<p>${esc(why)}</p>${okBtn()}`);
      else if (a === 'rtalk' && byId(m.act.pid) && noRenew(byId(m.act.pid)))
        modal('A rise', `<p>${esc(noRenew(byId(m.act.pid)))}</p>${okBtn()}`);
      else if (a === 'rtalk' && byId(m.act.pid)) {
        S.ng = { pid: m.act.pid, fee: 0, k: 'renew', tries: 0 };
        delete S.ui.ngx;
        openTerms();
      }
      save();
      render();
      break;
    }
    case 'pmatch':
    case 'pgo': {
      const m = S.msg.find(x => x.id === id);
      if (!m) break;
      const why = answerPoach(m, a === 'pmatch' ? 'match' : 'go');
      if (why) modal('Your staff', `<p>${esc(why)}</p>${okBtn()}`);
      save();
      render();
      break;
    }
    case 'tlist':
    case 'tref': {
      const m = S.msg.find(x => x.id === id),
        q = byId(m.act.pid);
      answerReq(m, a === 'tlist' ? 'list' : 'refuse', listFor, q ? value(q) : 0);
      save();
      render();
      break;
    }
    case 'lrej': {
      const m = S.msg.find(x => x.id === id);
      m.act.done = 'You turned the offer down.';
      save();
      render();
      break;
    }
    case 'rel': {
      const wl = Math.max(0, (Date.UTC(p.ce, 5, 30) - now()) / (7 * DAY));
      modal(
        `Release ${nm(p)}?`,
        `<p>Releasing him by mutual consent costs about ${money(Math.round((p.w * wl * 0.5) / 100) * 100)}, half of what is left on his contract.</p><div class="row"><button class="bt go" data-a="relok" data-id="${p.id}">Release him</button><button class="bt" data-a="close">Keep him</button></div>`
      );
      break;
    }
    case 'relok':
      release(p);
      closeModal();
      go('squad');
      save();
      break;
    case 'bacc': {
      const m = S.msg.find(x => x.id === id);
      bidAccept(m, m.act.fee);
      save();
      render();
      break;
    }
    case 'bso': {
      const m = S.msg.find(x => x.id === id);
      bidAccept(m, m.act.fee, +b.dataset.k);
      save();
      render();
      break;
    }
    case 'bbest': {
      const m = S.msg.find(x => x.id === id);
      bestOffers(m);
      save();
      render();
      break;
    }
    case 'brej': {
      const m = S.msg.find(x => x.id === id);
      bidReject(m);
      save();
      render();
      break;
    }
    case 'bctr': {
      const m = S.msg.find(x => x.id === id);
      modal(
        'Counter-offer',
        `<p>${esc(club(m.act.cid).nm)} offered ${money(m.act.fee)}.</p><form id="f-ctr" data-id="${m.id}"><label for="cv">Your asking price in pounds</label><input id="cv" type="number" inputmode="numeric" min="0" step="5000" value="${byId(m.act.pid)?.lp ?? roundFee(m.act.fee * 1.25)}"><div class="row"><button class="bt go" type="submit">Send</button><button class="bt" type="button" data-a="close">Cancel</button></div></form>`
      );
      break;
    }
    case 'tp': {
      const c = me();
      c.tp = clamp(c.tp + +b.dataset.d, 5, 40);
      save();
      render();
      break;
    }
    case 'ask':
      if (askBoard(b.dataset.k)) {
        save();
        render();
      }
      break;
    case 'spon':
      if (chooseSpon(+b.dataset.n)) {
        save();
        render();
      }
      break;
    case 'kit':
      if (chooseKit(+b.dataset.n)) {
        save();
        render();
      }
      break;
    case 'build': {
      const k = b.dataset.k,
        cost = pjCost(k);
      modal(
        PJ[k].n,
        `<p>${esc(PJ[k].n)} for ${money(cost)}: ${money(Math.round(cost * 0.2))} now, then about ${money(Math.round((cost * 0.8) / PJ[k].wks))} a week for ${PJ[k].wks} weeks. It adds ${esc(pjGain(k))}.</p><p class="small">If nothing else changes, the bank balance after the summer would be ${money(fcast() - cost)}.</p><div class="row"><button class="bt go" data-a="buildok" data-k="${k}">Start building</button><button class="bt" data-a="close">Not now</button></div>`
      );
      break;
    }
    case 'buildok':
      if (startPj(b.dataset.k)) save();
      closeModal();
      render();
      break;
    case 'tdiv':
      S.ui.td = /^([clhesw]|b:\w+:\d+)$/.test(b.dataset.d) ? b.dataset.d : +b.dataset.d;
      render();
      break;
    case 'sdiv':
      S.ui.sd = +b.dataset.d;
      render();
      break;
    case 'hy':
      S.ui.hy = b.dataset.k;
      render();
      break;
    case 'topup':
      if (topUp(+b.dataset.n)) {
        if ($('#tr')) {
          $('#tr').textContent =
            `Done. The wage budget is now ${money(me().wb)} a week. Make your offer again.`;
          $('#wbl').textContent = `Wage bill ${money(budB())} of ${money(me().wb)} budget.`;
        } else render();
        save();
      }
      break;
    case 'topdn':
      if (topDown(+b.dataset.n)) {
        save();
        render();
      }
      break;
    case 'ko':
      next();
      break;
    case 'bmok':
      S.ui.bmq.shift();
      render();
      scrollTo(0, 0);
      break;
    case 'nhl':
      if (b.dataset.o === '1') S.nhl = 1;
      else delete S.nhl;
      save();
      render();
      break;
    case 'dlz':
      (S.dk ||= {}).z = Date.now() + DAY;
      save();
      render();
      break;
    case 'pmo':
      if (b.dataset.o === '1') S.pmo = 1;
      else delete S.pmo;
      save();
      render();
      break;
    case 'fm':
      setFm(b.dataset.f);
      save();
      render();
      break;
    case 'mt':
      me().mt = b.dataset.m;
      save();
      render();
      break;
    case 'sw': {
      const r = b.dataset.k === 'p' ? { k: 'p', id } : { k: b.dataset.k, i: +b.dataset.i },
        o = S.ui.sw;
      if (!o) S.ui.sw = r;
      else {
        S.ui.sw = null;
        if (JSON.stringify(o) !== JSON.stringify(r) && swap(o, r)) {
          clearKC();
          save();
        }
      }
      render();
      break;
    }
    case 'selm':
      setAuto(b.dataset.m === 'auto');
      S.ui.sw = null;
      save();
      render();
      break;
    case 'rest': {
      const was = tired(lineup(S.hc)),
        done = restTired(),
        kept = was.filter(p => !done.some(([o]) => o === p));
      S.ui.rsr = [
        done.length ? `Rested: ${done.map(([o, i]) => `${nm(o)} (${nm(i)} plays)`).join(', ')}.` : '',
        kept.length
          ? `${kept.map(nm).join(', ')} ${kept.length > 1 ? 'stay' : 'stays'} in: nobody fresher would do better there.`
          : ''
      ]
        .filter(Boolean)
        .join(' ');
      save();
      render();
      break;
    }
    case 'pfm':
      pickForMe();
      S.ui.sw = null;
      save();
      render();
      break;
    case 'need':
      Object.assign(S.ui.tf, { pos: b.dataset.p, ty: 'all' });
      go('transfers');
      break;
    case 'star':
      toggleShort(p);
      save();
      render();
      break;
    case 'scq': {
      // Scout from the search results: your best scout not already watching a player.
      const why = sendTo(freeSc(), byId(id));
      if (why) {
        modal('Scout this player', `<p>${esc(why)}</p>${okBtn()}`);
        break;
      }
      save();
      $('#trs').innerHTML = trRes();
      break;
    }
    case 'scsl': {
      // Scout the shortlist: your best free scout goes through it in turn.
      const why = sendList(freeSc(), S.sl || []);
      if (why) {
        modal('Scout the shortlist', `<p>${esc(why)}</p>${okBtn()}`);
        break;
      }
      save();
      $('#trs').innerHTML = trRes();
      break;
    }
    case 'tfsort':
      S.ui.tf.so = b.dataset.so;
      S.ui.tf.n = 50;
      render();
      break;
    case 'tfmore':
      S.ui.tf.n = (S.ui.tf.n || 50) + 50;
      $('#trs').innerHTML = trRes();
      break;
    case 'tfsave': {
      const sv = saved();
      modal(
        'Save this search',
        `${sv.length ? `<p class="small">Your saved searches:</p>${sv.map((x, i) => `<div class="row"><span>${esc(x.n)}</span><button class="bt" data-a="tfdel" data-n="${i}" aria-label="Delete ${esc(x.n)}">Delete</button></div>`).join('')}` : ''}${sv.length >= 3 ? '<p class="small">You can keep three. Delete one to save this search.</p>' + okBtn() : `<form id="f-svs"><label for="svn">Name</label><input id="svn" maxlength="24" autocomplete="off" value="Search ${sv.length + 1}"><div class="row"><button class="bt go" type="submit">Save</button><button class="bt" type="button" data-a="close">Cancel</button></div></form>`}`
      );
      break;
    }
    case 'tfdel':
      saved().splice(+b.dataset.n, 1);
      save();
      closeModal();
      render();
      break;
    case 'tfo':
      S.ui.tfo = !S.ui.tfo;
      render();
      break;
    case 'tco':
      S.ui.tco = !S.ui.tco;
      render();
      break;
    case 'tfreset':
      S.ui.tf = { ...TFD, af: [] };
      render();
      $('#tf-ty')?.focus();
      break;
    case 'afadd':
      af().push([A.pac, 12]);
      render();
      $('#af-a' + (af().length - 1))?.focus();
      break;
    case 'afs': {
      // Plus or minus on an attribute filter: change the value in place so the button keeps
      // focus for the next tap, then refresh the results.
      const k = +b.dataset.k,
        r = af()[k],
        v = Math.min(20, Math.max(1, r[1] + +b.dataset.d)),
        o = $('#af-v' + k);
      r[1] = v;
      o.dataset.v = v;
      o.textContent = afLab(r[0], v);
      document
        .querySelectorAll(`[data-a=afs][data-k="${k}"]`)
        .forEach(x => (x.disabled = +x.dataset.d < 0 ? v <= 1 : v >= 20));
      S.ui.tf.n = 50;
      $('#trs').innerHTML = trRes();
      const rb = $('[data-a=tfreset]');
      if (rb) rb.disabled = tfDef();
      break;
    }
    case 'afx':
      af().splice(+b.dataset.k, 1);
      render();
      break;
    case 'close':
      closeModal();
      render();
      break;
    case 'copy':
      copied();
      navigator.clipboard.writeText(JSON.stringify(S)).then(
        () => {
          $('#cpr').textContent = 'Save code copied.';
        },
        () => {
          $('#cpr').textContent = 'Copying was blocked here. Try again from the full page.';
        }
      );
      break;
    case 'imp': {
      const s = readSave($('#imp').value);
      if (s) useSave(s);
      else $('#ipr').textContent = "That doesn't look like a Dugout save code.";
      break;
    }
    case 'dl':
      download();
      break;
    case 'upl':
      $('#upf').value = '';
      $('#upf').click();
      break;
    case 'uplgo':
      closeModal();
      if (upS) useSave(upS);
      upS = null;
      break;
    case 'ngd':
      S.ui.ngd = +b.dataset.d;
      render();
      break;
    case 'newq':
      modal(
        'Start a new career?',
        `<p>This replaces your current career in this browser. Download a save file first if you want to keep it.</p><div class="row"><button class="bt" data-a="dl">Download save file</button></div><p class="resp dlr" aria-live="polite"></p><div class="row"><button class="bt go" data-a="newgame">Start again</button><button class="bt" data-a="close">Cancel</button></div>`
      );
      break;
    case 'japp': {
      const why = apply(+b.dataset.c);
      if (why) modal('Apply', `<p>${esc(why)}</p>${okBtn()}`);
      save();
      render();
      break;
    }
    case 'jacc': {
      const m = S.msg.find(x => x.id === id),
        c = m && club(m.act.cid),
        cur = S.hc >= 0 ? me() : null;
      if (!m) break;
      modal(
        `Take the job at ${c.nm}?`,
        `<p>You would take over at ${esc(c.nm)} (${DIV[c.d]}) at once${cur ? `, leaving ${esc(cur.nm)}. Your staff and scouts stay there; ${esc(c.nm)}'s are yours` : ''}. Your record there starts today.</p><div class="row"><button class="bt go" data-a="jacc2" data-id="${m.id}">Take the job</button><button class="bt" data-a="close">Cancel</button></div>`
      );
      break;
    }
    case 'jacc2': {
      const m = S.msg.find(x => x.id === id),
        why = m ? accept(m) : 'The offer has gone.';
      closeModal();
      if (why) modal('Job offer', `<p>${esc(why)}</p>${okBtn()}`);
      else {
        S.ui.v = 'inbox';
        jobCard();
      }
      save();
      render();
      scrollTo(0, 0);
      break;
    }
    case 'jdec': {
      const m = S.msg.find(x => x.id === id);
      if (m) decline(m);
      save();
      render();
      break;
    }
    case 'mcy': {
      const m = S.msg.find(x => x.id === id),
        why = m ? conYes(m) : 'The offer has gone.';
      if (why) modal('A new contract', `<p>${esc(why)}</p>${okBtn()}`);
      save();
      render();
      break;
    }
    case 'mcn': {
      const m = S.msg.find(x => x.id === id);
      if (m)
        modal(
          'A new contract',
          `<p>Turn down the board's offer? You will leave ${esc(me().nm)} when your contract runs out in the summer, and be out of work unless another club takes you on.</p><div class="row"><button class="bt" data-a="mcn2" data-id="${m.id}">Turn it down</button><button class="bt go" data-a="close">Cancel</button></div>`
        );
      break;
    }
    case 'mcn2': {
      const m = S.msg.find(x => x.id === id);
      closeModal();
      if (m) conNo(m);
      save();
      render();
      break;
    }
    case 'resign':
      modal(
        `Resign from ${me().nm}?`,
        `<p>You would leave now, with no pay-off, and be out of work until a club takes you on. Your reputation stays as it is.</p><div class="row"><button class="bt go" data-a="resign2">Resign</button><button class="bt" data-a="close">Cancel</button></div>`
      );
      break;
    case 'resign2': {
      const why = noMove();
      closeModal();
      if (why) modal('Resign', `<p>${esc(why)}</p>${okBtn()}`);
      else {
        resign();
        S.ui.v = 'jobs';
      }
      save();
      render();
      scrollTo(0, 0);
      break;
    }
    case 'newgame':
      closeModal();
      clearSave();
      genWorld((Date.now() % 2147483647) | 0);
      render();
      scrollTo(0, 0);
      break;
  }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target;
  if (f.id === 'f-offer') {
    const p = byId(+f.dataset.id),
      fee = Math.round(+$('#fee').value || 0);
    if (fee <= 0) {
      $('#fr').textContent = 'Enter a fee.';
      return;
    }
    S.bc = S.bc || {};
    const bc =
      S.bc[p.id]?.w === S.wk + S.yr * 100 ? S.bc[p.id] : (S.bc[p.id] = { w: S.wk + S.yr * 100, n: 0 });
    if (bc.n >= 3) {
      $('#fr').textContent = `${club(p.c).nm} are tired of your bids. Try again next week.`;
      return;
    }
    const r = offerResp(p, fee);
    if (r.k === 'yes') {
      S.ng = { pid: p.id, fee, k: 'buy', tries: 0 };
      delete S.ui.ngx;
      openTerms();
    } else {
      bc.n++;
      $('#fr').textContent = r.t;
      if (r.k === 'ctr') $('#fee').value = r.v;
    }
  }
  if (f.id === 'f-svs') {
    const n = $('#svn').value.trim().slice(0, 24) || `Search ${saved().length + 1}`;
    (S.svs || (S.svs = [])).push({ n, f: curSearch() });
    save();
    closeModal();
    render();
  }
  if (f.id === 'f-mgr') {
    if (setMgr($('#mgn').value)) {
      save();
      render();
      $('#mgr-r').textContent = `Done. You are now ${S.mgr}.`;
    } else $('#mgr-r').textContent = 'Type a name first.';
  }
  if (f.id === 'f-hire' || f.id === 'f-ren') {
    const k = f.dataset.k,
      why =
        f.id === 'f-hire'
          ? hire(k, +f.dataset.id, +$('#hy').value)
          : renew(k, +$('#ry').value, +f.dataset.i || 0);
    if (why) {
      $(f.id === 'f-hire' ? '#hr' : '#rr').textContent = why;
      return;
    }
    closeModal();
    save();
    render();
    return;
  }
  if (f.id === 'f-list') {
    const p = byId(+f.dataset.id),
      price = Math.round(+$('#lp').value || 0);
    if (price < minPrice(p)) {
      $('#lr').textContent = `The lowest you can ask is ${money(minPrice(p))}.`;
      return;
    }
    listFor(p, price);
    closeModal();
    save();
    render();
  }
  if (f.id === 'f-terms' && S.ng) {
    const w = r50(+$('#tw').value || 0),
      y = +$('#ty').value,
      n = id => Math.max(0, Math.round(+($(id)?.value || 0))),
      x = $('#tab')
        ? {
            sf: n('#tsf'),
            ab: r50x(n('#tab')),
            gb: r50x(n('#tgb')),
            pb: r50x(n('#tpb')),
            rc: +$('#trc').value || 0,
            cc: $('#tcc').value || ''
          }
        : null;
    S.ui.ngx = x && (x.sf || x.ab || x.gb || x.pb || x.rc || x.cc) ? x : undefined;
    doTerms(w, y, S.ui.ngx);
  }
  if (f.id === 'f-loan') {
    const p = byId(+f.dataset.id),
      ws = +$('#lw').value,
      len = $('#ll').value,
      r = loanResp(p, ws, len);
    if (r.k !== 'yes') {
      $('#lnr').textContent = r.t;
      return;
    }
    startLoan(p, S.hc, ws, len, { fee: loanFee(p, len), ob: $('#lob').checked ? optPrice(p) : 0 });
    closeModal();
    save();
    render();
  }
  if (f.id === 'f-ctr') {
    const m = S.msg.find(x => x.id === +f.dataset.id);
    bidCounter(m, Math.round(+$('#cv').value || 0));
    closeModal();
    save();
    render();
  }
});
export function filt(e) {
  if (!e.target.closest('#tf') || (e.type === 'input' && e.target.id.startsWith('af-a'))) return;
  const f = S.ui.tf;
  f.af = af().map(([i, v], k) => {
    const ni = +$('#af-a' + k).value;
    return [ni, ni === i ? +$('#af-v' + k).dataset.v : ni === A.inj ? 8 : 12];
  });
  if (e.type === 'change' && e.target.id.startsWith('af-a')) {
    render();
    $('#' + e.target.id)?.focus();
    return;
  }
  const ty = $('#tf-ty').value,
    flip = (ty === 'short') !== (f.ty === 'short');
  f.ty = ty;
  f.so = $('#tf-so').value;
  f.n = 50;
  f.wj = $('#tf-wj').value;
  f.pos = $('#tf-pos').value;
  f.x = $('#tf-x').value;
  f.am = $('#tf-am')?.value ?? f.am ?? 'g';
  f.mx = $('#tf-mx').value;
  f.mw = $('#tf-mw').value;
  f.ag = $('#tf-ag').value;
  f.nt = $('#tf-nt')?.value ?? '';
  f.lg = $('#tf-lg')?.value ?? '';
  if (flip) {
    // Moving to or from the shortlist greys the other filters out or back in.
    render();
    $('#tf-ty')?.focus();
    return;
  }
  $('#trs').innerHTML = trRes();
  const rb = $('[data-a=tfreset]');
  if (rb) rb.disabled = tfDef();
}
document.addEventListener('input', filt);
document.addEventListener('change', filt);
// A set-piece taker on the Squad screen (S.tk; empty = the best available).
document.addEventListener('change', e => {
  if (!e.target.classList?.contains('tks') || !S) return;
  const k = e.target.dataset.k,
    v = e.target.value;
  if (v) (S.tk ||= {})[k] = +v;
  else if (S.tk) {
    delete S.tk[k];
    if (!Object.keys(S.tk).length) delete S.tk;
  }
  save();
  render();
  $('#tk-' + k)?.focus();
});
// Your captain on the Squad screen (S.cpt; empty = the best leader on the pitch).
document.addEventListener('change', e => {
  if (e.target.id !== 'cps' || !S) return;
  pickCap(e.target.value ? +e.target.value : null);
  save();
  render();
  $('#cps')?.focus();
});
// A scout's assignment on the Staff screen.
document.addEventListener('change', e => {
  if (!e.target.classList?.contains('sca') || !e.target.value) return;
  const i = +e.target.dataset.i;
  assign(i, e.target.value);
  save();
  render();
  $('#sca' + i)?.focus();
});
// A save file chosen on the Game or new game screen: check it, then ask before it replaces the
// career in this browser (straight in if there is none yet).
document.addEventListener('change', async e => {
  if (e.target.id !== 'upf' || !e.target.files?.length) return;
  const f = e.target.files[0],
    s = readSave(await f.text()),
    r = $('#upr');
  if (!s) {
    if (r) r.textContent = `${f.name} isn't a Dugout save file.`;
    return;
  }
  if (!inGame() || S.over) return useSave(s);
  upS = s;
  const i = saveInfo(s),
    cur = saveInfo(S);
  modal(
    'Load this career?',
    `<p><b>${esc(i.club)}</b>, managed by ${esc(i.mgr)}, ${fmtD(i.at)}.</p><p>It replaces the career in this browser: <b>${esc(cur.club)}</b>, managed by ${esc(cur.mgr)}, ${fmtD(cur.at)}. Download that one first if you want to keep it.</p><div class="row"><button class="bt" data-a="dl">Download current career</button></div><p class="resp dlr" aria-live="polite"></p><div class="row"><button class="bt go" data-a="uplgo">Load ${esc(i.club)}</button><button class="bt" data-a="close">Cancel</button></div>`
  );
});
// The squad screen's player card (pickCard): the player under the pointer, or the one picked to
// move when the pointer is on nothing else. Only the card is redrawn, never the buttons.
document.addEventListener('mouseover', e => {
  if (S?.ui?.v !== 'squad') return;
  const el = e.target.closest?.('[data-a=sw], tr[data-pid]');
  if (el === peeked) return;
  peeked = el;
  const cd = $('#pcd');
  if (!cd) return;
  const r = !el
      ? S.ui.sw
      : el.matches('tr')
        ? { k: 'p', id: +el.dataset.pid }
        : el.dataset.k === 'p'
          ? { k: 'p', id: +el.dataset.id }
          : { k: el.dataset.k, i: +el.dataset.i },
    h = r ? pickCard(r, el ? S.ui.sw : null) : '';
  cd.innerHTML = h;
  cd.hidden = !h;
  // Low on the screen, the card would cover the shirt you point at: it goes to the top instead.
  if (el) cd.classList.toggle('up', e.clientY > innerHeight * 0.5);
});
// A ready-made or saved search fills in the filters.
document.addEventListener('change', e => {
  if (e.target.id !== 'tf-tp' || !e.target.value) return;
  useTpl(e.target.value);
  save();
  render();
  $('#tf-tp')?.focus();
});
document.addEventListener('keydown', e => {
  // Shirts on the pitch are SVG, not buttons: let Enter and Space press them too.
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('g[data-a]')) {
    e.preventDefault();
    e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return;
  }
  if (e.key === 'Escape' && S?.ui?.sw) {
    S.ui.sw = null;
    render();
    return;
  }
  if (e.key === 'Escape' && !$('#ov').hidden) {
    closeModal();
    render();
    return;
  }
  if (shortcut(e)) e.preventDefault();
});
// A career from a file or a pasted code, in place of this one, saved in this browser.
let upS = null; // a save file read and waiting for the player to say yes
function useSave(s) {
  setS(s);
  migrate();
  if (!S.ui)
    S.ui = {
      v: 'inbox',
      prev: 'squad',
      pid: -1,
      tf: { pos: '', mx: 'b', ag: '', ty: 'all', q: '' },
      td: 1,
      open: 0
    };
  setUsed(new Set(S.pl.map(x => x.f + x.l)));
  clearKC();
  save();
  go('inbox');
}
// The career as a file, named from the club and the game date (saveName).
// A copy of the career has left the browser: the reminder waits again (S.dk). Asks the browser,
// on this click, to keep the site's data too.
function copied() {
  S.dk = { t: Date.now() };
  save();
  keep();
}
function keep() {
  const st = navigator.storage;
  if (!st || !st.persist) return;
  st.persisted()
    .then(y => y || st.persist())
    .then(y => {
      SV.kept = !!y;
    })
    .catch(() => {});
}
function download() {
  copied();
  const n = saveName(S),
    a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' }));
  a.download = n;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  for (const r of document.querySelectorAll('.dlr'))
    r.textContent = `Downloaded ${n}. It's in your Downloads folder (on an iPad, the Files app).`;
}
export function start() {
  const s = loadSave();
  if (s) {
    setS(s);
    migrate();
  } else genWorld((Date.now() % 2147483647) | 0);
  setUsed(new Set(S.pl.map(p => p.f + p.l)));
  if (S.ui) S.ui.sw = null;
  clearKC();
  history.replaceState({ v: S.ui?.v, pid: S.ui?.pid }, '');
  // Whether the browser has promised to keep the site's data (shown on the Game screen).
  navigator.storage
    ?.persisted?.()
    .then(y => {
      SV.kept = y;
    })
    .catch(() => {});
  render();
  if (live()) startTick();
}
window.dugout = {
  get S() {
    return S;
  },
  advance: next,
  render,
  // For the browser test: the board's verdict without waiting for it.
  sack: t => {
    sackMe(t);
    render();
  }
};
start();
