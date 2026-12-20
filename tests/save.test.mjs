// Saves: what loads, what doesn't, and the upgrade for careers from before player history.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S, setS } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { advance, setMgr, startCareer } from '../js/core/season.js';
import { SV, save, loadSave, migrate, readSave, saveInfo, saveName } from '../js/core/save.js';
import { fmtD, wkDate } from '../js/core/util.js';
import { msg, squad } from '../js/core/model.js';
import { lineup, pickForMe, swap } from '../js/core/team.js';

const fakeStorage = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };

test('loads nothing when there is no storage', () => {
  const had = 'localStorage' in globalThis;
  if (!had) assert.equal(loadSave(), null);
});

test('saves and loads a version 2 career, and ignores version 1', () => {
  globalThis.localStorage = fakeStorage();
  genWorld(3); startCareer(S.cl.find(c => c.d === 1).id, 'Ben');
  save();
  const s = loadSave();
  assert.equal(s.mgr, 'Ben');
  assert.equal(s.pl.length, S.pl.length);
  localStorage.setItem('dugout9798.save.v2', JSON.stringify({ v: 1, pl: [] }));
  assert.equal(loadSave(), null);
  delete globalThis.localStorage;
});

test('old careers get transfer history from their inbox', () => {
  genWorld(4); const cid = S.cl.find(c => c.d === 1).id; startCareer(cid, 'Ben');
  const p = squad(cid)[0];
  delete p.h; delete S.hv;
  msg(`${p.f} ${p.l} signs`, `${p.f} ${p.l} has joined from Oxbury Town for £250k on £2,000 a week until 30 June 1999.`, { k: 'pl', pid: p.id });
  migrate();
  assert.deepEqual(p.h.map(e => [e.f, e.fee]), [['Oxbury Town', 250000]]);
  assert.equal(S.hv, 1);
});

test('a career saved before team selection loads and plays with the coach picking', () => {
  globalThis.localStorage = fakeStorage();
  genWorld(5); startCareer(S.cl.find(c => c.d === 1).id, 'Ben');
  delete S.sel;
  save();
  setS(loadSave());
  assert.equal(S.sel, undefined);
  for (let i = 0; i < 5; i++) {
    for (const m of S.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'You rejected the bid.';
    assert.equal(advance().ok, true);
  }
  assert.equal(lineup(S.hc).xi.filter(s => s.p).length, 11);
  delete globalThis.localStorage;
});

test('your picked team survives saving and loading', () => {
  globalThis.localStorage = fakeStorage();
  genWorld(6); const cid = S.cl.find(c => c.d === 1).id; startCareer(cid, 'Ben');
  pickForMe();
  const res = squad(cid).find(p => !S.sel.xi.includes(p.id) && !S.sel.b.includes(p.id));
  swap({ k: 'x', i: 3 }, { k: 'p', id: res.id });
  const want = lineup(cid).xi.map(s => s.p.id), bench = S.sel.b.slice();
  save();
  setS(loadSave());
  assert.deepEqual(lineup(cid).xi.map(s => s.p.id), want);
  assert.deepEqual(S.sel.b, bench);
  assert.equal(S.sel.xi[3], res.id);
  delete globalThis.localStorage;
});

test('your mentality and a new formation survive saving and loading', () => {
  globalThis.localStorage = fakeStorage();
  genWorld(8); const cid = S.cl.find(c => c.d === 1).id; startCareer(cid, 'Ben');
  S.cl[cid].mt = 'A';
  S.cl[cid].fm = '3-5-2';
  save();
  setS(loadSave());
  assert.equal(S.cl[cid].mt, 'A');
  assert.equal(S.cl[cid].fm, '3-5-2');
  assert.equal(advance().ok, true);
  delete globalThis.localStorage;
});

test('you can change your name mid-career, but not to nothing', () => {
  genWorld(8); startCareer(S.cl.find(c => c.d === 1).id, '');
  assert.equal(S.mgr, 'The Gaffer');
  assert.equal(setMgr('  Sam Holt  '), true);
  assert.equal(S.mgr, 'Sam Holt');
  assert.equal(setMgr('   '), false);
  assert.equal(S.mgr, 'Sam Holt');
  setMgr('x'.repeat(40));
  assert.equal(S.mgr.length, 24);
});

// Never lose a career silently: a save the browser refuses is reported (app.js warns on every
// screen) and the old save stays as it was.
test('a save the browser refuses is reported, and the last good one is kept', () => {
  const st = fakeStorage();
  globalThis.localStorage = st;
  genWorld(3);
  startCareer(S.cl.find(c => c.d === 1).id, 'Ben');
  assert.equal(save(), true);
  assert.equal(SV.err, '');
  const at = SV.at,
    was = st.getItem('dugout9798.save.v2');
  advance();
  st.setItem = () => {
    const e = new Error('full');
    e.name = 'QuotaExceededError';
    throw e;
  };
  assert.equal(save(), false);
  assert.equal(SV.err, 'full');
  assert.equal(SV.at, at, 'still the date of the last save that worked');
  assert.equal(fmtD(SV.at), fmtD(wkDate(S.yr, 0)));
  assert.equal(st.getItem('dugout9798.save.v2'), was);
  st.setItem = () => {
    throw new Error('SecurityError');
  };
  save();
  assert.equal(SV.err, 'off');
  delete globalThis.localStorage;
});

test('a save file: checked on loading, named from the club and the date, and the same career back', () => {
  genWorld(31);
  startCareer(S.cl.filter(c => c.d === 2)[3].id, 'Sam');
  for (let i = 0; i < 3; i++) advance();
  const t = JSON.stringify(S),
    s = readSave(t),
    c = S.cl.find(x => x.id === S.hc);
  assert.ok(s, 'a real career reads');
  assert.equal(JSON.stringify(s), t, 'and comes back unchanged');
  assert.deepEqual(saveInfo(s), { club: c.nm, mgr: 'Sam', at: wkDate(S.yr, S.wk) });
  const d = new Date(wkDate(S.yr, S.wk)).toISOString().slice(0, 10);
  assert.equal(saveName(s), `dugout-${c.nm.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${d}.json`);
  assert.match(saveName(s), /^dugout-[a-z0-9-]+-\d{4}-\d{2}-\d{2}\.json$/);
  for (const bad of ['', 'hello', '{}', '[]', 'null', JSON.stringify({ ...JSON.parse(t), v: 1 }), JSON.stringify({ ...JSON.parse(t), hc: -1 })])
    assert.equal(readSave(bad), null, `refuses ${bad.slice(0, 20)}`);
});
