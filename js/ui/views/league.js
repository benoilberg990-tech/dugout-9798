import { CUP, KEYS, fin, midweek, on, rnOf, tieWeek, venue, wkOf } from '../../core/cup.js';
import { BG, DIV, FR, theDiv } from '../../core/data.js';
import { bgTable, LGS } from '../../core/bg.js';
import { PO, poOn } from '../../core/playoff.js';
import { standings } from '../../core/match.js';
import { cmOf } from '../../core/commentary.js';
import { club, divs, me, myD } from '../../core/model.js';
import { S } from '../../core/state.js';
import { fmtD, money, now, wkDate } from '../../core/util.js';
import { esc } from '../dom.js';
import { KIND, frAt, frDiv, frEst, frOffers, frWhy, sides } from '../../core/friendly.js';
import { vHistory } from './history.js';
import { vStats } from './stats.js';
import { CO, EKEYS, aggOf, euOn, euRn, euWk, natName, stOf } from '../../core/europe.js';

// A result as the score line shows it.
export const cupScore = r =>
  `${r.hg}-${r.ag}${r.pen ? ` (${r.pen[0]}-${r.pen[1]} pens)` : r.et ? ' aet' : ''}`;
// One cup: every round drawn so far, newest first.
function vCup(k) {
  if (!on()) return '<p class="mut">The cups start next season.</p>';
  const rd = S.cup[k].rd,
    wt = S.cup[k].wt || [],
    i32 = [...Array(fin() + 1).keys()].find(i => rnOf(i) === 'last 32'),
    join =
      wt.length && i32 != null && rd.length <= i32
        ? `<p class="note">${wt.length} clubs${wt.includes(S.hc) ? ', yours among them,' : ''} join in the last 32 on ${fmtD(midweek(wkOf(k, i32)))}. Until the field is down to 32, only the lowest-ranked clubs play.</p>`
        : '',
    row = (h, a, r, cls) =>
      `<tr class="${cls}"><td>${esc(club(h).nm)}</td><td class="n v">${r ? cupScore(r) : 'v'}</td><td>${esc(club(a).nm)}</td></tr>`;
  return (
    join +
    rd
      .map((ties, i) => {
        const wk = wkOf(k, i);
        return `<h3 class="cuph">${rnOf(i)[0].toUpperCase() + rnOf(i).slice(1)} <span class="mut small">${fmtD(midweek(wk))}${i === fin() ? ', neutral ground' : ''}</span></h3><table class="cupt"><tbody>${ties
          .map(t => {
            const me = t.h === S.hc || t.a === S.hc ? 'me' : '',
              rs = t.r || [];
            if (!rs.length) return row(t.h, t.a, null, me);
            return rs.map((r, j) => row(r.h, r.h === t.h ? t.a : t.h, r, me + (j ? ' rp' : ''))).join('');
          })
          .join('')}</tbody></table>`;
      })
      .reverse()
      .join('') +
    `<p class="small mut hlp">${CUP[k].rp ? 'A draw means a replay at the other ground; replays and the final go to extra time and penalties.' : 'Level after 90 minutes means extra time and penalties.'} The final is at a neutral ground${k === 'c' ? ', after the last league match' : ''}. aet: after extra time. The second line of a tie is its replay.</p>`
  );
}
// A European cup (k: 'e' or 'w'): every round drawn so far, newest first; each tie's legs and who
// went through.
function vEu(k) {
  if (!euOn(k)) return `<p class="mut">The ${CO[k].n} starts next season.</p>`;
  const nat = id => `<small class="mut">${esc(natName(club(id)))}</small>`,
    row = (h, a, r, cls) =>
      `<tr class="${cls}"><td>${esc(club(h).nm)} ${nat(h)}</td><td class="n v">${r ? cupScore(r) : 'v'}</td><td>${esc(club(a).nm)} ${nat(a)}</td></tr>`;
  return (
    stOf(k)
      .rd.map((ties, i) => {
        const fin = i === CO[k].fin,
          when = fin
            ? `${fmtD(midweek(euWk(i, 0, k)))}, neutral ground`
            : `${fmtD(midweek(euWk(i, 0, k)))} and ${fmtD(midweek(euWk(i, 1, k)))}`;
        return `<h3 class="cuph">${euRn(i, k)[0].toUpperCase() + euRn(i, k).slice(1)} <span class="mut small">${when}</span></h3><table class="cupt"><tbody>${ties
          .map(t => {
            const me = t.h === S.hc || t.a === S.hc ? 'me' : '',
              legs = fin ? 1 : 2,
              rs = [];
            for (let j = 0; j < legs; j++) {
              const r = t.r[j],
                [h, a] = j ? [t.a, t.h] : [t.h, t.a];
              if (r || (t.w == null && (j === 0 || t.r[0]))) rs.push(row(h, a, r, me + (j ? ' rp' : '')));
            }
            if (t.w != null && !fin) {
              const { g, aw } = aggOf(t),
                l = t.w === t.h ? t.a : t.h, // the winner's goals first
                how =
                  g[t.h] !== g[t.a]
                    ? `${g[t.w]}-${g[l]} on aggregate`
                    : aw[t.h] !== aw[t.a]
                      ? `away goals, ${g[t.w]}-${g[l]} on aggregate`
                      : 'on penalties';
              rs.push(
                `<tr class="${me}"><td colspan="3" class="small">${esc(club(t.w).nm)} through (${how})</td></tr>`
              );
            }
            return rs.join('');
          })
          .join('')}</tbody></table>`;
      })
      .reverse()
      .join('') +
    `<p class="small mut hlp">${k === 'e' ? 'The champions of each nation' : "Each nation's cup winners"}, two legs a round. Level on aggregate, more away goals goes through; then extra time (away goals count) and penalties. The final is one match at a neutral ground. A tie shows its first leg, then its second once the first is played (in italics). aet: after extra time.</p>`
  );
}
// This season's play-offs in division d, once drawn.
function vPo(d) {
  if (!poOn() || !S.po.d[d]) return '';
  const P = S.po.d[d],
    row = (h, a, r, cls) =>
      `<tr class="${cls}"><td>${esc(club(h).nm)}</td><td class="n v">${r ? cupScore(r) : 'v'}</td><td>${esc(club(a).nm)}</td></tr>`,
    tie = (t, legs) => {
      const me = t.h === S.hc || t.a === S.hc ? 'me' : '',
        rs = [...t.r];
      // Fixtures still to play: first leg at the lower-placed club, second at the higher.
      for (let j = rs.length; j < legs; j++) rs.push(legs === 1 ? { h: t.h } : { h: j ? t.h : t.a });
      return rs.map(r => row(r.h, r.h === t.h ? t.a : t.h, r.hg != null ? r : null, me)).join('');
    };
  return `<h3 class="cuph">Play-offs <span class="mut small">semi-finals ${fmtD(wkDate(S.yr, PO.s1))} and ${fmtD(wkDate(S.yr, PO.s2))}</span></h3><table class="cupt"><tbody>${P.s.map(t => tie(t, 2)).join('')}</tbody></table>${P.f ? `<h3 class="cuph">Play-off final <span class="mut small">${fmtD(wkDate(S.yr, PO.f))}, neutral ground</span></h3><table class="cupt"><tbody>${tie(P.f, 1)}</tbody></table>` : ''}${P.w != null ? `<p class="small">${esc(club(P.w).nm)} win the play-offs and go up.</p>` : ''}<p class="small mut hlp">Level on aggregate after the second leg means extra time and penalties; no away goals.</p>`;
}
// A background league's division (td 'b:SCO:0'): its table, with a tab for each division.
function vBg(td) {
  const [, lg, ds] = td.split(':'),
    d = +ds,
    L = BG.lg[lg],
    t = bgTable(lg, d),
    last = L.div.length - 1,
    fx = S.bgf[lg][d].length;
  return `${L.div.length > 1 ? `<div class="row">${L.div.map((n, x) => `<button class="bt${x === d ? ' on' : ''}" data-a="tdiv" data-d="b:${lg}:${x}">${n.replace(/^\S+ /, '')}</button>`).join('')}</div>` : ''}<h3 class="cuph">${L.div[d]}</h3><div class="scroll"><table><thead><tr><th class="n">#</th><th>Club</th><th class="n">P</th><th class="n">W</th><th class="n">D</th><th class="n">L</th><th class="n">GD</th><th class="n">Pts</th></tr></thead><tbody>${t.map((c, i) => `<tr class="${d > 0 && i < L.up ? 'zp' : d < last && i >= t.length - L.up ? 'zr' : ''}"><td class="n">${i + 1}</td><td>${esc(c.nm)}</td><td class="n">${c.t[0]}</td><td class="n">${c.t[1]}</td><td class="n">${c.t[2]}</td><td class="n">${c.t[3]}</td><td class="n">${c.t[4] - c.t[5]}</td><td class="n v">${c.t[6]}</td></tr>`).join('')}</tbody></table></div><p class="small mut">${[d > 0 ? `The champions go up to the ${L.div[d - 1]}.` : '', d < last ? `The bottom club goes down to ${L.div[d + 1]}.` : '', L.up ? '' : 'No promotion or relegation.', L.off.length ? '' : `Its ${fx} rounds are played from the first English round to ${fmtD(wkDate(S.yr, fx + 3))}, then it breaks until the summer.`].filter(Boolean).join(' ')} ${L.nm}'s results come in alongside the English league; you can scout and sign their players.</p>`;
}
export function vTable() {
  const d = S.ui.td,
    bg = typeof d === 'string' && d.startsWith('b:') && S.bg,
    cup = d === 'c' || d === 'l',
    eu = EKEYS.includes(d),
    t = cup || bg || eu ? [] : standings(d),
    groups = [
      ['England', divs().map(x => [x, DIV[x]])],
      [
        'Records',
        [
          ['s', 'Stats'],
          ['h', 'History']
        ]
      ],
      [
        'Cups',
        [
          ...KEYS.slice()
            .reverse()
            .map(k => [k, CUP[k].n]),
          ...EKEYS.filter(k => euOn(k)).map(k => [k, CO[k].n])
        ]
      ],
      ['Abroad', S.bg ? LGS.map(lg => [`b:${lg}:0`, BG.lg[lg].nm]) : []]
    ].filter(g => g[1].length);
  const head = `<h2 class="hb">${cup ? CUP[d].n : eu ? CO[d].n : 'League tables'}</h2><div class="pad tgs">${groups.map(([g, tabs]) => `<div class="tgr" role="group" aria-label="${g}"><span class="tgl">${g}</span>${tabs.map(([x, n]) => `<button class="bt${d === x || (bg && String(x).split(':')[1] === d.split(':')[1]) ? ' on' : ''}" data-a="tdiv" data-d="${x}">${n}</button>`).join('')}</div>`).join('')}</div>`;
  if (d === 's') return `${head.replace('League tables', 'Stats')}<div class="pad">${vStats()}</div>`;
  if (d === 'h') return `${head.replace('League tables', 'History')}<div class="pad">${vHistory()}</div>`;
  if (cup) return `${head}<div class="pad">${vCup(d)}</div>`;
  if (eu) return `${head}<div class="pad">${vEu(d)}</div>`;
  if (bg) return `${head}<div class="pad">${vBg(d)}</div>`;
  return `${head}<div class="pad scroll"><table><thead><tr><th class="n">#</th><th>Club</th><th class="n">P</th><th class="n">W</th><th class="n">D</th><th class="n">L</th><th class="n">GD</th><th class="n">Pts</th></tr></thead><tbody>${t.map((c, i) => `<tr class="${c.id === S.hc ? 'me ' : ''}${d > 0 && i < 2 ? 'zp' : d > 0 && i < 6 ? 'zo' : d < divs().length - 1 && i > 16 ? 'zr' : ''}"><td class="n">${i + 1}</td><td>${esc(c.nm)}</td><td class="n">${c.t[0]}</td><td class="n">${c.t[1]}</td><td class="n">${c.t[2]}</td><td class="n">${c.t[3]}</td><td class="n">${c.t[4] - c.t[5]}</td><td class="n v">${c.t[6]}</td></tr>`).join('')}</tbody></table><p class="small mut hlp">${[d > 0 ? `Top two go up to ${theDiv(d - 1)}; 3rd to 6th play off for the third place.` : '', d < divs().length - 1 ? `Bottom three go down to ${DIV[d + 1]}.` : ''].filter(Boolean).join(' ')}</p>${vPo(d)}</div>`;
}
// A button to read your match's commentary, while it is kept (this season).
const cmLink = id =>
  id && cmOf(id) ? ` <button class="lk cml" data-a="cmv" data-c="${esc(id)}">Commentary</button>` : '';
// Arranging pre-season friendlies (friendly.js): each Saturday still to come, the one arranged
// (with Call off) or the three offers.
function friendlies() {
  const ws = FR.wks.filter(w => !frWhy(w));
  if (!ws.length) return '';
  const what = (k, o) => {
      const v = frEst(k, o);
      return k === 'a' ? `fee ${money(v)}` : k === 't' ? `costs ${money(-v)}` : `gate about ${money(v)}`;
    },
    rows = ws
      .map(w => {
        const f = frAt(w),
          d = fmtD(wkDate(S.yr, w));
        if (f)
          return `<div class="frw"><p><b>${d}</b>: ${esc(KIND[f.k].n)}, ${esc(club(f.o).nm)} <span class="small mut">${esc(frDiv(club(f.o)))}, ${what(f.k, f.o)}</span></p><div class="row"><button class="bt" data-a="frc" data-w="${w}">Call off</button></div></div>`;
        return `<div class="frw"><p><b>${d}</b>: nothing arranged.</p><div class="row frb">${frOffers(w)
          .map(
            ([k, o]) =>
              `<button class="bt" data-a="fra" data-w="${w}" data-k="${k}">${esc(club(o).nm)}<small>${esc(KIND[k].n)} · ${esc(frDiv(club(o)))} · ${what(k, o)}</small></button>`
          )
          .join('')}</div></div>`;
      })
      .join('');
  return `<h2 class="hb">Pre-season friendlies</h2><div class="pad"><p class="small mut hlp">Up to three, one each Saturday before the season. Nothing counts: no table, stats or form. Players get a game (and a little morale), new signings from abroad settle in a third for each one they play, you learn about the other side's players, and players tire and can be injured as in any match. At home you keep the gate; a bigger club pays you to visit; a tour costs money but shows you a foreign club.</p>${rows}</div>`;
}
// Out of work: the latest results in the division you last managed in.
function fixOut() {
  const d = myD(),
    lr = Math.min(S.wk - 4, 37),
    lat = lr >= 0 ? S.res[d][lr] : [];
  return `<h2 class="hb">Latest results · ${DIV[d]}</h2><div class="pad">${lat.length ? `<table><tbody>${lat.map(([h, a, hg, ag]) => `<tr><td>${esc(club(h).nm)}</td><td class="n v">${hg}-${ag}</td><td>${esc(club(a).nm)}</td></tr>`).join('')}</tbody></table>` : '<p class="mut">No matches played yet.</p>'}</div>`;
}
export function vFix() {
  if (S.hc < 0) return fixOut();
  const c = me(),
    lr = Math.min(S.wk - 4, 37),
    wdl = (mf, of, pen) => {
      const k = pen ? (pen[0] > pen[1] ? 'W' : 'L') : mf > of ? 'W' : mf === of ? 'D' : 'L';
      return k;
    },
    items = S.fx[c.d].map((rd, i) => {
      const m = rd.find(x => x.includes(S.hc)),
        h = m[0] === S.hc,
        o = club(h ? m[1] : m[0]),
        r = S.my[i];
      let res = '';
      if (r) {
        const k = wdl(h ? r.hg : r.ag, h ? r.ag : r.hg);
        res = `<span class="${k}">${k} ${r.hg}-${r.ag}</span>${cmLink(r.cid)}`;
      }
      return { t: wkDate(S.yr, i + 4), o: `${esc(o.nm)} (${h ? 'H' : 'A'})`, res };
    });
  // Your cup ties: every match played, and the next one once it's drawn.
  if (on())
    for (const k of KEYS)
      S.cup[k].rd.forEach((ties, i) => {
        const t = ties.find(x => x.h === S.hc || x.a === S.hc);
        if (!t) return;
        const lab = j => `<span class="small mut cupl">${CUP[k].sn}, ${rnOf(i)}${j ? ' replay' : ''}</span>`;
        (t.r || []).forEach((r, j) => {
          const h = r.h === S.hc,
            opp = h ? (r.h === t.h ? t.a : t.h) : r.h,
            pen = r.pen && (h ? r.pen : [r.pen[1], r.pen[0]]),
            kk = wdl(h ? r.hg : r.ag, h ? r.ag : r.hg, pen);
          items.push({
            t: midweek(r.wk),
            o: `${esc(club(opp).nm)} (${i === fin() ? 'N' : h ? 'H' : 'A'})${lab(j)}`,
            res: `<span class="${kk}">${kk} ${cupScore(r)}</span>${cmLink(`${S.yr}.${r.wk}.${r.h}.${r.h === t.h ? t.a : t.h}`)}`
          });
        });
        const wk = tieWeek(k, i, t);
        if (wk > S.wk) {
          const [h, a] = venue(t);
          items.push({
            t: midweek(wk),
            o: `${esc(club(h === S.hc ? a : h).nm)} (${i === fin() ? 'N' : h === S.hc ? 'H' : 'A'})${lab((t.r || []).length)}`,
            res: ''
          });
        }
      });
  // Your European ties: every leg played, and the next one once it's drawn.
  for (const k of EKEYS)
    if (euOn(k))
      stOf(k).rd.forEach((ties, i) => {
        const t = ties.find(x => x.h === S.hc || x.a === S.hc);
        if (!t) return;
        const fin = i === CO[k].fin,
          opp = t.h === S.hc ? t.a : t.h;
        for (let j = 0; j < (fin ? 1 : 2); j++) {
          const r = t.r[j],
            wk = euWk(i, j, k),
            h = fin ? null : j ? t.a : t.h,
            lab = `<span class="small mut cupl">${CO[k].n}, ${fin ? 'final' : `${euRn(i, k)}, leg ${j + 1}`}</span>`;
          if (!r && (t.w != null || wk <= S.wk)) continue;
          let res = '';
          if (r) {
            const mine = r.h === S.hc,
              pen = r.pen && (mine ? r.pen : [r.pen[1], r.pen[0]]),
              kk = wdl(mine ? r.hg : r.ag, mine ? r.ag : r.hg, pen);
            res = `<span class="${kk}">${kk} ${cupScore(r)}</span>${cmLink(`${S.yr}.${r.wk}.${r.h}.${r.h === t.h ? t.a : t.h}`)}`;
          }
          items.push({
            t: midweek(wk),
            o: `${esc(club(opp).nm)} (${h == null ? 'N' : h === S.hc ? 'H' : 'A'})${lab}`,
            res
          });
        }
      });
  // Your play-off matches, played and to come.
  if (poOn())
    for (const d of divs()) {
      const P = S.po.d[d];
      if (!P) continue;
      for (const [t, k] of [...P.s.map(t => [t, 's']), ...(P.f ? [[P.f, 'f']] : [])]) {
        if (t.h !== S.hc && t.a !== S.hc) continue;
        const legs = k === 'f' ? 1 : 2,
          opp = t.h === S.hc ? t.a : t.h;
        for (let j = 0; j < legs; j++) {
          const r = t.r[j],
            wk = k === 'f' ? PO.f : j ? PO.s2 : PO.s1,
            h = k === 'f' ? null : j ? t.h : t.a,
            lab = `<span class="small mut cupl">${k === 'f' ? 'Play-off final' : `Play-off semi-final, leg ${j + 1}`}</span>`;
          if (!r && (t.w != null || wk <= S.wk)) continue;
          let res = '';
          if (r) {
            const mine = r.h === S.hc,
              mf = mine ? r.hg : r.ag,
              of = mine ? r.ag : r.hg,
              pen = r.pen && (mine ? r.pen : [r.pen[1], r.pen[0]]),
              kk = wdl(mf, of, pen);
            res = `<span class="${kk}">${kk} ${cupScore(r)}</span>`;
          }
          items.push({
            t: wkDate(S.yr, wk),
            o: `${esc(club(opp).nm)} (${h == null ? 'N' : h === S.hc ? 'H' : 'A'})${lab}`,
            res
          });
        }
      }
    }
  // Pre-season friendlies, played and arranged.
  for (const w of FR.wks) {
    const f = frAt(w);
    if (!f) continue;
    const [h, a] = sides(f),
      lab = `<span class="small mut cupl">Friendly${f.k === 't' ? ', on tour' : ''}</span>`;
    let res = '';
    if (f.r) {
      const mf = f.r[h === S.hc ? 0 : 1],
        of = f.r[h === S.hc ? 1 : 0],
        kk = wdl(mf, of);
      res = `<span class="${kk}">${kk} ${f.r[0]}-${f.r[1]}</span>${cmLink(`${S.yr}.${w}.${h}.${a}`)}`;
    }
    items.push({ t: wkDate(S.yr, w), o: `${esc(club(f.o).nm)} (${h === S.hc ? 'H' : 'A'})${lab}`, res });
  }
  items.sort((x, y) => x.t - y.t);
  const nxt = items.findIndex(x => x.t > now()),
    rows = items
      .map(
        (x, i) =>
          `<tr class="${i === nxt ? 'nxt' : ''}"><td>${fmtD(x.t)}</td><td>${x.o}</td><td class="n">${x.res}</td></tr>`
      )
      .join('');
  const lat = lr >= 0 ? S.res[c.d][lr] : [];
  return `${friendlies()}<div class="cols" style="padding:0"><div><h2 class="hb">Your fixtures</h2><div class="pad"><table><thead><tr><th>Date</th><th>Opponent</th><th class="n">Result</th></tr></thead><tbody>${rows}</tbody></table><p class="small mut hlp">Scores are written home side first: W 0-2 is a win away from home. (H) and (A) say where you played.</p></div></div><div><h2 class="hb">${lat.length ? 'Latest results' : 'Results'}</h2><div class="pad">${lat.length ? `<table><tbody>${lat.map(([h, a, hg, ag]) => `<tr class="${h === S.hc || a === S.hc ? 'me' : ''}"><td>${esc(club(h).nm)}</td><td class="n v">${hg}-${ag}</td><td>${esc(club(a).nm)}</td></tr>`).join('')}</tbody></table>` : '<p class="mut">No matches played yet.</p>'}</div></div></div>`;
}
