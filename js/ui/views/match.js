// The match screen: a replay of your match from its commentary, CM style. Live after Continue
// (S.ui.mq: the week's matches in order, the clock t and which one i), or read back later
// (S.ui.mv: one match's id). Speed S.ui.msp: 'n' Normal (about 30 seconds) or 'q' Quick.
import { insRows } from './ins.js';
import { FM, FS, LINE, MT } from '../../core/data.js';
import { byId, club, fiOf, moWord, nm, posS, shOf, shWord } from '../../core/model.js';
import { S } from '../../core/state.js';
import { aggNow, cmOf, legOne, lines } from '../../core/commentary.js';
import { condS, esc } from '../dom.js';
import { fitOf, placeXI, shapeOf } from '../../core/team.js';

export const SPEED = { n: 0.3, q: 0.9 }; // match minutes per tenth of a second
export const live = () => S.ui.v === 'match' && !!S.ui.mq;
const title = e => e.nm || (e.k === 'l' ? 'League match' : 'Cup tie');
export function vMatch() {
  const q = S.ui.mq,
    id = q ? q.ids[q.i] : S.ui.mv,
    e = cmOf(id);
  if (!e) return `<h2 class="hb">Match</h2><p class="pad mut">This commentary is no longer kept.</p>`;
  const L = lines(e),
    t = q ? q.t : Infinity,
    shown = L.filter(l => l.m <= t),
    last = shown[shown.length - 1],
    done = shown.length === L.length,
    sc = last.sc,
    clock = done ? last.lab : `${Math.min(Math.floor(t), e.et ? 120 : 90)}'`,
    more = q && q.i < q.ids.length - 1,
    pens = done && e.pen ? ` <small>(${e.pen[0]}-${e.pen[1]} pens)</small>` : '',
    L1 = e.k === 'f' ? null : legOne(e.h, e.a, e.wk), // a second leg: the aggregate as it stands
    ag = L1 ? aggNow(e, L1, sc) : null,
    aggS = ag ? ` <small>(agg ${ag.x}-${ag.y})</small>` : '';
  const btns = q
    ? done
      ? e.htp && q.ht && q.ht.id === e.id
        ? `<button class="bt go" data-a="sh2">${q.ht.ph === 'et' ? 'Extra time' : 'Second half'}</button><span class="small mut hlp">Substitutions and tactics are below.</span>`
        : `<button class="bt go" data-a="mnext">${more ? 'Next match' : 'Done'}</button>`
      : `<div class="fmp" role="group" aria-label="Speed">${[
          ['n', 'Normal'],
          ['q', 'Quick']
        ]
          .map(
            ([k, n]) =>
              `<button class="bt${(S.ui.msp || 'n') === k ? ' on' : ''}" data-a="msp" data-k="${k}" aria-pressed="${(S.ui.msp || 'n') === k}">${n}</button>`
          )
          .join('')}</div><button class="bt" data-a="mskip">Skip to result</button>`
    : `<button class="bt" data-a="back">Back</button>`;
  return `<h2 class="hb">${esc(title(e))}${q && q.ids.length > 1 ? ` · ${q.i + 1} of ${q.ids.length}` : ''}</h2><div class="pad"><div class="msb" aria-live="off"><span class="tm${e.h === S.hc ? ' me' : ''}">${esc(club(e.h).nm)}</span><b class="v msc">${sc[0]}-${sc[1]}${pens}${aggS}</b><span class="tm${e.a === S.hc ? ' me' : ''}">${esc(club(e.a).nm)}</span><span class="clk">${esc(clock)}</span></div><div class="row mbt">${btns}</div>${q && done && e.htp && q.ht && q.ht.id === e.id ? htPanel(q.ht) : ''}<p class="now${last.k === 'g' ? ' gl' : ''}" aria-live="polite">${esc(last.t)}</p><ol class="cm">${shown
    .slice(0, -1)
    .map(
      l =>
        `<li class="k${l.k}${l.s === 0 ? ' hs' : l.s === 1 ? ' as' : ''}"><span class="mi">${esc(l.lab)}</span><span>${esc(l.t)}</span></li>`
    )
    .join('')}</ol>${others(e, t)}</div>`;
}
// The half-time panel: up to the substitutions left (who comes off, who comes on) and the
// mentality for the second half. S.ui.htc holds the choices; Second half plays on.
// Average of a player's last five match ratings (missing = none yet).
const formOf = p => (p.mr && p.mr.length ? (p.mr.reduce((t, v) => t + v, 0) / p.mr.length).toFixed(1) : '-');
const HT_T = 0.4;
const FIT = { a: 'a little out of position', r: 'out of position' };
// Your side at half-time: each player's first-half rating and what lies behind it, who went off,
// and the bench (form and morale), so you can see whom to change.
function htSheet(h) {
  const et = h.ph === 'et',
    notes = s => {
      const n = [];
      if (s.g) n.push(`${s.g} goal${s.g > 1 ? 's' : ''}`);
      if (s.sh) n.push(`${s.sh} shot${s.sh > 1 ? 's' : ''}, ${s.ot} on target`);
      if (s.sv) n.push(`${s.sv} save${s.sv > 1 ? 's' : ''}`);
      if (s.yc) n.push('<span class="bad">booked: another yellow and he is off</span>');
      if (FIT[s.fit]) n.push(`<span class="amb">${FIT[s.fit]}</span>`);
      return n.join(' · ');
    },
    on = h.now.filter(s => s.id),
    avg = on.reduce((t, s) => t + s.r, 0) / (on.length || 1),
    // Against the side's own average, so a side being outplayed still shows who is doing worst.
    tone = r => (r >= avg + HT_T ? 'ok' : r <= avg - HT_T ? 'bad' : ''),
    rows = h.now
      .map(s =>
        s.id
          ? `<tr><td class="small mut">${esc(s.lab)}</td><td>${esc(nm(byId(s.id)))} <span class="small mut">${posS(byId(s.id))}</span></td><td class="n v ${tone(s.r)}">${s.r.toFixed(1)}</td><td class="n">${condS(s.fi)}</td><td class="small">${notes(s)}</td></tr>`
          : `<tr><td class="small mut">${esc(s.lab)}</td><td class="bad" colspan="4">Nobody: a man short</td></tr>`
      )
      .join(''),
    gone = [
      ...(h.inj || []).map(
        x =>
          `${esc(nm(byId(x.id)))} went off injured (${x.m}')${x.sub ? `, ${esc(nm(byId(x.sub)))} came on` : ', with nobody to replace him'}.`
      ),
      ...(h.off || []).map(x => `${esc(nm(byId(x.id)))} was sent off (${x.m}').`)
    ],
    bench = h.subs
      .map(id => {
        const p = byId(id);
        return `<tr><td>${esc(nm(p))}</td><td class="small">${posS(p)}</td><td class="n">${formOf(p)}</td><td class="n">${condS(fiOf(p))}</td><td class="small">${moWord(p.mo ?? 10)}</td><td class="small">${shWord(shOf(p))}</td></tr>`;
      })
      .join('');
  return `<div class="scroll"><table class="htt"><thead><tr><th>Slot</th><th>Player</th><th class="n">Rating</th><th class="n">Cond</th><th>${et ? '90 minutes' : 'First half'}</th></tr></thead><tbody>${rows}</tbody></table></div>${gone.length ? `<p class="small">${gone.join(' ')}</p>` : ''}<p class="small mut hlp">Ratings are for ${et ? 'the 90 minutes' : 'the first half only'}: how well he suits his slot against this opposition, plus what he did. Green is well above the side's average, red well below. Cond is his condition now: everyone tires through a match, the less Stamina the faster, and a substitute comes on fresh. The full-time rating is worked out at the end.</p>${bench ? `<h4>Substitutes</h4><div class="scroll"><table class="htt"><thead><tr><th>Player</th><th>Pos</th><th class="n">Form</th><th class="n">Cond</th><th>Morale</th><th>Sharpness</th></tr></thead><tbody>${bench}</tbody></table></div><p class="small mut hlp">Form: his last five match ratings. Sharpness comes from playing: a player short of games plays a little below his best.</p>` : '<p class="small mut">Nobody left on the bench.</p>'}`;
}
// Your substitutions as the engine takes them: each man off and on once, both named.
export function htSubs(c) {
  const offs = new Set(),
    ons = new Set(),
    out = [];
  for (const [off, on] of c.subs || [])
    if (off && on && !offs.has(off) && !ons.has(on)) {
      offs.add(off);
      ons.add(on);
      out.push([off, on]);
    }
  return out;
}
// The second-half shape (c.fm) and placement (c.pl: a player id or 0 for each slot), or null for
// no change. Subs, a new shape or a chosen short line place everyone by best fit (placeXI), which
// your swaps then change; the placement is kept until one of those changes again (c.pk).
function htIds(h, c) {
  const fm = c.fm || h.fm,
    ids = h.now.filter(s => s.id).map(s => s.id);
  for (const [off, on] of htSubs(c).slice(0, h.left)) {
    const i = ids.indexOf(off);
    if (i >= 0) ids[i] = on;
  }
  const short = ids.length < 11 ? c.short || (h.now.find(s => !s.id) || {}).pos : '';
  return {
    fm,
    ids,
    short,
    key: [
      fm,
      short,
      ids
        .slice()
        .sort((a, b) => a - b)
        .join('.')
    ].join('|')
  };
}
export const htKey = (h, c) => htIds(h, c).key;
export function htPlan(h, c) {
  const { fm, ids, short, key } = htIds(h, c);
  if (!c.pl && fm === h.fm && !c.short && !htSubs(c).length) return null;
  if (!c.pl || c.pk !== key) {
    c.pl = placeXI(ids.map(byId), fm, short).map(s => (s.p ? s.p.id : 0));
    c.pk = key;
    c.sw = null;
  }
  return { fm, pl: c.pl, short };
}
const FITW = {
  x: ['mut', 'second position'],
  a: ['amb', 'a little out of position'],
  r: ['bad', 'out of position']
};
// Shape buttons, the short line with ten men, and the second-half placement (click two to swap).
function htShape(h, c, et) {
  const P = htPlan(h, c),
    fm = P ? P.fm : h.fm,
    pl = P ? P.pl : FS[fm].map((_, i) => h.now[i].id || 0),
    men = pl.filter(Boolean).length,
    shape = shapeOf(FS[fm].map((sl, i) => ({ pos: sl.pos, p: pl[i] }))),
    rows = FS[fm]
      .map((sl, i) => {
        const p = pl[i] && byId(pl[i]),
          f = p ? fitOf(p, sl) : 'n',
          w = FITW[f];
        return `<tr><td class="small mut">${esc(sl.lab)}</td><td>${
          p
            ? `<button class="bt sm${c.sw === i ? ' on' : ''}" data-a="htw" data-i="${i}" aria-pressed="${c.sw === i}">${esc(nm(p))}</button> <span class="small mut">${posS(p)}</span>`
            : `<button class="bt sm${c.sw === i ? ' on' : ''}" data-a="htw" data-i="${i}" aria-pressed="${c.sw === i}">Nobody</button>`
        }</td><td class="small">${w ? `<span class="${w[0]}">${w[1]}</span>` : ''}</td></tr>`;
      })
      .join('');
  return `<h4>Shape for the ${et ? 'extra time' : 'second half'}</h4><div class="fmp" role="group" aria-label="Shape">${Object.keys(
    FM
  )
    .map(
      k =>
        `<button class="bt${k === fm ? ' on' : ''}" data-a="htf" data-f="${k}" aria-pressed="${k === fm}">${k}</button>`
    )
    .join('')}</div>${
    men < 11
      ? `<div class="fmp" role="group" aria-label="A man short in"><span class="small">A man short in:</span>${[
          'D',
          'M',
          'F'
        ]
          .map(
            k =>
              `<button class="bt${P && P.short === k ? ' on' : ''}" data-a="htq" data-q="${k}" aria-pressed="${!!(P && P.short === k)}">${LINE[k]}</button>`
          )
          .join('')}</div>`
      : ''
  }<p class="small">Playing <b class="v">${shape}</b>${shape !== fm ? ` (${fm} with ${11 - men} short)` : ''}.</p><div class="scroll"><table class="htt"><tbody>${rows}</tbody></table></div><p class="small mut hlp">A substitution, a new shape or a short line puts everyone in his best slot for it; click two players to swap them. With a man short you choose which line plays without him.</p>`;
}
export function htPanel(h) {
  const c = S.ui.htc || (S.ui.htc = { mt: h.mt, subs: [], ins: { ...h.ins } }),
    on = h.now.filter(s => s.id),
    rOf = Object.fromEntries(on.map(s => [s.id, s])),
    lab = id => {
      const p = byId(id),
        s = rOf[id];
      return s
        ? `${nm(p)} (${posS(p)}) ${s.r.toFixed(1)}, ${s.fi}%${s.yc ? ', booked' : ''}`
        : `${nm(p)} (${posS(p)}) form ${formOf(p)}, ${Math.round(fiOf(p))}%`;
    },
    opt = (ids, sel, none) =>
      `<option value="">${none}</option>${ids.map(id => `<option value="${id}"${id === sel ? ' selected' : ''}>${esc(lab(id))}</option>`).join('')}`,
    rows = Array.from({ length: h.left }, (_, i) => {
      const [off, in_] = c.subs[i] || [];
      return `<div class="hts"><label class="vh" for="hso${i}">Substitution ${i + 1}: off</label><select id="hso${i}" data-i="${i}" data-w="0">${opt(
        on.map(s => s.id),
        off,
        'Nobody off'
      )}</select><span>for</span><label class="vh" for="hsi${i}">Substitution ${i + 1}: on</label><select id="hsi${i}" data-i="${i}" data-w="1">${opt(h.subs, in_, 'Nobody on')}</select></div>`;
    }).join('');
  const et = h.ph === 'et';
  return `<div class="htp"><h3>${et ? 'Before extra time' : 'Half-time'}</h3>${htSheet(h)}${h.left ? `<p class="small">Up to ${h.left} change${h.left > 1 ? 's' : ''}.</p>${rows}` : '<p class="small mut">You have no substitutions left.</p>'}${htShape(h, c, et)}<h4>Mentality and instructions</h4><div class="fmp" role="group" aria-label="${et ? 'Extra-time' : 'Second-half'} mentality">${Object.keys(
    MT
  )
    .map(
      k =>
        `<button class="bt${k === c.mt ? ' on' : ''}" data-a="htm" data-m="${k}" aria-pressed="${k === c.mt}">${MT[k].n}</button>`
    )
    .join(
      ''
    )}</div><p class="small mut">${MT[c.mt].d} ${et ? 'For extra time only.' : 'For the second half only.'}</p>${insRows(c.ins, 'hti')}<div class="row"><button class="bt go" data-a="sh2">${et ? 'Extra time' : 'Second half'}</button></div></div>`;
}
// The round's other matches, as they stood at minute t (os: goal minutes; see playG).
function others(e, t) {
  if (!e.os || !e.os.length) return '';
  const at = ms => ms.filter(m => m <= t).length;
  return `<h3 class="osh">${e.k === 'l' ? 'Other scores' : 'Other ties'}</h3><table class="ost"><tbody>${e.os
    .map(
      ([h, a, hm, am]) =>
        `<tr><td>${esc(club(h).nm)}</td><td class="v">${at(hm)}-${at(am)}</td><td>${esc(club(a).nm)}</td></tr>`
    )
    .join('')}</tbody></table>`;
}
