// The Stats tab of the Table screen: this season's league leaders in a division (goals, assists,
// average rating, keepers' clean sheets) and your squad's numbers. Match statistics only, which
// everyone can see, so nothing here reads what a player is really like (p.a, p.r, p.pa).
import { DIV } from '../../core/data.js';
import { avgR, club, divs, fmtR, myD, nm, posS, squad } from '../../core/model.js';
import { S } from '../../core/state.js';
import { esc } from '../dom.js';

export const STAT = { n: 10, minR: 10 }; // rows a list; league games for the ratings list
const inDiv = d => {
  const ids = new Set(S.cl.filter(c => c.d === d).map(c => c.id));
  return S.pl.filter(p => ids.has(p.c));
};
const who = p =>
  `<button class="lk" data-a="pl" data-id="${p.id}">${esc(nm(p))}<small>${posS(p)} · ${esc(club(p.c).nm)}</small></button>`;
function list(title, ps, val, show = val) {
  const top = ps
    .filter(p => val(p) > 0)
    .sort((a, b) => val(b) - val(a) || (a.sa || 0) - (b.sa || 0) || a.id - b.id)
    .slice(0, STAT.n);
  return `<div><h3 class="cuph">${title}</h3>${
    top.length
      ? `<table><tbody>${top.map((p, i) => `<tr class="${p.c === S.hc ? 'me' : ''}"><td class="n">${i + 1}</td><td>${who(p)}</td><td class="n mut">${p.sa}</td><td class="n v">${show(p)}</td></tr>`).join('')}</tbody></table>`
      : '<p class="mut small">None yet.</p>'
  }</div>`;
}
export function vStats() {
  const d = S.ui.sd ?? myD(),
    ps = inDiv(d),
    mine =
      S.hc >= 0
        ? squad(S.hc)
            .slice()
            .sort((a, b) => b.sa - a.sa || b.sg - a.sg)
        : [];
  const pick = `<div class="row">${divs()
    .map(x => `<button class="bt${x === d ? ' on' : ''}" data-a="sdiv" data-d="${x}">${DIV[x]}</button>`)
    .join('')}</div>`;
  // Before the division's first league match: last season's awards, not four empty lists.
  if (!ps.some(p => p.sa > 0)) {
    const h = (S.hi || []).at(-1),
      x = h?.d?.[d],
      aw = x
        ? [
            x.ts && `Top scorer: ${esc(x.ts.n)}, ${esc(x.ts.cn)}, ${x.ts.v} league goals.`,
            x.pot &&
              `Player of the season: ${esc(x.pot.n)}, ${esc(x.pot.cn)}, average rating ${x.pot.v.toFixed(2)}.`,
            x.ypy && `Young player of the season: ${esc(x.ypy.n)}, ${esc(x.ypy.cn)}, aged ${x.ypy.ag}.`
          ].filter(Boolean)
        : [];
    return `${pick}<p class="note">No league matches in ${DIV[d]} yet this season.</p>${
      aw.length
        ? `<h3 class="cuph">Last season in ${esc(x.n)}</h3>${aw.map(l => `<p>${l}</p>`).join('')}<div class="row"><button class="bt" data-a="tdiv" data-d="h">History</button></div>`
        : ''
    }`;
  }
  const lists = `<div class="stg">${list('Top scorers', ps, p => p.sg || 0)}${list('Assists', ps, p => p.as || 0)}${list(
    'Best average rating',
    ps.filter(p => (p.rn || 0) >= STAT.minR),
    avgR,
    p => avgR(p).toFixed(2)
  )}${list(
    'Clean sheets',
    ps.filter(p => p.p === 'G'),
    p => p.cs || 0
  )}</div><p class="small mut hlp">League matches this season. The small figure is league appearances; the ratings list needs ${STAT.minR} games. An assist is the pass or cross that set up the goal; a clean sheet goes to a keeper who played the whole match without conceding.</p>`;
  const yours = mine.length
    ? `<h3 class="cuph">Your squad</h3><div class="scroll"><table><thead><tr><th>Player</th><th class="n">Apps</th><th class="n">Gls</th><th class="n">Ast</th><th class="n">Avg</th><th class="n">CS</th><th class="n">Cup</th><th class="n">Bkd</th></tr></thead><tbody>${mine
        .map(
          p =>
            `<tr><td><button class="lk" data-a="pl" data-id="${p.id}">${esc(nm(p))}<small>${posS(p)}</small></button></td><td class="n">${p.sa}</td><td class="n">${p.sg}</td><td class="n">${p.as || 0}</td><td class="n">${fmtR(p)}</td><td class="n">${p.p === 'G' || p.cs ? p.cs || 0 : '-'}</td><td class="n">${p.ca || 0}/${p.cg || 0}</td><td class="n">${p.yc || 0}${p.rc ? `/${p.rc}` : ''}</td></tr>`
        )
        .join(
          ''
        )}</tbody></table></div><p class="small mut hlp">Apps to Avg and CS are league; Cup is cup appearances and goals; Bkd is bookings (and red cards).</p>`
    : '';
  return `${pick}${lists}${yours}`;
}
