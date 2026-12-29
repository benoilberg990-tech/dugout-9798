// Match day: your next match before it is played (upNext in season.js). Change the formation or
// mentality here, or the team on the Squad screen, then kick off. On the Game screen it can be
// switched off (S.pmo).
import { BG, DIV, FM, MT, STY, TS } from '../../core/data.js';
import { euWhat } from '../../core/europe.js';
import { clubEst } from '../../core/knowledge.js';
import { formLine, standings } from '../../core/match.js';
import { club, fiOf, fmOf, isEu, me, nm, shOf } from '../../core/model.js';
import { oppOf, upNext } from '../../core/season.js';
import { legOne } from '../../core/commentary.js';
import { S } from '../../core/state.js';
import { mtOf, styOf, tsOf } from '../../core/tactics.js';
import { mgName, mgOf } from '../../core/manager.js';
import { fitOf, lineup, mySel, resolve, tired, xi } from '../../core/team.js';
import { fmtD, ord } from '../../core/util.js';
import { asReport, snm } from '../../core/staff.js';
import { posS } from '../../core/model.js';
import { condS, esc } from '../dom.js';
import { insLine, insRows } from './ins.js';

const FC = { W: 'ok', D: 'v', L: 'bad' };
const form = cid => {
  if (club(cid).lg) return '<span class="mut">-</span>';
  const f = formLine(cid);
  return f.length
    ? f.map(x => `<b class="${FC[x]}">${x}</b>`).join(' ')
    : '<span class="mut">none yet</span>';
};
const place = c => {
  if (c.lg) return `<small class="mut">${esc(isEu(c) ? euWhat(c) : BG.lg[c.lg].nm)}</small>`;
  if (S.wk < 4 && !S.hw) return '<span class="mut">pre-season</span>';
  return `${ord(standings(c.d).findIndex(x => x.id === c.id) + 1)} <small class="mut">${DIV[c.d]}</small>`;
};
// What the assistant says about the other manager's style (STY; nothing for a balanced one).
const TIP = {
  A: 'Their manager likes to attack: there should be room behind them.',
  C: 'Their manager sets up not to lose: expect a tight game.',
  P: 'Their manager presses high: they may tire late on.',
  L: 'Their manager goes long and wide: our defenders will need to win their headers.'
};
// The assistant manager's report (staff.js asReport), or a line saying how to get one.
function report(o, str, est, home) {
  const r = asReport(o.id, str, est, home);
  if (!r)
    return '<p class="small mut">Hire an assistant manager on the Staff screen for a report on each opponent.</p>';
  const adv =
    r.mt == null
      ? "I can't say much about how strong they are yet."
      : r.mt === 'D'
        ? `They look stronger than us${home ? (home > 0 ? ', even with home advantage' : ' and we are away') : ''}. I'd sit deep: Defensive.`
        : r.mt === 'A'
          ? `We should be too strong for them${home < 0 ? ', even away' : ''}. I'd go for it: Attacking.`
          : "It looks close. I'd keep it Normal.";
  const il = r.ins ? insLine(r.ins) : '',
    st = TIP[styOf(o.id)] || '';
  return `<div class="asr"><p class="small"><b>${esc(snm(r.s))}, assistant manager:</b> ${adv}${r.ins ? ` ${il ? `Instructions: ${esc(il)}.` : 'Instructions as normal.'}` : ''}${r.dm ? ` Watch ${esc(nm(r.dm))} (${posS(r.dm)}): their best player as far as we know.` : ''} They usually play ${esc(fmOf(o))}.${st ? ` ${st}` : ''}</p></div>`;
}
export function vPre() {
  const up = upNext();
  if (!up) return '<h2 class="hb">Match day</h2><div class="pad"><p>No match for you this week.</p></div>';
  const c = me(),
    o = club(oppOf(up)),
    fm = fmOf(c),
    mt = mtOf(c),
    X = lineup(S.hc),
    est = clubEst(o.id),
    away = up.a === S.hc,
    where = up.h == null ? 'At a neutral ground' : away ? `Away, at ${esc(o.nm)}` : 'At home',
    marks = { a: 0, r: 0 },
    // A second leg: the first leg's score and where the tie stands; a replay: the drawn match.
    L1 = up.h != null && (up.k === 'p' || up.k === 'e') ? legOne(up.h, up.a, Infinity) : null,
    tieN = L1
      ? (() => {
          const m = L1.g[S.hc],
            t = L1.g[o.id],
            r0 = L1.t.r[0];
          return `First leg: ${esc(club(r0.h).nm)} ${r0.hg}-${r0.ag} ${esc(club(r0.h === S.hc ? o.id : S.hc).nm)}. ${m > t ? `You lead ${m}-${t} on aggregate.` : m < t ? `You trail ${m}-${t} on aggregate.` : `Level at ${m}-${t} on aggregate.`} ${L1.aw ? 'Level after this match, more away goals go through; then extra time (away goals count) and penalties.' : 'Level on aggregate after this match means extra time and penalties.'}`;
        })()
      : up.rp
        ? `Replay. The first match: ${esc(club(up.rp.h).nm)} ${up.rp.hg}-${up.rp.ag} ${esc(club(up.rp.h === S.hc ? o.id : S.hc).nm)}. A draw this time means extra time and penalties.`
        : '';
  for (const s of X.xi) if (s.p) marks[fitOf(s.p, s)] = (marks[fitOf(s.p, s)] || 0) + 1;
  const sel = mySel(),
    fills = sel ? resolve(sel, fm).fills : [],
    tr = tired(X),
    tw = tr.length
      ? `<p class="pmt-w"><b class="bad">Tired:</b> ${tr.map(p => `${esc(nm(p))} ${condS(fiOf(p))}`).join(', ')}. A tired player plays below his best and tires sooner in the match.${sel ? '' : ' The coach picks the team, so he rests a tired player when someone fresher would do better.'}</p>${sel ? '<div class="row"><button class="bt" data-a="rest">Rest tired players</button></div>' : ''}`
      : '',
    ru = X.xi.filter(s => s.p && shOf(s.p) < 78).map(s => s.p),
    // Before the league everyone is rusty: say so once rather than list the eleven.
    rw = !ru.length
      ? ''
      : S.wk < 4
        ? `<p class="pmt-w"><b class="amb">Rusty:</b> every player is short of games before the season. A friendly sharpens whoever plays in it.</p>`
        : `<p class="pmt-w"><b class="amb">Rusty:</b> ${ru.map(p => esc(nm(p))).join(', ')}. ${ru.length > 1 ? 'They are' : 'He is'} short of games and will play a little below ${ru.length > 1 ? 'their' : 'his'} best until ${ru.length > 1 ? 'they have' : 'he has'} had a few.</p>`,
    rs = S.ui.rsr ? `<p class="resp" aria-live="polite">${esc(S.ui.rsr)}</p>` : '',
    mk = [
      marks.r ? `<b class="bad">${marks.r} red !</b>` : '',
      marks.a ? `<b class="amb">${marks.a} amber !</b>` : ''
    ]
      .filter(Boolean)
      .join(' and ');
  return `<h2 class="hb">Match day</h2><div class="pad pre"><p class="pmc">${esc(up.lab)} · ${fmtD(up.t)}</p><h3 class="pmv">${esc((away ? o : c).nm)} <span class="mut">v</span> ${esc((away ? c : o).nm)}</h3><p class="pmc mut">${where}</p>${tieN ? `<p class="pmc">${tieN}</p>` : ''}<div class="scroll"><table class="pmt"><thead><tr><th></th><th>${esc(c.nm)}</th><th>${esc(o.nm)}</th></tr></thead><tbody><tr><td>Rating</td><td class="v">${X.str.toFixed(1)}</td><td class="v">${est == null ? '?' : est.toFixed(1)}</td></tr><tr><td>Position</td><td>${place(c)}</td><td>${place(o)}</td></tr><tr><td>Form</td><td>${form(c.id)}</td><td>${form(o.id)}</td></tr><tr><td>Manager</td><td>${esc(S.mgr)}</td><td>${mgOf(o.id) ? `${esc(mgName(mgOf(o.id)))} <small class="mut">${STY[styOf(o.id)].n}${tsOf(o.id) ? `, ${TS[tsOf(o.id)].d}` : ''}</small>` : '-'}</td></tr></tbody></table></div><p class="small mut hlp">Their rating is as far as you know their players${est == null ? `: you know too little about them. A scout watching ${isEu(o) ? 'the European cup clubs' : 'their division'} would help` : ''}.</p>${report(o, X.str, est, up.h == null ? 0 : away ? -1 : 1)}<p>Your team: <b>${fm}</b>, ${MT[mt].n.toLowerCase()}. ${mk ? `${mk} in your eleven.` : 'Everyone in a position he knows.'}${fills.length ? ` The coach will fill gaps in your chosen team: ${fills.map(([lab, p]) => `${esc(nm(p))} at ${esc(lab)}`).join(', ')}.` : ''}</p>${tw}${rw}${rs}<div class="fmp fmg" role="group" aria-label="Formation">${Object.keys(
    FM
  )
    .map(
      k =>
        `<button class="bt${k === fm ? ' on' : ''}" data-a="fm" data-f="${k}" aria-pressed="${k === fm}">${k}<small>${xi(S.hc, k).str.toFixed(1)}</small></button>`
    )
    .join('')}</div><div class="fmp" role="group" aria-label="Mentality">${Object.keys(MT)
    .map(
      k =>
        `<button class="bt${k === mt ? ' on' : ''}" data-a="mt" data-m="${k}" aria-pressed="${k === mt}">${MT[k].n}</button>`
    )
    .join(
      ''
    )}</div><p class="small mut">${MT[mt].d}</p>${insRows(me().ins, 'ins')}<div class="row pmb"><button class="bt" data-a="view" data-v="squad">Change team</button><button class="bt go" data-a="ko">Kick off</button></div><p class="small mut hlp">You can turn this screen off on the Game screen.</p></div>`;
}
