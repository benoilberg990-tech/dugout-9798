// Team instructions (INS, data.js): three rows of Low / Normal / High buttons, used on the Squad,
// Match day and half-time screens. a is the click action (ins for your club, hti at half-time).
import { INS, INSL } from '../../core/data.js';
import { insOf } from '../../core/match.js';

export const INSD = {
  p: 'High pressing wins the ball back and they create less, but your players tire about a quarter faster; low pressing saves legs and gives them more of the ball.',
  t: 'A high tempo makes for more chances at both ends (it suits the stronger side); a low one fewer.',
  w: 'Wide play stretches them down the flanks: it pays if your wide players are better than your central ones. Narrow does the reverse. Either way, slightly more or fewer chances at both ends.'
};
export const insLine = ins => {
  const s = insOf({ ins });
  return Object.keys(INS)
    .filter(k => s[k] !== 'N')
    .map(k => `${INS[k].n.toLowerCase()} ${INSL[s[k]].toLowerCase()}`)
    .join(', ');
};
export function insRows(ins, a) {
  const s = insOf({ ins });
  return `<div class="insg">${Object.keys(INS)
    .map(
      k =>
        `<div class="insr" role="group" aria-label="${INS[k].n}"><span>${INS[k].n}</span>${['L', 'N', 'H']
          .map(
            v =>
              `<button class="bt${s[k] === v ? ' on' : ''}" data-a="${a}" data-k="${k}" data-v="${v}" aria-pressed="${s[k] === v}">${INSL[v]}</button>`
          )
          .join('')}</div>`
    )
    .join('')}</div><p class="small mut hlp">${Object.keys(INS)
    .map(k => `${INS[k].n}: ${INSD[k]}`)
    .join(' ')}</p>`;
}
