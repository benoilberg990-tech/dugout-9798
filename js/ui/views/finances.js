import { DIV, PRICE, TV, WRATE } from '../../core/data.js';
import { crowdEst } from '../../core/match.js';
import { bill, comm, me, od, runC } from '../../core/model.js';
import { clamp, r50 } from '../../core/rng.js';
import { S } from '../../core/state.js';
import { money } from '../../core/util.js';
import { esc } from '../dom.js';

export function vFin() {
  const c = me(),
    f = S.f,
    inc = [
      ['Gate receipts', f.gate],
      ['TV money', f.tv],
      ['Commercial', f.com],
      ['Prize money', f.prize],
      ['Player sales', f.sale]
    ],
    out = [
      ['Wages', f.wages],
      ['Running costs', f.run],
      ['Transfer fees', f.buy],
      ['Pay-offs', f.pay]
    ],
    mx = Math.max(1, ...inc.map(x => x[1]), ...out.map(x => x[1])),
    ti = inc.reduce((s, x) => s + x[1], 0),
    to = out.reduce((s, x) => s + x[1], 0),
    bl = bill(S.hc),
    cf = Math.round(S.conf),
    est = Math.round(clamp(crowdEst(c, null), 800, c.cap));
  const bars = (l, cls) =>
    `<div class="bars ${cls}">${l.map(([k, v]) => `<div class="br"><span>${k}</span><i style="width:${((v / mx) * 100).toFixed(1)}%"></i><b>${money(v)}</b></div>`).join('')}</div>`;
  return `<h2 class="hb">Finances</h2><div class="figs"><div class="fig"><span>Bank balance</span><b class="${c.bal < 0 ? 'bad' : ''}">${money(c.bal)}</b><small>Overdraft limit ${money(-od(c))}</small></div><div class="fig"><span>Transfer budget</span><b>${money(c.tb)}</b><small>You keep 75% of sale fees</small></div><div class="fig"><span>Wage bill</span><b>${money(bl)}</b><small>${money(c.wb)} a week budget</small><div class="meter"><i style="width:${clamp((bl / c.wb) * 100, 0, 100).toFixed(0)}%;background:${bl > c.wb * 0.97 ? 'var(--bad)' : 'var(--cy)'}"></i></div></div><div class="fig"><span>Board confidence</span><b>${cf >= 70 ? 'Delighted' : cf >= 50 ? 'Satisfied' : cf >= 30 ? 'Concerned' : 'Under pressure'}</b><small>Target: ${esc(S.tgtT)}</small><div class="meter"><i style="width:${cf}%;background:${cf < 30 ? 'var(--bad)' : 'var(--cy)'}"></i></div></div></div>
<div class="cols" style="margin-bottom:14px"><div style="grid-column:1/-1"><h2 class="hb">Move money between budgets</h2><div class="pad"><p class="small">Each extra £1,000 a week of wage budget costs ${money(1000 * WRATE)} of transfer budget, a full year of wages. Unused wage room can be moved back at the same rate. The board resets both budgets in the summer, but never below what you're paying.</p><p class="small">Spare wage room: <b class="v">${money(Math.max(0, c.wb - bl))}</b> a week · Transfer budget: <b class="v">${money(c.tb)}</b></p><p class="small">${(() => {
    const inc = comm(c) + (TV[c.d] * 38) / 52 + (est * c.tp * 19) / 52 - runC(c),
      ok = r50(inc);
    return `At current crowds the club breaks even with a wage bill of about <b class="${bl > ok ? 'bad' : 'v'}">${money(ok)}</b> a week. ${bl > ok ? 'You are above that, so the club is losing money week to week.' : 'Go above that and you start losing money.'}`;
  })()}</p><div class="row">${[500, 1000, 2500, 5000].map(n => `<button class="bt" data-a="topup" data-n="${n}"${c.tb < n * WRATE ? ' disabled' : ''}>+${money(n)} a week <small>(${money(n * WRATE)})</small></button>`).join('')}<button class="bt" data-a="topdn" data-n="1000"${c.wb - bl < 50 ? ' disabled' : ''}>Move ${money(Math.min(1000, Math.max(0, Math.floor((c.wb - bl) / 50) * 50)))} a week back</button></div></div></div></div>
<div class="cols"><div><h2 class="hb">This season</h2>${bars(inc, 'in')}<p class="small">Income <b class="v">${money(ti)}</b> · Spending <b class="v">${money(to)}</b> · Net <b class="${ti - to < 0 ? 'bad' : 'ok'}">${money(ti - to)}</b></p>${bars(out, 'out')}</div>
<div><h2 class="hb">Ticket prices</h2><div class="pad"><div class="tp"><button class="bt" data-a="tp" data-d="-1" aria-label="Lower ticket price">−</button><b>£${c.tp}</b><button class="bt" data-a="tp" data-d="1" aria-label="Raise ticket price">+</button></div><p class="small">The ${DIV[c.d]} norm is £${PRICE[c.d]}. Expect about <b class="v">${est.toLocaleString('en-GB')}</b> of ${c.cap.toLocaleString('en-GB')} for an ordinary game, or <b class="v">${money(est * c.tp)}</b> a match. Cheaper tickets fill the ground; dearer ones can earn more if you're already full.</p>${
    S.lf
      ? `<p class="small mut">Last season: income ${money(
          Object.entries(S.lf)
            .filter(([k]) => ['gate', 'tv', 'com', 'prize', 'sale'].includes(k))
            .reduce((s, x) => s + x[1], 0)
        )}, spending ${money(
          Object.entries(S.lf)
            .filter(([k]) => ['wages', 'run', 'buy', 'pay'].includes(k))
            .reduce((s, x) => s + x[1], 0)
        )}.</p>`
      : ''
  }</div></div></div>`;
}
