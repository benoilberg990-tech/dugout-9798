// A scripted two-season career used to check that the engine behaves exactly as expected.
// It is shared by the golden test and by tools/legacy-hash.mjs, so keep it free of imports.
export const SEED = 20261218;

// steps: 84 for the legacy engine (41 weeks a season); the current engine uses 90 (44 weeks).
export function scenario(api, seed = SEED, steps = 84) {
  api.genWorld(seed);
  const S = () => api.S;
  const cid = S().cl.filter(c => c.d === 1).sort((a, b) => a.rep - b.rep || a.id - b.id)[0].id;
  api.startCareer(cid);
  const squad = () => S().pl.filter(p => p.c === cid);
  const bestFree = () => S().pl.filter(p => p.c < 0).sort((a, b) => b.r - a.r || a.id - b.id)[0];
  api.complete(bestFree(), cid, 0, 2500, 2);
  squad().sort((a, b) => a.r - b.r || a.id - b.id).slice(0, 2).forEach(p => { p.ls = true; });
  const resolveBids = () => {
    for (const m of S().msg) {
      if (m.act && m.act.k === 'bid' && !m.act.done) {
        const p = S().pl.find(x => x.id === m.act.pid);
        m.act.done = (!p || p.c !== cid) ? 'He is no longer your player.' : 'You rejected the bid.';
      }
    }
  };
  for (let i = 0; i < steps; i++) {
    resolveBids();
    S().conf = 100;
    if (squad().length < 15) api.complete(bestFree(), cid, 0, 1500, 1);
    api.advance();
  }
  resolveBids();
  return S();
}

// Everything except screen state, as a stable string to hash.
export function canonical(S) {
  const { ui, ...rest } = S;
  return JSON.stringify(rest);
}

export function summary(S) {
  const table = d => S.cl.filter(c => c.d === d)
    .sort((a, b) => b.t[6] - a.t[6] || (b.t[4] - b.t[5]) - (a.t[4] - a.t[5]) || b.t[4] - a.t[4] || a.nm.localeCompare(b.nm))
    .map(c => `${c.nm} ${c.t[6]}`);
  return {
    season: S.yr, week: S.wk, players: S.pl.length, messages: S.msg.length,
    myClub: S.cl[S.hc].nm, myBalance: S.cl[S.hc].bal,
    lastSeason: S.lf, premierTop3: table(0).slice(0, 3), divisionOneTop3: table(1).slice(0, 3)
  };
}
