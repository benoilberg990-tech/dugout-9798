import { bonusW, budB } from '../../core/contract.js';
import { DIV, PRICE, WRATE } from '../../core/data.js';
import {
  KK,
  MER,
  PJ,
  SK,
  comm,
  cupWins,
  kitText,
  kitW,
  merchParts,
  mf,
  afford,
  estCrowd,
  fcast,
  level,
  odWeeks,
  para,
  pjCost,
  pjGain,
  pjWhy,
  sponText,
  ASK,
  askWhen,
  boardView
} from '../../core/finance.js';
import { me, od } from '../../core/model.js';
import { clamp, r50 } from '../../core/rng.js';
import { S } from '../../core/state.js';
import { money } from '../../core/util.js';
import { esc } from '../dom.js';

const INC = [
    ['gate', 'Gate receipts'],
    ['tv', 'TV money'],
    ['para', 'Parachute'],
    ['com', 'Commercial'],
    ['kit', 'Kit deal'],
    ['spon', 'Sponsorship'],
    ['prize', 'Prize money'],
    ['cg', 'Cup gates'],
    ['cp', 'Cup prize money'],
    ['po', 'Play-off gates and prize'],
    ['eu', 'European gates and prizes'],
    ['fr', 'Friendlies'],
    ['sale', 'Player sales'],
    ['son', 'Sell-on clauses'],
    ['stc', 'Staff compensation']
  ],
  OUT = [
    ['wages', 'Wages'],
    ['bon', 'Bonuses'],
    ['sgn', 'Signing-on fees'],
    ['stf', 'Staff wages'],
    ['sco', 'Scouting'],
    ['run', 'Running costs'],
    ['bld', 'Ground work'],
    ['buy', 'Transfer fees'],
    ['pay', 'Pay-offs'],
    ['frt', 'Friendly tours']
  ];
const sum = (f, l) => l.reduce((s, [k]) => s + (f[k] || 0), 0);

export function vFin() {
  const c = me(),
    f = S.f,
    // Show a line when it has money in it, or always for the long-standing ones.
    rows = l =>
      l
        .filter(
          ([k]) =>
            f[k] ||
            ![
              'para',
              'kit',
              'spon',
              'bld',
              'cg',
              'cp',
              'po',
              'eu',
              'son',
              'stc',
              'bon',
              'sgn',
              'fr',
              'frt'
            ].includes(k)
        )
        .map(([k, n]) => [n, f[k] || 0]),
    inc = rows(INC),
    out = rows(OUT),
    mx = Math.max(1, ...inc.map(x => x[1]), ...out.map(x => x[1])),
    ti = sum(f, INC),
    to = sum(f, OUT),
    bl = budB(), // with the bonuses they expect (contract.js)
    cf = Math.round(S.conf),
    est = estCrowd(c),
    lim = od(c),
    fc = fcast(),
    over = c.bal < -lim;
  const bars = (l, cls) =>
    `<div class="bars ${cls}">${l.map(([k, v]) => `<div class="br"><span>${k}</span><i style="width:${((v / mx) * 100).toFixed(1)}%"></i><b>${money(v)}</b></div>`).join('')}</div>`;
  const ok = r50(afford(c, est, c.tp));
  return `<h2 class="hb">Finances</h2><div class="figs"><div class="fig"><span>Bank balance</span><b class="${c.bal < 0 ? 'bad' : ''}">${money(c.bal)}</b><small>Overdraft limit ${money(-lim)}</small>${over ? `<small class="bad">Past the limit. At this rate the board's patience runs out in about ${odWeeks()} week${odWeeks() > 1 ? 's' : ''}.</small>` : c.bal < -lim * 0.75 ? '<small class="bad">Close to the limit.</small>' : ''}</div><div class="fig"><span>After the summer</span><b class="${fc < -lim ? 'bad' : ''}">${money(fc)}</b><small>Forecast for the start of next season if nothing changes: same wages, ordinary crowds, no cup money${fc < -lim ? '. That is past the overdraft limit.' : '.'}</small></div><div class="fig"><span>Transfer budget</span><b>${money(c.tb)}</b><small>You keep 75% of sale fees</small></div><div class="fig"><span>Wage bill</span><b>${money(bl)}</b><small>${money(c.wb)} a week budget${bonusW() ? `. Includes about ${money(bonusW())} a week of bonuses` : ''}</small><div class="meter"><i style="width:${clamp((bl / c.wb) * 100, 0, 100).toFixed(0)}%;background:${bl > c.wb * 0.97 ? 'var(--bad)' : 'var(--cy)'}"></i></div></div><div class="fig"><span>Board confidence</span><b>${cf >= 70 ? 'Delighted' : cf >= 50 ? 'Satisfied' : cf >= 30 ? 'Concerned' : 'Under pressure'}</b><small>Target: ${esc(S.tgtT)}</small><div class="meter"><i style="width:${cf}%;background:${cf < 30 ? 'var(--bad)' : 'var(--cy)'}"></i></div></div></div>
<div class="cols" style="margin-bottom:14px"><div>${vSpon(c)}</div><div>${vGround(c, est)}</div></div>
<div class="cols" style="margin-bottom:14px"><div>${vKit(c)}</div><div>${vCom(c)}</div></div>
${vBoard()}
<div class="cols" style="margin-bottom:14px"><div style="grid-column:1/-1"><h2 class="hb">Move money between budgets</h2><div class="pad"><p class="small hlp">Each extra £1,000 a week of wage budget costs ${money(1000 * WRATE)} of transfer budget, a full year of wages. Unused wage room can be moved back at the same rate. The board resets both budgets in the summer, but never above what the club can afford unless you're already paying more.</p><p class="small">Spare wage room: <b class="v">${money(Math.max(0, c.wb - bl))}</b> a week · Transfer budget: <b class="v">${money(c.tb)}</b></p><p class="small">At current crowds the club breaks even with a wage bill of about <b class="${bl > ok ? 'bad' : 'v'}">${money(ok)}</b> a week. ${bl > ok ? 'You are above that, so the club is losing money week to week.' : 'Go above that and you start losing money.'}${para(c) ? ' That includes the parachute payment, which ends after two seasons.' : ''}</p><div class="row">${[500, 1000, 2500, 5000].map(n => `<button class="bt" data-a="topup" data-n="${n}"${c.tb < n * WRATE ? ' disabled' : ''}>+${money(n)} a week <small>(${money(n * WRATE)})</small></button>`).join('')}<button class="bt" data-a="topdn" data-n="1000"${c.wb - bl < 50 ? ' disabled' : ''}>Move ${money(Math.min(1000, Math.max(0, Math.floor((c.wb - bl) / 50) * 50)))} a week back</button></div>${c.tb < 5000 * WRATE || c.wb - bl < 50 ? `<p class="small mut">${[c.tb < 5000 * WRATE ? `A greyed-out step costs more than your transfer budget of ${money(c.tb)}.` : '', c.wb - bl < 50 ? 'Nothing to move back: you have no spare wage room.' : ''].filter(Boolean).join(' ')}</p>` : ''}</div></div></div>
<div class="cols"><div><h2 class="hb">This season${S.fs != null ? ' (since you took over)' : ''}</h2>${bars(inc, 'in')}<p class="small">Income <b class="v">${money(ti)}</b> · Spending <b class="v">${money(to)}</b> · Net <b class="${ti - to < 0 ? 'bad' : 'ok'}">${money(ti - to)}</b></p>${bars(out, 'out')}</div>
<div><h2 class="hb">Ticket prices</h2><div class="pad"><div class="tp"><button class="bt" data-a="tp" data-d="-1" aria-label="Lower ticket price">−</button><b>£${c.tp}</b><button class="bt" data-a="tp" data-d="1" aria-label="Raise ticket price">+</button></div><p class="small">The ${DIV[c.d]} norm is £${PRICE[c.d]}. Expect about <b class="v">${est.toLocaleString('en-GB')}</b> of ${c.cap.toLocaleString('en-GB')} for an ordinary game, or <b class="v">${money(est * c.tp)}</b> a match in tickets. Cheaper tickets fill the ground; dearer ones can earn more if you're already full.</p>${
    S.lf
      ? `<p class="small mut">Last season: income ${money(sum(S.lf, INC))}, spending ${money(sum(S.lf, OUT))}.</p>`
      : ''
  }</div></div></div>`;
}

// Ask the board for more money: one button per budget, with what they would say or how long
// until you can ask again.
function vBoard() {
  const row = (k, lab) => {
    const w = askWhen(k),
      v = boardView(k);
    return `<div class="offer"><p><b>${lab}</b></p><p class="small">${w ? esc(w) : v.n != null ? `They would probably agree${v.add ? `: about ${money(v.add)}${k === 'w' ? ' a week' : ''} more` : ''}.` : `They would probably say no. ${esc(v.why)}`}</p><button class="bt" type="button" data-a="ask" data-k="${k}"${w ? ' disabled' : ''}>Ask the board</button></div>`;
  };
  return `<div class="cols" style="margin-bottom:14px"><div style="grid-column:1/-1"><h2 class="hb">Ask the board</h2><div class="pad"><p class="small hlp">The board look at each budget twice a season: once in pre-season and once in January. They need to be at least Satisfied and, in January, you need to be on target. Transfer money comes from cash beyond three months' wages: a tenth of it when they're Satisfied, up to a quarter when they're Delighted. Wages rise at most a tenth, and never past ${Math.round(ASK.cap * 100)}% of what the club can afford. A no costs a little of their confidence.</p><div class="cols">${row('t', 'More transfer funds')}${row('w', 'A bigger wage budget')}</div></div></div></div>`;
}

function vSpon(c) {
  if (S.so)
    return `<h2 class="hb">Sponsorship offers</h2><div class="pad"><p class="small hlp">Pick one. The value depends on your division and last season's finish. Promotion or relegation ends a deal early. If you haven't chosen by the first league match, the board sign the steady deal.</p>${S.so
      .map(
        (o, i) =>
          `<div class="offer"><p><b>${esc(o.nm)}</b> · ${SK[o.k].n}, ${o.n} season${o.n > 1 ? 's' : ''}</p><p class="small">${sponText(o)}.</p><button class="bt go" data-a="spon" data-n="${i}">Sign with ${esc(o.nm)}</button></div>`
      )
      .join('')}</div>`;
  const s = c.sp;
  return `<h2 class="hb">Sponsorship</h2><div class="pad">${
    s
      ? `<p class="small"><b class="v">${esc(s.nm)}</b>: ${sponText(s)}. The deal runs until 30 June ${s.y + 1}, or until the club changes division.</p><p class="small">Earned this season: <b class="v">${money(S.f.spon || 0)}</b>.</p>`
      : '<p class="small mut">No sponsor. New offers come in the summer.</p>'
  }</div>`;
}

function vKit(c) {
  if (S.ko)
    return `<h2 class="hb">Kit supplier offers</h2><div class="pad"><p class="small hlp">Pick one. The fixed fee is safe; the shirt sales share pays more when the club is doing well and less when it isn't; the one-season deal pays a little more but comes up again next summer, when a better season earns a better offer. If you haven't chosen by the first league match, the board sign the fixed fee.</p>${S.ko
      .map(
        (o, i) =>
          `<div class="offer"><p><b>${esc(o.nm)}</b> · ${KK[o.k].n}, ${o.n} season${o.n > 1 ? 's' : ''}</p><p class="small">${kitText(o)}.</p><button class="bt go" data-a="kit" data-n="${i}">Sign with ${esc(o.nm)}</button></div>`
      )
      .join('')}</div>`;
  const k = c.kd;
  return `<h2 class="hb">Kit supplier</h2><div class="pad">${
    k
      ? `<p class="small"><b class="v">${esc(k.nm)}</b>: ${kitText(k)}${k.s ? `; <b class="v">${money(kitW(c))}</b> a week in all just now` : ''}. The deal runs until 30 June ${k.y + 1}, or until the club changes division.</p><p class="small">Earned this season: <b class="v">${money(S.f.kit || 0)}</b>.</p>`
      : '<p class="small mut">No kit supplier. New offers come in the summer.</p>'
  }</div>`;
}
// Commercial income and what moves it: the merchandise factor's parts (finance.js MER).
function vCom(c) {
  const [st, lg, cu] = merchParts(c),
    f = mf(c),
    w = (x, up, dn) => (Math.abs(x) < 0.01 ? 'no difference' : x > 0 ? up : dn),
    pc = x => `${x > 0 ? '+' : ''}${Math.round(x * MER.sh * 100)}%`,
    n = cupWins(c.id);
  return `<h2 class="hb">Commercial</h2><div class="pad"><p class="small">Commercial income <b class="v">${money(comm(c))}</b> a week. Shirt sales and the club shop are running at <b class="v">${Math.round(f * 100)}%</b> of normal for a club of your size.</p><table class="small"><tbody><tr><td>Your best-known players</td><td class="n">${pc(st)}</td><td class="mut">${w(st, 'better known than most in your division', 'less well known than most in your division')}</td></tr><tr><td>League place</td><td class="n">${pc(lg)}</td><td class="mut">${c.t[0] ? w(lg, 'in the top half', 'in the bottom half') : 'counts once the season starts'}</td></tr><tr><td>Cup ties won</td><td class="n">${pc(cu)}</td><td class="mut">${n ? `${n} this season` : 'none yet this season'}</td></tr></tbody></table><p class="small mut hlp">About ${Math.round(MER.sh * 100)}% of commercial income moves with the club: star players, a good league place and cup runs all sell shirts. The rest comes from your division and reputation. A commercial manager (Staff screen) raises all of it.${S.st && S.st.cm ? '' : ' You have none.'}</p></div>`;
}

function vGround(c, est) {
  const b = c.bld,
    full = est >= c.cap;
  return `<h2 class="hb">Ground</h2><div class="pad"><p class="small">Capacity <b class="v">${c.cap.toLocaleString('en-GB')}</b>, ordinary crowd about <b class="v">${est.toLocaleString('en-GB')}</b>.${b ? ` Building now: ${PJ[b.k].n.toLowerCase()}, ${b.wl} week${b.wl > 1 ? 's' : ''} to go and ${money(b.left)} still to pay.` : ''} Projects cost 20% up front and the rest weekly while they're built. Finished work adds a little to running costs.</p>${Object.keys(
    PJ
  )
    .map(k => {
      const why = pjWhy(k),
        lv = level(k),
        mx = PJ[k].max;
      return `<div class="offer"><p><b>${PJ[k].n}</b> · built ${lv} of ${mx}</p>${
        lv < mx
          ? `<p class="small">Adds ${pjGain(k)}. Costs ${money(pjCost(k))}, ${PJ[k].wks} weeks to build.${k === 'st' && !full ? ` <span class="bad">New seats only earn money once the ground sells out, which at ${est.toLocaleString('en-GB')} of ${c.cap.toLocaleString('en-GB')} it doesn't. Bigger crowds usually come with promotion or a title challenge.</span>` : ''}</p>${why ? `<p class="small mut">${esc(why)}</p>` : `<button class="bt" data-a="build" data-k="${k}">Build for ${money(pjCost(k))}</button>`}`
          : ''
      }</div>`;
    })
    .join('')}</div>`;
}
