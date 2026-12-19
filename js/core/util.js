import { DAY } from './data.js';
import { S } from './state.js';

export function money(x) {
  const s = x < 0 ? '-' : '';
  x = Math.abs(x);
  if (x >= 1e6) return s + '£' + (x / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'm';
  if (x >= 1e5) return s + '£' + Math.round(x / 1e3) + 'k';
  return s + '£' + Math.round(x).toLocaleString('en-GB');
}
// 'a', 'a and b', 'a, b and c'.
export const andList = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
export function ord(n) {
  const s = ['th', 'st', 'nd', 'rd'],
    v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
export const roundFee = x => {
  const u = x < 1e5 ? 5e3 : x < 1e6 ? 25e3 : 1e5;
  return Math.round(x / u) * u;
};
export function seasonStart(y) {
  let d = Date.UTC(y, 6, 12);
  while (new Date(d).getUTCDay() !== 6) d += DAY;
  return d;
}
export const wkDate = (y, w) => seasonStart(y) + w * 7 * DAY;
export const now = () => wkDate(S.yr, S.wk);
export function fmtD(t) {
  const d = new Date(t);
  return (
    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()] +
    ' ' +
    d.getUTCDate() +
    '.' +
    (d.getUTCMonth() + 1) +
    '.' +
    String(d.getUTCFullYear()).slice(2)
  );
}
export function age(p, t = now()) {
  const d = new Date(t);
  let a = d.getUTCFullYear() - p.by;
  const m = d.getUTCMonth() + 1;
  if (m < p.bm || (m === p.bm && d.getUTCDate() < p.bd)) a--;
  return a;
}
