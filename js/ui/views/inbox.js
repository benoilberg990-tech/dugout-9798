import { pending, rivals } from '../../core/market.js';
import { CT } from '../../core/data.js';
import { soFee } from '../../core/contract.js';
import { cmOf } from '../../core/commentary.js';
import { MSGG, byId, club, fmtR, formOf, joined, msgG, nm, wkAbs } from '../../core/model.js';
import { S } from '../../core/state.js';
import { money } from '../../core/util.js';
import { esc } from '../dom.js';

// The tabs: all, waiting for your answer, then each kind (MSGG, msgG in model.js).
const REPLY = ['bid', 'loan', 'rise', 'poach', 'treq', 'mct'];
export const needsReply = m =>
  !!m.act && !m.act.done && (REPLY.includes(m.act.k) || (m.act.k === 'job' && wkAbs() <= m.act.exp));
const TABS = [['a', 'All'], ['r', 'Needs a reply'], ...Object.entries(MSGG)];
const inTab = (m, t) => t === 'a' || (t === 'r' ? needsReply(m) : msgG(m) === t);
export function vInbox() {
  const n = pending().length,
    t = TABS.some(x => x[0] === S.ui.ib) ? S.ui.ib : 'a',
    ms = S.msg.filter(m => inTab(m, t)),
    tabs = TABS.map(([k, l]) => {
      const u = S.msg.filter(m => inTab(m, k) && (k === 'r' || !m.rd)).length;
      return `<button class="bt${t === k ? ' on' : ''}" data-a="ibt" data-k="${k}" aria-pressed="${t === k}">${l}${u ? ` <small>(${u})</small>` : ''}</button>`;
    }).join('');
  return `<h2 class="hb">Inbox</h2>${n ? `<p class="wait">${n} offer${n > 1 ? 's are' : ' is'} waiting for your answer. Accept, counter or reject ${n > 1 ? 'them' : 'it'} to carry on.</p>` : ''}<div class="pad ibt"><div class="row" style="margin-top:0">${tabs}</div><p class="small mut hlp">The number after each tab is how many messages there are still to read (for Needs a reply, how many are waiting for your answer).</p></div>${ms.length ? '' : `<p class="pad mut">${S.msg.length ? 'No messages here.' : 'No messages.'}</p>`}${ms
    .map(m => {
      const op = S.ui.open === m.id;
      return `<article class="ms${m.rd ? '' : ' un'}${op ? ' op' : ''}"><button class="mh" data-a="msg" data-id="${m.id}" aria-expanded="${op}"><span class="mdt">${esc(m.d)}</span><span class="mt">${esc(m.t)}</span></button>${op ? `<div class="mb">${esc(m.b).replace(/\n/g, '<br>')}${acts(m)}</div>` : ''}</article>`;
    })
    .join('')}`;
}
export function acts(m) {
  const a = m.act;
  if (!a) return '';
  if (a.k === 'pl')
    return byId(a.pid)
      ? `<div class="row"><button class="bt" data-a="pl" data-id="${a.pid}">View player</button></div>`
      : '';
  if (a.k === 'pls') {
    const ps = (a.ids || []).map(byId).filter(Boolean);
    return ps.length
      ? `<div class="row">${ps.map(p => `<button class="bt" data-a="pl" data-id="${p.id}">${esc(nm(p))}</button>`).join('')}</div>`
      : '';
  }
  if (a.k === 'loan') {
    if (a.done) return `<p class="note">${esc(a.done)}</p>`;
    return `<div class="row"><button class="bt go" data-a="lacc" data-id="${m.id}">Accept</button><button class="bt" data-a="lrej" data-id="${m.id}">Turn down</button><button class="bt" data-a="pl" data-id="${a.pid}">View player</button></div>`;
  }
  if (a.k === 'cm')
    return cmOf(a.id)
      ? `<div class="row"><button class="bt" data-a="cmv" data-c="${esc(a.id)}">Read commentary</button></div>`
      : '';
  if (a.k === 'job') {
    if (a.done) return `<p class="note">${esc(a.done)}</p>`;
    if (wkAbs() > a.exp) return '<p class="note">The offer has lapsed.</p>';
    return `<div class="row"><button class="bt go" data-a="jacc" data-id="${m.id}">Take the job</button><button class="bt" data-a="jdec" data-id="${m.id}">Turn it down</button></div>`;
  }
  if (a.k === 'mct') {
    if (a.done) return `<p class="note">${esc(a.done)}</p>`;
    if (wkAbs() > a.exp) return '<p class="note">The offer has lapsed.</p>';
    return `<div class="row"><button class="bt go" data-a="mcy" data-id="${m.id}">Sign it</button><button class="bt" data-a="mcn" data-id="${m.id}">Turn it down</button></div>`;
  }
  if (a.k === 'rise') {
    if (a.done) return `<p class="note">${esc(a.done)}</p>`;
    return `<div class="row"><button class="bt go" data-a="rgive" data-id="${m.id}">Give him ${money(a.w)}</button><button class="bt" data-a="rtalk" data-id="${m.id}">Open talks</button><button class="bt" data-a="rref" data-id="${m.id}">Refuse</button><button class="bt" data-a="pl" data-id="${a.pid}">View player</button></div>`;
  }
  if (a.k === 'poach') {
    if (a.done) return `<p class="note">${esc(a.done)}</p>`;
    return `<div class="row"><button class="bt go" data-a="pmatch" data-id="${m.id}">Match ${money(a.w)}</button><button class="bt" data-a="pgo" data-id="${m.id}">Let him go</button></div>`;
  }
  if (a.k === 'treq') {
    if (a.done) return `<p class="note">${esc(a.done)}</p>`;
    return `<div class="row"><button class="bt go" data-a="tlist" data-id="${m.id}">List him</button><button class="bt" data-a="tref" data-id="${m.id}">Refuse</button><button class="bt" data-a="pl" data-id="${a.pid}">View player</button></div>`;
  }
  if (a.k === 'bid') {
    if (a.done) return `<p class="note">${esc(a.done)}</p>`;
    const p = byId(a.pid),
      jn = p && joined(p),
      paid = jn && jn.f && jn.fee ? jn.fee : 0,
      pl = a.fee - paid;
    return `${p ? `<p class="small sc">${jn ? (jn.w === 'youth' ? 'He came through your youth team.' : jn.f ? `You signed him from ${esc(jn.f)} ${jn.fee ? `for ${money(jn.fee)}` : 'on a free transfer'} (${esc(jn.d.split(' ').pop())}).` : `You signed him as a free agent (${esc(jn.d.split(' ').pop())}).`) : 'He was at the club before you arrived.'} This season: ${p.sa} apps, ${p.sg} goals${p.rn ? `, average rating ${fmtR(p)}` : ''}${formOf(p) ? `, form ${formOf(p).toLowerCase()}` : ''}.</p>` : ''}<div class="row"><button class="bt go" data-a="bacc" data-id="${m.id}">Accept ${money(a.fee)}${paid ? ` <small>(${pl >= 0 ? '+' : '-'}${money(Math.abs(pl))})</small>` : ''}</button><button class="bt" data-a="bctr" data-id="${m.id}">Counter</button><button class="bt" data-a="brej" data-id="${m.id}">Reject</button>${!a.bo && rivals(m).length ? `<button class="bt" data-a="bbest" data-id="${m.id}">Ask both for their best offer</button>` : ''}<button class="bt" data-a="pl" data-id="${a.pid}">View player</button></div>${
      !a.bo && rivals(m).length
        ? `<p class="small mut hlp">${esc(
            rivals(m)
              .map(o => club(o.act.cid).nm)
              .join(' and ')
          )} ${rivals(m).length > 1 ? 'have' : 'has'} bid for him too. Asking both for their best offer gets each to raise once, if they can; the better offer stands as final and the other club drops out.</p>`
        : ''
    }<div class="row sor"><span class="small mut">Or accept with a sell-on clause, paid when they sell him on:</span>${CT.so.map(pc => `<button class="bt" data-a="bso" data-id="${m.id}" data-k="${pc}">${Math.round(pc * 100)}% for ${money(soFee(a.fee, pc))}</button>`).join('')}</div>`;
  }
  return '';
}
