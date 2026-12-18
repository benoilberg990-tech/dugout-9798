import { A, AT } from '../../core/data.js';
import {
  askOf,
  bill,
  canPre,
  club,
  lastYear,
  locked,
  me,
  nm,
  posS,
  preOpen,
  squad,
  willing
} from '../../core/model.js';
import { S } from '../../core/state.js';
import { xi } from '../../core/team.js';
import { age, money } from '../../core/util.js';
import { esc, stars } from '../dom.js';

export function vTransfers() {
  const c = me(),
    f = S.ui.tf,
    sel = (id, lab, opts, v) =>
      `<div><label for="${id}">${lab}</label><select id="${id}">${opts.map(([k, t]) => `<option value="${k}"${String(v) === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div>`;
  const mine = squad(S.hc).filter(p => p.ls),
    inn = S.pl.filter(p => p.pre === S.hc),
    outp = squad(S.hc).filter(p => p.pre != null);
  return `<h2 class="hb">Transfers</h2><div class="pad"><p class="sum"><span>Budget <b class="v">${money(c.tb)}</b></span><span>Wages <b class="v">${money(bill(S.hc))}</b> of ${money(c.wb)} p/w</span><span>${preOpen() ? 'Pre-contracts are open' : 'Pre-contracts open 1 January'}</span></p>
<form id="tf" class="flt">${sel(
    'tf-ty',
    'Show',
    [
      ['all', 'All players'],
      ['free', 'Free agents'],
      ['exp', 'Contracts expiring'],
      ['list', 'Transfer listed']
    ],
    f.ty
  )}${sel(
    'tf-pos',
    'Position',
    [
      ['', 'Any position'],
      ['G', 'Goalkeepers'],
      ['D', 'Defenders'],
      ['M', 'Midfielders'],
      ['F', 'Forwards']
    ],
    f.pos
  )}${sel(
    'tf-mx',
    'Max price',
    [
      ['', 'Any price'],
      ['50000', '£50k'],
      ['100000', '£100k'],
      ['250000', '£250k'],
      ['500000', '£500k'],
      ['1000000', '£1m'],
      ['3000000', '£3m']
    ],
    f.mx
  )}${sel(
    'tf-wj',
    'Interest',
    [
      ['1', 'Would join us'],
      ['0', 'Any interest']
    ],
    f.wj ?? '1'
  )}${sel(
    'tf-ag',
    'Max age',
    [
      ['', 'Any age'],
      ['20', '20 or under'],
      ['23', '23 or under'],
      ['28', '28 or under'],
      ['32', '32 or under']
    ],
    f.ag
  )}<div><label for="tf-q">Name</label><input id="tf-q" type="search" value="${esc(f.q)}" placeholder="Search" autocomplete="off"></div>
<fieldset class="afw"><legend>Attribute filters</legend>${af()
    .map(
      ([i, v], k) =>
        `<div class="afr"><select id="af-a${k}" aria-label="Attribute ${k + 1}">${AT.map((n, j) => `<option value="${j}"${j === i ? ' selected' : ''}>${n}</option>`).join('')}</select><select id="af-v${k}" aria-label="${i === A.inj ? 'Maximum' : 'Minimum'} for ${AT[i]}">${Array.from(
          { length: 20 },
          (_, x) => x + 1
        )
          .map(
            x =>
              `<option value="${x}"${x === v ? ' selected' : ''}>${i === A.inj ? x + ' or less' : x + ' or more'}</option>`
          )
          .join(
            ''
          )}</select><button class="bt" type="button" data-a="afx" data-k="${k}" aria-label="Remove the ${AT[i]} filter">✕</button></div>`
    )
    .join(
      ''
    )}${af().length < 4 ? `<button class="bt" type="button" data-a="afadd">Add attribute filter</button>` : ''}</fieldset><div class="rst"><button class="bt" type="button" data-a="tfreset"${tfDef() ? ' disabled' : ''}>Reset search</button></div></form></div>
<div class="pad" id="trs">${trRes()}</div>
${mine.length || inn.length || outp.length ? `<h2 class="hb">Your dealings</h2><div class="pad">${[...mine.map(p => [p, 'Transfer listed']), ...inn.map(p => [p, 'Joining 1 July']), ...outp.map(p => [p, `Leaving for ${club(p.pre).nm}`])].map(([p, t]) => `<button class="lk" data-a="pl" data-id="${p.id}">${esc(nm(p))}<small>${t}</small></button>`).join('<br>')}</div>` : ''}`;
}
export const af = () => S.ui.tf.af || (S.ui.tf.af = []);
export const TFD = { ty: 'all', pos: '', mx: '', ag: '', q: '', wj: '1' },
  tfDef = () => Object.keys(TFD).every(k => (S.ui.tf[k] ?? TFD[k]) === TFD[k]) && !af().length;
export const afOk = p => af().every(([i, v]) => (i === A.inj ? p.a[i] <= v : p.a[i] >= v));
export function trRes() {
  const f = S.ui.tf,
    q = f.q.trim().toLowerCase(),
    mx = +f.mx || 0,
    ag = +f.ag || 0,
    fs = af(),
    wj = (f.wj ?? '1') === '1',
    mc = me(),
    ms = xi(S.hc).str;
  let hid = 0;
  const rs = S.pl
    .filter(
      p =>
        p.c !== S.hc &&
        p.pre !== S.hc &&
        afOk(p) &&
        (!f.pos || p.p === f.pos) &&
        (f.ty !== 'free' || p.c < 0) &&
        (f.ty !== 'exp' || lastYear(p)) &&
        (f.ty !== 'list' || (p.ls && p.c >= 0)) &&
        (!ag || age(p) <= ag) &&
        (!q || nm(p).toLowerCase().includes(q))
    )
    .sort((a, b) => b.r - a.r)
    .filter(p => !mx || askOf(p) <= mx)
    .filter(p => {
      if (!wj || willing(p, mc, ms)) return true;
      hid++;
      return false;
    })
    .slice(0, 50);
  if (!rs.length)
    return `<p class="mut">No players match${hid ? `, and ${hid} who would match won't join us` : ''}. Try widening the search.</p>`;
  return `<p class="mut small">Showing the ${rs.length} best matches${hid ? `. Hiding ${hid} who wouldn't join us` : ''}.</p><div class="scroll"><table><thead><tr><th>Player</th><th>Ability</th><th class="n">Price</th></tr></thead><tbody>${rs.map(p => `<tr><td><button class="lk" data-a="pl" data-id="${p.id}">${esc(nm(p))}${p.iw ? `<span class="tag r">Inj ${p.iw}w</span>` : ''}${locked(p) ? '<span class="tag">New signing</span>' : ''}<small>${posS(p)} · ${age(p)} · ${p.c < 0 ? 'Free agent' : esc(club(p.c).nm)}${p.pre != null ? ' · pre-contract signed' : ''}</small>${fs.length ? `<small class="afv">${fs.map(([i]) => `${AT[i]} <b>${p.a[i]}</b>`).join(' · ')}</small>` : ''}</button></td><td>${stars(p.r)}</td><td class="n">${p.c < 0 ? '<span class="ok">Free</span>' : canPre(p) ? `${money(askOf(p))} <span class="tag">Bosman</span>` : money(askOf(p))}</td></tr>`).join('')}</tbody></table></div>`;
}
