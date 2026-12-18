import { clamp } from '../core/rng.js';

export const $ = s => document.querySelector(s);
export const esc = s =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
export const stars = r =>
  `<span class="st" style="--v:${clamp(((r - 5) / 15) * 100, 4, 100).toFixed(0)}%" role="img" aria-label="${clamp(Math.round(((r - 5) / 3) * 2) / 2, 0, 5)} out of 5 stars"></span>`;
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
