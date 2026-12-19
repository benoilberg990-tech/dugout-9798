// The match screen: a replay of your match from its commentary, CM style. Live after Continue
// (S.ui.mq: the week's matches in order, the clock t and which one i), or read back later
// (S.ui.mv: one match's id). Speed S.ui.msp: 'n' Normal (about 30 seconds) or 'q' Quick.
import { club } from '../../core/model.js';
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
      ? `<button class="bt go" data-a="mnext">${more ? 'Next match' : 'Done'}</button>`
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
  return `<h2 class="hb">${esc(title(e))}${q && q.ids.length > 1 ? ` · ${q.i + 1} of ${q.ids.length}` : ''}</h2><div class="pad"><div class="msb" aria-live="off"><span class="tm${e.h === S.hc ? ' me' : ''}">${esc(club(e.h).nm)}</span><b class="v msc">${sc[0]}-${sc[1]}${pens}</b><span class="tm${e.a === S.hc ? ' me' : ''}">${esc(club(e.a).nm)}</span><span class="clk">${esc(clock)}</span></div><p class="now${last.k === 'g' ? ' gl' : ''}" aria-live="polite">${esc(last.t)}</p><div class="row mbt">${btns}</div><ol class="cm">${shown
    .map(
      l =>
        `<li class="k${l.k}${l.s === 0 ? ' hs' : l.s === 1 ? ' as' : ''}"><span class="mi">${esc(l.lab)}</span><span>${esc(l.t)}</span></li>`
    )
    .join('')}</ol></div>`;
}
