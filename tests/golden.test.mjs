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
  // Browsers keep about 5 million characters a site (Chromium measured 5.2m). Two seasons
  // came to 1.26m with Sweden and Norway, 1.67m with the Cup Winners' Cup; growth slows after
  // season four (old players retire).
  const size = JSON.stringify(S).length;
  assert.ok(size < 2e6, `the save is ${(size / 1e6).toFixed(2)}m characters: keep it well inside browser storage`);
  const hash = createHash('sha256').update(canonical(S)).digest('hex');
  if (hash !== golden.hash) {
    assert.deepEqual(summary(S), golden.summary, 'Behaviour changed (summary differs). If intended, run `npm run golden`.');
    assert.fail('Behaviour changed in detail (summary matches, hash differs). If intended, run `npm run golden`.');
  }
});
