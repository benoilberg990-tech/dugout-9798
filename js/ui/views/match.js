// The match screen: a replay of your match from its commentary, CM style. Live after Continue
// (S.ui.mq: the week's matches in order, the clock t and which one i), or read back later
// (S.ui.mv: one match's id). Speed S.ui.msp: 'n' Normal (about 30 seconds) or 'q' Quick.
import { MT } from '../../core/data.js';
import { byId, club, nm, posS } from '../../core/model.js';
import { S } from '../../core/state.js';
import { cmOf, lines } from '../../core/commentary.js';
import { esc } from '../dom.js';

export const SPEED = { n: 0.3, q: 0.9 }; // match minutes per tenth of a second
export const live = () => S.ui.v === 'match' && !!S.ui.mq;
const title = e => e.nm || (e.k === 'l' ? 'League match' : 'Cup tie');
export function vMatch() {
  const q = S.ui.mq,
    id = q ? q.ids[q.i] : S.ui.mv,
    e = cmOf(id);
  if (!e) return `<h2 class="hb">Match</h2><p class="pad mut">This commentary is no longer kept.</p>`;
  const L = lines(e),
    t = q ? q.t : Infinity,
    shown = L.filter(l => l.m <= t),
    last = shown[shown.length - 1],
    done = shown.length === L.length,
    sc = last.sc,
    clock = done ? last.lab : `${Math.min(Math.floor(t), e.et ? 120 : 90)}'`,
    more = q && q.i < q.ids.length - 1,
    pens = done && e.pen ? ` <small>(${e.pen[0]}-${e.pen[1]} pens)</small>` : '';
  const btns = q
    ? done
      ? e.htp && q.ht && q.ht.id === e.id
        ? ''
        : `<button class="bt go" data-a="mnext">${more ? 'Next match' : 'Done'}</button>`
      : `<div class="fmp" role="group" aria-label="Speed">${[
          ['n', 'Normal'],
          ['q', 'Quick']
        ]
          .map(
            ([k, n]) =>
              `<button class="bt${(S.ui.msp || 'n') === k ? ' on' : ''}" data-a="msp" data-k="${k}" aria-pressed="${(S.ui.msp || 'n') === k}">${n}</button>`
          )
          .join('')}</div><button class="bt" data-a="mskip">Skip to result</button>`
    : `<button class="bt" data-a="back">Back</button>`;
  return `<h2 class="hb">${esc(title(e))}${q && q.ids.length > 1 ? ` · ${q.i + 1} of ${q.ids.length}` : ''}</h2><div class="pad"><div class="msb" aria-live="off"><span class="tm${e.h === S.hc ? ' me' : ''}">${esc(club(e.h).nm)}</span><b class="v msc">${sc[0]}-${sc[1]}${pens}</b><span class="tm${e.a === S.hc ? ' me' : ''}">${esc(club(e.a).nm)}</span><span class="clk">${esc(clock)}</span></div><div class="row mbt">${btns}</div>${q && done && e.htp && q.ht && q.ht.id === e.id ? htPanel(q.ht) : ''}<p class="now${last.k === 'g' ? ' gl' : ''}" aria-live="polite">${esc(last.t)}</p><ol class="cm">${shown
    .map(
      l =>
        `<li class="k${l.k}${l.s === 0 ? ' hs' : l.s === 1 ? ' as' : ''}"><span class="mi">${esc(l.lab)}</span><span>${esc(l.t)}</span></li>`
    )
    .join('')}</ol>${others(e, t)}</div>`;
}
// The half-time panel: up to the substitutions left (who comes off, who comes on) and the
// mentality for the second half. S.ui.htc holds the choices; Second half plays on.
export function htPanel(h) {
  const c = S.ui.htc || (S.ui.htc = { mt: h.mt, subs: [] }),
    on = h.now.filter(s => s.id),
    opt = (ids, sel, none) =>
      `<option value="">${none}</option>${ids.map(id => `<option value="${id}"${id === sel ? ' selected' : ''}>${esc(nm(byId(id)))} (${posS(byId(id))})</option>`).join('')}`,
    rows = Array.from({ length: h.left }, (_, i) => {
      const [off, in_] = c.subs[i] || [];
      return `<div class="hts"><label class="vh" for="hso${i}">Substitution ${i + 1}: off</label><select id="hso${i}" data-i="${i}" data-w="0">${opt(
        on.map(s => s.id),
        off,
        'Nobody off'
      )}</select><span>for</span><label class="vh" for="hsi${i}">Substitution ${i + 1}: on</label><select id="hsi${i}" data-i="${i}" data-w="1">${opt(h.subs, in_, 'Nobody on')}</select></div>`;
    }).join('');
  return `<div class="htp"><h3>Half-time</h3>${h.left ? `<p class="small">Up to ${h.left} change${h.left > 1 ? 's' : ''}: each player coming on takes the place of the one going off.</p>${rows}` : '<p class="small mut">You have no substitutions left.</p>'}<div class="fmp" role="group" aria-label="Second-half mentality">${Object.keys(
    MT
  )
    .map(
      k =>
        `<button class="bt${k === c.mt ? ' on' : ''}" data-a="htm" data-m="${k}" aria-pressed="${k === c.mt}">${MT[k].n}</button>`
    )
    .join(
      ''
    )}</div><p class="small mut">${MT[c.mt].d} For the second half only.</p><div class="row"><button class="bt go" data-a="sh2">Second half</button></div></div>`;
}
// The round's other matches, as they stood at minute t (os: goal minutes; see playG).
function others(e, t) {
  if (!e.os || !e.os.length) return '';
  const at = ms => ms.filter(m => m <= t).length;
  return `<h3 class="osh">${e.k === 'l' ? 'Other scores' : 'Other ties'}</h3><table class="ost"><tbody>${e.os
    .map(
      ([h, a, hm, am]) =>
        `<tr><td>${esc(club(h).nm)}</td><td class="v">${at(hm)}-${at(am)}</td><td>${esc(club(a).nm)}</td></tr>`
    )
    .join('')}</tbody></table>`;
}
