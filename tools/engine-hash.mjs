// Runs the current engine through the shared scenario and prints the state hash.
// `npm run golden` writes it to tests/golden.json when a change is meant to alter behaviour.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { SEED, scenario, canonical, summary } from '../tests/scenario.mjs';
import { api } from '../tests/engine-api.mjs';

// Two seasons: 44 weeks and the summer each (the play-offs take weeks 42-44).
const S = scenario(api, SEED, 90);
const out = { hash: createHash('sha256').update(canonical(S)).digest('hex'), summary: summary(S) };
if (process.argv.includes('--write')) {
  writeFileSync(new URL('../tests/golden.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
  console.log('Wrote tests/golden.json');
}
console.log(JSON.stringify(out, null, 2));
