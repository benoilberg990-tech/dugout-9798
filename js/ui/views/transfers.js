import { budB } from '../../core/contract.js';
import { A, AT, BG, W, theDiv } from '../../core/data.js';
import { LGS } from '../../core/bg.js';
import { euClubs } from '../../core/europe.js';
import {
  askOf,
  byId,
  canPre,
  club,
  demand,
  lastYear,
  locked,
  me,
  myD,
  nm,
  onShort,
  posS,
  preOpen,
  squad,
  value,
  willing
} from '../../core/model.js';
import { S } from '../../core/state.js';
import { need, noLoan, pct } from '../../core/loan.js';
import { xi } from '../../core/team.js';
import { age, money } from '../../core/util.js';
import { abil, esc } from '../dom.js';
import { KEY, attrT, estR, kOf, known, pvAt } from '../../core/knowledge.js';

export function vTransfers() {
  const c = me(),
    f = S.ui.tf,
    sh = f.ty === 'short', // the shortlist ignores the other filters, so they're greyed out
    sel = (id, lab, opts, v) =>
      `<div><label for="${id}">${lab}</label><select id="${id}"${sh && id !== 'tf-ty' && id !== 'tf-so' ? ' disabled' : ''}>${opts.map(([k, t]) => `<option value="${k}"${String(v) === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div>`;
  const mine = squad(S.hc).filter(p => p.ls),
    inn = S.pl.filter(p => p.pre === S.hc),
    outp = squad(S.hc).filter(p => p.pre != null);
  return `<h2 class="hb">Transfers</h2><div class="pad"><p class="sum"><span>Budget <b class="v">${money(c.tb)}</b></span><span>Wages <b class="v">${money(budB())}</b> of ${money(c.wb)} p/w</span><span>${preOpen() ? 'Pre-contracts are open' : 'Pre-contracts open 1 January'}</span></p>
<p class="small mut hlp">Ability stars compare each player with ${theDiv(myD())}: two and a half is an average starter there, five its best. A new search shows players priced within your budget; Filters changes that.</p><div class="tpl"><div><label for="tf-tp">Ready-made searches</label><select id="tf-tp"><option value="">Choose a search</option><optgroup label="Templates">${Object.keys(
    TPLS
  )
    .map(k => `<option value="t${k}">${TPLS[k]}</option>`)
    .join('')}</optgroup>${
    saved().length
      ? `<optgroup label="Your saved searches">${saved()
          .map((x, i) => `<option value="s${i}">${esc(x.n)}</option>`)
          .join('')}</optgroup>`
      : ''
  }</select></div><button class="bt" type="button" data-a="tfsave">Save this search</button></div>
<div class="tfo"><button class="bt${S.ui.tfo ? ' on' : ''}" type="button" data-a="tfo" aria-expanded="${!!S.ui.tfo}" aria-controls="tf">${S.ui.tfo ? 'Hide filters' : `Filters${nSet() ? ` (${nSet()} set)` : ''}`}</button>${!S.ui.tfo && nSet() ? `<span class="small mut">${esc(setLine())}</span>` : ''}</div>
<form id="tf" class="flt"${S.ui.tfo ? '' : ' hidden'}>${sel(
    'tf-ty',
    'Show',
    [
      ['all', 'All players'],
      ['free', 'Free agents'],
      ['exp', 'Contracts expiring'],
      ['list', 'Transfer listed'],
      ['loan', 'Available for loan'],
      ['short', `Shortlist (${shortN()})`]
    ],
    f.ty
  )}${sel(
    'tf-so',
    'Sort by',
    [
      ['r', 'Ability'],
      ['price', 'Price (lowest)'],
      ['age', 'Age (youngest)'],
      ['wage', 'Wage (lowest)'],
      ...AT.map((n, i) => [`a${i}`, i === A.inj ? `${n} (lowest)` : n])
    ],
    f.so ?? 'r'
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
      ['b', `Within budget (${money(Math.max(0, c.tb))})`],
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
    'tf-mw',
    'Max wage',
    [
      ['', 'Any wage'],
      ['fit', 'Fits wage budget'],
      ['1000', '£1,000 a week'],
      ['2500', '£2,500 a week'],
      ['5000', '£5,000 a week'],
      ['10000', '£10,000 a week'],
      ['20000', '£20,000 a week']
    ],
    f.mw ?? ''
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
  )}${
    S.bg
      ? sel(
          'tf-lg',
          'League',
          [
            ['', 'Any league'],
            ['ENG', 'England'],
            ...LGS.map(lg => [lg, BG.lg[lg].nm]),
            ...(euClubs().length ? [['EU', 'European cup clubs']] : [])
          ],
          f.lg ?? ''
        )
      : ''
  }<fieldset class="afw"${sh ? ' disabled' : ''}><legend>Attribute filters</legend>${af()
    .map(
      ([i, v], k) =>
        `<div class="afr"><select id="af-a${k}" aria-label="Attribute ${k + 1}">${AT.map((n, j) => `<option value="${j}"${j === i ? ' selected' : ''}>${n}</option>`).join('')}</select>${afStep(i, v, k)}<button class="bt" type="button" data-a="afx" data-k="${k}" aria-label="Remove the ${AT[i]} filter">✕</button></div>`
    )
    .join(
      ''
    )}${af().length < 5 ? `<button class="bt" type="button" data-a="afadd">Add attribute filter</button>` : ''}</fieldset><div class="rst"><button class="bt" type="button" data-a="tfreset"${tfDef() ? ' disabled' : ''}>Reset search</button></div></form></div>
<div class="pad" id="trs">${trRes()}</div>
${mine.length || inn.length || outp.length ? `<h2 class="hb">Your dealings</h2><div class="pad">${[...mine.map(p => [p, `Transfer listed at ${money(p.lp ?? value(p))}`]), ...inn.map(p => [p, 'Joining 1 July']), ...outp.map(p => [p, `Leaving for ${club(p.pre).nm}`])].map(([p, t]) => `<button class="lk" data-a="pl" data-id="${p.id}">${esc(nm(p))}<small>${t}</small></button>`).join('<br>')}</div>` : ''}`;
}
// The minimum (or, for injury proneness, maximum) of an attribute filter: minus, value, plus.
export const afLab = (i, v) => (i === A.inj ? 'Max ' + v : v + '+');
const afStep = (i, v, k) =>
  `<div class="stp"><button class="bt" type="button" data-a="afs" data-k="${k}" data-d="-1" aria-label="Lower the ${AT[i]} filter"${v <= 1 ? ' disabled' : ''}>−</button><output id="af-v${k}" data-v="${v}" aria-live="polite">${afLab(i, v)}</output><button class="bt" type="button" data-a="afs" data-k="${k}" data-d="1" aria-label="Raise the ${AT[i]} filter"${v >= 20 ? ' disabled' : ''}>+</button></div>`;
// Ready-made searches: a position and its five most important attributes in the match engine
// (the weights in W), each at 12 or more. Your own saved searches (up to three) live in S.svs.
export const TPLS = { G: 'Goalkeeper', D: 'Defender', M: 'Midfielder', F: 'Forward' };
export const tplAttrs = pos =>
  W[pos]
    .map((w, i) => [w, i])
    .sort((a, b) => b[0] - a[0] || a[1] - b[1])
    .slice(0, 5)
    .map(([, i]) => i);
export const saved = () => S.svs || [];
export function useTpl(v) {
  const f = S.ui.tf;
  if (v[0] === 't') {
    f.pos = v.slice(1);
    f.af = tplAttrs(f.pos).map(i => [i, 12]);
    if (f.ty === 'short') f.ty = 'all';
  } else {
    const x = saved()[+v.slice(1)];
    if (!x) return;
    S.ui.tf = { ...TFD, ...JSON.parse(JSON.stringify(x.f)) };
  }
  S.ui.tf.n = 50;
}
// The search to save: the filters only, not the paging.
export const curSearch = () => {
  const f = JSON.parse(JSON.stringify({ ...S.ui.tf, af: af() }));
  delete f.n;
  return f;
};
export const af = () => S.ui.tf.af || (S.ui.tf.af = []);
// Players on your shortlist who are still about (not retired, not already yours).
const shortL = () => (S.sl || []).map(byId).filter(p => p && p.c !== S.hc);
const shortN = () => shortL().length;
// Sorting goes by ability as you know it (knowledge.js), never the truth; players you know
// nothing about come last. E caches it for one search.
let E = new Map();
const eR = p => {
  if (!E.has(p.id)) E.set(p.id, estR(p) ?? -1);
  return E.get(p.id);
};
const SORT = {
  r: (a, b) => eR(b) - eR(a) || a.id - b.id,
  price: (a, b) => askOf(a) - askOf(b) || eR(b) - eR(a),
  age: (a, b) => age(a) - age(b) || eR(b) - eR(a),
  wage: (a, b) => demand(a, me()) - demand(b, me()) || eR(b) - eR(a)
};
const SORTN = { r: 'ability', price: 'price', age: 'age', wage: 'wage' };
// Sorting by one attribute (so 'a' + its index): on what you think he has (pvAt), never the truth;
// a player you know too little about goes last. Injury proneness: lowest first.
const soAt = so => (/^a\d+$/.test(so) && AT[+so.slice(1)] ? +so.slice(1) : -1);
const atSort = i => (a, b) => {
  const x = pvAt(a, i),
    y = pvAt(b, i);
  if (x == null || y == null) return (x == null) - (y == null) || eR(b) - eR(a) || a.id - b.id;
  return (i === A.inj ? x - y : y - x) || eR(b) - eR(a) || a.id - b.id;
};
const sortOf = so => (soAt(so) >= 0 ? atSort(soAt(so)) : SORT[so] || SORT.r);
const sortN = so => (soAt(so) >= 0 ? AT[soAt(so)].toLowerCase() : SORTN[so] || SORTN.r);
// The filters set (sort order and the shortlist aside), for the folded filter bar.
const FLAB = { pos: 'position', mx: 'price', mw: 'wage', ag: 'age', wj: 'interest', lg: 'league' };
const setKeys = () => Object.keys(FLAB).filter(k => (S.ui.tf[k] ?? TFD[k]) !== TFD[k]);
const nSet = () => setKeys().length + af().length;
const setLine = () =>
  [...setKeys().map(k => FLAB[k]), ...af().map(([i, v]) => `${AT[i]} ${afLab(i, v)}`)].join(', ');
export const TFD = { ty: 'all', so: 'r', pos: '', mx: 'b', mw: '', ag: '', wj: '1', lg: '' },
  tfDef = () => Object.keys(TFD).every(k => (S.ui.tf[k] ?? TFD[k]) === TFD[k]) && !af().length;
// Attribute filters test what you think he has; a player you know too little about never matches.
export const afOk = p =>
  af().every(([i, v]) => {
    const x = pvAt(p, i);
    return x != null && (i === A.inj ? x <= v : x >= v);
  });
// Under each player: the attributes that count most for his position (once you know him at all)
// and any you are filtering on.
const afv = (p, fs) => {
  const is = [...new Set([...(known(p) ? KEY[p.p] : []), ...fs.map(f => f[0])])];
  return is.length
    ? `<small class="afv">${is.map(i => `${AT[i]} <b>${attrT(p, i)}</b>`).join(' · ')}</small>`
    : '';
};
// The league he plays in: England for English clubs and free agents.
const lgOf = p => (p.c >= 0 && club(p.c).lg) || 'ENG';
export function trRes() {
  E = new Map();
  const f = S.ui.tf,
    // Within budget (the default): up to your transfer budget, so a new search shows who you can buy.
    mx = f.mx === 'b' ? Math.max(0, me().tb) : +f.mx || 0,
    inB = f.mx === 'b',
    // The wage he'd want from you: up to a figure, or what fits your spare wage room.
    mw = f.mw === 'fit' ? Math.max(0, me().wb - budB()) : +f.mw || 0,
    ag = +f.ag || 0,
    fs = af(),
    so = SORT[f.so] || soAt(f.so) >= 0 ? f.so : 'r',
    n = f.n || 50,
    wj = (f.wj ?? '1') === '1',
    mc = me(),
    ms = xi(S.hc).str,
    short = f.ty === 'short',
    ln = f.ty === 'loan',
    // On loan you pay a share of his current wage, not a new contract.
    wantW = p => (ln ? Math.round(p.w * need(p)) : demand(p, mc));
  let hid = 0;
  // The shortlist ignores the other filters: it shows everyone you've starred.
  const all = (
    short
      ? shortL()
      : S.pl
          .filter(
            p =>
              p.c !== S.hc &&
              p.pre !== S.hc &&
              afOk(p) &&
              (!f.pos || p.p === f.pos) &&
              (f.ty !== 'free' || p.c < 0) &&
              (f.ty !== 'exp' || lastYear(p)) &&
              (f.ty !== 'list' || (p.ls && p.c >= 0)) &&
              (!ln || (p.c >= 0 && !noLoan(p))) &&
              (!ag || age(p) <= ag) &&
              (!f.lg || lgOf(p) === f.lg)
          )
          .filter(p => ln || p.c < 0 || (!mx && !inB) || askOf(p) <= mx)
          .filter(p => (!mw && f.mw !== 'fit') || wantW(p) <= mw)
          .filter(p => {
            if (ln || !wj || willing(p, mc, ms)) return true;
            hid++;
            return false;
          })
  ).sort(sortOf(so));
  const rs = all.slice(0, n);
  if (!rs.length)
    return short
      ? '<p class="mut">Your shortlist is empty. Tap the star next to a player to add him.</p>'
      : f.mw === 'fit' && mw <= 0
        ? '<p class="mut">You have no spare wage room, so nobody fits your wage budget. Move money into wages on the Finances screen, or sell first.</p>'
        : `<p class="mut">No players match${hid ? `, and ${hid} who would match won't join us` : ''}. Try widening the search${inB ? ': Max price is set to your transfer budget' : ''}.</p>`;
  return `<p class="mut small">Showing ${rs.length} of ${all.length} ${short ? 'on your shortlist' : all.length === 1 ? 'match' : 'matches'}, sorted by ${sortN(so)}${inB && !short && !ln ? `, priced within your budget of ${money(mx)}` : ''}${f.mw && !short ? `, wanting up to ${money(mw)} a week` : ''}${hid ? `. Hiding ${hid} who wouldn't join us` : ''}.</p><div class="scroll"><table class="trt"><thead><tr><th class="stc"><span class="vh">Shortlist</span></th><th>Player</th><th>Ability</th><th class="n">Price</th></tr></thead><tbody>${rs.map(p => `<tr><td class="stc">${star(p)}</td><td><button class="lk" data-a="pl" data-id="${p.id}">${esc(nm(p))}${p.iw ? `<span class="tag r">Inj ${p.iw}w</span>` : ''}${p.sb ? `<span class="tag r">Ban ${p.sb}</span>` : ''}${locked(p) ? '<span class="tag">New signing</span>' : ''}<small>${posS(p)} · ${age(p)} · ${p.c < 0 ? 'Free agent' : `${esc(club(p.c).nm)} · to 30.6.${String(p.ce).slice(2)}`}${p.pre != null ? ' · pre-contract signed' : ''}${short ? ` · known ${kOf(p)}%` : ''} · ${ln ? `you'd pay ${money(wantW(p))} a week` : `wants ${money(demand(p, mc))} a week`}</small>${afv(p, soAt(so) >= 0 ? [...fs, [soAt(so)]] : fs)}</button></td><td>${abil(p, false)}</td><td class="n">${ln ? `<span class="ok">Loan</span> <small>${pct(need(p))}</small>` : p.c < 0 ? '<span class="ok">Free</span>' : canPre(p) ? `${money(askOf(p))} <span class="tag">Bosman</span>` : money(askOf(p))}</td></tr>`).join('')}</tbody></table></div>${all.length > n ? `<div class="rst"><button class="bt" type="button" data-a="tfmore">Show ${Math.min(50, all.length - n)} more</button></div>` : ''}`;
}
// The shortlist star, on search rows and the player screen.
export const star = (p, label = false) => {
  const on = onShort(p);
  return `<button class="bt slst${on ? ' on' : ''}" data-a="star" data-id="${p.id}" aria-pressed="${on}" aria-label="${on ? 'Remove' : 'Add'} ${esc(nm(p))} ${on ? 'from' : 'to'} your shortlist">${on ? '★' : '☆'}${label ? (on ? ' On shortlist' : ' Shortlist') : ''}</button>`;
};
