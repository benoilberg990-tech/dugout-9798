import { ccName } from '../../core/contract.js';
import { A, ABR, AT, HOME, NAT, PN, SN } from '../../core/data.js';
import { natName } from '../../core/europe.js';
import { bgDiv } from '../../core/bg.js';
import { REASON } from '../../core/morale.js';
import {
  askOf,
  byId,
  moOf,
  moWord,
  canPre,
  club,
  evText,
  fmtR,
  formOf,
  freeFrom,
  joined,
  lastYear,
  locked,
  me,
  nm,
  preOpen,
  posW,
  priceWhy,
  settle,
  abroad,
  isEu,
  showA,
  value,
  wageFit,
  fiOf,
  shOf,
  shWord,
  seasonRows
} from '../../core/model.js';
import { noDeal, noRenew } from '../../core/market.js';
import { LOAN, canRecall, endDate, noLoan, optWhy, pct } from '../../core/loan.js';
import { star } from './transfers.js';
import { cardText } from '../../core/cards.js';
import { backOn } from '../../core/injury.js';
import { S } from '../../core/state.js';
import { age, andList, fmtD, money } from '../../core/util.js';
import { RC, abil, esc, pstarR } from '../dom.js';
import { attrR, isKey, kOf, mine, potEst, pvAt } from '../../core/knowledge.js';
import { asText, scouting, scoutView } from '../../core/scout.js';
import { snm } from '../../core/staff.js';
import { cupTied } from '../../core/team.js';
import { CUP } from '../../core/cup.js';

// Scout this player: who is watching him, or a button for each of your scouts.
function scoutBox(p) {
  const w = scouting(p);
  if (w)
    return `<p class="small note">${esc(snm(w))} is watching him: ${esc(asText(w.as).split(': ')[1])}.</p>`;
  const sc = S.sc || [];
  if (!sc.length) return '<p class="small mut">You have no scouts to send. Hire one on the Staff screen.</p>';
  return `<div class="row" role="group" aria-label="Scout this player">${sc.map((s, i) => `<button class="bt" data-a="scp" data-i="${i}" data-id="${p.id}">Scout with ${esc(snm(s))}<small>${esc(s.as && s.as.k === 'p' ? 'Drops his current player' : asText(s.as))}</small></button>`).join('')}</div>`;
}
export function vPlayer() {
  const p = byId(S.ui.pid);
  if (!p) return `<h2 class="hb">Player</h2><p class="pad">This player has retired.</p>`;
  const lin = !!p.lo && p.c === S.hc, // on loan to you
    lout = !!p.lo && p.lo.f === S.hc, // yours, on loan elsewhere
    own = p.c === S.hc && !lin,
    cl = p.c >= 0 ? club(p.c) : null,
    tag = p.lo
      ? 'on loan'
      : p.c < 0
        ? 'free agent'
        : p.ls
          ? 'transfer listed'
          : lastYear(p)
            ? 'contract expiring'
            : p.la
              ? 'available for loan'
              : '',
    whyBid = own || lin || lout ? null : noDeal(p),
    whyPre = own || lin || lout || p.c < 0 ? null : noDeal(p, 'pre'),
    wf = own ? null : wageFit(p);
  // Three groups, one for each tab: con (contract and value), fit (fitness and form), st (the
  // lines under the attributes on the Skills tab).
  const con = [
    ['Club', cl ? cl.nm : 'None'],
    ...(cl && cl.lg ? [['League', isEu(cl) ? `${natName(cl)} (a European cup club)` : bgDiv(cl)]] : []),
    ['Wage', p.c < 0 ? 'Unattached' : money(p.w) + ' a week'],
    ...(p.lo
      ? [
          [
            'On loan',
            `${lin ? `From ${club(p.lo.f).nm}` : `${lout ? 'Your player, at' : 'At'} ${cl.nm}${lout ? '' : ` from ${club(p.lo.f).nm}`}`} until ${endDate(p)}. ${lin ? 'You pay' : `${cl.nm} pay`} ${pct(p.lo.ws)} of his wage.`
          ]
        ]
      : []),
    // Extras agreed in a pre-contract with you start when he arrives (p.px).
    ...(p.pre === S.hc && p.px
      ? [
          [
            'Extras from 1 July',
            [
              p.px.ab && `${money(p.px.ab)} a match`,
              p.px.gb && `${money(p.px.gb)} a goal`,
              p.px.pb && `${money(p.px.pb)} an honour`,
              p.px.rc && `release clause at ${p.px.rc}x his value`,
              p.px.cc && `${ccName(p.px.cc[0])} release clause at ${p.px.cc.split(':')[1]}x his value`
            ]
              .filter(Boolean)
              .join(', ')
          ]
        ]
      : []),
    ['Contract', p.c < 0 ? 'None' : 'Until 30.6.' + String(p.ce).slice(2)],
    // Extras are for your contracts only (contract.js); a sell-on can follow him anywhere.
    ...(p.c === S.hc && (p.ab || p.gb || p.pb || p.rcl || p.cc)
      ? [
          [
            'Extras',
            [
              p.ab && `${money(p.ab)} a match`,
              p.gb && `${money(p.gb)} a goal`,
              p.pb && `${money(p.pb)} an honour`,
              p.rcl && `release clause ${money(p.rcl)}`,
              p.cc && `${ccName(p.cc.k)} release clause ${money(p.cc.f)}`
            ]
              .filter(Boolean)
              .join(', ')
          ]
        ]
      : []),
    ...(p.so && p.so.c === S.hc
      ? [['Sell-on', `You get ${Math.round(p.so.pc * 100)}% of his next transfer fee`]]
      : []),
    ['Value', money(value(p))]
  ];
  const jn = joined(p);
  if (cl)
    con.push([
      'Joined',
      jn
        ? jn.w === 'youth'
          ? 'Youth team'
          : jn.f
            ? `${jn.fee ? money(jn.fee) : 'Free'} from ${jn.f}, ${jn.d.split(' ').pop()}`
            : `Free agent, ${jn.d.split(' ').pop()}`
        : 'Before 1997'
    ]);
  if (locked(p)) con.push(['Can move', `From ${fmtD(freeFrom(p))}`]);
  // Cup-tied: played in a cup this season for another club (team.js cupTied).
  for (const k of ['l', 'c'])
    if (cupTied(p, k)) con.push(['Cup-tied', `${CUP[k].n}: played in it for ${club(p.cu[k]).nm}`]);
  const ask =
    !own && !lin && !lout && p.c >= 0
      ? ['Asking price', money(askOf(p))]
      : own && p.ls
        ? ['Asking price', money(p.lp ?? value(p))]
        : null;
  if (ask) con.push(ask);
  if (!own && !lin && !lout) con.push(['Likely wage', `${money(wf.w)} a week`]);
  if (p.pre != null) con.push(['Next club', club(p.pre).nm + ' (1 July)']);
  const mo =
      p.c === S.hc
        ? ['Morale', `${moWord(moOf(p))}${p.mx && REASON[p.mx] ? ` (${REASON[p.mx]})` : ''}`]
        : null,
    cond = ['Condition', `${Math.round(fiOf(p))}% for his next match`],
    form = formOf(p) ? ['Form', formOf(p)] : null;
  const fit = [['Fitness', p.iw ? `Injured: ${p.in}. Back around ${backOn(p)}` : 'Fit'], cond];
  if (p.c === S.hc) fit.push(['Sharpness', shWord(shOf(p))]);
  if (mo) fit.push(mo);
  if (own && p.dv !== undefined)
    fit.push([
      'Training',
      p.dv >= 0.5 ? 'Coming on well' : p.dv >= 0.15 ? 'Improving' : p.dv > -0.15 ? 'Steady' : 'Losing ground'
    ]);
  if (form) fit.push(form);
  if (p.c >= 0 || p.sb) fit.push(['Discipline', cardText(p)]);
  const st = [['Ability', abil(p)]];
  const pr = potEst(p);
  if (pr) st.push(['Potential', pstarR(pr[0], pr[1])]);
  if (!mine(p)) st.push(['Knowledge', `${kOf(p)}%`]);
  if (ask) st.push(ask);
  if (form) st.push(form);
  if (mo) st.push(mo);
  st.push(p.iw ? fit[0] : cond);
  let b = [];
  if (own) {
    b.push(
      `<button class="bt" data-a="list" data-id="${p.id}">${p.ls ? 'Change asking price' : 'Transfer list'}</button>`
    );
    if (p.ls)
      b.push(`<button class="bt" data-a="unlist" data-id="${p.id}">Take off the transfer list</button>`);
    if (p.pre == null && p.ce <= S.yr + 2 && p.nx !== S.yr)
      b.push(
        noRenew(p)
          ? `<button class="bt" disabled title="${esc(noRenew(p))}">Offer new contract</button>`
          : `<button class="bt go" data-a="renew" data-id="${p.id}">Offer new contract</button>`
      );
    b.push(`<button class="bt" data-a="rel" data-id="${p.id}">Release</button>`);
    if (!p.ls && p.pre == null)
      b.push(
        `<button class="bt" data-a="la" data-id="${p.id}">${p.la ? 'Not available for loan' : 'Make available for loan'}</button>`
      );
  } else if (lin && p.lo.ob) {
    if (!optWhy(p))
      b.push(`<button class="bt go" data-a="lbuy" data-id="${p.id}">Buy him for ${money(p.lo.ob)}</button>`);
  } else if (lout) {
    if (canRecall(p)) b.push(`<button class="bt" data-a="recall" data-id="${p.id}">Recall him</button>`);
  } else if (!lin) {
    b.push(star(p, true));
    if (p.c < 0) {
      if (!whyBid) b.push(`<button class="bt go" data-a="free" data-id="${p.id}">Offer contract</button>`);
    } else {
      if (!whyBid) b.push(`<button class="bt go" data-a="bid" data-id="${p.id}">Make a bid</button>`);
      if (!noLoan(p)) b.push(`<button class="bt" data-a="loan" data-id="${p.id}">Ask to borrow</button>`);
      if (canPre(p) && !whyPre)
        b.push(`<button class="bt" data-a="pre" data-id="${p.id}">Pre-contract (Bosman)</button>`);
    }
  }
  const why = priceWhy(p),
    v = value(p),
    pa = p.c >= 0 && !own ? askOf(p) : 0,
    deal = own
      ? p.la
        ? `<p class="small hlp">Clubs that would play him may offer to take him on loan. Offers come to your inbox.</p>`
        : ''
      : lout
        ? `<p class="small">${canRecall(p) ? 'You can recall him at any time.' : `You can recall him after ${LOAN.recall} weeks.`} Nobody can buy him while he is on loan.</p>`
        : lin
          ? `<p class="small">He goes back to ${esc(club(p.lo.f).nm)} at the end of the loan, or sooner if they are short of players. ${p.lo.ob ? `You have an option to buy him for ${money(p.lo.ob)} at any time during the loan.${optWhy(p) ? ` ${esc(optWhy(p))}` : ''}` : "You can't buy or sell him while he is here."}</p>`
          : `${pa && pa !== v ? `<p class="small">The asking price is ${pa > v ? 'more' : 'less'} than his ${money(v)} value: ${esc(andList(why))}.</p>` : ''}${pa && pa * 0.8 > me().tb ? `<p class="small">Even with a discount, that's beyond your ${money(me().tb)} transfer budget.</p>` : ''}${wf.fits ? `<p class="small">His wage would fit your wage budget (${money(wf.spare)} a week spare).</p>` : `<p class="small">His wage is ${money(wf.w - Math.max(0, wf.spare))} a week more than your wage budget allows. You can move transfer money into wages during contract talks.</p>`}${whyBid ? `<p class="note">${esc(whyBid)}</p>` : ''}`;
  const TABS = [
      ['skills', 'Skills'],
      ['fit', 'Fitness and form'],
      ['con', 'Contract and value'],
      ['hist', 'Career']
    ],
    tb = TABS.some(t => t[0] === S.ui.ptab) ? S.ui.ptab : 'skills',
    rc = v => (v >= 7.5 ? 'g' : v >= 6.5 ? 'a' : 'r'),
    rows = (kv, c = '') =>
      `<div class="kv${c}">${kv.map(([k, v]) => `<div><span>${k}</span><b>${k === 'Ability' || k === 'Potential' ? v : esc(v)}</b></div>`).join('')}</div>`;
  const games = `<h3>Last ${(p.mr || []).length || ''} games</h3>${(p.mr || []).length ? `<p class="chips">${p.mr.map(v => `<span style="background:${RC[rc(v)]}">${v.toFixed(1)}</span>`).join('')}</p><p class="small mut">Most recent on the right.</p>` : '<p class="mut small">No games played yet.</p>'}`;
  const hist = `<div class="hist"><h3>Career</h3><div class="scroll"><table><thead><tr><th>Season</th><th>Club</th><th class="n">Apps</th><th class="n">Gls</th><th class="n">Ast</th><th class="n">Avg</th></tr></thead><tbody>${[
    ...(p.ss || []),
    ...seasonRows(p, true).map(r => [S.yr, ...r])
  ]
    .reverse()
    .map(
      ([y, c, a, g, v, as]) =>
        `<tr><td>${y}/${String(y + 1).slice(2)}</td><td>${esc(c)}</td><td class="n">${a}</td><td class="n">${g}</td><td class="n">${as ?? '-'}</td><td class="n">${v ? v.toFixed(2) : '-'}</td></tr>`
    )
    .join('')}</tbody></table></div>
<h3>Moves</h3>${
    (p.h || []).length
      ? `<ul class="mv">${p.h
          .slice()
          .reverse()
          .map(e => `<li><span class="mut">${esc(e.d)}</span> ${esc(evText(e))}</li>`)
          .join('')}</ul>`
      : '<p class="mut small">No moves since July 1997.</p>'
  }</div>`;
  // This season at a glance: league and cups (cups include Europe).
  const season = `<div class="scroll"><table class="pss"><thead><tr><th>This season</th><th class="n">Apps</th><th class="n">Goals</th><th class="n">Assists</th><th class="n">Avg</th></tr></thead><tbody><tr><td>League</td><td class="n">${p.sa}</td><td class="n">${p.sg}</td><td class="n">${p.as || 0}</td><td class="n">${p.sa ? fmtR(p) : '-'}</td></tr><tr><td>Cups</td><td class="n">${p.ca || 0}</td><td class="n">${p.cg || 0}</td><td class="n">-</td><td class="n">-</td></tr></tbody></table></div>`;
  const skills = `<div class="ats" style="--rows:${Math.ceil(showA(p).length / 2)}">${showA(p)
    .map(i => {
      // As you know it: one number, a range around what you think, or '?'.
      const r = attrR(p, i),
        v = r ? (r[0] + r[1]) / 2 : null,
        good = v != null && (i === A.inj ? v <= 6 : v >= 15),
        bad = v != null && (i === A.inj ? v >= 15 : v <= 6);
      return `<div class="at${isKey(p, i) ? ' ky' : ''}"><span>${AT[i]}</span><b class="${!r ? 'unk' : good ? 'hi' : bad ? (i === A.inj ? 'rd' : 'lo') : ''}">${!r ? '?' : r[0] === r[1] ? r[0] : `${r[0]}-${r[1]}`}</b></div>`;
    })
    .join(
      ''
    )}</div><p class="mut small aky hlp"><b>Bold:</b> what counts most for a ${PN[p.p].toLowerCase()}${mine(p) ? '' : ', and the easiest to judge without scouting him'}.</p>${rows(st, ' kv2')}${season}`;
  const body =
    tb === 'hist'
      ? hist
      : tb === 'con'
        ? rows(con)
        : tb === 'fit'
          ? `${rows(fit)}<div class="hist">${games}</div>`
          : skills;
  const kit = cl && cl.kit ? cl.kit : ['#3a3e46', '#ffffff'];
  return `<div class="pw" style="--k1:${kit[0]};--k2:${kit[1]}"><h2 class="pn">${esc(nm(p))} <span class="pcl">(${esc(cl ? cl.nm : 'free agent')})</span></h2>${tag && tag !== 'free agent' ? `<p class="ptag">${tag[0].toUpperCase() + tag.slice(1)}</p>` : ''}</div><div class="ptabs" role="tablist">${TABS.map(([k, n]) => `<button class="bt${tb === k ? ' on' : ''}" role="tab" aria-selected="${tb === k}" data-a="ptab" data-t="${k}">${n}</button>`).join('')}</div><div class="hb">${PN[p.p]}${p.s ? ` (${SN[p.s]})` : ''}</div><p class="born">Born ${p.bd}.${p.bm}.${String(p.by).slice(2)} (Age ${age(p)}). ${NAT[p.n][0]}.</p>${p.x ? `<p class="born">Can also play ${andList(p.x.map(posW))}.</p>` : ''}
<div class="pg">${body}
<p class="sc"><b>Scout:</b> ${scoutView(p)}${own && settle(p) ? ' He is still settling in to English football.' : ''}${!own && !HOME.includes(p.n) && (pvAt(p, A.adp) ?? 20) <= 8 ? ' He may take time to adapt to English football.' : ''}${own || lin || lout || whyBid ? '' : ' He would consider joining us.'}${!own && !p.lo && lastYear(p) && !preOpen() ? ' His contract ends this summer: pre-contracts open on 1 January.' : ''}</p>${!own && abroad(p) ? `<p class="small mut hlp">A transfer from abroad: ${esc(club(p.c).nm)} charge ${ABR.prem * 100}% more than an English club would, he would want ${ABR.wage * 100}% more in wages to move, and a player from abroad can take his first season to settle (his Adaptability).</p>` : ''}${own || lin || lout ? '' : scoutBox(p)}
${deal}${own && p.pre == null && p.ce <= S.yr + 2 && p.nx !== S.yr && noRenew(p) ? `<p class="note">${esc(noRenew(p))}</p>` : ''}${b.length ? `<div class="row">${b.join('')}</div>` : ''}<button class="bt pdone" data-a="back">Back</button></div>`;
}
