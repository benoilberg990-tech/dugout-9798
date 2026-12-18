// Runs the original single-file game (legacy/dugout-v0.4.1.html) through the shared scenario
// in a sandbox with a fake page, and prints the state hash. Used once to prove the module split
// changed nothing; kept so the check can be repeated.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { scenario, canonical, summary } from '../tests/scenario.mjs';

const html = readFileSync(new URL('../legacy/dugout-v0.4.1.html', import.meta.url), 'utf8');
const start = html.indexOf('<script>\n{\nconst $=');
const code = html.slice(start + '<script>\n'.length, html.indexOf('</script>', start));

const el = () => new Proxy({}, {
  get: (t, k) => (k in t ? t[k] : ['focus', 'addEventListener'].includes(k) ? () => {} : k === 'closest' ? () => null : ''),
  set: (t, k, v) => { t[k] = v; return true; }
});
const ctx = {
  document: { querySelector: () => el(), querySelectorAll: () => [], addEventListener: () => {} },
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  scrollTo: () => {}
};
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(code, ctx);
const d = ctx.window.dugout;
const api = {
  get S() { return d.S; },
  genWorld: s => d.genWorld(s),
  startCareer: cid => d.startCareer(cid),
  advance: () => d.advance(),
  complete: (...a) => d.complete(...a)
};
const S = scenario(api);
console.log(JSON.stringify({ hash: createHash('sha256').update(canonical(S)).digest('hex'), summary: summary(S) }, null, 2));
