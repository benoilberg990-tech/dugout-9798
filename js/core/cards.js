// Cards and suspensions. Fields on a player (all missing = none):
// p.yc bookings this season, p.rc red cards this season, p.sb matches still banned.
// A ban counts down one for every match his club plays, league or cup.
import { A } from './data.js';
import { msg, nm, squad } from './model.js';
import { clamp, ri, rnd } from './rng.js';
import { S } from './state.js';

// Each player on the pitch has two moments in a match when he may be booked (y) or sent off
// straight away (r). Aggression scales both: about 0.4x at 1, 1x at 10, 1.6x at 20.
// A player already booked is more careful: half the chance of a second booking.
// Aim: about 3 bookings a match and a red card about one match in eight.
export const CARD = { y: 0.07, r: 0.0016, careful: 0.5, tries: 2, red: 3, second: 1, tot: [5, 10, 15] };
const temper = p => clamp(0.4 + ((p.a[A.agg] - 1) * 1.2) / 19, 0.4, 1.6);
// Card moments for the eleven of side k: [minute, side, slot, 'c'], added to the match events.
export function cardEvents(o, k) {
  const ev = [];
  o.X.xi.forEach((s, i) => {
    if (s.p) for (let n = 0; n < CARD.tries; n++) ev.push([ri(1, 90), k, i, 'c']);
  });
  return ev;
}
// A card moment: the player in the slot now may be booked or sent off. Returns
// 'y' (booked), 'r2' (second booking, sent off), 'r' (straight red) or null.
export function cardFor(o, i, m) {
  const p = o.now[i].p;
  if (!p) return null;
  const t = temper(p),
    bk = o.bk.has(p.id),
    u = rnd();
  let k = null;
  if (u < CARD.r * t) k = 'r';
  else if (u < (CARD.r + CARD.y * (bk ? CARD.careful : 1)) * t) k = bk ? 'r2' : 'y';
  if (!k) return null;
  if (k === 'y') o.bk.add(p.id);
  else o.now[i] = { ...o.now[i], p: null, eff: 0 };
  o.cd.push([p, m, k]);
  return k;
}
const mt = n => `${n} match${n === 1 ? '' : 'es'}`;
export const banned = p => !!p.sb;
// Report lines: your bookings and sendings off, and theirs sent off. cd: [[name, minute, side,
// kind]], side: yours (0 home, 1 away).
export function cardLines(cd, side, opp) {
  const mine = (cd || []).filter(x => x[2] === side),
    yel = mine.filter(x => x[3] === 'y').map(x => `${x[0]} ${x[1]}'`),
    red = mine
      .filter(x => x[3] !== 'y')
      .map(x => `${x[0]} ${x[1]}'${x[3] === 'r2' ? ' (two bookings)' : ''}`),
    theirs = (cd || []).filter(x => x[2] !== side && x[3] !== 'y').map(x => `${x[0]} ${x[1]}'`);
  return `${yel.length ? '\nBooked: ' + yel.join(', ') : ''}${red.length ? '\nSent off: ' + red.join(', ') : ''}${theirs.length ? `\n${opp} had ${theirs.join(', ')} sent off` : ''}`;
}
// The player screen's line: ban, bookings and red cards this season.
export function cardText(p) {
  const s = [];
  if (p.sb) s.push(`Suspended for ${mt(p.sb)}`);
  s.push(
    `${p.yc || 0} booking${p.yc === 1 ? '' : 's'}${p.rc ? `, ${p.rc} red card${p.rc === 1 ? '' : 's'}` : ''} this season`
  );
  return s.join('. ');
}
// After a match: bans count down for both clubs, then this match's cards are added up.
// sd: the two sides ({ cd: [[player, minute, kind]] }), ids: [home club, away club].
export function discipline(sd, ids, opp) {
  for (const cid of ids)
    for (const p of squad(cid))
      if (p.sb) {
        p.sb--;
        if (!p.sb) delete p.sb;
      }
  const news = [];
  sd.forEach((o, k) => {
    for (const [p, , kind] of o.cd) {
      let ban = 0,
        why = '';
      if (kind === 'y') {
        p.yc = (p.yc || 0) + 1;
        const j = CARD.tot.indexOf(p.yc);
        if (j >= 0) {
          ban = j + 1;
          why = `has been booked ${p.yc} times this season`;
        }
      } else {
        p.rc = (p.rc || 0) + 1;
        ban = kind === 'r' ? CARD.red : CARD.second;
        why = `was sent off against ${opp[k]}${kind === 'r2' ? ' (two bookings)' : ''}`;
      }
      if (!ban) continue;
      p.sb = (p.sb || 0) + ban;
      if (p.c === S.hc) news.push(`${nm(p)} ${why} and is banned for ${mt(ban)}.`);
    }
  });
  if (news.length)
    msg(
      'Suspension',
      `${news.join('\n')}\n\nA ban is served in your next matches, league or cup. Change the team on the Squad screen.`,
      null,
      'm'
    );
}
// Summer: bookings and red cards start again; bans carry over into the new season.
export function cardSummer() {
  for (const p of S.pl) {
    delete p.yc;
    delete p.rc;
  }
}
