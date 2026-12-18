import { A, AT, HOME, NAT, PN, SN } from '../../core/data.js';
import {
  ask,
  byId,
  canPre,
  club,
  evText,
  fmtR,
  formOf,
  joined,
  lastYear,
  me,
  nm,
  preOpen,
  scout,
  settle,
  showA,
  value,
  willing
} from '../../core/model.js';
import { backOn } from '../../core/injury.js';
import { S } from '../../core/state.js';
import { age, money } from '../../core/util.js';
import { RC, esc, stars } from '../dom.js';

export function vPlayer() {
  const p = byId(S.ui.pid);
  if (!p) return `<h2 class="hb">Player</h2><p class="pad">This player has retired.</p>`;
  const own = p.c === S.hc,
    cl = p.c >= 0 ? club(p.c) : null,
    tag = p.c < 0 ? 'Free Agent' : p.ls ? 'Transfer Listed' : lastYear(p) ? 'Contract Expiring' : '',
    blocked = !own && p.nx === S.yr;
  const kv = [
    ['Club', cl ? cl.nm : 'None'],
    ['Wage', p.c < 0 ? 'Unattached' : money(p.w) + ' a week'],
    ['Contract', p.c < 0 ? 'None' : 'Until 30.6.' + String(p.ce).slice(2)],
    ['Value', money(value(p))],
    ['Fitness', p.iw ? `Injured: ${p.in}. Back around ${backOn(p)}` : 'Fit']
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
  if (!own && p.c >= 0 && p.ls) kv.push(['Asking price', money(ask(p))]);
  kv.push(['Ability', stars(p.r)], ['This season', `${p.sa} apps, ${p.sg} goals, avg ${fmtR(p)}`]);
  if (formOf(p)) kv.push(['Form', formOf(p)]);
  if (p.pre != null) kv.push(['Next club', club(p.pre).nm + ' (1 July)']);
  let b = [];
  if (own) {
    b.push(
      `<button class="bt" data-a="list" data-id="${p.id}">${p.ls ? 'Take off the transfer list' : 'Transfer list'}</button>`
    );
    if (p.pre == null && p.ce <= S.yr + 2 && p.nx !== S.yr)
      b.push(`<button class="bt go" data-a="renew" data-id="${p.id}">Offer new contract</button>`);
    b.push(`<button class="bt" data-a="rel" data-id="${p.id}">Release</button>`);
  } else if (!blocked && p.pre == null) {
    if (p.c < 0) b.push(`<button class="bt go" data-a="free" data-id="${p.id}">Offer contract</button>`);
    else {
      b.push(`<button class="bt go" data-a="bid" data-id="${p.id}">Make a bid</button>`);
      if (canPre(p))
        b.push(`<button class="bt" data-a="pre" data-id="${p.id}">Pre-contract (Bosman)</button>`);
    }
  }
  const tb = S.ui.ptab === 'hist' ? 'hist' : 'skills',
    rc = v => (v >= 7.5 ? 'g' : v >= 6.5 ? 'a' : 'r');
  const hist = `<div class="hist"><h3>Last ${(p.mr || []).length || ''} games</h3>${(p.mr || []).length ? `<p class="chips">${p.mr.map(v => `<span style="background:${RC[rc(v)]}">${v.toFixed(1)}</span>`).join('')}</p><p class="small mut">Most recent on the right. Form: ${formOf(p)}.</p>` : '<p class="mut small">No games played yet.</p>'}
<h3>Career</h3><div class="scroll"><table><thead><tr><th>Season</th><th>Club</th><th class="n">Apps</th><th class="n">Gls</th><th class="n">Avg</th></tr></thead><tbody>${p.c >= 0 || p.sa ? `<tr><td>${S.yr}/${String(S.yr + 1).slice(2)}</td><td>${esc(cl ? cl.nm : 'None')}</td><td class="n">${p.sa}</td><td class="n">${p.sg}</td><td class="n">${fmtR(p)}</td></tr>` : ''}${(
    p.ss || []
  )
    .slice()
    .reverse()
    .map(
      ([y, c, a, g, v]) =>
        `<tr><td>${y}/${String(y + 1).slice(2)}</td><td>${esc(c)}</td><td class="n">${a}</td><td class="n">${g}</td><td class="n">${v ? v.toFixed(2) : '-'}</td></tr>`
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
  return `<div class="pw"><h2 class="pn">${esc(nm(p))}${tag ? ` <span>(${tag})</span>` : ''}</h2></div><div class="ptabs" role="tablist"><button class="bt${tb === 'skills' ? ' on' : ''}" role="tab" aria-selected="${tb === 'skills'}" data-a="ptab" data-t="skills">Playing skills</button><button class="bt${tb === 'hist' ? ' on' : ''}" role="tab" aria-selected="${tb === 'hist'}" data-a="ptab" data-t="hist">History and form</button></div><div class="hb">${PN[p.p]}${p.s ? ` (${SN[p.s]})` : ''}</div><p class="born">Born ${p.bd}.${p.bm}.${String(p.by).slice(2)} (Age ${age(p)}). ${NAT[p.n][0]}.</p>
<div class="pg">${
    tb === 'hist'
      ? hist
      : `<div class="ats" style="--rows:${Math.ceil(showA(p).length / 2)}">${showA(p)
          .map(i => {
            const v = p.a[i],
              good = i === A.inj ? v <= 6 : v >= 15,
              bad = i === A.inj ? v >= 15 : v <= 6;
            return `<div class="at"><span>${AT[i]}</span><b class="${good ? 'hi' : bad ? (i === A.inj ? 'rd' : 'lo') : ''}">${v}</b></div>`;
          })
          .join('')}</div>`
  }
<div><div class="kv">${kv.map(([k, v]) => `<div><span>${k}</span><b>${k === 'Ability' ? v : esc(v)}</b></div>`).join('')}</div><p class="sc"><b>Scout:</b> ${scout(p)}${own && settle(p) ? ' He is still settling in to English football.' : ''}${!own && !HOME.includes(p.n) && p.a[A.adp] <= 8 ? ' He may take time to adapt to English football.' : ''}${own ? '' : ` ${willing(p, me()) ? 'He would consider joining us.' : 'He is unlikely to want to join a club of our standing.'}`}${blocked ? ' He will not talk to us again this season.' : ''}${!own && lastYear(p) && !preOpen() ? ' His contract ends this summer: pre-contracts open on 1 January.' : ''}</p>
<div class="row">${b.join('')}<button class="bt" data-a="back">Back</button></div></div></div>`;
}
