// Long-run drift: plays several worlds for ten seasons with a passive manager (as the balance test
// does) and checks that the English game keeps its shape: each division's average starter, the
// age mix, squad sizes and Premier wage bills, each at the end of a season. Slow (about seven minutes), so not part of npm test.
//   npm run drift            four worlds, ten seasons
//   node tools/drift.mjs 1 6  one world (seed 1), six seasons, printing every season
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Targets, against each world's own first season.
export const DRIFT = { lvl: 0.03, old: 0.2, young: 0.3, sq: [20, 26], wage: 0.4 };

async function one(seed, n) {
  const { END } = await import('../js/core/data.js');
  const { genWorld } = await import('../js/core/world.js');
  const { startCareer, advance } = await import('../js/core/season.js');
  const { complete } = await import('../js/core/market.js');
  const { age } = await import('../js/core/util.js');
  genWorld(seed);
  const st = await import('../js/core/state.js');
  const cid = st.S.cl.filter(c => c.d === 1).sort((a, b) => a.rep - b.rep)[0].id;
  startCareer(cid, 'Test');
  const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const rows = [];
  for (let s = 0; s < n; s++) {
    const W = st.S;
    for (let w = 0; w < END; w++) {
      for (const m of W.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
      W.conf = 100;
      while (W.pl.filter(p => p.c === cid).length < 15)
        complete(W.pl.filter(p => p.c < 0).sort((a, b) => b.r - a.r)[0], cid, 0, 1500, 1);
      advance();
    }
    // Measured at the end of the season, before the summer's releases and graduates.
    const S2 = st.S,
      E = S2.pl.filter(p => p.c >= 0 && S2.cl.some(c => c.id === p.c)),
      lvl = [0, 1, 2].map(d =>
        avg(
          S2.cl
            .filter(c => c.d === d)
            .map(c =>
              avg(
                E.filter(p => p.c === c.id)
                  .map(p => p.r)
                  .sort((a, b) => b - a)
                  .slice(0, 11)
              )
            )
        )
      ),
      ages = E.map(p => age(p)),
      bg = Object.fromEntries(
        ['SCO', 'SWE', 'NOR', 'EU'].map(lg => [
          lg,
          avg(
            (S2.bg || [])
              .filter(c => c.lg === lg)
              .map(c =>
                avg(
                  S2.pl
                    .filter(p => p.c === c.id)
                    .map(p => p.r)
                    .sort((a, b) => b - a)
                    .slice(0, 11)
                )
              )
          )
        ])
      );
    // Ability against reputation: each division's top elevens, and English players rated a point
    // or more under their ability (hidden gems, and bargains for clubs that see the truth).
    const top = d =>
        S2.cl
          .filter(c => c.d === d)
          .flatMap(c =>
            E.filter(p => p.c === c.id)
              .sort((a, b) => b.r - a.r)
              .slice(0, 11)
          ),
      gap = [0, 1, 2].map(d => avg(top(d).map(p => p.r - (p.pr ?? p.r)))),
      gems = E.filter(p => p.r - (p.pr ?? p.r) >= 1).length;
    rows.push({
      s: s + 1,
      lvl,
      gap,
      gems,
      bg,
      old: ages.filter(a => a >= 29).length / ages.length,
      young: ages.filter(a => a <= 20).length / ages.length,
      sq: E.length / S2.cl.length,
      wage: avg(S2.cl.filter(c => c.d === 0).map(c => E.filter(p => p.c === c.id).reduce((t, p) => t + p.w, 0))),
      free: S2.pl.filter(p => p.c < 0).length,
      fr: avg(
        S2.pl
          .filter(p => p.c < 0)
          .map(p => p.r)
          .sort((a, b) => b - a)
          .slice(0, 40)
      )
    });
    for (const m of W.msg) if (m.act && m.act.k === 'bid' && !m.act.done) m.act.done = 'x';
    advance(); // the summer
  }
  return rows;
}
const fmt = r =>
  `s${String(r.s).padStart(2)} lvl ${r.lvl.map(x => x.toFixed(2)).join(' / ')}  29+ ${(r.old * 100).toFixed(0)}%  20- ${(r.young * 100).toFixed(0)}%  squad ${r.sq.toFixed(1)}  P wages £${Math.round(r.wage / 1000)}k  gap ${r.gap.map(x => x.toFixed(2)).join('/')} gems ${r.gems}  free ${r.free} (top 40 ${r.fr.toFixed(1)})  abroad ${Object.entries(r.bg).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(' ')}`;
function judge(rows) {
  const f = rows[0],
    bad = [];
  for (const r of rows.filter(x => x.s === 6 || x.s === 10 || x.s === rows.length)) {
    r.lvl.forEach((x, d) => {
      if (Math.abs(x / f.lvl[d] - 1) > DRIFT.lvl) bad.push(`s${r.s} division ${d} starters ${x.toFixed(2)} vs ${f.lvl[d].toFixed(2)}`);
    });
    if (r.old < DRIFT.old) bad.push(`s${r.s} 29+ ${(r.old * 100).toFixed(0)}%`);
    if (r.young > DRIFT.young) bad.push(`s${r.s} 20- ${(r.young * 100).toFixed(0)}%`);
    if (r.sq < DRIFT.sq[0] || r.sq > DRIFT.sq[1]) bad.push(`s${r.s} squad ${r.sq.toFixed(1)}`);
    if (Math.abs(r.wage / f.wage - 1) > DRIFT.wage) bad.push(`s${r.s} wages ${Math.round(r.wage / 1000)}k vs ${Math.round(f.wage / 1000)}k`);
  }
  return bad;
}

const me = fileURLToPath(import.meta.url);
if (process.argv[2] === '--one') {
  const rows = await one(+process.argv[3], +process.argv[4]);
  process.stdout.write(JSON.stringify(rows));
} else if (process.argv[1] === me) {
  const single = process.argv[2] != null,
    seeds = single ? [+process.argv[2]] : [1, 2, 3, 4],
    n = +(process.argv[3] || 10);
  const res = await Promise.all(
    seeds.map(
      seed =>
        new Promise((ok, no) => {
          let out = '';
          const c = spawn(process.execPath, [me, '--one', seed, n], { stdio: ['ignore', 'pipe', 'inherit'] });
          c.stdout.on('data', d => (out += d));
          c.on('close', code => (code ? no(new Error(`seed ${seed} failed`)) : ok(JSON.parse(out))));
        })
    )
  );
  let fail = 0;
  res.forEach((rows, i) => {
    console.log(`World ${seeds[i]}`);
    for (const r of single ? rows : rows.filter(x => [1, 3, 6, 10, n].includes(x.s))) console.log('  ' + fmt(r));
    const bad = judge(rows);
    if (bad.length) {
      fail++;
      console.log('  off target: ' + bad.join('; '));
    } else console.log('  on target');
  });
  process.exitCode = fail ? 1 : 0;
}
