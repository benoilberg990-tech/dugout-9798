import { budB } from '../../core/contract.js';
import { A, AT, BENCH, DIV, FM, HOMEADV, LINE, MT, PN, theDiv } from '../../core/data.js';
import {
  club,
  fiOf,
  shOf,
  shWord,
  fmOf,
  fmtR,
  lastYear,
  lead,
  loanW,
  me,
  moOf,
  moWord,
  nm,
  posS,
  showA,
  squad
} from '../../core/model.js';
import { teamMo } from '../../core/morale.js';
import { oppOf, upNext } from '../../core/season.js';
import { S } from '../../core/state.js';
import { clubEst, isKey } from '../../core/knowledge.js';
import { endDate, loansOut, pct } from '../../core/loan.js';
import { backOn } from '../../core/injury.js';
import { mtOf } from '../../core/tactics.js';
import { TAKE, bestTaker } from '../../core/match.js';
import { insLine, insRows } from './ins.js';
import { ab, bench, capId, divAvg, effAt, fitOf, lineup, mySel, outOf, rowsOf, xi } from '../../core/team.js';
import { age, money, ord } from '../../core/util.js';
import { RC, band, condS, esc, pstars } from '../dom.js';
// Mentality and the team instructions fold behind one bar (S.ui.tco open), so the pitch comes first.
const tacBar = (mt, ins) =>
  `<div class="tco"><button class="bt${S.ui.tco ? ' on' : ''}" type="button" data-a="tco" aria-expanded="${!!S.ui.tco}" aria-controls="tcp">${S.ui.tco ? 'Hide tactics' : 'Tactics'}</button><span class="small">${MT[mt].n}${insLine(ins) ? `, ${insLine(ins)}` : ', instructions all Normal'}</span></div>`;

export function pitch(X, avg, fm) {
  const rows = rowsOf(X),
    H = Math.max(...Object.values(rows).map(r => r.length)) > 4 ? 310 : 260;
  const xs = { G: 42, D: 112, M: 215, F: 308 },
    sw = S.ui.sw,
    tok = (s, x, y) => {
      const b = band(s.eff - avg[s.pos]),
        on = sw && sw.k === 'x' && sw.i === s.i,
        // Amber: he can do a job there at a small cost; red: a real mismatch (POS in data.js).
        fit = s.p ? fitOf(s.p, s) : 'n',
        off = fit === 'a' || fit === 'r';
      return `<g transform="translate(${x} ${y})" class="sh${on ? ' on' : ''}" data-a="sw" data-k="x" data-i="${s.i}" role="button" tabindex="0" aria-pressed="${!!on}" aria-label="${esc(s.lab)}: ${esc(s.p ? nm(s.p) : 'nobody')}, ${s.eff.toFixed(1)}${fit === 'r' ? ', out of position' : fit === 'a' ? ', can do a job there' : fit === 'x' ? ', a second position' : ''}"><rect x="-24" y="-18" width="48" height="52" fill="transparent"/>${on ? '<circle r="23" fill="#0b2a12" fill-opacity=".45" stroke="#74e2e9" stroke-width="3" stroke-dasharray="5 3"/>' : ''}<path d="M-13-11L-5-15H5L13-11L17-3L10 0V14H-10V0L-17-3Z" fill="${RC[b]}" stroke="#0b2a12" stroke-width="1.5"/>${off ? `<circle cx="14" cy="-12" r="6" fill="${fit === 'r' ? '#c9261e' : '#e8a317'}" stroke="#fff" stroke-width="1.2"/><text x="14" y="-8.5" text-anchor="middle" font-size="10" font-weight="700" fill="${fit === 'r' ? '#fff' : '#111'}">!</text>` : ''}<text y="5" text-anchor="middle" font-size="10.5" font-weight="700" fill="#111">${s.eff.toFixed(1)}</text><text y="29" text-anchor="middle" font-size="12" font-weight="700" fill="#fff" stroke="#0b2a12" stroke-width="3" paint-order="stroke">${esc(s.p ? (s.p.l.length > 11 ? s.p.l.slice(0, 10) + '.' : s.p.l) : '(none)')}</text></g>`;
    };
  let g = '';
  for (const k of ['G', 'D', 'M', 'F']) {
    const r = rows[k],
      n = r.length;
    r.forEach((s, i) => {
      g += tok(s, xs[k], n === 1 ? H / 2 - 5 : 28 + i * ((H - 64) / (n - 1)));
    });
  }
  return `<svg class="pitch" viewBox="0 0 360 ${H}" role="group" aria-label="Your team in a ${fm}, each shirt showing the player's rating"><rect width="360" height="${H}" fill="#1f6b2b"/>${[0, 1, 2, 3, 4, 5].map(i => (i % 2 ? `<rect x="${i * 60}" width="60" height="${H}" fill="#24782f"/>` : '')).join('')}<g fill="none" stroke="#dff0e0" stroke-opacity=".7" stroke-width="2"><rect x="6" y="6" width="348" height="${H - 12}"/><path d="M180 6V${H - 6}"/><circle cx="180" cy="${H / 2}" r="34"/><rect x="6" y="${H / 2 - 55}" width="48" height="110"/><rect x="306" y="${H / 2 - 55}" width="48" height="110"/></g>${g}</svg>`;
}
const ON = (a, b) => (a && b && a.k === b.k && (a.k === 'p' ? a.id === b.id : a.i === b.i) ? ' on' : '');
export function vSquad() {
  const c = me(),
    fm = fmOf(c),
    man = !!mySel(),
    X = lineup(S.hc),
    best = xi(S.hc),
    subs = bench(),
    sw = S.ui.sw,
    avg = divAvg(c.d),
    rows = rowsOf(X),
    slots = X.xi.filter(s => s.p).map(s => ({ ...s, gap: s.eff - avg[s.pos] })),
    weak = slots.slice().sort((a, b) => a.gap - b.gap)[0],
    off = X.xi.filter(s => s.p && outOf(s.p, s) > 0.05),
    gr = { x: 'mut', a: 'amb', r: 'bad' },
    lines = ['G', 'D', 'M', 'F'].map(k => {
      const r = rows[k],
        m = r.reduce((t, s) => t + s.eff, 0) / (r.length || 1);
      return [k, m, m - avg[k]];
    }),
    rk =
      S.cl
        .filter(x => x.d === c.d && x.id !== S.hc)
        .map(x => clubEst(x.id))
        .filter(v => v != null && v > X.str).length + 1,
    where = new Map(),
    cp = capId(),
    sq = squad(S.hc).sort((a, b) => 'GDMF'.indexOf(a.p) - 'GDMF'.indexOf(b.p) || b.r - a.r);
  X.xi.forEach(s => s.p && where.set(s.p.id, ab(s.lab)));
  subs.forEach((p, i) => where.set(p.id, 'S' + (i + 1)));
  const gapBest = best.str - X.str,
    mt = mtOf(c),
    up = upNext(),
    nx = up ? { h: up.h === S.hc, n: up.h == null, o: club(oppOf(up)) } : null;
  if (nx) nx.s = clubEst(nx.o.id); // as you know them, not the truth
  return `<h2 class="hb">Squad · ${sq.length} players</h2><div class="pad"><p class="sum"><span>Team rating <b class="v">${X.str.toFixed(1)}</b></span><span>${ord(rk)} strongest in ${theDiv(c.d)}</span><span>Wages <b class="v">${money(budB())}</b> of ${money(c.wb)} p/w</span><span>Morale <b class="v">${moWord(teamMo(S.hc))}</b></span></p><div class="fmp selm" role="group" aria-label="Who picks the team"><button class="bt${man ? '' : ' on'}" data-a="selm" data-m="auto" aria-pressed="${!man}">Coach picks each week</button><button class="bt${man ? ' on' : ''}" data-a="selm" data-m="me" aria-pressed="${man}">I pick</button>${man ? '<button class="bt" data-a="pfm">Pick for me</button>' : ''}</div><div class="fmp fmg" role="group" aria-label="Formation">${Object.keys(
    FM
  )
    .map(
      k =>
        `<button class="bt${k === fm ? ' on' : ''}" data-a="fm" data-f="${k}" aria-pressed="${k === fm}">${k}<small>${xi(S.hc, k).str.toFixed(1)}</small></button>`
    )
    .join(
      ''
    )}</div><p class="small mut hlp" style="text-align:center;margin:6px 0 0">${fm}: ${FM[fm].t}. The number on each button is the coach's best team rating in that shape.</p>${tacBar(mt, c.ins)}<div id="tcp" class="tcp"${S.ui.tco ? '' : ' hidden'}><div class="fmp mtg" role="group" aria-label="Mentality">${Object.keys(
    MT
  )
    .map(
      k =>
        `<button class="bt${k === mt ? ' on' : ''}" data-a="mt" data-m="${k}" aria-pressed="${k === mt}">${MT[k].n}</button>`
    )
    .join(
      ''
    )}</div><p class="small mut hlp" style="text-align:center;margin:6px 0 0">${MT[mt].d} Defending usually pays when you are clearly weaker, attacking when you are clearly stronger. Home advantage is worth about ${HOMEADV.toFixed(1)}.</p>${insRows(c.ins, 'ins')}</div>${nx ? `<p class="sum small nxo"><span>Next: <b>${esc(nx.o.nm)}</b> (${nx.n ? 'neutral' : nx.h ? 'home' : 'away'})</span><span>Their rating <b class="v">${nx.s == null ? '?' : nx.s.toFixed(1)}</b></span><span>Yours <b class="v">${X.str.toFixed(1)}</b></span></p>` : ''}${pitch(X, avg, fm)}<p class="small mut hlp" style="text-align:center;margin:0">Shirts compare each player with the average ${DIV[c.d]} starter in his position: green above, yellow about level, red below. An amber ! means he can do a job there at a small cost, a red one that he's out of position; none in his own or a second position (DR/DC: right back, also centre back).</p>
<p class="hint${sw ? ' on' : ''}" role="status">${sw ? 'Now tap where he should go, or tap him again to cancel.' : `Tap a shirt, then another shirt, a substitute or a player in the list to swap them.${man ? '' : ' The coach will stop picking for you.'}`}</p>
${man && gapBest > 0.05 ? `<p class="small mut" style="text-align:center;margin:4px 0 0">The coach's best eleven would rate ${best.str.toFixed(1)}.</p>` : ''}${off.length ? `<ul class="oop">${off.map(s => `<li><b>${esc(nm(s.p))}</b> (${posS(s.p)}) at ${esc(s.lab)}${fitOf(s.p, s) === 'x' ? ' (a second position)' : ''}: <b class="${gr[fitOf(s.p, s)] || 'mut'}">-${outOf(s.p, s).toFixed(1)}</b></li>`).join('')}</ul>` : ''}
<h3 class="sub">Substitutes</h3><div class="bench">${Array.from({ length: BENCH }, (_, i) => {
    const p = subs[i];
    return `<button class="bt${ON(sw, { k: 'b', i })}" data-a="sw" data-k="b" data-i="${i}" aria-pressed="${!!ON(sw, { k: 'b', i })}"><small>S${i + 1}</small>${p ? `${esc(p.l)} <small>${posS(p)}</small>` : '<small>empty</small>'}</button>`;
  }).join(
    ''
  )}</div><p class="small mut hlp" style="text-align:center;margin:4px 0 0">If a player is injured during a match, the best-suited substitute comes on (three at most).</p>
<div class="lines">${lines.map(([k, m, gp]) => `<div class="ln"><span>${LINE[k]}</span><b style="color:${RC[band(gp)]}">${m.toFixed(1)}</b><span class="mut">avg ${avg[k].toFixed(1)}</span><b style="color:${RC[band(gp)]}">${gp >= 0 ? '+' : ''}${gp.toFixed(1)}</b></div>`).join('')}</div>
${weak && weak.gap < 0 ? `<p class="weak">Weakest spot: <b>${esc(weak.lab)}</b>, where ${esc(nm(weak.p))} rates ${weak.eff.toFixed(1)} against a division average of ${avg[weak.pos].toFixed(1)}. <button class="bt" data-a="need" data-p="${weak.pos}">Find a ${PN[weak.pos].toLowerCase()}</button></p>` : ''}<p class="sum small">${X.cap ? `<span>Captain: <b>${esc(nm(X.cap))}</b> (${capNote(X.cap)})</span>` : ''}${X.spt ? `<span>Set pieces: <b>${esc(nm(X.spt))}</b> (${X.spt.a[A.set]})</span>` : ''}</p><p class="mut small hlp" style="text-align:center">${man ? 'You pick the team. It stays the same each week until you change it; if a player leaves, the coach fills the gap.' : 'The coach picks the strongest players for your chosen shape each week, matching left and right-sided players to their sides.'}</p></div>
<p class="pad small mut hlp">Under each name: position, age, contract, morale and, if he is short of games, how sharp he is (fairly sharp or rusty). Everyone starts the season rusty; playing, friendlies included, sharpens him and a few weeks out of the side blunt him again. Cond is his condition for the next match. Ability stars compare him with ${theDiv(c.d)}: two and a half is an average starter there, five its best.</p><div class="pad scroll"><table><thead><tr><th class="pkc">Pick</th><th>Player</th><th>Ability</th><th class="n">Cond</th><th class="n">Wage</th><th class="n">Apps/<wbr>Gls</th><th class="n">Avg</th></tr></thead><tbody>${sq.map(p => `<tr data-pid="${p.id}"><td class="pkc">${p.iw || p.sb ? `<button class="bt pk res" disabled aria-label="${esc(nm(p))}: ${p.iw ? 'injured' : 'suspended'}">${p.iw ? 'Inj' : 'Ban'}</button>` : `<button class="bt pk${ON(sw, { k: 'p', id: p.id })}${where.has(p.id) ? '' : ' res'}" data-a="sw" data-k="p" data-id="${p.id}" aria-pressed="${!!ON(sw, { k: 'p', id: p.id })}" aria-label="${esc(nm(p))}: ${where.get(p.id) || 'not picked'}">${where.get(p.id) || '-'}</button>`}</td><td><button class="lk" data-a="pl" data-id="${p.id}">${esc(nm(p))}${p.iw ? `<span class="tag r">Inj ${p.iw}w</span>` : ''}${p.sb ? `<span class="tag r">Ban ${p.sb}</span>` : ''}${p.id === cp ? '<span class="tag">Capt</span>' : ''}${p.lo ? '<span class="tag y">Loan</span>' : ''}${p.ls ? '<span class="tag y">Listed</span>' : ''}${p.la ? '<span class="tag">For loan</span>' : ''}${p.pre != null ? '<span class="tag r">Leaving</span>' : lastYear(p) ? '<span class="tag">Final year</span>' : ''}<small>${posS(p)} · ${age(p)} · to 30.6.${String(p.ce).slice(2)} · ${moWord(moOf(p))}${shOf(p) < 92 ? ` · ${shWord(shOf(p)).toLowerCase()}` : ''}${p.iw ? ` · ${esc(p.in)}, back ${backOn(p)}` : ''}</small></button></td><td>${pstars(p.r)}</td><td class="n">${condS(fiOf(p))}</td><td class="n">${money(p.lo ? loanW(p) : p.w)}</td><td class="n">${p.sa}/${p.sg}</td><td class="n">${fmtR(p)}</td></tr>`).join('')}</tbody></table></div>${takers()}${outL()}<div id="pcd" class="pcd" aria-live="polite"${sw ? '' : ' hidden'}>${sw ? pickCard(sw) : ''}</div>`;
}

// Your players out on loan.
// The captain's Influence, and how well he leads just now if his morale moves it (lead, model.js).
function capNote(p) {
  const l = lead(p);
  return Math.abs(l - p.a[A.inf]) < 0.5
    ? `Influence ${p.a[A.inf]}`
    : `Influence ${p.a[A.inf]}, leading like ${Math.round(l)}: ${l > p.a[A.inf] ? 'he is in good spirits' : 'his morale is low'}`;
}
// Set-piece takers (S.tk; match.js SP): pick one for each, or leave it to the best available on
// the pitch, the one shown being from today's eleven.
const TKN = { p: 'Penalties', f: 'Free kicks', c: 'Corners' };
function takers() {
  const on = lineup(S.hc)
      .xi.filter(s => s.p)
      .map(s => s.p),
    sq = squad(S.hc)
      .filter(p => p.p !== 'G')
      .sort((a, b) => a.l.localeCompare(b.l));
  const row = k => {
    const best = bestTaker(on, k),
      cur = S.tk && S.tk[k];
    return `<label class="tkr"><span>${TKN[k]}</span><select class="tks" data-k="${k}" id="tk-${k}"><option value="">Best available${best ? ` (${esc(best.l)}, ${Math.round(TAKE[k](best))})` : ''}</option>${sq.map(p => `<option value="${p.id}"${p.id === cur ? ' selected' : ''}>${esc(nm(p))} (${Math.round(TAKE[k](p))})</option>`).join('')}</select></label>`;
  };
  const cp = S.cpt,
    auto = on.reduce((m, x) => (!m || lead(x) > lead(m) ? x : m), null),
    capR = `<label class="tkr"><span>Captain</span><select class="cps" id="cps"><option value="">Best leader${auto ? ` (${esc(auto.l)}, ${auto.a[A.inf]})` : ''}</option>${sq
      .concat(squad(S.hc).filter(p => p.p === 'G'))
      .sort((a, b) => a.l.localeCompare(b.l))
      .map(
        p => `<option value="${p.id}"${p.id === cp ? ' selected' : ''}>${esc(nm(p))} (${p.a[A.inf]})</option>`
      )
      .join('')}</select></label>`;
  return `<h3 class="pad">Captain and set pieces</h3><div class="pad tkg">${capR}${Object.keys(TKN).map(row).join('')}</div><p class="pad small mut hlp">The captain's figure is his Influence. He leads better when he is happy and worse when he is not; with no one named, or yours not playing, the best leader on the pitch wears the armband. Taking the armband from a player upsets him, and the new captain is pleased. Penalties go to shooting and set pieces, free kicks to set pieces and technique, corners to set pieces and passing; the figure is how good he is at it. If your choice is not on the pitch, the best available takes it.</p>`;
}
function outL() {
  const ps = loansOut(S.hc);
  if (!ps.length) return '';
  return `<h3 class="pad">Out on loan</h3><div class="pad scroll"><table><tbody>${ps.map(p => `<tr><td><button class="lk" data-a="pl" data-id="${p.id}">${esc(nm(p))}<small>${posS(p)} · at ${esc(club(p.c).nm)} until ${endDate(p)} · they pay ${pct(p.lo.ws)}</small></button></td><td>${pstars(p.r)}</td><td class="n">${p.sa}/${p.sg}</td></tr>`).join('')}</tbody></table></div>`;
}

// The player card while you pick the team: the player under the pointer (Mac) or the one you
// tapped to move (iPad), pinned to the bottom of the screen so the pitch and the list can be
// scrolled without losing him. r is a pick target as in S.ui.sw: a shirt {k: 'x', i}, a
// substitute {k: 'b', i} or a squad player {k: 'p', id}. His most important attributes for his
// position come first, in bold.
const SH = {
  Adaptability: 'Adapt',
  Aggression: 'Aggr',
  Creativity: 'Creat',
  Determination: 'Deter',
  Dribbling: 'Dribb',
  Handling: 'Handl',
  Heading: 'Head',
  Influence: 'Infl',
  'Injury proneness': 'Inj prn',
  'Off the ball': 'Off ball',
  Positioning: 'Posit',
  Reflexes: 'Refl',
  'Set pieces': 'Set pcs',
  Shooting: 'Shoot',
  Stamina: 'Stam',
  Strength: 'Str',
  Tackling: 'Tackl',
  Technique: 'Tech'
};
// A pick target as a player and, for a shirt, its slot (labelled as on the pitch).
function target(r, X) {
  if (!r) return null;
  const slot = r.k === 'x' ? X.xi[r.i] : null,
    p = slot
      ? slot.p
      : r.k === 'b'
        ? bench()[r.i]
        : r.k === 'p'
          ? squad(S.hc).find(x => x.id === r.id)
          : null;
  return p ? { p, slot } : null;
}
const fitW = (p, sl) => {
  const f = fitOf(p, sl);
  return f === 'r'
    ? ' <b class="bad">out of position</b>'
    : f === 'a'
      ? ' <b class="amb">can do a job</b>'
      : f === 'x'
        ? ' (second position)'
        : '';
};
const facts = p =>
  `<span>${posS(p)} · ${age(p)}</span><span>${pstars(p.r)}</span><span>Form <b class="v">${fmtR(p)}</b></span><span>Morale ${moWord(moOf(p))}</span><span>Condition ${condS(fiOf(p))}</span><span>${shWord(shOf(p))}</span>${p.iw ? `<span class="bad">Injured: out for ${p.iw} more ${p.iw === 1 ? 'match' : 'matches'}</span>` : ''}${p.sb ? `<span class="bad">Banned for ${p.sb} more ${p.sb === 1 ? 'match' : 'matches'}</span>` : ''}`;
// Higher is better, except Injury proneness.
const tone = (i, v) => {
  const good = i === A.inj ? v <= 6 : v >= 15,
    poor = i === A.inj ? v >= 15 : v <= 6;
  return good ? 'hi' : poor ? (i === A.inj ? 'rd' : 'lo') : '';
};
// r: the player under the pointer (or the one picked, on its own). o: the one picked to move,
// when it is someone else: then the two side by side (Mac only, as an iPad has no hover), with
// what each would rate in the other's place.
export function pickCard(r, o) {
  const X = lineup(S.hc);
  rowsOf(X); // gives each slot its label, as on the pitch
  const b = target(r, X),
    a = target(o, X);
  if (!b) return '';
  if (a && a.p.id !== b.p.id) return compare(a, b);
  const { p, slot } = b,
    at = slot
      ? `<span>At ${esc(slot.lab)} <b class="v">${slot.eff.toFixed(1)}</b>${fitW(p, slot)}</span>`
      : '',
    ats = showA(p).sort((x, y) => isKey(p, y) - isKey(p, x) || x - y);
  return `<div class="pch"><b class="pcn">${esc(nm(p))}</b>${facts(p)}${at}</div><div class="pca">${ats
    .map(
      i =>
        `<div class="at${isKey(p, i) ? ' ky' : ''}" title="${AT[i]}"><span>${SH[AT[i]] || AT[i]}</span><b class="${tone(i, p.a[i])}">${p.a[i]}</b></div>`
    )
    .join('')}</div>`;
}
// The picked player (a) against the one under the pointer (b): each slot either holds, with
// both players' ratings there, then every attribute with the better figure marked. Attributes
// are ordered by what counts most for the slot being filled.
function compare(a, b) {
  const P = a.p,
    Q = b.p,
    key = { p: (a.slot || b.slot)?.pos ?? P.p },
    slotL = (sl, now, alt) => {
      const e0 = effAt(now, sl),
        e1 = effAt(alt, sl);
      return `<p class="pcs">At ${esc(sl.lab)}: ${esc(nm(now))} <b class="${e0 >= e1 ? 'v' : 'mut'}">${e0.toFixed(1)}</b>, ${esc(nm(alt))} <b class="${e1 > e0 ? 'v' : 'mut'}">${e1.toFixed(1)}</b>${fitW(alt, sl)}</p>`;
    },
    ats = AT.map((_, i) => i)
      .filter(i => showA(P).includes(i) || showA(Q).includes(i))
      .sort((x, y) => isKey(key, y) - isKey(key, x) || x - y);
  return `<div class="pcc"><div class="pch"><b class="pcn">${esc(nm(P))}</b>${facts(P)}</div><div class="pch"><b class="pcn">${esc(nm(Q))}</b>${facts(Q)}</div></div>${a.slot ? slotL(a.slot, P, Q) : ''}${b.slot && b.slot.lab !== a.slot?.lab ? slotL(b.slot, Q, P) : ''}<div class="pca pcx">${ats
    .map(i => {
      const x = P.a[i],
        y = Q.a[i],
        better = i === A.inj ? (x < y ? 0 : y < x ? 1 : -1) : x > y ? 0 : y > x ? 1 : -1;
      return `<div class="at${isKey(key, i) ? ' ky' : ''}" title="${AT[i]}"><span>${SH[AT[i]] || AT[i]}</span><b class="${better === 0 ? 'hi' : 'cmp'}">${x}</b><b class="${better === 1 ? 'hi' : 'cmp'}">${y}</b></div>`;
    })
    .join(
      ''
    )}</div><p class="small mut pcf">${esc(P.l)} first, then ${esc(Q.l)}. The better figure is bright. Click to swap them.</p>`;
}
