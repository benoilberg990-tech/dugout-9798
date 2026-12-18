// Saves: what loads, what doesn't, and the upgrade for careers from before player history.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../js/core/state.js';
import { genWorld } from '../js/core/world.js';
import { startCareer } from '../js/core/season.js';
import { save, loadSave, migrate } from '../js/core/save.js';
import { msg, squad } from '../js/core/model.js';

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
