import { FIT } from '../core/model.js';
import { estRange } from '../core/knowledge.js';
import { clamp } from '../core/rng.js';

export const $ = s => document.querySelector(s);
export const esc = s =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
export const stars = r =>
  `<span class="st" style="--v:${clamp(((r - 5) / 15) * 100, 4, 100).toFixed(0)}%" role="img" aria-label="${clamp(Math.round(((r - 5) / 3) * 2) / 2, 0, 5)} out of 5 stars"></span>`;
// Ability as you know it: stars, a range of stars, or '?' (knowledge.js). full: show the range.
const half = r => Math.round(((r - 5) / 3) * 2) / 2;
export function abil(p, full = true) {
  const r = estRange(p);
  if (!r) return '<span class="unk" aria-label="Unknown">?</span>';
  return !full || half(r[0]) === half(r[1])
    ? stars((r[0] + r[1]) / 2)
    : `${stars(r[0])}<span class="pto">to</span>${stars(r[1])}`;
}
export const okBtn = () =>
  `<div class="row"><button class="bt go" type="button" data-a="close">OK</button></div>`;
export function modal(t, html) {
  $('#mdl').innerHTML = `<h2 class="hb" id="mdh">${esc(t)}</h2><div class="bd">${html}</div>`;
  $('#ov').hidden = false;
  const f = $('#mdl input,#mdl button');
  if (f) f.focus();
}
export function closeModal() {
  $('#ov').hidden = true;
  $('#mdl').innerHTML = '';
}
export const RC = { g: '#4cc26a', a: '#f6da4f', r: '#ff7466' },
  band = x => (x >= 0.75 ? 'g' : x <= -0.75 ? 'r' : 'a');

// A player's condition (his fitness for his next match) as a percentage, coloured: red below
// FIT.warn, amber below 95.
export const condS = v =>
  `<span class="${v < FIT.warn ? 'bad' : v < 95 ? 'amb' : ''}">${Math.round(v)}%</span>`;
