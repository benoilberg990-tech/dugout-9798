// The Staff screen: your coach, physio and youth coach, and the candidates for each post.
import { ROLES, STF, bill, me } from '../../core/model.js';
import { RN, effText, reach, finalYear, payOff, snm } from '../../core/staff.js';
import { S } from '../../core/state.js';
import { money } from '../../core/util.js';
import { esc, stars } from '../dom.js';

export const sStars = q => stars(5 + q * 0.75);
const to = y => `30.6.${String(y).slice(2)}`;
export function vStaff() {
  const c = me(),
    st = S.st || {},
    sw = ROLES.reduce((t, k) => t + (st[k] ? st[k].w : 0), 0);
  const posts = ROLES.map(k => {
    const s = st[k];
    return `<section class="stf"><h3>${RN[k]}</h3>${
      s
        ? `<p class="snm">${esc(snm(s))} ${sStars(s.q)}</p><p class="small">Age ${s.ag} · ${money(s.w)} a week · contract to ${to(s.ce)}${finalYear(s) ? ' <span class="tag">Final year</span>' : ''}</p><p class="small mut">${esc(effText(k, s.q))}</p><div class="row">${finalYear(s) ? `<button class="bt" data-a="sren" data-k="${k}">Renew</button>` : ''}<button class="bt" data-a="ssack" data-k="${k}">Sack${payOff(s) ? ` (${money(payOff(s))})` : ''}</button></div>`
        : `<p class="snm bad">Vacant</p><p class="small mut">With nobody in post: ${esc(effText(k, STF.vac).toLowerCase())}</p>`
    }<div class="scroll"><table class="cand"><thead><tr><th>Candidate</th><th>Quality</th><th class="n">Age</th><th class="n">Wage</th><th></th></tr></thead><tbody>${(
      S.sm?.[k] || []
    )
      .map(
        x =>
          `<tr><td>${esc(snm(x))}</td><td>${sStars(x.q)}</td><td class="n">${x.ag}</td><td class="n">${money(x.w)}</td><td class="n">${x.q > reach(c) ? '<span class="small mut">Won\'t come</span>' : `<button class="bt" data-a="shire" data-k="${k}" data-id="${x.id}">Hire</button>`}</td></tr>`
      )
      .join('')}</tbody></table></div></section>`;
  }).join('');
  return `<h2 class="hb">Backroom staff</h2><div class="pad"><p class="sum"><span>Staff wages <b class="v">${money(sw)}</b> a week</span><span>Wage bill <b class="v">${money(bill(S.hc))}</b> of ${money(c.wb)} p/w</span></p><p class="small mut">Staff wages count in the wage bill. Good staff won't join a club of low standing, and a new candidate turns up every few weeks.</p>${posts}</div>`;
}
