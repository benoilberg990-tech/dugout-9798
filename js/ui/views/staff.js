// The Staff screen: your coach, physio and youth coach, your scouts and their assignments, and
// the candidates for each post.
import { budB } from '../../core/contract.js';
import { cmGain } from '../../core/finance.js';
import { BG, SC, TRN } from '../../core/data.js';
import { LGS } from '../../core/bg.js';
import { ROLES, STF, me, scoutW } from '../../core/model.js';
import { asOpts, asText } from '../../core/scout.js';
import { RN, effText, reach, finalYear, payOff, scSlots, snm } from '../../core/staff.js';
import { S } from '../../core/state.js';
import { money } from '../../core/util.js';
import { esc, stars } from '../dom.js';

export const sStars = q => stars(5 + q * 0.75);
const to = y => `30.6.${String(y).slice(2)}`;
const cands = (k, full) =>
  `<div class="scroll"><table class="cand"><thead><tr><th>Candidate</th><th>${k === 'sc' ? 'Judging' : 'Quality'}</th><th class="n">Age</th><th class="n">Wage</th>${k === 'cm' ? '<th class="n">Adds</th>' : ''}<th></th></tr></thead><tbody>${(
    S.sm?.[k] || []
  )
    .map(
      x =>
        `<tr><td>${esc(snm(x))}</td><td>${sStars(x.q)}</td><td class="n">${x.ag}</td><td class="n">${money(x.w)}</td>${k === 'cm' ? `<td class="n${cmGain(x.q) < x.w ? ' bad' : ''}">${money(cmGain(x.q))}</td>` : ''}<td class="n">${x.q > reach(me()) ? '<span class="small mut">Won\'t come</span>' : full ? '<span class="small mut">No post free</span>' : `<button class="bt" data-a="shire" data-k="${k}" data-id="${x.id}">Hire</button>`}</td></tr>`
    )
    .join('')}</tbody></table></div>`;
// Your scouts: who they are, what each is watching (a list to change it) and the candidates.
function scouts() {
  const sc = S.sc || [],
    n = scSlots(),
    full = sc.length >= n;
  const rows = sc
    .map((s, i) => {
      const a = s.as,
        opts = asOpts();
      const sel = `<label class="small" for="sca${i}">Assignment</label><select id="sca${i}" class="sca" data-i="${i}">${a && a.k === 'p' ? `<option value="" selected>${esc(asText(a))}</option>` : ''}${opts.map(([v, t]) => `<option value="${v}"${a && ((a.k === 'd' && v === `d${a.d}`) || (a.k === 'f' && v === 'f') || (a.k === 'e' && v === 'e') || (a.k === 'b' && v === `b:${a.lg}:${a.d}`)) ? ' selected' : ''}>Watch ${esc(t)}</option>`).join('')}</select>`;
      return `<div class="scout"><p class="snm">${esc(snm(s))} ${sStars(s.q)}</p><p class="small">Age ${s.ag} · ${money(s.w)} a week · contract to ${to(s.ce)}${finalYear(s) ? ' <span class="tag">Final year</span>' : ''}</p><p class="small mut">${esc(effText('sc', s.q))}</p>${sel}<div class="row">${finalYear(s) ? `<button class="bt" data-a="sren" data-k="sc" data-i="${i}">Renew</button>` : ''}<button class="bt" data-a="ssack" data-k="sc" data-i="${i}">Sack${payOff(s) ? ` (${money(payOff(s))})` : ''}</button></div></div>`;
    })
    .join('');
  return `<section class="stf"><h3>Scouts <small>${sc.length} of ${n}</small></h3>${rows || '<p class="snm bad">No scouts</p><p class="small mut">Without a scout you only learn about other players by playing against them.</p>'}<p class="small mut hlp">A scout watching a division covers ${SC.perWk} clubs a week; one watching a player reports in one to three weeks, then goes back to his division. Use Scout this player on a player's screen.${S.bg ? ` Travel is free in England; ${LGS.map(lg => `${BG.lg[lg].nm} costs ${money(BG.lg[lg].travel)} a week`).join(', ')}.` : ''}</p>${cands('sc', full)}</section>`;
}
// The squad's training focus (TRN, S.tf): one button each, then what the chosen one does.
function training() {
  const f = TRN[S.tf] ? S.tf : 'B',
    bs = Object.keys(TRN)
      .filter(k => TRN[k].n)
      .map(
        k =>
          `<button class="bt${k === f ? ' on' : ''}" data-a="trn" data-k="${k}" aria-pressed="${k === f}">${TRN[k].n}</button>`
      )
      .join('');
  return `<section class="stf trn"><h3>Training focus</h3><div class="row trnb">${bs}</div><p class="small">${TRN[f].d}</p><p class="small mut hlp">A focus changes what your players work on, not how much they improve: what they gain in its attributes, they give up elsewhere. Youth helps the young at the expense of everyone else. Your coach's quality still decides how fast they develop. Other clubs train Balanced.</p></section>`;
}
export function vStaff() {
  const c = me(),
    st = S.st || {},
    sw = ROLES.reduce((t, k) => t + (st[k] ? st[k].w : 0), 0);
  const posts = ROLES.map(k => {
    const s = st[k];
    return `<section class="stf"><h3>${RN[k]}</h3>${
      s
        ? `<p class="snm">${esc(snm(s))} ${sStars(s.q)}</p><p class="small">Age ${s.ag} · ${money(s.w)} a week · contract to ${to(s.ce)}${finalYear(s) ? ' <span class="tag">Final year</span>' : ''}</p><p class="small mut">${esc(effText(k, s.q))}${k === 'cm' ? ` About ${money(cmGain(s.q))} a week at today's figures.` : ''}</p><div class="row">${finalYear(s) ? `<button class="bt" data-a="sren" data-k="${k}">Renew</button>` : ''}<button class="bt" data-a="ssack" data-k="${k}">Sack${payOff(s) ? ` (${money(payOff(s))})` : ''}</button></div>`
        : `<p class="snm bad">Vacant</p><p class="small mut">${k === 'as' ? 'An extra post: without one there is no report on your opponents.' : k === 'cm' ? "An extra post: without one your commercial income is what the club earns on its own. Adds is what each candidate would bring in a week at today's figures; at a small club a good one can cost more than he earns." : `With nobody in post: ${esc(effText(k, STF.vac).toLowerCase())}`}</p>`
    }${cands(k, false)}</section>`;
  }).join('');
  return `<h2 class="hb">Backroom staff</h2><div class="pad"><p class="sum"><span>Staff wages <b class="v">${money(sw)}</b> a week</span><span>Scouts <b class="v">${money(scoutW())}</b> a week</span><span>Wage bill <b class="v">${money(budB())}</b> of ${money(c.wb)} p/w</span></p><p class="small mut hlp">Staff wages count in the wage bill. Good staff won't join a club of low standing, and a new candidate turns up every few weeks.</p>${training()}${posts}${scouts()}</div>`;
}
