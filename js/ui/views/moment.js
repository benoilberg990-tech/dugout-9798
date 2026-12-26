// Big moments: a full-screen card for a title, promotion, relegation, a cup or a European cup,
// being sacked and a new job. Found by comparing the game before and after Continue (app.js
// next), so nothing here touches the rules. The queue is S.ui.bmq.
import { DIV, END } from '../../core/data.js';
import { CUP, KEYS, fin } from '../../core/cup.js';
import { club, me, nm, squad } from '../../core/model.js';
import { standings } from '../../core/match.js';
import { S } from '../../core/state.js';
import { ord } from '../../core/util.js';
import { POSTER } from './home.js';
import { esc } from '../dom.js';

// What can change between two looks: cups won this season, the seasons on record, your club.
export const snap = () => ({
  hc: S.hc,
  hi: (S.hi || []).length,
  cw: S.cup ? KEYS.filter(k => S.cup[k] && S.cup[k].rd[fin()]?.[0]?.w === S.hc) : []
});
const top = () => {
  const p = squad(S.hc)
    .filter(x => (x.sg || 0) + (x.cg || 0) > 0)
    .sort((a, b) => (b.sg || 0) + (b.cg || 0) - ((a.sg || 0) + (a.cg || 0)))[0];
  return p ? `Top scorer: ${nm(p)}, ${(p.sg || 0) + (p.cg || 0)} goals.` : '';
};
// The cards due after a step from snapshot a: pushed on to S.ui.bmq.
export function moments(a) {
  const q = (S.ui.bmq ||= []),
    b = snap();
  if (a.hc >= 0 && b.hc < 0) {
    const c = club(a.hc);
    q.push({
      k: 'sack',
      h: 'Sacked',
      s: `${c.nm} have dismissed you.`,
      l: ['Your career goes on: the Jobs screen lists the clubs looking for a manager.']
    });
    return;
  }
  if (b.hc < 0) return;
  for (const k of b.cw)
    if (!a.cw.includes(k))
      q.push({
        k: 'cup',
        h: `${CUP[k].n} winners`,
        s: `${me().nm} have won the ${CUP[k].n}.`,
        l: [top()].filter(Boolean)
      });
  const h = (S.hi || [])[b.hi - 1];
  if (b.hi > a.hi && h && h.me && S.wk === END) {
    const m = h.me,
      big = m.hon.filter(x => !KEYS.some(k => x === `${CUP[k].n} winners`)), // cups had their card on the night
      line = `${ord(m.pos)} in ${DIV[m.d]} with ${m.p} points.`;
    for (const x of big) {
      const k = /champions/.test(x)
        ? 'title'
        : /Promoted/.test(x)
          ? 'up'
          : /Relegated/.test(x)
            ? 'down'
            : /Winners' Cup/.test(x)
              ? 'cwc'
              : 'eu';
      q.push({
        k,
        h:
          k === 'title'
            ? 'Champions'
            : k === 'up'
              ? 'Promoted'
              : k === 'down'
                ? 'Relegated'
                : k === 'cwc'
                  ? "Cup Winners' Cup winners"
                  : 'European champions',
        s: k === 'down' ? `${m.n} go down.` : `${m.n}: ${x}.`,
        l: [line, top()].filter(Boolean)
      });
    }
    // Manager of the season (history.js mos), in your division.
    const ms = h.d?.[m.d]?.mos;
    if (ms && ms.me)
      q.push({
        k: 'mos',
        h: 'Manager of the season',
        s: `${DIV[m.d]} manager of the season: you.`,
        l: [`${m.n} finished ${ord(m.pos)}: the best season against expectations in ${DIV[m.d]}.`]
      });
  }
}
// A new job (app.js, after taking one).
export function jobCard() {
  const c = me(),
    i = standings(c.d).findIndex(x => x.id === c.id);
  (S.ui.bmq ||= []).push({
    k: 'job',
    h: 'A new job',
    s: `You are the new manager of ${c.nm}.`,
    l: [`${DIV[c.d]}${S.wk >= 4 ? `, ${ord(i + 1)} in the table` : ''}.`, `Target: ${S.tgtT}.`]
  });
}
export function vMoment(m) {
  return `<section class="hero bm bm-${m.k}">${POSTER}<div class="ht"><h1>${esc(m.h)}</h1><p>${esc(m.s)}</p></div></section><div class="pad bmb">${m.l.map(x => `<p>${esc(x)}</p>`).join('')}<div class="row"><button class="bt go" data-a="bmok">Carry on</button></div></div>`;
}
