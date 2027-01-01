// Regens: a retiring player who was once among the best comes back as a youngster somewhere in
// his league, in his position and of his nationality, with potential at his old peak (RG in
// data.js). Chosen in the summer (regenDue, from rollover's retirements), made when the clubs
// take on their youngsters (addYouth in world.js, bgYouth in bg.js: one of the club's graduates'
// places). p.pk his peak ability (kept from RG.track up), p.rg the name of the player he
// reminds the scouts of. No effect on any result beyond the players themselves.
import { NAT, PN, RG } from './data.js';
import { club } from './model.js';
import { clamp, gauss, pick, rnd } from './rng.js';
import { S } from './state.js';
import { age } from './util.js';

export const peak = p => Math.max(p.pk || 0, p.r);
// After each development step: his best ability so far, once it is high enough to matter.
export function notePeak(p) {
  if (p.r >= RG.track && p.r > (p.pk || 0)) p.pk = Math.round(p.r * 100) / 100;
}
// Where this summer's regens go: club id -> the players they replace. Made and used within one
// summer (rollover), never saved.
let due = new Map();
function whereTo(c) {
  if (c && c.lg) {
    // A background league's club, or a European club of the same nation.
    const cs = S.bg.filter(x => x.lg === c.lg && (c.lg !== 'EU' || x.n === c.n));
    return cs.length ? pick(cs) : null;
  }
  // England (free agents too): anywhere, the lower divisions likelier.
  const tot = S.cl.reduce((t, x) => t + (RG.w[x.d] ?? RG.w.at(-1)), 0);
  let u = rnd() * tot;
  for (const x of S.cl) if ((u -= RG.w[x.d] ?? RG.w.at(-1)) < 0) return x;
  return S.cl.at(-1);
}
// gone: the players retiring this summer (still with their club); bar: the ability they must
// have reached. Returns those who will have a regen, best first, for the summer's news.
export function regenDue(gone, bar) {
  due = new Map();
  const out = [];
  for (const p of gone) {
    if (peak(p) < bar) continue;
    const c = p.c >= 0 ? club(p.c) : null,
      to = whereTo(c);
    if (!to) continue;
    const src = {
      f: p.f,
      l: p.l,
      n: p.n,
      p: p.p,
      s: p.s,
      pk: peak(p),
      c: c ? c.nm : 'free agent',
      ag: age(p)
    };
    if (!due.has(to.id)) due.set(to.id, []);
    due.get(to.id).push(src);
    out.push(src);
  }
  return out.sort((a, b) => b.pk - a.pk);
}
// The regens due at a club this summer (each taken once).
export function takeRegens(cid) {
  const r = due.get(cid) || [];
  due.delete(cid);
  return r;
}
// Makes the new youngster p the regen of src: his potential at src's peak, give or take.
export function regenOf(p, src) {
  if (src.s && p.p !== 'G' && p.p !== 'F') p.s = src.s;
  p.pa = clamp(src.pk + gauss() * RG.sd, p.r, 20);
  p.rg = `${src.f} ${src.l}`;
}
// The summer's news: the best-known players who retired, and that their likes will turn up.
export function retireNote(rg) {
  const top = rg.slice(0, RG.list),
    more = rg.length - top.length;
  return `Retired: ${top
    .map(s => `${s.f} ${s.l} (${PN[s.p].toLowerCase()}, ${NAT[s.n][0]}${s.c ? `, ${s.c}` : ''}, ${s.ag})`)
    .join(
      '; '
    )}${more > 0 ? `; and ${more} more` : ''}. Somewhere in their leagues a youngster in the same position and from the same country will remind the scouts of each of them.`;
}
