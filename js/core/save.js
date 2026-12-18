import { byId, me } from './model.js';
import { S } from './state.js';

export const KEY = 'dugout9798.save.v2',
  OLDKEY = 'dugout9798.save.v1';
export function save() {
  if (!S || S.hc < 0) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {}
}
export function oldSave() {
  try {
    return !!localStorage.getItem(OLDKEY);
  } catch (e) {
    return false;
  }
}
export function migrate() {
  if (S.hv || S.hc < 0) return;
  S.hv = 1;
  const pm = t => {
    const m = t.match(/£([\d.,]+)(m|k)?/);
    if (!m) return 0;
    const v = +m[1].replace(/,/g, '');
    return m[2] === 'm' ? v * 1e6 : m[2] === 'k' ? v * 1e3 : v;
  };
  for (const m of S.msg.slice().reverse()) {
    if (!(m.act && m.act.k === 'pl' && / signs$/.test(m.t))) continue;
    const p = byId(m.act.pid);
    if (!p || p.c !== S.hc || (p.h && p.h.length)) continue;
    const fr = m.b.match(/joined from (.+?) for (£[\d.,]+[mk]?)/);
    p.h = [fr ? { d: m.d, f: fr[1], to: me().nm, fee: pm(fr[2]) } : { d: m.d, f: '', to: me().nm, fee: 0 }];
  }
}
export function loadSave() {
  let s = null;
  try {
    const t = localStorage.getItem(KEY);
    if (t) s = JSON.parse(t);
  } catch (e) {}
  return s && s.v === 2 && Array.isArray(s.pl) ? s : null;
}
export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch (e) {}
}
