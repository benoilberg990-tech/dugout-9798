import { budB } from '../../core/contract.js';
import { A, AT, BG, NAT, W, theDiv } from '../../core/data.js';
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
  pc,
  posS,
  preOpen,
  squad,
  value,
  willing,
  wkAbs
} from '../../core/model.js';
import { S } from '../../core/state.js';
import { need, noLoan, pct } from '../../core/loan.js';
import { xi } from '../../core/team.js';
import { age, money } from '../../core/util.js';
import { abil, esc } from '../dom.js';
import { KEY, attrR, attrT, estR, kOf, known, pvAt } from '../../core/knowledge.js';
import { asText, queued, scouting, worth, wksFor } from '../../core/scout.js';
import { snm } from '../../core/staff.js';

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
<p class="small mut hlp">Ability stars compare each player with ${theDiv(myD())}: two and a half is an average starter there, five its best. A new search shows players priced within your budget; Filters changes that. An attribute shows as a range of what he could have: the true figure is inside it about six times in seven, and scouting him narrows it.</p><div class="tpl"><div><label for="tf-tp">Ready-made searches</label><select id="tf-tp"><option value="">Choose a search</option><optgroup label="Templates">${Object.keys(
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
  )}<div><label for="tf-pos">Position</label><select id="tf-pos"${sh ? ' disabled' : ''}>${[
    ['', [['', 'Any position']]],
    ['Lines', Object.entries(LINES)],
    ['Positions', Object.entries(POSN)]
  ]
    .map(([g, os]) => {
      const o = os
        .map(([k, t]) => `<option value="${k}"${f.pos === k ? ' selected' : ''}>${t}</option>`)
        .join('');
      return g ? `<optgroup label="${g}">${o}</optgroup>` : o;
    })
    .join('')}</select></div>${sel(
    'tf-x',
    'Second positions',
    [
      ['', 'Natural position only'],
      ['1', 'Include second positions']
    ],
    f.x ?? ''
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
      ['18', '18 or under'],
      ['20', '20 or under'],
      ['23', '23 or under'],
      ['28', '28 or under'],
      ['32', '32 or under']
    ],
    f.ag
  )}${sel(
    'tf-nt',
    'Nationality',
    [
      ['', 'Any nationality'],
      ...Object.entries(NAT)
        .map(([k, v]) => [k, v[0]])
        .sort((a, b) => a[1].localeCompare(b[1]))
    ],
    f.nt ?? ''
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
  }<fieldset class="afw"${sh ? ' disabled' : ''}><legend>Attribute filters</legend>${
    af().length
      ? `<div class="afm"><label for="tf-am">Match on</label><select id="tf-am">${Object.entries(AMN)
          .map(([k, t]) => `<option value="${k}"${(f.am ?? 'g') === k ? ' selected' : ''}>${t}</option>`)
          .join(
            ''
          )}</select><p class="small mut hlp">Best guess: the middle of each range. Could be: the range reaches it, so no one good is missed. Sure: all of the range does.</p></div>`
      : ''
  }${af()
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
const FLAB = {
  pos: 'position',
  x: 'second positions',
  mx: 'price',
  mw: 'wage',
  ag: 'age',
  nt: 'nationality',
  wj: 'interest',
  lg: 'league'
};
const setKeys = () => Object.keys(FLAB).filter(k => (S.ui.tf[k] ?? TFD[k]) !== TFD[k]);
const nSet = () => setKeys().length + af().length;
const setLine = () =>
  [
    ...setKeys().map(k => FLAB[k]),
    ...af().map(([i, v]) => `${AT[i]} ${afLab(i, v)}`),
    ...(af().length && (S.ui.tf.am ?? 'g') !== 'g' ? [`matching on ${AMN[S.ui.tf.am].toLowerCase()}`] : [])
  ].join(', ');
export const TFD = {
    ty: 'all',
    so: 'r',
    pos: '',
    x: '',
    mx: 'b',
    mw: '',
    ag: '',
    nt: '',
    wj: '1',
    lg: '',
    am: 'g'
  },
  tfDef = () => Object.keys(TFD).every(k => (S.ui.tf[k] ?? TFD[k]) === TFD[k]) && !af().length;
// Attribute filters test what you think he has; a player you know too little about never
// matches. How (am): g his best guess (the middle of the range), c could be (the range reaches
// it), s sure (the whole range does). Injury proneness is a maximum, so the ends swap.
export const AMN = { g: 'Best guess', c: 'Could be', s: 'Sure' };
export const afOk = (p, m = S.ui.tf.am || 'g') =>
  af().every(([i, v]) => {
    if (m === 'g') {
      const x = pvAt(p, i);
      return x != null && (i === A.inj ? x <= v : x >= v);
    }
    const r = attrR(p, i);
    if (!r) return false;
    const lo = i === A.inj ? m === 'c' : m === 's';
    return i === A.inj ? r[lo ? 0 : 1] <= v : r[lo ? 0 : 1] >= v;
  });
// Positions: a line (G, D, M, F) or one position (FC a centre forward, whose code is F); with
// x, his second positions count too (a second position F is any forward's).
export const LINES = { G: 'Goalkeepers', D: 'Defenders', M: 'Midfielders', F: 'Forwards' };
export const POSN = {
  DR: 'Right backs',
  DC: 'Centre backs',
  DL: 'Left backs',
  MR: 'Right midfielders',
  MC: 'Centre midfielders',
  ML: 'Left midfielders',
  FC: 'Centre forwards',
  FR: 'Right-sided forwards',
  FL: 'Left-sided forwards'
};
export const lineOf = pos => (pos ? pos[0] : '');
export function posOk(p, pos, x) {
  if (!pos) return true;
  if (pos.length === 1) return p.p === pos || (!!x && (p.x || []).some(c => c[0] === pos));
  const c = pos === 'FC' ? 'F' : pos;
  return pc(p) === c || (!!x && (p.x || []).includes(pos[0] === 'F' ? 'F' : c));
}
// Short names for the comparison columns.
const ATB = [
  'Adp',
  'Agg',
  'Cre',
  'Det',
  'Dri',
  'Fla',
  'Han',
  'Hea',
  'Inf',
  'Inj',
  'OtB',
  'Pac',
  'Pas',
  'Pos',
  'Ref',
  'Set',
  'Sho',
  'Sta',
  'Str',
  'Tac',
  'Tec'
];
// One attribute in the comparison table: your best guess, and the range beneath it.
function cellAt(p, i) {
  const r = attrR(p, i);
  if (!r) return '<span class="unk" aria-label="Unknown">?</span>';
  const v = pvAt(p, i),
    good = i === A.inj ? v <= 6 : v >= 15,
    bad = i === A.inj ? v >= 15 : v <= 6,
    c = good ? 'hi' : bad ? (i === A.inj ? 'rd' : 'lo') : '';
  return `<b${c ? ` class="${c}"` : ''}>${Math.round(v)}</b>${r[0] === r[1] ? '' : `<small>${r[0]}-${r[1]}</small>`}`;
}
// The scout a Scout button sends: your best not already watching a player (-1 = none free).
export function freeSc() {
  let b = -1;
  (S.sc || []).forEach((s, i) => {
    if (!(s.as && s.as.k === 'p') && (b < 0 || s.q > S.sc[b].q)) b = i;
  });
  return b;
}
function scoutCell(p, fi) {
  const w = scouting(p);
  if (w) {
    const n = Math.max(0, w.as.due - wkAbs());
    return `<small class="scd" title="${esc(snm(w))} is watching him">Report ${n ? `in ${n} wk` : 'this week'}</small>`;
  }
  const qs = queued(p);
  if (qs) return `<small class="scd" title="${esc(snm(qs))} will watch him in turn">Queued</small>`;
  // With no scout free, no button: the line above the table says why.
  if (fi < 0) return '';
  const s = S.sc[fi];
  return `<button class="bt scq" type="button" data-a="scq" data-id="${p.id}" aria-label="Scout ${esc(nm(p))}" title="${esc(snm(s))} goes${s.as ? `, then back to ${esc(asText(s.as).replace(/^Watching/, 'watching'))}` : ''}">Scout</button>`;
}
// On the shortlist: send your best free scout through everyone on it worth a report, in turn.
function slBox(ps, fi) {
  if (fi < 0) return '';
  const s = S.sc[fi],
    go = ps.filter(p => worth(s, p)),
    n = go.length,
    wk = go.reduce((t, p) => t + wksFor(s, p), 0);
  if (!n)
    return '<p class="small mut">Your scouts know everyone here as well as a report would tell you, or are already watching them.</p>';
  return `<div class="row"><button class="bt" type="button" data-a="scsl">Scout the shortlist (${n === 1 ? 'one player' : `${n} players`})</button></div><p class="small mut hlp">${esc(snm(s))} watches them one at a time, each report as quick as a single one (about ${wk} week${wk > 1 ? 's' : ''} in all), then ${s.as ? `goes back to ${esc(asText(s.as).replace(/^Watching/, 'watching'))}` : 'is free again'}. Anyone you take off the shortlist meanwhile is skipped.</p>`;
}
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
    fi = freeSc(),
    scs = (S.sc || []).length > 0,
    so = SORT[f.so] || soAt(f.so) >= 0 ? f.so : 'r',
    n = f.n || 50,
    wj = (f.wj ?? '1') === '1',
    mc = me(),
    ms = xi(S.hc).str,
    short = f.ty === 'short',
    ln = f.ty === 'loan',
    // On loan you pay a share of his current wage, not a new contract.
    wantW = p => (ln ? Math.round(p.w * need(p)) : demand(p, mc));
  // Would he join? Asked once a player per search.
  const wc = new Map(),
    wil = p => {
      if (ln || !wj) return true;
      if (!wc.has(p.id)) wc.set(p.id, willing(p, mc, ms));
      return wc.get(p.id);
    };
  // The shortlist ignores the other filters: it shows everyone you've starred.
  const base = short
    ? []
    : S.pl
        .filter(
          p =>
            p.c !== S.hc &&
            p.pre !== S.hc &&
            posOk(p, f.pos, f.x) &&
            (f.ty !== 'free' || p.c < 0) &&
            (f.ty !== 'exp' || lastYear(p)) &&
            (f.ty !== 'list' || (p.ls && p.c >= 0)) &&
            (!ln || (p.c >= 0 && !noLoan(p))) &&
            (!ag || age(p) <= ag) &&
            (!f.nt || p.n === f.nt) &&
            (!f.lg || lgOf(p) === f.lg)
        )
        .filter(p => ln || p.c < 0 || (!mx && !inB) || askOf(p) <= mx)
        .filter(p => (!mw && f.mw !== 'fit') || wantW(p) <= mw);
  const am = AMN[f.am] ? f.am : 'g',
    cur = short ? shortL() : base.filter(p => afOk(p, am)),
    hid = short ? 0 : cur.filter(p => !wil(p)).length,
    all = (short ? cur : cur.filter(wil)).sort(sortOf(so)),
    // With attribute filters, how many each way of matching would find.
    cnt =
      !short && fs.length
        ? Object.keys(AMN).map(m => [
            m,
            m === am ? all.length : base.filter(p => afOk(p, m) && wil(p)).length
          ])
        : null;
  const rs = all.slice(0, n);
  if (!rs.length)
    return short
      ? '<p class="mut">Your shortlist is empty. Tap the star next to a player to add him.</p>'
      : f.mw === 'fit' && mw <= 0
        ? '<p class="mut">You have no spare wage room, so nobody fits your wage budget. Move money into wages on the Finances screen, or sell first.</p>'
        : `<p class="mut">No players match${hid ? `, and ${hid} who would match won't join us` : ''}. Try widening the search${inB ? ': Max price is set to your transfer budget' : ''}.</p>`;
  // Comparison columns: the position's key attributes, those you filter on and the one you sort by.
  const li = lineOf(f.pos),
    cols = [
      ...new Set([
        ...(li && !short ? KEY[li] : []),
        ...fs.map(x => x[0]),
        ...(soAt(so) >= 0 ? [soAt(so)] : [])
      ])
    ];
  return `<p class="mut small">Showing ${rs.length} of ${all.length} ${short ? 'on your shortlist' : all.length === 1 ? 'match' : 'matches'}, sorted by ${sortN(so)}${inB && !short && !ln ? `, priced within your budget of ${money(mx)}` : ''}${f.mw && !short ? `, wanting up to ${money(mw)} a week` : ''}${hid ? `. Hiding ${hid} who wouldn't join us` : ''}.</p>${cnt ? `<p class="small amc">${cnt.map(([m, c]) => `<span${m === am ? ' class="on"' : ''}>${AMN[m]} <b>${c}</b></span>`).join('')}</p>` : ''}${scs && fi < 0 ? '<p class="small mut">Every scout is watching a player just now. Each goes back to his usual work when his reports are done.</p>' : ''}${short ? slBox(all, fi) : ''}<div class="scroll"><table class="trt"><thead><tr><th class="stc"><span class="vh">Shortlist</span></th><th>Player</th><th>Ability</th>${cols.map(i => `<th class="atc"${soAt(so) === i ? ` aria-sort="${i === A.inj ? 'ascending' : 'descending'}"` : ''}><button class="lk" type="button" data-a="tfsort" data-so="a${i}" aria-label="Sort by ${AT[i]}" title="${AT[i]}">${ATB[i]}</button></th>`).join('')}<th class="n">Price</th>${scs ? '<th class="scc"><span class="vh">Scout</span></th>' : ''}</tr></thead><tbody>${rs.map(p => `<tr><td class="stc">${star(p)}</td><td><button class="lk" data-a="pl" data-id="${p.id}">${esc(nm(p))}${p.iw ? `<span class="tag r">Inj ${p.iw}w</span>` : ''}${p.sb ? `<span class="tag r">Ban ${p.sb}</span>` : ''}${locked(p) ? '<span class="tag">New signing</span>' : ''}<small>${posS(p)} · ${age(p)} · ${p.c < 0 ? 'Free agent' : `${esc(club(p.c).nm)} · to 30.6.${String(p.ce).slice(2)}`}${p.pre != null ? ' · pre-contract signed' : ''} · known ${kOf(p)}% · ${ln ? `you'd pay ${money(wantW(p))} a week` : `wants ${money(demand(p, mc))} a week`}</small>${cols.length ? '' : afv(p, fs)}</button></td><td>${abil(p, false)}</td>${cols.map(i => `<td class="atc">${cellAt(p, i)}</td>`).join('')}<td class="n">${ln ? `<span class="ok">Loan</span> <small>${pct(need(p))}</small>` : p.c < 0 ? '<span class="ok">Free</span>' : canPre(p) ? `${money(askOf(p))} <span class="tag">Bosman</span>` : money(askOf(p))}</td>${scs ? `<td class="scc">${scoutCell(p, fi)}</td>` : ''}</tr>`).join('')}</tbody></table></div>${all.length > n ? `<div class="rst"><button class="bt" type="button" data-a="tfmore">Show ${Math.min(50, all.length - n)} more</button></div>` : ''}`;
}
// The shortlist star, on search rows and the player screen.
export const star = (p, label = false) => {
  const on = onShort(p);
  return `<button class="bt slst${on ? ' on' : ''}" data-a="star" data-id="${p.id}" aria-pressed="${on}" aria-label="${on ? 'Remove' : 'Add'} ${esc(nm(p))} ${on ? 'from' : 'to'} your shortlist">${on ? '★' : '☆'}${label ? (on ? ' On shortlist' : ' Shortlist') : ''}</button>`;
};
