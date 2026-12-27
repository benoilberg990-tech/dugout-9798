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
  shWord
} from '../../core/model.js';
import { noDeal, noRenew } from '../../core/market.js';
import { LOAN, canRecall, endDate, noLoan, optWhy, pct } from '../../core/loan.js';
import { star } from './transfers.js';
import { cardText } from '../../core/cards.js';
import { backOn } from '../../core/injury.js';
import { S } from '../../core/state.js';
import { age, andList, fmtD, money } from '../../core/util.js';
import { RC, abil, esc, stars } from '../dom.js';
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
      ? 'On Loan'
      : p.c < 0
        ? 'Free Agent'
        : p.ls
          ? 'Transfer Listed'
          : lastYear(p)
            ? 'Contract Expiring'
            : p.la
              ? 'Available For Loan'
              : '',
    whyBid = own || lin || lout ? null : noDeal(p),
    whyPre = own || lin || lout || p.c < 0 ? null : noDeal(p, 'pre'),
    wf = own ? null : wageFit(p);
  const kv = [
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
    ['Contract', p.c < 0 ? 'None' : 'Until 30.6.' + String(p.ce).slice(2)],
    // Extras are for your contracts only (contract.js); a sell-on can follow him anywhere.
    ...(p.c === S.hc && (p.ab || p.gb || p.rcl)
      ? [
          [
            'Extras',
            [
              p.ab && `${money(p.ab)} a match`,
              p.gb && `${money(p.gb)} a goal`,
              p.rcl && `release clause ${money(p.rcl)}`
            ]
              .filter(Boolean)
              .join(', ')
          ]
        ]
      : []),
    ...(p.so && p.so.c === S.hc
      ? [['Sell-on', `You get ${Math.round(p.so.pc * 100)}% of his next transfer fee`]]
      : []),
    ['Value', money(value(p))],
    ['Fitness', p.iw ? `Injured: ${p.in}. Back around ${backOn(p)}` : 'Fit'],
    ...(p.c >= 0 || p.sb ? [['Discipline', cardText(p)]] : [])
  ];
  const jn = joined(p);
  if (cl)
    kv.push([
      'Joined',
      jn
        ? jn.w === 'youth'
          ? 'Youth team'
          : jn.f
            ? `${jn.fee ? money(jn.fee) : 'Free'} from ${jn.f}, ${jn.d.split(' ').pop()}`
            : `Free agent, ${jn.d.split(' ').pop()}`
        : 'Before 1997'
    ]);
  if (locked(p)) kv.push(['Can move', `From ${fmtD(freeFrom(p))}`]);
  // Cup-tied: played in a cup this season for another club (team.js cupTied).
  for (const k of ['l', 'c'])
    if (cupTied(p, k)) kv.push(['Cup-tied', `${CUP[k].n}: played in it for ${club(p.cu[k]).nm}`]);
  if (!own && !lin && !lout && p.c >= 0) kv.push(['Asking price', money(askOf(p))]);
  if (own && p.ls) kv.push(['Asking price', money(p.lp ?? value(p))]);
  if (!own && !lin && !lout) kv.push(['Likely wage', `${money(wf.w)} a week`]);
  if (!mine(p)) kv.push(['Knowledge', `${kOf(p)}%`]);
  kv.push(['Ability', abil(p)]);
  const pr = potEst(p),
    half = r => Math.round(((r - 5) / 3) * 2) / 2;
  if (pr)
    kv.push([
      'Potential',
      half(pr[0]) === half(pr[1]) ? stars(pr[1]) : `${stars(pr[0])}<span class="pto">to</span>${stars(pr[1])}`
    ]);
  kv.push(['This season', `${p.sa} apps, ${p.sg} goals, avg ${fmtR(p)}`]);
  if (p.ca) kv.push(['Cups this season', `${p.ca} apps, ${p.cg || 0} goals`]);
  if (formOf(p)) kv.push(['Form', formOf(p)]);
  if (own && p.dv !== undefined)
    kv.push([
      'Training',
      p.dv >= 0.5 ? 'Coming on well' : p.dv >= 0.15 ? 'Improving' : p.dv > -0.15 ? 'Steady' : 'Losing ground'
    ]);
  if (p.c === S.hc)
    kv.push(['Morale', `${moWord(moOf(p))}${p.mx && REASON[p.mx] ? ` (${REASON[p.mx]})` : ''}`]);
  kv.push(['Condition', `${Math.round(fiOf(p))}% for his next match`]);
  if (p.c === S.hc) kv.push(['Sharpness', shWord(shOf(p))]);
  if (p.pre != null) kv.push(['Next club', club(p.pre).nm + ' (1 July)']);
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
  const tb = S.ui.ptab === 'hist' ? 'hist' : 'skills',
    rc = v => (v >= 7.5 ? 'g' : v >= 6.5 ? 'a' : 'r');
  const hist = `<div class="hist"><h3>Last ${(p.mr || []).length || ''} games</h3>${(p.mr || []).length ? `<p class="chips">${p.mr.map(v => `<span style="background:${RC[rc(v)]}">${v.toFixed(1)}</span>`).join('')}</p><p class="small mut">Most recent on the right. Form: ${formOf(p)}.</p>` : '<p class="mut small">No games played yet.</p>'}
<h3>Career</h3><div class="scroll"><table><thead><tr><th>Season</th><th>Club</th><th class="n">Apps</th><th class="n">Gls</th><th class="n">Ast</th><th class="n">Avg</th></tr></thead><tbody>${p.c >= 0 || p.sa ? `<tr><td>${S.yr}/${String(S.yr + 1).slice(2)}</td><td>${esc(cl ? cl.nm : 'None')}</td><td class="n">${p.sa}</td><td class="n">${p.sg}</td><td class="n">${p.as || 0}</td><td class="n">${fmtR(p)}</td></tr>` : ''}${(
    p.ss || []
  )
    .slice()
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
  return `<div class="pw"><h2 class="pn">${esc(nm(p))}${tag ? ` <span>(${tag})</span>` : ''}</h2></div><div class="ptabs" role="tablist"><button class="bt${tb === 'skills' ? ' on' : ''}" role="tab" aria-selected="${tb === 'skills'}" data-a="ptab" data-t="skills">Playing skills</button><button class="bt${tb === 'hist' ? ' on' : ''}" role="tab" aria-selected="${tb === 'hist'}" data-a="ptab" data-t="hist">History and form</button></div><div class="hb">${PN[p.p]}${p.s ? ` (${SN[p.s]})` : ''}</div><p class="born">Born ${p.bd}.${p.bm}.${String(p.by).slice(2)} (Age ${age(p)}). ${NAT[p.n][0]}.</p>${p.x ? `<p class="born">Can also play ${andList(p.x.map(posW))}.</p>` : ''}
<div class="pg">${
    tb === 'hist'
      ? hist
      : `<div><div class="ats" style="--rows:${Math.ceil(showA(p).length / 2)}">${showA(p)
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
          )}</div><p class="mut small aky"><b>Bold:</b> what counts most for a ${PN[p.p].toLowerCase()}${mine(p) ? '' : ', and the easiest to judge without scouting him'}.</p></div>`
  }
<div><div class="kv">${kv.map(([k, v]) => `<div><span>${k}</span><b>${k === 'Ability' || k === 'Potential' ? v : esc(v)}</b></div>`).join('')}</div><p class="sc"><b>Scout:</b> ${scoutView(p)}${own && settle(p) ? ' He is still settling in to English football.' : ''}${!own && !HOME.includes(p.n) && (pvAt(p, A.adp) ?? 20) <= 8 ? ' He may take time to adapt to English football.' : ''}${own || lin || lout || whyBid ? '' : ' He would consider joining us.'}${!own && !p.lo && lastYear(p) && !preOpen() ? ' His contract ends this summer: pre-contracts open on 1 January.' : ''}</p>${!own && abroad(p) ? `<p class="small mut hlp">A transfer from abroad: ${esc(club(p.c).nm)} charge ${ABR.prem * 100}% more than an English club would, he would want ${ABR.wage * 100}% more in wages to move, and a player from abroad can take his first season to settle (his Adaptability).</p>` : ''}${own || lin || lout ? '' : scoutBox(p)}
${deal}${own && p.pre == null && p.ce <= S.yr + 2 && p.nx !== S.yr && noRenew(p) ? `<p class="note">${esc(noRenew(p))}</p>` : ''}<div class="row">${b.join('')}<button class="bt" data-a="back">Back</button></div></div></div>`;
}
