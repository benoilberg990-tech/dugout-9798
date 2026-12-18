import { A, DIV, FM, LINE, PN } from '../../core/data.js';
import { bill, fmOf, fmtR, lastYear, me, nm, posS, squad } from '../../core/model.js';
import { S } from '../../core/state.js';
import { divAvg, rowsOf, xi } from '../../core/team.js';
import { age, money, ord } from '../../core/util.js';
import { RC, band, esc, stars } from '../dom.js';

export function pitch(X, avg, fm) {
  const rows = rowsOf(X),
    H = Math.max(...Object.values(rows).map(r => r.length)) > 4 ? 310 : 260;
  const xs = { G: 42, D: 112, M: 215, F: 308 },
    tok = (s, x, y) => {
      const b = band(s.eff - avg[s.pos]);
      return `<g transform="translate(${x} ${y})"><path d="M-13-11L-5-15H5L13-11L17-3L10 0V14H-10V0L-17-3Z" fill="${RC[b]}" stroke="#0b2a12" stroke-width="1.5"/><text y="5" text-anchor="middle" font-size="10.5" font-weight="700" fill="#111">${s.eff.toFixed(1)}</text><text y="29" text-anchor="middle" font-size="12" font-weight="700" fill="#fff" stroke="#0b2a12" stroke-width="3" paint-order="stroke">${esc(s.p ? (s.p.l.length > 11 ? s.p.l.slice(0, 10) + '.' : s.p.l) : '(none)')}</text></g>`;
    };
  let g = '';
  for (const k of ['G', 'D', 'M', 'F']) {
    const r = rows[k],
      n = r.length;
    r.forEach((s, i) => {
      g += tok(s, xs[k], n === 1 ? H / 2 - 5 : 28 + i * ((H - 64) / (n - 1)));
    });
  }
  return `<svg class="pitch" viewBox="0 0 360 ${H}" role="img" aria-label="Your strongest eleven in a ${fm}, each shirt showing the player's rating"><rect width="360" height="${H}" fill="#1f6b2b"/>${[0, 1, 2, 3, 4, 5].map(i => (i % 2 ? `<rect x="${i * 60}" width="60" height="${H}" fill="#24782f"/>` : '')).join('')}<g fill="none" stroke="#dff0e0" stroke-opacity=".7" stroke-width="2"><rect x="6" y="6" width="348" height="${H - 12}"/><path d="M180 6V${H - 6}"/><circle cx="180" cy="${H / 2}" r="34"/><rect x="6" y="${H / 2 - 55}" width="48" height="110"/><rect x="306" y="${H / 2 - 55}" width="48" height="110"/></g>${g}</svg>`;
}
export function vSquad() {
  const c = me(),
    fm = fmOf(c),
    X = xi(S.hc),
    avg = divAvg(c.d),
    rows = rowsOf(X),
    slots = X.xi.filter(s => s.p).map(s => ({ ...s, gap: s.eff - avg[s.pos] })),
    weak = slots.slice().sort((a, b) => a.gap - b.gap)[0],
    lines = ['G', 'D', 'M', 'F'].map(k => {
      const r = rows[k],
        m = r.reduce((t, s) => t + s.eff, 0) / (r.length || 1);
      return [k, m, m - avg[k]];
    }),
    rk =
      S.cl
        .filter(x => x.d === c.d)
        .map(x => xi(x.id).str)
        .sort((a, b) => b - a)
        .indexOf(X.str) + 1,
    sq = squad(S.hc).sort((a, b) => 'GDMF'.indexOf(a.p) - 'GDMF'.indexOf(b.p) || b.r - a.r);
  return `<h2 class="hb">Squad · ${sq.length} players</h2><div class="pad"><p class="sum"><span>Team rating <b class="v">${X.str.toFixed(1)}</b></span><span>${ord(rk)} strongest in the ${DIV[c.d]}</span><span>Wages <b class="v">${money(bill(S.hc))}</b> of ${money(c.wb)} p/w</span></p><div class="fmp" role="group" aria-label="Formation">${Object.keys(
    FM
  )
    .map(
      k =>
        `<button class="bt${k === fm ? ' on' : ''}" data-a="fm" data-f="${k}" aria-pressed="${k === fm}">${k}<small>${xi(S.hc, k).str.toFixed(1)}</small></button>`
    )
    .join(
      ''
    )}</div><p class="small mut" style="text-align:center;margin:6px 0 0">${fm}: ${FM[fm].t}. The number on each button is your team rating in that shape.</p>${pitch(X, avg, fm)}<p class="small mut" style="text-align:center;margin:0">Shirts compare each player with the average ${DIV[c.d]} starter in his position: green above, yellow about level, red below.</p>
<div class="lines">${lines.map(([k, m, gp]) => `<div class="ln"><span>${LINE[k]}</span><b style="color:${RC[band(gp)]}">${m.toFixed(1)}</b><span class="mut">avg ${avg[k].toFixed(1)}</span><b style="color:${RC[band(gp)]}">${gp >= 0 ? '+' : ''}${gp.toFixed(1)}</b></div>`).join('')}</div>
${weak && weak.gap < 0 ? `<p class="weak">Weakest spot: <b>${esc(weak.lab)}</b>, where ${esc(nm(weak.p))} rates ${weak.eff.toFixed(1)} against a division average of ${avg[weak.pos].toFixed(1)}. <button class="bt" data-a="need" data-p="${weak.pos}">Find a ${PN[weak.pos].toLowerCase()}</button></p>` : ''}<p class="sum small">${X.cap ? `<span>Captain: <b>${esc(nm(X.cap))}</b> (Influence ${X.cap.a[A.inf]})</span>` : ''}${X.spt ? `<span>Set pieces: <b>${esc(nm(X.spt))}</b> (${X.spt.a[A.set]})</span>` : ''}</p><p class="mut small" style="text-align:center">The coach picks the strongest players for your chosen shape each week.</p></div>
<div class="pad scroll"><table><thead><tr><th>Player</th><th>Ability</th><th class="n">Wage</th><th class="n">Apps/Gls</th><th class="n">Avg</th></tr></thead><tbody>${sq.map(p => `<tr><td><button class="lk" data-a="pl" data-id="${p.id}">${esc(nm(p))}${p.ls ? '<span class="tag y">Listed</span>' : ''}${p.pre != null ? '<span class="tag r">Leaving</span>' : lastYear(p) ? '<span class="tag">Final year</span>' : ''}<small>${posS(p)} · ${age(p)} · to 30.6.${String(p.ce).slice(2)}</small></button></td><td>${stars(p.r)}</td><td class="n">${money(p.w)}</td><td class="n">${p.sa}/${p.sg}</td><td class="n">${fmtR(p)}</td></tr>`).join('')}</tbody></table></div>`;
}
