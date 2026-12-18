import { DIV } from '../../core/data.js';
import { standings } from '../../core/match.js';
import { club, me } from '../../core/model.js';
import { S } from '../../core/state.js';
import { fmtD, wkDate } from '../../core/util.js';
import { esc } from '../dom.js';

export function vTable() {
  const d = S.ui.td,
    t = standings(d);
  return `<h2 class="hb">League tables</h2><div class="pad"><div class="row" style="margin-top:0">${[0, 1].map(x => `<button class="bt${d === x ? ' on' : ''}" data-a="tdiv" data-d="${x}">${DIV[x]}</button>`).join('')}</div></div><div class="pad scroll"><table><thead><tr><th class="n">#</th><th>Club</th><th class="n">P</th><th class="n">W</th><th class="n">D</th><th class="n">L</th><th class="n">GD</th><th class="n">Pts</th></tr></thead><tbody>${t.map((c, i) => `<tr class="${c.id === S.hc ? 'me ' : ''}${d === 1 && i < 3 ? 'zp' : d === 0 && i > 16 ? 'zr' : ''}"><td class="n">${i + 1}</td><td>${esc(c.nm)}</td><td class="n">${c.t[0]}</td><td class="n">${c.t[1]}</td><td class="n">${c.t[2]}</td><td class="n">${c.t[3]}</td><td class="n">${c.t[4] - c.t[5]}</td><td class="n v">${c.t[6]}</td></tr>`).join('')}</tbody></table><p class="small mut">${d === 1 ? 'Top three go up to the Premier Division.' : 'Bottom three go down to Division One.'}</p></div>`;
}
export function vFix() {
  const c = me(),
    nr = S.wk + 1 - 4,
    lr = Math.min(S.wk - 4, 37),
    rows = S.fx[c.d]
      .map((rd, i) => {
        const m = rd.find(x => x.includes(S.hc)),
          h = m[0] === S.hc,
          o = club(h ? m[1] : m[0]),
          r = S.my[i];
        let res = '';
        if (r) {
          const mf = h ? r.hg : r.ag,
            of = h ? r.ag : r.hg;
          res = `<span class="${mf > of ? 'W' : mf === of ? 'D' : 'L'}">${mf > of ? 'W' : mf === of ? 'D' : 'L'} ${r.hg}-${r.ag}</span>`;
        }
        return `<tr class="${i === nr ? 'nxt' : ''}"><td>${fmtD(wkDate(S.yr, i + 4))}</td><td>${esc(o.nm)} (${h ? 'H' : 'A'})</td><td class="n">${res}</td></tr>`;
      })
      .join('');
  const lat = lr >= 0 ? S.res[c.d][lr] : [];
  return `<div class="cols" style="padding:0"><div><h2 class="hb">Your fixtures</h2><div class="pad"><table><thead><tr><th>Date</th><th>Opponent</th><th class="n">Result</th></tr></thead><tbody>${rows}</tbody></table></div></div><div><h2 class="hb">${lat.length ? 'Latest results' : 'Results'}</h2><div class="pad">${lat.length ? `<table><tbody>${lat.map(([h, a, hg, ag]) => `<tr class="${h === S.hc || a === S.hc ? 'me' : ''}"><td>${esc(club(h).nm)}</td><td class="n v">${hg}-${ag}</td><td>${esc(club(a).nm)}</td></tr>`).join('')}</tbody></table>` : '<p class="mut">No matches played yet.</p>'}</div></div></div>`;
}
