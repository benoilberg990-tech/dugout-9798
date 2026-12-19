// The golden test: a fixed seed and a scripted two-season career must end in exactly the
// state recorded in tests/golden.json. Any change to the engine's behaviour, however small,
// changes the hash. If the change was intended, run `npm run golden` and commit the new file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { SEED, scenario, canonical, summary } from './scenario.mjs';
import { api } from './engine-api.mjs';

test('engine reproduces the golden two-season run', () => {
  const golden = JSON.parse(readFileSync(new URL('./golden.json', import.meta.url), 'utf8'));
  const S = scenario(api, SEED, 90); // two seasons of 44 weeks and the summer
  const hash = createHash('sha256').update(canonical(S)).digest('hex');
  if (hash !== golden.hash) {
    assert.deepEqual(summary(S), golden.summary, 'Behaviour changed (summary differs). If intended, run `npm run golden`.');
    assert.fail('Behaviour changed in detail (summary matches, hash differs). If intended, run `npm run golden`.');
  }
});
