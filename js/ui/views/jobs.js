// Jobs: your reputation, offers waiting, your applications, every vacancy and the managers of
// your division (manager.js, jobs.js).
import { DIV, STY, TS } from '../../core/data.js';
import { mStyle, mTs } from '../../core/tactics.js';
import { MGR, endY, lookWhy, outWks, mgName, mgOf, noMove, repWord, vacOf } from '../../core/manager.js';
import { out } from '../../core/jobs.js';
import { standings } from '../../core/match.js';
import { club, me, myD, wkAbs } from '../../core/model.js';
import { S } from '../../core/state.js';
import { fmtD, money, ord, wkDate } from '../../core/util.js';
import { esc } from '../dom.js';

// The date of absolute week w (wkAbs): its Saturday.
const dOf = w => fmtD(wkDate(Math.floor(w / 52), w % 52));
const posOf = c => {
  const i = standings(c.d).findIndex(x => x.id === c.id);
  return S.wk >= 4 && i >= 0 ? ord(i + 1) : '-';
};
export const jobOffers = () =>
  S.msg.filter(m => m.act && m.act.k === 'job' && !m.act.done && wkAbs() <= m.act.exp);
export function vJobs() {
  const r = S.mrep ?? 0,
    offers = jobOffers(),
    ap = S.ap || [],
    vac = (S.vac || []).map(v => club(v.c)).sort((a, b) => a.d - b.d || b.rep - a.rep),
    nm = noMove(),
    d = myD(),
    outW = Math.max(0, outWks());
  const head = `<p>Your reputation as a manager: <b class="v">${repWord(r)}</b> <span class="mut">(${r.toFixed(1)} of 20)</span>. It comes from the level of club you manage and what you win there, and drops when you're sacked.${out() ? ` You have been out of work since ${dOf(S.ue)} (${outW} week${outW === 1 ? '' : 's'}).` : ''}</p>${S.mc ? `<p>Your contract: <b class="v">${money(S.mc.w)}</b> a week, to ${endY(S.mc.ce)}.</p>` : ''}${S.ern != null ? `<p>Career earnings: <b class="v">${money(S.ern)}</b>${(S.pof || []).length ? `, with ${money(S.pof.reduce((t, x) => t + x.left, 0))} of compensation still to come` : ''}.</p>` : ''}${S.hc >= 0 ? '<p class="small mut hlp">In the final season of your contract the board offer you a new one if they are pleased with your work; without one you leave in the summer, out of work but with your name intact. Sacked, you are paid the rest of your contract: half at once, then your wage each week.</p>' : ''}${nm ? `<p class="note">${esc(nm)}</p>` : ''}`;
  const offH = offers.length
    ? `<h3>Offers</h3>${offers
        .map(m => {
          const c = club(m.act.cid);
          return `<div class="offer"><p><b>${esc(c.nm)}</b> · ${DIV[c.d]} · ${posOf(c)}</p>${m.act.w ? `<p>${money(m.act.w)} a week, to ${endY(m.act.ce)}.</p>` : ''}<p class="small mut">Open until ${dOf(m.act.exp)}.</p><div class="row"><button class="bt go" data-a="jacc" data-id="${m.id}">Take the job</button><button class="bt" data-a="jdec" data-id="${m.id}">Turn it down</button></div></div>`;
        })
        .join('')}`
    : '';
  const apH = ap.length
    ? `<h3>Your applications</h3><p class="small">${ap.map(a => `${esc(club(a.c).nm)}: an answer by ${dOf(a.due)}`).join('<br>')}</p>`
    : '';
  const vacH = `<h3>Vacancies</h3>${
    vac.length
      ? `<div class="scroll"><table><thead><tr><th>Club</th><th>Division</th><th class="n">Pos</th><th>Open since</th><th></th></tr></thead><tbody>${vac
          .map(c => {
            const v = vacOf(c.id),
              why = lookWhy(c),
              sent = ap.some(a => a.c === c.id),
              off = offers.some(m => m.act.cid === c.id);
            return `<tr><td>${esc(c.nm)}</td><td>${DIV[c.d]}</td><td class="n">${posOf(c)}</td><td>${dOf(v.o)}</td><td>${off ? '<span class="v">Offer made</span>' : sent ? '<span class="mut">Applied</span>' : why ? `<span class="small mut">${esc(why)}</span>` : `<button class="bt" data-a="japp" data-c="${c.id}"${nm ? ' disabled' : ''}>Apply</button>`}</td></tr>`;
          })
          .join('')}</tbody></table></div>`
      : '<p class="mut">No club is looking for a manager just now. Boards judge their managers once a month from October, and again in the summer.</p>'
  }<p class="small mut hlp">A club considers you if your reputation is within ${MGR.look} of its own; the bigger your name against the club's, the likelier the board say yes after the interview. Up to ${MGR.apN} applications at once, each answered within a week. Bigger clubs may also approach you.</p>`;
  const mgH = `<h3>Managers in ${DIV[d]}</h3><div class="scroll"><table><thead><tr><th>Club</th><th>Manager</th><th>Style</th><th>Buys</th><th>Since</th></tr></thead><tbody>${standings(
    d
  )
    .map(c => {
      const m = mgOf(c.id);
      return `<tr class="${c.id === S.hc ? 'me' : ''}"><td>${esc(c.nm)}</td><td>${c.id === S.hc ? esc(S.mgr) : m ? esc(mgName(m)) : '<span class="mut">Vacant</span>'}</td><td class="small">${c.id !== S.hc && m ? STY[mStyle(m)].n : ''}</td><td class="small">${c.id !== S.hc && m ? TS[mTs(m)].n : ''}</td><td>${c.id === S.hc ? '' : m ? dOf(m.s) : ''}</td></tr>`;
    })
    .join('')}</tbody></table></div><p class="small mut hlp">Each manager has his own style: ${Object.values(
    STY
  )
    .filter(y => y.fm)
    .map(y => `${y.n.toLowerCase()} (${y.fm})`)
    .join(
      ', '
    )}, or balanced, choosing for each match. It shows in his tactics and his favourite formation. In the market a manager either ${Object.values(
    TS
  )
    .map(y => y.d)
    .join(', ')
    .replace(/, ([^,]*)$/, ' or $1')}.</p>`;
  const WHY = { sack: 'Sacked', resign: 'Resigned', move: 'Moved on', end: 'Contract ended' },
    sp = (S.sp || []).slice().reverse(),
    spH = sp.length
      ? `<h3>Your career</h3><div class="scroll"><table><thead><tr><th>Club</th><th>From</th><th>To</th><th class="n">Earned</th><th></th></tr></thead><tbody>${sp
          .map(
            s =>
              `<tr><td>${esc(s.n)}</td><td>${fmtD(wkDate(s.y0, s.w0))}</td><td>${s.y1 == null ? 'now' : fmtD(wkDate(s.y1, s.w1))}</td><td class="n">${s.e ? money(s.e) : ''}</td><td class="small mut">${s.y1 == null ? '' : WHY[s.why] || ''}</td></tr>`
          )
          .join('')}</tbody></table></div>`
      : '';
  const foot = out()
    ? `<div class="row"><button class="bt" data-a="newq">Start a new career</button></div>`
    : `<h3>Leave ${esc(me().nm)}</h3><p class="small mut hlp">Resign and you're out of work at once, with no pay-off. Your reputation stays as it is.</p><div class="row"><button class="bt" data-a="resign"${nm ? ' disabled' : ''}>Resign</button></div>`;
  return `<h2 class="hb">Jobs</h2><div class="pad">${head}${offH}${apH}${vacH}${spH}${mgH}${foot}</div>`;
}
