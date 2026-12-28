// Injuries: who gets hurt in a match, for how long, recovery and the physio's messages.
// p.iw = weeks still to miss (missing or 0 = fit), p.in = what the injury is.
import { A } from './data.js';
import { msg, nm, wkNews, phR, phS, phX, sQ, squad } from './model.js';
import { clamp, pick, ri, rnd } from './rng.js';
import { S } from './state.js';
import { fmtD, wkDate } from './util.js';

// Chance a starter is injured in one match. Injury proneness (higher is worse) matters most;
// low stamina adds a little.
export const INJ = { base: 0.045, prone: 0.12, sta: 0.03 };
export const risk = p =>
  INJ.base *
  Math.max(0.3, 1 + (p.a[A.inj] - 7) * INJ.prone) *
  clamp(1 + (10 - p.a[A.sta]) * INJ.sta, 0.7, 1.3) *
  phR(sQ(p.c, 'ph'));

const KINDS = [
  [2, ['a knock', 'a bruised thigh', 'a twisted ankle', 'a tight hamstring']],
  [5, ['a hamstring strain', 'a groin strain', 'a calf strain', 'ankle ligament damage']],
  [10, ['a torn hamstring', 'damaged knee ligaments', 'a broken toe', 'a dislocated shoulder']],
  [99, ['a broken leg', 'a cruciate ligament injury', 'a broken ankle']]
];
// Most injuries are short; a few keep a player out for months.
export function length() {
  const u = rnd();
  return u < 0.55 ? ri(1, 2) : u < 0.85 ? ri(3, 5) : u < 0.97 ? ri(6, 10) : ri(12, 26);
}
export const out = p => !!p.iw;
// Injure a player for a number of weeks. iw is one more than the weeks he misses because the
// weekly heal() at the end of this week takes one off.
export function injure(p, w) {
  p.iw = w + 1;
  p.in = pick(KINDS.find(k => w <= k[0])[1]);
  return w;
}
// Between weeks, iw is the number of matches still to miss, so he is back for the one after those.
const backAfter = w => fmtD(wkDate(S.yr, S.wk + w + 1));
export const backOn = p => backAfter(p.iw);
const weeks = w => `${w} week${w === 1 ? '' : 's'}`;
// End of each week: one week less for everyone injured. Tells you when your players are fit.
// A good physio sometimes takes an extra week off; a poor one sometimes loses a week.
export function heal() {
  const back = [];
  for (const p of S.pl)
    if (p.iw) {
      const q = sQ(p.c, 'ph');
      if (q < 10 && rnd() < phS(q)) continue;
      p.iw--;
      if (q > 10 && p.iw > 1 && rnd() < phX(q)) p.iw--;
      if (!p.iw) {
        delete p.iw;
        delete p.in;
        if (p.c === S.hc) back.push(p);
      }
    }
  if (back.length)
    wkNews(
      'Fit again',
      `${back.map(nm).join(', ')} ${back.length === 1 ? 'is' : 'are'} fit again and available for selection.`,
      'Physio report: fit again',
      'm'
    );
}
// The summer break: its length in weeks comes off every injury.
export function summer(w) {
  for (const p of S.pl)
    if (p.iw) {
      p.iw = Math.max(0, p.iw - w);
      if (!p.iw) {
        delete p.iw;
        delete p.in;
      }
    }
}
// After a match: one message for your players hurt in it.
export function physio(list, opp) {
  if (!list.length) return;
  msg(
    'Physio report',
    (S.st && S.st.ph ? `From ${S.st.ph.f} ${S.st.ph.l}, your physio:\n\n` : '') +
      list
        .map(
          ([p, w]) =>
            `${nm(p)} was injured against ${opp} with ${p.in}. He will be out for about ${weeks(w)}, back around ${backAfter(w)}.`
        )
        .join('\n') +
      `\n\nFit players in the squad: ${squad(S.hc).filter(x => !out(x)).length}.`,
    list.length === 1 ? { k: 'pl', pid: list[0][0].id } : undefined,
    'm'
  );
}
