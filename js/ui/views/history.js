// The History tab of the Table screen: every season since records began (S.hi), the roll of
// honour, your club's records (S.cr) and your career. Everything here is public knowledge (results,
// match ratings, fees), not a player's hidden attributes, so nothing leaks.
import { CUP, KEYS } from '../../core/cup.js';
import { DIV } from '../../core/data.js';
import { crOf, honours } from '../../core/history.js';
import { club, me } from '../../core/model.js';
import { S } from '../../core/state.js';
import { money, ord } from '../../core/util.js';
import { esc } from '../dom.js';

const season = y => `${y}/${String(y + 1).slice(2)}`;
const cn = id => (club(id) ? club(id).nm : '');
const you = id => (id === S.hc ? ' <span class="tag">You</span>' : '');
const TABS = [
  ['s', 'Seasons'],
  ['h', 'Roll of honour'],
  ['r', 'Club records'],
  ['c', 'Your career']
];
const KIND = {
  lg: 'league',
  l: 'League Cup',
  c: 'Cup',
  po: 'play-off',
  e: 'European Cup',
  ef: 'European Cup final',
  w: "Cup Winners' Cup",
  wf: "Cup Winners' Cup final"
};
const none = t => `<p class="mut">${t}</p>`;
const since = () =>
  S.hi && S.hi.length
    ? `Records began in ${season(S.hi[0].yr)}.`
    : 'Records begin with this season: the first entry is written when it ends.';

function seasons() {
  const H = (S.hi || []).slice().reverse();
  if (!H.length) return none(since());
  return H.map(h => {
    const div = h.d
      .map((x, d) => {
        const aw = [
          x.pot &&
            `Player of the season: <b>${esc(x.pot.n)}</b> (${esc(x.pot.cn)}${you(x.pot.c)}), ${x.pot.v.toFixed(2)} in ${x.pot.g} games`,
          x.ypy && `Young player: <b>${esc(x.ypy.n)}</b> (${esc(x.ypy.cn)}${you(x.ypy.c)}), aged ${x.ypy.ag}`,
          x.ts && `Top scorer: <b>${esc(x.ts.n)}</b> (${esc(x.ts.cn)}${you(x.ts.c)}), ${x.ts.v} goals`,
          x.mos &&
            `Manager of the season: <b>${x.mos.me ? 'You' : esc(x.mos.n)}</b> (${esc(x.mos.cn)}), ${ord(x.mos.pos)}`
        ].filter(Boolean);
        const tm = (x.tm || []).filter(Boolean),
          tos = tm.length
            ? `<p class="small">Team of the season: ${tm.map(p => `${esc(p.n)}${you(p.c)} <span class="mut">${esc(p.cn)}</span>`).join(', ')}</p>`
            : '';
        return `<h4>${esc(x.n)}</h4><p>Champions: <b class="v">${esc(x.ch.n)}</b>${you(x.ch.id)}, ${x.ch.p} points. Runners-up: ${esc(x.ru.n)}${you(x.ru.id)}.${d > 0 && x.up.length ? ` Promoted: ${x.up.map(c => esc(c.n) + (x.po && c.id === x.po.id ? ' (play-offs)' : '')).join(', ')}.` : ''}${x.dn.length ? ` Relegated: ${x.dn.map(c => esc(c.n) + you(c.id)).join(', ')}.` : ''}</p>${aw.length ? `<p class="small">${aw.join('<br>')}</p>` : ''}${tos}`;
      })
      .join('');
    const cu = h.cu
      ? KEYS.map(k =>
          h.cu[k]
            ? `<p>${CUP[k].n}: <b class="v">${esc(h.cu[k].wn)}</b>${you(h.cu[k].w)}, beating ${esc(h.cu[k].rn)}${you(h.cu[k].r)} in the final.</p>`
            : ''
        ).join('') +
        [
          ['e', 'European Cup'],
          ['w', "Cup Winners' Cup"]
        ]
          .map(([k, n]) => {
            const x = h.cu[k];
            return x
              ? `<p>${n}: <b class="v">${esc(x.wn)}</b>${x.wf ? '' : you(x.w)}, beating ${esc(x.rn)}${x.rf ? '' : you(x.r)} in the final.</p>`
              : '';
          })
          .join('')
      : '';
    return `<section class="hy"><h3 class="cuph">${season(h.yr)}</h3>${div}${cu}</section>`;
  }).join('');
}
function roll() {
  const R = honours();
  if (!R.length) return none(since());
  const nd = Math.max(...R.map(r => r.t.length), 1),
    // A column for each European cup once an English club has won it.
    ek = ['e', 'w'].filter(k => R.some(r => r[k])),
    cols = [
      ...Array.from({ length: nd }, (_, d) => DIV[d]),
      ...KEYS.map(k => CUP[k].n),
      ...ek.map(k => KIND[k])
    ];
  return `<div class="scroll"><table><thead><tr><th>Club</th>${cols.map(c => `<th class="n">${esc(c)}</th>`).join('')}</tr></thead><tbody>${R.map(
    r =>
      `<tr class="${r.id === S.hc ? 'me' : ''}"><td>${esc(r.n)}</td>${Array.from({ length: nd }, (_, d) => `<td class="n">${r.t[d] || ''}</td>`).join('')}${[...KEYS, ...ek].map(k => `<td class="n">${r[k] || ''}</td>`).join('')}</tr>`
  ).join(
    ''
  )}</tbody></table></div><p class="small mut">League titles by division, and cups won. ${since()}</p>`;
}
function records() {
  if (S.hc < 0)
    return '<p class="pad mut">Club records are for the club you manage. Out of work, you have none.</p>';
  const c = me(),
    r = S.cr && S.cr[c.id] ? crOf(c.id) : {},
    score = (x, win) =>
      x
        ? `${win ? x[1] : x[2]}-${win ? x[2] : x[1]} ${x[4] === 'h' ? 'at home to' : 'away at'} ${esc(cn(x[3]))}, ${KIND[x[7]] || 'match'}, ${season(x[5])}`
        : 'none yet',
    rows = [
      ['Biggest win', score(r.bw, true)],
      ['Heaviest defeat', score(r.bl, false)],
      [
        'Record crowd',
        r.att
          ? `${r.att[0].toLocaleString('en-GB')} v ${esc(cn(r.att[1]))}, ${KIND[r.att[4]] || 'match'}, ${season(r.att[2])}`
          : 'none yet'
      ],
      [
        'Record fee paid',
        r.buy
          ? `${money(r.buy[0])} for ${esc(r.buy[1])}${r.buy[2] ? ` from ${esc(r.buy[2])}` : ''}, ${season(r.buy[3])}`
          : 'none yet'
      ],
      [
        'Record fee received',
        r.sell
          ? `${money(r.sell[0])} for ${esc(r.sell[1])} from ${esc(r.sell[2])}, ${season(r.sell[3])}`
          : 'none yet'
      ]
    ];
  const T = r.tp ? Object.values(r.tp) : [],
    top = (i, n) =>
      T.slice()
        .sort((a, b) => b[i] - a[i] || b[3 - i] - a[3 - i])
        .filter(x => x[i])
        .slice(0, n),
    list = (i, h) => {
      const L = top(i, 10);
      return L.length
        ? `<h4>${h}</h4><div class="scroll"><table><thead><tr><th>Player</th><th class="n">Apps</th><th class="n">Goals</th><th>Seasons</th></tr></thead><tbody>${L.map(x => `<tr><td>${esc(x[0])}</td><td class="n">${x[1]}</td><td class="n">${x[2]}</td><td class="small">${x[3] === x[4] ? season(x[3]) : `${season(x[3])} to ${season(x[4])}`}</td></tr>`).join('')}</tbody></table></div>`
        : '';
    };
  return `<h3>${esc(c.nm)}</h3><div class="scroll"><table><tbody>${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</tbody></table></div>${list(1, 'Most appearances under you')}${list(2, 'Most goals under you')}<p class="small mut">${S.crs ? `Matches and fees since ${season(S.crs)}.` : 'Records start with your first match.'} Appearances and goals, league and cup, are added each summer; a player who moved during a season counts for the club he ended it at.</p>`;
}
// Your career earnings (manager.js earn; an older save counts from when contracts came in).
const ernP = () =>
  S.ern != null ? `<p>Career earnings: <b class="v">${money(S.ern)}</b>, wages and any pay-offs.</p>` : '';
function career() {
  const M = (S.hi || []).filter(h => h.me);
  if (!M.length) return ernP() + none(`Your first season is written here when it ends. ${since()}`);
  return `${ernP()}<div class="scroll"><table><thead><tr><th>Season</th><th>Club</th><th>Division</th><th class="n">Pos</th><th class="n">Pts</th><th>Honours</th></tr></thead><tbody>${M.slice()
    .reverse()
    .map(
      h =>
        `<tr><td>${season(h.yr)}</td><td>${esc(h.me.n)}</td><td>${DIV[h.me.d]}</td><td class="n">${h.me.pos}</td><td class="n">${h.me.p}</td><td>${h.me.hon.map(x => `<span class="${x === 'Relegated' ? 'bad' : 'v'}">${esc(x)}</span>`).join(', ')}</td></tr>`
    )
    .join('')}</tbody></table></div><p class="small mut">${since()}</p>`;
}
export function vHistory() {
  const k = TABS.some(([x]) => x === S.ui.hy) ? S.ui.hy : 's';
  const body = { s: seasons, h: roll, r: records, c: career }[k]();
  return `<div class="row">${TABS.map(([x, n]) => `<button class="bt${x === k ? ' on' : ''}" data-a="hy" data-k="${x}" aria-pressed="${x === k}">${n}</button>`).join('')}</div>${body}`;
}
