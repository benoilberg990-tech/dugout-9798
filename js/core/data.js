export const DAY = 864e5,
  TV = [90000, 12000, 4000],
  DM = [1.5, 0.9, 0.47],
  PRICE = [16, 11, 7],
  PZ = [1e5, 1e4, 3e3], // prize money per place above the bottom
  WRATE = 52;
// The season's calendar: league rounds end in week LW (41); the play-offs take weeks 42-44 and
// the summer starts after END. Never write 41 for the end of the season.
export const LW = 41,
  END = 44;
export const AT = [
  'Adaptability',
  'Aggression',
  'Creativity',
  'Determination',
  'Dribbling',
  'Flair',
  'Handling',
  'Heading',
  'Influence',
  'Injury proneness',
  'Off the ball',
  'Pace',
  'Passing',
  'Positioning',
  'Reflexes',
  'Set pieces',
  'Shooting',
  'Stamina',
  'Strength',
  'Tackling',
  'Technique'
];
export const A = {
  adp: 0,
  agg: 1,
  cre: 2,
  det: 3,
  dri: 4,
  fla: 5,
  han: 6,
  hea: 7,
  inf: 8,
  inj: 9,
  otb: 10,
  pac: 11,
  pas: 12,
  pos: 13,
  ref: 14,
  set: 15,
  sho: 16,
  sta: 17,
  str: 18,
  tac: 19,
  tec: 20
};
export const wt = o => AT.map((n, i) => o[Object.keys(A).find(k => A[k] === i)] || 0);
export const W = {
  G: wt({ han: 0.32, ref: 0.3, pos: 0.18, det: 0.05, str: 0.05, pac: 0.04, pas: 0.03, inf: 0.03 }),
  D: wt({
    tac: 0.22,
    pos: 0.2,
    hea: 0.16,
    str: 0.11,
    pac: 0.1,
    det: 0.06,
    pas: 0.05,
    agg: 0.04,
    sta: 0.03,
    inf: 0.03
  }),
  M: wt({
    pas: 0.2,
    cre: 0.14,
    tec: 0.12,
    sta: 0.1,
    tac: 0.08,
    dri: 0.08,
    otb: 0.06,
    sho: 0.06,
    det: 0.06,
    pos: 0.04,
    fla: 0.03,
    pac: 0.03
  }),
  F: wt({
    sho: 0.24,
    otb: 0.15,
    pac: 0.14,
    dri: 0.1,
    hea: 0.1,
    tec: 0.09,
    str: 0.06,
    fla: 0.05,
    det: 0.04,
    cre: 0.03
  })
};
export const GKONLY = [A.han, A.ref],
  PERS = [A.adp, A.agg, A.det, A.fla, A.inf, A.set],
  GKLOW = [A.cre, A.dri, A.fla, A.hea, A.otb, A.sho, A.tac, A.tec],
  FIXED = [A.adp, A.agg, A.inf, A.inj, A.det],
  HOME = ['ENG', 'SCO', 'IRL', 'WAL'];
export const PN = { G: 'Goalkeeper', D: 'Defender', M: 'Midfielder', F: 'Forward' },
  SN = { L: 'Left', C: 'Centre', R: 'Right' };
export const DIV = ['Premier Division', 'Division One', 'Division Two'];
// Starting a career. classic: one of the n smallest clubs in the lowest division, with a
// transfer budget of tbRep x reputation and at least balX x that in the bank (the original start).
// club: any English club, keeping the budget and balance it was generated with. Either way the
// wage budget is wbX x the wage bill.
export const START = { classic: { n: 5, tbRep: 38000, balX: 1.5 }, wbX: 1.08 };
// Your knowledge of a player, 0-100 (knowledge.js). Baselines by where he plays; what you learn
// on top (p.k) fades after a while without news, never below the baseline.
export const KN = {
  own: 100, // your own squad: everything, exactly
  div: 40, // your division
  other: 15, // the other English divisions and free agents
  match: 10, // gained on every player of a side you play
  matchCap: 75, // as far as playing them takes you
  hold: 8, // weeks before what you learned starts to fade
  fade: 0.25, // knowledge lost a week after that
  q: 10, // below this every attribute shows '?'
  exact: 95, // from here all there is to learn is known (a poor judge still gets it a little wrong)
  wMax: 6, // half the width of a young player's potential range at knowledge 0 (potEst)
  // Ranges are as wide as your view is uncertain: cov standard deviations of its error either
  // side (the error below), so the truth falls inside about 85% of the time (86% for a normal
  // error); an attribute's loses rnd half a point, which rounding its ends gives back.
  cov: 1.44,
  rnd: 0.5,
  errMax: 4, // how far off (one standard deviation) the worst judge is at knowledge 0
  resid: 0.4, // the share of that error left at full knowledge: a poor judge stays wrong
  baseJ: 10, // the judging behind what everyone knows
  potK: 30, // knowledge needed to guess a young player's potential
  // The attributes that count most for his position (KEY) are easier to judge from afar: read
  // as if you knew him this well, once you know him at all (q).
  head: 60,
  keyN: 4 // how many attributes count as key for each position
};
// Background leagues (bg.js): leagues you can't play in but can buy from. Their clubs live in
// S.bg with ids from BG.base; their players are in S.pl like everyone else. Results come from
// the elevens' strength (g goals a side, k per point of strength, home advantage), not the full
// match engine. Clubs have no money: they never buy, renew contracts automatically and top up
// thin squads (under n) with local youngsters.
export const BG = {
  base: 1000,
  g: 1.28, // goals a side between equal teams
  k: 0.2, // how much a point of team strength changes the goals expected
  home: 1.12, // home advantage on goals expected
  n: 20, // squads below this are topped up with youngsters
  max: 26, // squads above this lose their weakest in the summer (they retire)
  lg: {
    SCO: {
      nm: 'Scotland',
      div: [
        'Scottish Premier Division',
        'Scottish Division One',
        'Scottish Division Two',
        'Scottish Division Three'
      ],
      n: 10, // clubs a division
      up: 1, // up and down between each pair of divisions
      off: [18, 37], // English league rounds with no game here (36 rounds in the 38 weeks)
      // Reputation of each division's clubs, strongest to weakest; big: the top division's
      // leading clubs, ahead of the rest.
      rep: [
        [11, 9],
        [8, 6],
        [6, 4],
        [4, 2]
      ],
      big: [16.8, 16.2],
      home: 'SCO', // the local nationality
      nat: 0.82, // share of locals; then English, Irish and a few from abroad
      under: 0.5, // reputation starts this far under ability: less known than English players
      gem: 1.5, // hidden gems are this many times as common as in England (was 3: too many)
      close: 0.4, // share of the gap between reputation and ability closed a year (was 0.2)
      kn: [15, 0, 0, 0], // your knowledge of each division's players before scouting
      travel: 250, // a scout's weekly travel cost there
      slow: 0 // extra weeks for a scout's report on one of its players
    },
    // Sweden and Norway: one division each, no promotion or relegation. Their 26 rounds come in
    // a block from the first English round (no off weeks), then a break until the summer. Their
    // clubs are about as strong as English Division One and pay and charge like it (tier; they
    // were priced as Division Two, which with a reputation that lagged made them far too cheap).
    // Reputation starts half a point under ability (under, as in Scotland), gems are half as
    // common again as in England (gem) and the gap closes at 0.4 a year (close).
    SWE: {
      nm: 'Sweden',
      div: ['Swedish League'],
      n: 14,
      up: 0,
      off: [],
      rep: [[11.5, 8.5]],
      home: 'SWE',
      nat: 0.85,
      under: 0.5,
      gem: 1.5,
      close: 0.4,
      kn: [25],
      travel: 750,
      slow: 1,
      tier: 1
    },
    NOR: {
      nm: 'Norway',
      div: ['Norwegian League'],
      n: 14,
      up: 0,
      off: [],
      rep: [[11.5, 8.5]],
      home: 'NOR',
      nat: 0.85,
      under: 0.5,
      gem: 1.5,
      close: 0.4,
      kn: [25],
      travel: 750,
      slow: 1,
      tier: 1
    }
  }
};
// Scouts (scout.js). slots: how many you may employ by division (Premier, One, Two).
// A league assignment watches perWk clubs a week; each of their players gains lgGain knowledge,
// up to lgCap + lgJ x judging (lgMax at most). A player assignment reports after 1-3 weeks
// (wk: judging from which it takes 1, 2 weeks; otherwise 3) and lifts knowledge to plCap +
// plJ x judging (plMax at most). Free agents are watched a tenth at a time (faShare).
// travel: weekly cost of an assignment by country (England free). rec: weeks between the
// monthly recommendations, of up to recN players known at recK% or more. Verdicts compare his
// perceived ability with your weakest starter in his position: up by imp or more improves your
// first team; down by no more than sq is a squad player.
export const SC = {
  slots: [3, 2, 1],
  perWk: 2,
  lgGain: 30,
  lgCap: 50,
  lgJ: 2,
  lgMax: 90,
  plCap: 60,
  plJ: 2,
  plMax: 95,
  wk: [15, 8],
  faShare: 10,
  travel: { ENG: 0 },
  rec: 4,
  recN: 5,
  // Ranking recommendations (recScore in scout.js): half a point off a year past 29, a quarter of the room
  // to grow (up to 3) added for players under 24.
  old: 0.5,
  young: 0.25,
  grow: 3,
  recK: 50,
  imp: 0.5,
  sq: 1.5
};
// Keeping the English game's shape (season.js rollover): AI clubs renew a player of age or over
// for a year at a time while he is up to the squad's middle (to max); a club under SELL.keep
// players renews anyone within short of it; the free agents are trimmed to pool each summer,
// the unsigned of free or over first, oldest first, then the weakest, and topped up to gen with
// new ones (genFree); in the season one new one a week while there are fewer than low.
export const VET = { age: 33, max: 35, short: 1.5, free: 30, pool: 110, gen: 100, low: 50 };
// Youth graduates' potential, less than genPA gives a youngster of their age (GRAD.e in England,
// GRAD.b at a background club), so each generation grows to about the standard of the squads it
// joins. Without it each cohort ended about two points better than the players it replaced, and
// the English game rose 2.5 points and more over ten seasons.
// n graduates a club a summer, one more at chance p; grow: how far under the standard a youngster
// is generated, a year under 24 (young() in world.js). A club's graduates follow its reputation
// less steeply above piv (flat a point), so a big club's academy is no further ahead of the
// division below than a small club's: its graduates who don't make it drop a division and were
// about two points better than the players there, which lifted both lower divisions every season.
export const GRAD = { e: 3, b: 2, n: 1, p: 0.5, grow: 0.6, piv: 4, flat: 0.09 };
// An AI club renews a contract at his market rate: up if he is worth more, down if he is worth
// less, but never below cut of his old wage in one go. Wages never fell before, so players of 30
// and over were paid 2.5 times their market rate by the tenth season.
// Your captain (S.cpt; team.js capId, pickCap). He leads as his Influence moved mo a point of
// morale from 10 (lead in model.js), for every club; the armband taken from him costs strip
// morale, and the man who gets it gains up. Missing S.cpt = the best leader on the pitch.
export const CPT = { mo: 0.3, strip: 2, up: 1 };
export const RENEW = { cut: 0.7 };
// Regens (regen.js): a retiring player whose best ability (p.pk, peak) reached the average
// Premier starter's comes back as a youngster at a club of his league (in England weighted to the
// lower divisions, w by division), in his position and of his nationality, with potential at
// that peak and the usual ability of a graduate there. He takes one of that club's graduates'
// places. A scout who knows him at k or more says who he reminds him of.
export const RG = {
  track: 13, // p.pk is kept from this ability up (no regen is possible below it)
  w: [1, 2, 3], // where an English regen turns up: weights by division
  k: 50, // knowledge before the scout sees the likeness
  keep: 21, // a background club's summer cut spares regens up to this age
  sd: 0.4, // spread of his potential around that peak
  list: 10 // retirements named in the summer news
};
// The football world's view of a player (p.pr, his reputation): prices, wage demands, whether he
// would join, and AI clubs' interest. It closes part of the gap to his true ability each year,
// more at bigger clubs and for regulars, so improving players at small clubs stay cheap.
export const REP = {
  close: [0.6, 0.45, 0.3], // share of the gap closed a year, by division
  free: 0.15, // free agents
  play: 0.6, // the part of that which needs league games (15 or more, pro rata)
  games: 15,
  pot: 0.56, // the yearly growth up to 24 that prices assume for a young player (about average)
  pot0: 0.5,
  gem: 1.25, // how far under-rated a hidden gem starts
  see: 0.2, // AI clubs: the chance of noticing a player whose reputation is only just good enough
  seePer: 0.4, // and how much more likely for each point above that
  seeMin: 0.1, // the least chance, however low his reputation
  noise: 0.8 // chance in how they rank the players they've noticed (ability points)
};
// For a sentence: 'the Premier Division', but plain 'Division One'.
export const theDiv = d => (d === 0 ? 'the ' : '') + DIV[d];
// a and c multiply the goals a side scores and concedes. Shape is chosen mainly for how the
// players fit; these nudge games towards more or fewer goals.
export const FM = {
  '4-4-2': { D: 4, M: 4, F: 2, a: 1, c: 1, t: 'Balanced' },
  '4-3-3': { D: 4, M: 3, F: 3, a: 1.07, c: 1.08, t: 'More goals at both ends' },
  '4-5-1': { D: 4, M: 5, F: 1, a: 0.9, c: 0.9, t: 'Tighter, lower-scoring games' },
  '3-5-2': { D: 3, M: 5, F: 2, a: 1.03, c: 1.04, t: 'Wing-backs and a packed midfield' },
  '5-3-2': { D: 5, M: 3, F: 2, a: 0.92, c: 0.9, t: 'Hard to break down, few goals' },
  '4-2-4': { D: 4, M: 2, F: 4, a: 1.1, c: 1.13, t: 'All-out attack, open at the back' }
};
export const LINE = { G: 'Goalkeeper', D: 'Defence', M: 'Midfield', F: 'Attack' };
// The slots of each formation, in pitch order (goalkeeper, then each line from left to right).
const LB = 'left back',
  CB = 'centre back',
  RB = 'right back',
  LM = 'left midfield',
  CM = 'centre midfield',
  RM = 'right midfield',
  ST = 'striker',
  LWB = 'left wing-back',
  RWB = 'right wing-back',
  SL = {
    '4-4-2': [
      [LB, CB, CB, RB],
      [LM, CM, CM, RM],
      [ST, ST]
    ],
    '4-3-3': [
      [LB, CB, CB, RB],
      ['midfield', 'midfield', 'midfield'],
      ['left forward', 'centre forward', 'right forward']
    ],
    '4-5-1': [[LB, CB, CB, RB], [LM, CM, CM, CM, RM], [ST]],
    '3-5-2': [
      [CB, CB, CB],
      [LWB, CM, CM, CM, RWB],
      [ST, ST]
    ],
    '5-3-2': [
      [LWB, CB, CB, CB, RWB],
      [CM, CM, CM],
      [ST, ST]
    ],
    '4-2-4': [
      [LB, CB, CB, RB],
      [CM, CM],
      ['left winger', 'centre forward', 'centre forward', 'right winger']
    ]
  };
// Goalkeepers have no side. In defence and midfield, left and right slots want left and
// right-sided players and the rest play in the centre. In attack only the wide slots (4-3-3's
// wide forwards, 4-2-4's wingers) have a side: any forward can play centre forward or striker.
export const FS = Object.fromEntries(
  Object.keys(FM).map(k => [
    k,
    [
      { pos: 'G', s: '', lab: 'goalkeeper' },
      ...SL[k].flatMap((labs, j) =>
        labs.map(lab => {
          const pos = 'DMF'[j];
          return {
            pos,
            s: /^left/.test(lab) ? 'L' : /^right/.test(lab) ? 'R' : pos === 'F' ? '' : 'C',
            // A wing-back slot is natural for a full-back or a wide midfielder of that side.
            wb: /wing-back/.test(lab),
            lab
          };
        })
      )
    ]
  ])
);
// Mentality: multiplies the goals a side scores (a) and concedes (c). Defending helps a side
// that is clearly weaker, attacking one that is clearly stronger (see tests/tactics.test.mjs).
export const MT = {
  D: { n: 'Defensive', a: 0.8, c: 0.75, d: 'Defensive: you score fewer and concede fewer.' },
  N: { n: 'Normal', a: 1, c: 1, d: 'Normal: no change.' },
  A: { n: 'Attacking', a: 1.2, c: 1.25, d: 'Attacking: you score more and concede more.' }
};
// Contract extras (contract.js). A season of league and cup matches comes to CT.mpw a week of
// the year; a player expects to play CT.st of them if a regular, CT.sub if not, and to score
// CT.gpg a game by position. He values bonuses at CT.bv of what he expects; all extras are worth
// at most CT.max of his demand. Release clauses rc: [multiple of his value, wage he gives up];
// who triggers one: rcV, rcU, rcM, rcR, rcP, rcS, rcB (clauses in contract.js). Measured over a
// season for a whole eleven: 1.5x took 14-43% (Division Two to the Premier), 2x 0-2%, so it takes only 1% off his demand. A sell-on of so takes so x CT.soCut off the buying club's bid.
export const CT = {
  mpw: 0.81,
  st: 0.85,
  sub: 0.3,
  gpg: { G: 0, D: 0.04, M: 0.1, F: 0.35 },
  bv: 0.85,
  max: 0.5,
  rc: [
    [1.5, 0.1],
    [2, 0.01]
  ],
  rcV: 1.2,
  rcU: 0.2,
  rcM: 4,
  rcR: 0.5,
  rcP: 0.08,
  rcS: 0.5,
  rcB: 0.5,
  so: [0.1, 0.2, 0.3],
  soCut: 0.5,
  // Conditional release clauses (p.cc {k, f}): r relegation, n no promotion (below the Premier
  // only), each at [multiple of his value, share of his demand it is worth to him]. Triggered in
  // the summer they apply (ccSummer), by the keenest club that finds the fee a bargain, with the
  // same bargain test as rc but no weekly chance.
  cc: {
    r: [
      [1, 0.06],
      [1.5, 0.03]
    ],
    n: [
      [1, 0.09],
      [1.5, 0.05]
    ]
  },
  // Promotion and trophy bonus (p.pb): a lump sum for each honour (promotion or a title counts
  // once; each cup won once), valued at bv like other bonuses. He expects the honours a season of
  // a club at its reputation rank in its division (expOf): hon rows [up to rank, Premier, below],
  // measured over 6 worlds x 5 seasons (1,800 club-seasons, 0.15 honours a club on average);
  // pbP when you are out of work.
  hon: [
    [2, 0.55, 0.55],
    [4, 0.35, 0.38],
    [6, 0.25, 0.38],
    [10, 0.12, 0.08],
    [15, 0.05, 0.02],
    [20, 0.02, 0.01]
  ],
  pbP: 0.15,
  // A new signing whose reputation is ins above your division's average starter (starMid; a
  // star is STAR.span / 2.5 = 1.6) won't join without a release clause, unless he comes from a
  // lower division.
  ins: 1.6
};
// Training focus for your squad (S.tf, missing = B; season.js develop). A focus makes its
// attributes grow by up (and fall more slowly) and the rest by just enough less that the growth
// of all a player's attributes adds up as before. Fitness also slows the age decline of pace and
// stamina (dec) and speeds recovery between matches (rec); Youth speeds players of 21 or under
// (young) and slows the gains of those 24 to 28 (prime). AI clubs train Balanced.
export const TRN = {
  up: 1.4,
  B: { n: 'Balanced', d: 'Every attribute in proportion.' },
  F: {
    n: 'Fitness',
    at: [A.pac, A.sta, A.str],
    dec: 0.85,
    rec: 1.1,
    d: 'Pace, stamina and strength; older legs last longer and players recover a little faster between matches.'
  },
  A: {
    n: 'Attacking',
    at: [A.sho, A.otb, A.dri, A.fla, A.cre],
    d: 'Shooting, off the ball, dribbling, flair and creativity.'
  },
  D: { n: 'Defending', at: [A.tac, A.pos, A.hea], d: 'Tackling, positioning and heading.' },
  Y: {
    n: 'Youth',
    young: 1.04,
    prime: 0.7,
    old: 1.05,
    d: 'Players of 21 or under develop faster; the rest improve less, or decline a little faster.'
  }
};
// Team instructions (c.ins {p, t, w}, each L/N/H; missing = N): pressing, tempo and width.
// a multiplies the side's own scoring, c the other side's, t how fast its players tire.
// Width also turns on the side's wide players against its central ones (wideQ in match.js).
export const INS = {
  p: { n: 'Pressing', L: { a: 1, c: 1.04, t: 0.88 }, H: { a: 1, c: 0.95, t: 1.25 } },
  t: { n: 'Tempo', L: { a: 0.94, c: 0.94, t: 0.95 }, H: { a: 1.06, c: 1.06, t: 1.06 } },
  w: { n: 'Width', L: { a: 0.98, c: 0.98, t: 1 }, H: { a: 1.02, c: 1.02, t: 1 }, k: 0.02 }
};
export const INSL = { L: 'Low', N: 'Normal', H: 'High' };
// AI managers' styles (tactics.js styOf, fixed per manager from hsh, so a style follows him from
// club to club). m shifts the strength gap his mentality is chosen on (attacking managers attack
// sooner, cautious ones defend sooner); p, t, w shift his thresholds for high pressing, tempo and
// width; fm his favourite shape, used when its eleven is within STYF of his best. The styles
// lean both ways, so on average they cancel out and total goals stay where they were.
export const STY = {
  B: { n: 'Balanced', d: 'picks his tactics for the match', m: 0, p: 0, t: 0, w: 0, fm: null },
  A: { n: 'Attacking', d: 'likes to attack', m: 1.1, p: 0, t: 0.6, w: 0, fm: '4-3-3' },
  C: { n: 'Cautious', d: 'sets up not to lose', m: -0.5, p: 0, t: -0.3, w: 0, fm: '4-5-1' },
  P: { n: 'Pressing', d: 'presses high', m: 0, p: 1.5, t: 0, w: 0, fm: '3-5-2' },
  L: { n: 'Long ball', d: 'goes long and wide', m: 0, p: -1, t: 0, w: 1, fm: '4-4-2' }
};
export const STYF = 0.3;
// AI managers' transfer styles (market.js aiBuy, tactics.js tsOf; fixed per manager from hsh, as
// his tactics are). Each adds to how a club ranks the players it has noticed and can afford, so
// it changes who is signed, not how often or within what budget: y a point for each year he is
// under yo (negative above it; to the oldest it will sign); v for each tenth of his value the
// fee is below it (bargains); b a point of reputation above what the club needs (big names); s for an
// age from sa to sb and -s under sa - 3 (steady).
export const TS = {
  Y: { n: 'Youth', d: 'buys young players', y: 0.8, yo: 24, to: 27 },
  V: { n: 'Bargains', d: 'hunts for bargains', v: 0.8, to: 32 },
  N: { n: 'Big names', d: 'goes for big names', b: 1.5, to: 32 },
  S: { n: 'Steady', d: 'buys experienced players', s: 2.5, sa: 26, sb: 30, to: 32 }
};
// Pre-season friendlies (friendly.js): yours only, on the Saturdays of weeks `wks`. A smaller club
// at home (you keep a gate at `crowd` of a league crowd), a bigger club away (they pay you `fee`
// by your division) or a tour against a background league's club (you pay `tour`, no gate).
// Nothing counts: no tables, stats, form, bans or bonuses. Each one a new signing plays takes
// 1/`settle` off his first-season settling (settle in model.js); `mo` morale for everyone who plays.
export const FR = {
  wks: [1, 2, 3],
  crowd: 0.33,
  fee: [60000, 25000, 10000],
  tour: [40000, 20000, 8000],
  settle: 3,
  mo: 0.35,
  ai: 0.7 // the chance an AI club plays a friendly on a given pre-season Saturday
};
// Home advantage expressed as team rating: where 1.42e^(0.19g) = 1.08e^(-0.19g).
export const HOMEADV = Math.log(1.42 / 1.08) / 0.38;
// Playing a player on the wrong side: a centre player out wide, a wide player in the centre,
// or a wide player on the other flank. Subtracted from his rating in that slot.
export const SIDEP = { CW: 0.6, WC: 0.3, LR: 1 };
// Forwards' sides (fwdSide in model.js): a quarter left, half centre, a quarter right.
export const FWD = { L: 0.25, R: 0.25 };
// Second positions (p.x, model.js secondPos): where else a player is comfortable. Goalkeepers have
// none; of the rest, `none` have none, `one` one, the others two, fixed per player. They come from
// his position's neighbours (`nb`, weights); one on another line only if his attributes rate him
// within `near` of his ability there. In one he loses `x` (team.js effAt). The squad screen marks a
// slot amber up to `amber` of cost and red beyond; second positions are not marked.
export const POS = {
  none: 0.15,
  one: 0.6,
  near: 1,
  x: 0.2,
  amber: 0.6,
  nb: {
    DR: { DC: 4, MR: 4, DL: 2 },
    DL: { DC: 4, ML: 4, DR: 2 },
    DC: { DR: 3, DL: 3, MC: 4 },
    MR: { ML: 3, DR: 3, MC: 2, F: 2 },
    ML: { MR: 3, DL: 3, MC: 2, F: 2 },
    MC: { MR: 2, ML: 2, DC: 3, F: 3 },
    F: { MC: 4, MR: 3, ML: 3 }
  }
};
export const BENCH = 5;
// Background clubs' names by league (all invented).
export const BGN = {
  SCO: [
    'Kelburn Thistle',
    'Strathallan City',
    'Ardmore Athletic',
    'Lochend Rovers',
    'Balgarvie United',
    'Inverkerran',
    'Craigmillan',
    'Dunbrae Athletic',
    'Carrick Vale',
    'Kinlochie Rovers',
    'Glenshiel Albion',
    'Auchterlea',
    'Portskail',
    'Benmore Wanderers',
    'Rossburn United',
    'Torrance Park',
    'Kilbrennan',
    'Lochvarrie Athletic',
    'Drumcairn',
    'Strathmuir Thistle',
    'Ardlennan Rovers',
    'Fernallan United',
    'Mosskeir',
    'Kirkbrae City',
    'Balcairn Athletic',
    'Inverallan',
    'Glenaskie',
    'Dunlorne',
    'Cairnhill Rovers',
    'Bracklinn',
    'Corsehill United',
    'Eastfield Thistle',
    'Muirtoun Athletic',
    'Ardrossie',
    'Kilmorran Vale',
    'Lochgarry Albion',
    'Tullibrae',
    'Strathdee City',
    'Kinnaver Rovers',
    'Garvellan United'
  ],
  SWE: [
    'Strandvik IF',
    'Ekholmen BK',
    'Norrvalla FF',
    'Bjorkdala IK',
    'Sjovik IF',
    'Lindasa FF',
    'Hagelby BK',
    'Vretmark IK',
    'Granholm IF',
    'Alvsnas FF',
    'Ronnebro BK',
    'Kvarnsjo IF',
    'Tallmora IK',
    'Ljungdala FF'
  ],
  NOR: [
    'Fjellstad FK',
    'Bjorkvik IL',
    'Havnes SK',
    'Nordvag FK',
    'Storeli IL',
    'Elvebakk FK',
    'Solheimvik IL',
    'Vesterhavn FK',
    'Lyngstad SK',
    'Fossmark IL',
    'Granli FK',
    'Skarvik IL',
    'Brattvoll FK',
    'Tindholm SK'
  ]
};
export const CN = [
  [
    'Castlebridge City',
    'Ravensmoor Rovers',
    'Aldermere Athletic',
    'Port Calder',
    'Northwick Albion',
    'Whitcombe Wanderers',
    'Hartwell Town',
    'Stannermoor City',
    'Ellesford United',
    'Brackwater Rovers',
    'Fenmouth Town',
    'Highcross Athletic',
    'Ambleton United',
    'Granford City',
    'Lowmarsh Rovers',
    'Ketterholm Forest',
    'Wexley Town',
    'Merrivale United',
    'Daleford Athletic',
    'Sandhaven Albion'
  ],
  [
    'Oxbury Town',
    'Pellingham United',
    'Quarrington City',
    'Rookwood Rovers',
    'Selbrook Athletic',
    'Tarnwick Town',
    'Upperdale United',
    'Vernham Albion',
    'Wraxford Park',
    'Yarrowby Town',
    'Ashcombe United',
    'Bellhurst Rovers',
    'Cullerton City',
    'Dunmore Athletic',
    'Eastwick Harriers',
    'Farnleigh United',
    'Glenridge City',
    'Hollins Bay',
    'Ivelstone Town',
    'Kestrelmoor Rovers'
  ],
  [
    'Lanchester Rovers',
    'Millbrook Town',
    'Netherby United',
    'Overstrand Athletic',
    'Parkfield Albion',
    'Rushby Town',
    'Saltmarsh United',
    'Thornleigh Rovers',
    'Underwood City',
    'Wexcombe Vale',
    'Askerton Town',
    'Barnwell Athletic',
    'Coldridge United',
    'Durnford Rovers',
    'Elmstead Town',
    'Foxhill Albion',
    'Greyholme United',
    'Harbridge Town',
    'Inchmoor Athletic',
    'Kelsall Borough'
  ]
];
export const KITS = [
  ['#c9261e', '#ffffff'],
  ['#1d40bf', '#ffffff'],
  ['#f6da4f', '#15171c'],
  ['#17803d', '#ffffff'],
  ['#6b2391', '#ffffff'],
  ['#15171c', '#ffffff'],
  ['#e8731d', '#15171c'],
  ['#7c1c2e', '#8fd3ff'],
  ['#ffffff', '#c9261e'],
  ['#2aa0dc', '#ffffff'],
  ['#ffffff', '#15171c'],
  ['#0f6e6e', '#f6da4f']
];
export const NAT = {
  ENG: [
    'England',
    [
      'Paul',
      'Mark',
      'David',
      'Lee',
      'Gary',
      'Steve',
      'Darren',
      'Andy',
      'Ian',
      'Paul',
      'Mark',
      'David',
      'Lee',
      'Gary',
      'Steve',
      'Darren',
      'Andy',
      'Ian',
      'Paul',
      'Mark',
      'David',
      'Lee',
      'Gary',
      'Steve',
      'Darren',
      'Andy',
      'Ian',
      'Neil',
      'Chris',
      'Martin',
      'Kevin',
      'Craig',
      'Jason',
      'Dean',
      'Carl',
      'Wayne',
      'Simon',
      'Richard',
      'Tony',
      'Stuart',
      'Matt',
      'Danny',
      'Neil',
      'Chris',
      'Martin',
      'Kevin',
      'Craig',
      'Jason',
      'Dean',
      'Carl',
      'Wayne',
      'Simon',
      'Richard',
      'Tony',
      'Stuart',
      'Matt',
      'Danny',
      'Jamie',
      'Scott',
      'Shaun',
      'Nicky',
      'Gavin',
      'Ashley',
      'Robbie',
      'Phil',
      'Nigel',
      'Trevor',
      'Keith',
      'Barry',
      'Dave',
      'Jon',
      'Warren',
      'Russell',
      'Dominic',
      'Kieron',
      'Jody',
      'Marcus',
      'Darryl',
      'Tommy',
      'Mick',
      'Colin',
      'Alan',
      'Peter',
      'John',
      'Steven',
      'Anthony',
      'Ryan',
      'Liam',
      'Adam',
      'Leigh',
      'Glenn',
      'Clive',
      'Terry',
      'Justin',
      'Jermaine',
      'Delroy',
      'Clayton',
      'Rob',
      'Ben',
      'Nathan',
      'Sean',
      'Tom',
      'Joe'
    ],
    [
      'Smith',
      'Taylor',
      'Brown',
      'Wilson',
      'Wood',
      'Edwards',
      'Green',
      'Hall',
      'Clarke',
      'Jackson',
      'Turner',
      'Hill',
      'Moore',
      'Harris',
      'Cooper',
      'Ward',
      'Morris',
      'King',
      'Baker',
      'Harrison',
      'Allen',
      'Young',
      'Mitchell',
      'Bennett',
      'Holmes',
      'Mills',
      'Webb',
      'Marsh',
      'Stone',
      'Butler',
      'Knight',
      'Fletcher',
      'Barker',
      'Atkinson',
      'Pearson',
      'Carter',
      'Shaw',
      'Hunt',
      'Chapman',
      'Gibson',
      'Burton',
      'Holt',
      'Dawson',
      'Booth',
      'Stevens',
      'Kemp',
      'Slater',
      'Lowe',
      'Briggs',
      'Hartley',
      'Tomlinson',
      'Bradshaw',
      'Hodgson',
      'Whittaker',
      'Ellis',
      'Payne',
      'Riley',
      'Simpson',
      'Spencer',
      'Robinson',
      'Thompson',
      'Watson',
      'Lawrence',
      'Chambers',
      'Fisher',
      'Newton',
      'Rowe',
      'Sharp',
      'Frost',
      'Lambert',
      'Nash',
      'Bailey',
      'Hayes',
      'Lucas',
      'Hammond',
      'Poole',
      'Parkin',
      'Rhodes',
      'Swift',
      'Marriott',
      'Heald',
      'Brook',
      'Kirby',
      'Thornton',
      'Rigby',
      'Ashworth',
      'Naylor',
      'Mellor',
      'Garside',
      'Dobson',
      'Crossley',
      'Ingram',
      'Pickering',
      'Varley',
      'Haworth',
      'Cartwright',
      'Sutcliffe',
      'Whitehead',
      'Horrocks',
      'Fairclough',
      'Hales',
      'Tindall',
      'Ollerton',
      'Hepworth',
      'Tranter',
      'Jessop',
      'Kenyon',
      'Oakes',
      'Pennock',
      'Winstanley',
      'Catterall',
      'Kershaw',
      'Pilling'
    ]
  ],
  SCO: [
    'Scotland',
    [
      'Ally',
      'Gordon',
      'Colin',
      'Craig',
      'Stuart',
      'Duncan',
      'Billy',
      'Derek',
      'Kenny',
      'Iain',
      'Graeme',
      'Alan',
      'Hamish',
      'Murdo',
      'Scott',
      'Stevie',
      'Jim',
      'Tam',
      'Davie',
      'Gary',
      'Paul',
      'Brian',
      'Ross',
      'Grant',
      'Neil',
      'Fraser',
      'Euan',
      'Callum',
      'Andy',
      'John',
      'Willie',
      'Jimmy',
      'Robert',
      'Alex',
      'Archie',
      'Angus',
      'Kris',
      'Barry',
      'Gerry',
      'Hugh',
      'Ewan',
      'Lewis',
      'Malcolm',
      'Martin',
      'Michael',
      'Ronnie',
      'Sandy',
      'Tommy',
      'Alistair',
      'Kevin',
      'Mark',
      'Dougie',
      'Allan',
      'Garry',
      'Gregor'
    ],
    [
      'McKenzie',
      'Drummond',
      'Lennox',
      'McNab',
      'Imrie',
      'Baird',
      'Crombie',
      'Dunlop',
      'Gillespie',
      'Haggart',
      'McTaggart',
      'Rennie',
      'Struthers',
      'Wishart',
      'Robertson',
      'Paterson',
      'Fraser',
      'Stewart',
      'Ross',
      'Hamilton',
      'Kerr',
      'Murray',
      'Reid',
      'Grant',
      'Ritchie',
      'Crawford',
      'McLeod',
      'McLean',
      'Docherty',
      'Cairns',
      'Muir',
      'Lindsay',
      'Sutherland',
      'Ogilvie',
      'Buchanan',
      'Rae',
      'Mackay',
      'Thomson',
      'Watt',
      'McIntyre',
      'Chalmers',
      'Hendrie',
      'Anderson',
      'Bain',
      'Campbell',
      'Cowan',
      'Cunningham',
      'Dickson',
      'Doig',
      'Ferguson',
      'Forsyth',
      'Gilchrist',
      'Gourlay',
      'Hendry',
      'Inglis',
      'Kinnear',
      'Laing',
      'McAllister',
      'McArthur',
      'McBride',
      'McCulloch',
      'McDougall',
      'McEwan',
      'McGregor',
      'McInnes',
      'McKinlay',
      'McPhail',
      'Moffat',
      'Nicol',
      'Ormiston',
      'Pollock',
      'Rankin',
      'Sinclair',
      'Smart',
      'Tosh',
      'Urquhart',
      'Weir',
      'Young',
      'Brodie',
      'Craig',
      'Gemmell',
      'Tait'
    ]
  ],
  IRL: [
    'Ireland',
    [
      'Declan',
      'Ciaran',
      'Donal',
      'Fergal',
      'Niall',
      'Padraig',
      'Eoin',
      'Colm',
      'Brendan',
      'Seamus',
      'Liam',
      'Kieran',
      'Gerry',
      'Pat',
      'Sean',
      'Kevin',
      'Martin',
      'Damien',
      'Conor',
      'Shane',
      'Mick',
      'Tommy',
      'Barry',
      'Dermot'
    ],
    [
      'Doherty',
      'Brennan',
      'Hegarty',
      'Moloney',
      'Quigley',
      'Flanagan',
      'Tierney',
      'Mulcahy',
      'Geraghty',
      'Hanrahan',
      'Gallagher',
      'Byrne',
      'Ryan',
      'Murphy',
      'Kavanagh',
      'Nolan',
      'Dunne',
      'Foley',
      'Healy',
      'Regan',
      'Lynch',
      'Daly',
      'Dolan',
      'Carroll',
      'Behan',
      'Coyle',
      'Finnegan',
      'Kearney',
      'Cullen',
      'Shanahan',
      'Mahon',
      'Hennessy',
      'Costello'
    ]
  ],
  WAL: [
    'Wales',
    [
      'Gareth',
      'Rhys',
      'Dai',
      'Gwyn',
      'Huw',
      'Owain',
      'Ieuan',
      'Dylan',
      'Emlyn',
      'Alun',
      'Gethin',
      'Iwan',
      'Lyndon',
      'Darren',
      'Mark',
      'Paul',
      'Steve',
      'Craig',
      'Jason',
      'Lee',
      'Ceri',
      'Aled'
    ],
    [
      'Pritchard',
      'Llewellyn',
      'Bowen',
      'Jenkins',
      'Pugh',
      'Vaughan',
      'Prosser',
      'Gwilliam',
      'Meredith',
      'Parry',
      'Rees',
      'Watkins',
      'Morgan',
      'Price',
      'Evans',
      'Davies',
      'Roberts',
      'Thomas',
      'Lewis',
      'Griffiths',
      'Howells',
      'Powell',
      'Lloyd',
      'Phillips',
      'Hopkins',
      'Williams',
      'Harries',
      'Bevan',
      'Tudor',
      'Probert',
      'Pryce',
      'Jones'
    ]
  ],
  BRA: [
    'Brazil',
    [
      'Josemar',
      'Edvaldo',
      'Ronivaldo',
      'Claudinei',
      'Wellington',
      'Leandro',
      'Marcio',
      'Rogerio',
      'Anderson',
      'Valdir',
      'Cleiton',
      'Adilson',
      'Nivaldo',
      'Gilvan'
    ],
    [
      'Teixeira',
      'Moraes',
      'Cardoso',
      'Nunes',
      'Barbosa',
      'Pereira',
      'Souza',
      'Rocha',
      'Bezerra',
      'Damasceno',
      'Fagundes',
      'Lacerda'
    ]
  ],
  NED: [
    'Netherlands',
    ['Jeroen', 'Bas', 'Sander', 'Joost', 'Wim', 'Erik', 'Pieter', 'Remco', 'Hidde', 'Gijs'],
    [
      'de Groot',
      'Bakker',
      'Visser',
      'Mulder',
      'Hoekstra',
      'Smit',
      'Kuipers',
      'Brouwer',
      'van der Laan',
      'Dekker',
      'Postma',
      'Veenstra'
    ]
  ],
  NOR: [
    'Norway',
    [
      'Ola',
      'Tore',
      'Rune',
      'Kjetil',
      'Stig',
      'Eirik',
      'Lasse',
      'Trond',
      'Vegard',
      'Havard',
      'Ole',
      'Erik',
      'Lars',
      'Stale',
      'Jan',
      'Arild',
      'Geir',
      'Frode',
      'Oyvind',
      'Bjorn',
      'Morten',
      'Espen',
      'Roar',
      'Steffen',
      'Vidar',
      'Tor',
      'Svein',
      'Odd',
      'Egil',
      'Dag',
      'Bent',
      'Henning',
      'Petter',
      'Kristian',
      'Jostein',
      'Gunnar',
      'Harald',
      'Sindre',
      'Terje',
      'Magne'
    ],
    [
      'Haugen',
      'Lunde',
      'Moen',
      'Strand',
      'Bakke',
      'Solheim',
      'Aasen',
      'Nygaard',
      'Ruud',
      'Vik',
      'Hansen',
      'Johansen',
      'Olsen',
      'Larsen',
      'Andersen',
      'Pedersen',
      'Nilsen',
      'Kristiansen',
      'Jensen',
      'Karlsen',
      'Johnsen',
      'Pettersen',
      'Eriksen',
      'Berg',
      'Hagen',
      'Johannessen',
      'Andreassen',
      'Jacobsen',
      'Dahl',
      'Jorgensen',
      'Halvorsen',
      'Henriksen',
      'Lund',
      'Sorensen',
      'Solberg',
      'Bakken',
      'Lie',
      'Iversen',
      'Kristoffersen',
      'Myhre',
      'Aas',
      'Holm',
      'Fosse',
      'Brekke',
      'Ronning',
      'Saether',
      'Tangen',
      'Skogen',
      'Hauge',
      'Eide'
    ]
  ],
  SWE: [
    'Sweden',
    [
      'Anders',
      'Magnus',
      'Fredrik',
      'Johan',
      'Mikael',
      'Patrik',
      'Stefan',
      'Tomas',
      'Henrik',
      'Jonas',
      'Niklas',
      'Mattias',
      'Peter',
      'Per',
      'Jens',
      'Daniel',
      'Joakim',
      'Kenneth',
      'Roger',
      'Ulf',
      'Lars',
      'Hakan',
      'Goran',
      'Kjell',
      'Mats',
      'Pontus',
      'Jesper',
      'Kim',
      'Martin',
      'Erik',
      'Andreas',
      'Christian',
      'Jorgen',
      'Leif',
      'Bo',
      'Thomas',
      'Marcus',
      'Tobias',
      'Gustav',
      'Ola'
    ],
    [
      'Andersson',
      'Johansson',
      'Karlsson',
      'Nilsson',
      'Eriksson',
      'Larsson',
      'Olsson',
      'Persson',
      'Svensson',
      'Gustafsson',
      'Pettersson',
      'Jonsson',
      'Jansson',
      'Hansson',
      'Bengtsson',
      'Lindberg',
      'Lindqvist',
      'Lindstrom',
      'Lundgren',
      'Lundqvist',
      'Berg',
      'Bergstrom',
      'Holm',
      'Sandberg',
      'Forsberg',
      'Sjoberg',
      'Wallin',
      'Engstrom',
      'Eklund',
      'Danielsson',
      'Hakansson',
      'Fransson',
      'Axelsson',
      'Nystrom',
      'Hedlund',
      'Bjork',
      'Sundberg',
      'Strom',
      'Isaksson',
      'Blomqvist',
      'Ekstrom',
      'Hellstrom',
      'Aberg',
      'Mattsson',
      'Wikstrom',
      'Lindgren',
      'Nordin',
      'Holmberg',
      'Sjogren',
      'Dahlberg'
    ]
  ],
  FRA: [
    'France',
    [
      'Laurent',
      'Stephane',
      'Christophe',
      'Olivier',
      'Sebastien',
      'Fabrice',
      'Cyril',
      'Gregory',
      'Ludovic',
      'Nicolas'
    ],
    [
      'Moreau',
      'Lefebvre',
      'Girard',
      'Lambert',
      'Fournier',
      'Rousseau',
      'Mercier',
      'Bonnet',
      'Chevalier',
      'Garnier',
      'Perrin',
      'Roussel'
    ]
  ],
  ITA: [
    'Italy',
    ['Massimo', 'Davide', 'Stefano', 'Luca', 'Andrea', 'Fabio', 'Gianluca', 'Marco', 'Simone', 'Daniele'],
    [
      'Rinaldi',
      'Ferraro',
      'Galli',
      'Lombardi',
      'Benedetti',
      'Colombo',
      'Fontana',
      'Moretti',
      'Serra',
      'Testa',
      'Grasso',
      'Marchetti'
    ]
  ],
  NGA: [
    'Nigeria',
    ['Chidi', 'Emeka', 'Tunde', 'Sunday', 'Victor', 'Obinna', 'Kelechi', 'Ifeanyi', 'Segun', 'Uche'],
    ['Okafor', 'Adeyemi', 'Nwosu', 'Eze', 'Balogun', 'Okonkwo', 'Ogunleye', 'Nwachukwu', 'Adebayo', 'Ibe']
  ],
  DEN: [
    'Denmark',
    ['Lars', 'Morten', 'Jesper', 'Henrik', 'Soren', 'Mikkel', 'Rasmus', 'Kasper', 'Anders', 'Bjarne'],
    ['Nielsen', 'Jensen', 'Sorensen', 'Kristensen', 'Madsen', 'Poulsen', 'Lund', 'Dahl', 'Bach', 'Holm']
  ]
};
// Real footballers' names that the name lists could otherwise produce (all clubs and players
// are fictional).
export const NOGO = new Set([
  'Henrik Larsson',
  'Patrik Andersson',
  'Daniel Andersson',
  'Andreas Andersson',
  'Anders Andersson',
  'Magnus Hedman',
  'Magnus Svensson',
  'Jesper Blomqvist',
  'Stefan Pettersson',
  'Peter Larsson',
  'Mikael Nilsson',
  'Lars Eriksson',
  'Andreas Isaksson',
  'Henning Berg',
  'Steffen Iversen',
  'Tore Pedersen',
  'Thomas Myhre',
  'Erik Hagen',
  'Frode Johnsen',
  'Morten Pedersen',
  'Dag Pedersen'
]);
export const FOREIGN = ['BRA', 'NED', 'NOR', 'FRA', 'ITA', 'NGA', 'DEN'];

// ---- The European Cup (europe.js) ----
// Name pools for the nations of Europe, added to NAT (some shared where the language is):
// [code, nation, first names, surnames]; an existing nation's lists are extended.
const W2 = s => s.split(' ');
for (const [k, n, f, l] of [
  [
    'ITA',
    'Italy',
    'Marco Luca Andrea Paolo Stefano Roberto Fabio Massimo Alessandro Davide Simone Giuseppe Antonio Francesco Daniele Matteo Riccardo Gianluca Claudio Enrico Lorenzo Federico Salvatore Vincenzo Giorgio Emiliano Nicola Pietro',
    'Rossi Bianchi Colombo Ricci Marino Greco Bruno Gallo Conti Costa Giordano Mancini Lombardi Moretti Barbieri Fontana Santoro Mariani Rinaldi Caruso Ferrara Galli Martini Leone Longo Gentile Martinelli Vitale Serra Coppola Villa Cattaneo Pellegrini Palumbo Sanna Fabbri Orlando Ferri'
  ],
  [
    'FRA',
    'France',
    'Laurent Christophe Stephane Frederic Nicolas Olivier Sebastien Pascal Philippe Eric Thierry Patrice Jerome Cedric Franck Lionel Gregory Mickael Julien Fabrice Bruno Didier Alain Vincent Sylvain Jean Emmanuel David',
    'Martin Bernard Dubois Durand Lefebvre Leroy Moreau Simon Laurent Michel Roux Fournier Girard Bonnet Dupont Lambert Fontaine Rousseau Vincent Faure Andre Mercier Blanc Guerin Boyer Garnier Chevalier Francois Legrand Gauthier Perrin Robin Clement Morin Nicolas Henry Roussel Mathieu'
  ],
  [
    'NED',
    'Netherlands',
    'Jan Pieter Kees Ruud Marco Frank Ronald Erwin Arjan Edwin Patrick Bert Wim Johan Henk Gerard Dennis Michel Richard Jeroen Martijn Bas Robin Sander Wouter Remco Danny Jaap',
    'Jansen Bakker Visser Smit Meijer Mulder Bos Vos Peters Hendriks Dekker Brouwer Dijkstra Smits Kok Jacobs Vermeulen Willems Hoekstra Koster Prins Huisman Peeters Timmermans Kuipers Postma Wouters Verhoeven Bosman Kramer Veenstra Zwart Schouten Blom Hermans Wijnands'
  ],
  [
    'DEN',
    'Denmark',
    'Lars Jesper Henrik Morten Soren Michael Peter Thomas Jens Brian Allan Kim Rene Jan Bjarne Claus Torben Flemming Per Kasper Martin Mads Niels Steen Ole Anders Jacob Rasmus',
    'Jensen Nielsen Hansen Pedersen Andersen Christensen Larsen Sorensen Rasmussen Jorgensen Petersen Madsen Kristensen Olsen Thomsen Christiansen Poulsen Johansen Mortensen Knudsen Jakobsen Mikkelsen Frederiksen Laursen Henriksen Lund Eriksen Holm Clausen Simonsen Svendsen Andreasen Iversen Jeppesen Vestergaard Bach'
  ],
  [
    'ESP',
    'Spain',
    'Javier Carlos Sergio David Alberto Raul Miguel Jose Antonio Jorge Pablo Ivan Ruben Oscar Alvaro Diego Daniel Fernando Manuel Rafael Victor Juan Luis Ignacio Andres Francisco Enrique Roberto',
    'Garcia Martinez Lopez Sanchez Perez Gomez Martin Jimenez Ruiz Hernandez Diaz Moreno Alvarez Romero Alonso Gutierrez Navarro Torres Dominguez Vazquez Ramos Gil Ramirez Serrano Blanco Molina Morales Suarez Ortega Delgado Castro Ortiz Rubio Marin Sanz Iglesias Medina Garrido Cortes Castillo'
  ],
  [
    'POR',
    'Portugal',
    'Joao Pedro Rui Nuno Paulo Miguel Ricardo Jorge Bruno Hugo Tiago Luis Sergio Andre Fernando Carlos Vitor Antonio Filipe Helder Fabio Marco Diogo Rafael Jose Manuel',
    'Silva Santos Ferreira Pereira Oliveira Costa Rodrigues Martins Sousa Fernandes Goncalves Gomes Lopes Marques Alves Almeida Ribeiro Pinto Carvalho Teixeira Moreira Correia Mendes Nunes Soares Vieira Monteiro Cardoso Rocha Neves Coelho Cruz Cunha Pires Ramos Reis Simoes Antunes Matos'
  ],
  [
    'GER',
    'Germany',
    'Thomas Michael Andreas Stefan Frank Markus Jens Jurgen Uwe Dirk Holger Karsten Oliver Christian Martin Peter Ralf Sven Torsten Bernd Matthias Jorg Marco Carsten Heiko Rene Daniel Florian',
    'Muller Schmidt Schneider Fischer Weber Meyer Wagner Becker Schulz Hoffmann Koch Bauer Richter Klein Wolf Schroder Neumann Schwarz Zimmermann Braun Kruger Hofmann Hartmann Lange Schmitt Werner Krause Meier Lehmann Kohler Herrmann Konig Walter Mayer Huber Kaiser Fuchs Peters Lang Scholz Moller Weiss Jung Hahn Vogel Keller Berger Winkler Roth Beck Lorenz Baumann'
  ],
  [
    'GRE',
    'Greece',
    'Giorgos Dimitris Nikos Kostas Giannis Christos Vasilis Thanasis Panagiotis Michalis Stelios Sotiris Theodoros Stavros Antonis Manolis Petros Spyros Alexandros Lefteris Andreas Marios Takis Grigoris Ilias Angelos',
    'Papadopoulos Georgiou Nikolaidis Konstantinou Dimitriou Papageorgiou Ioannou Vlachos Karagiannis Antoniou Christodoulou Oikonomou Makris Pappas Alexiou Michailidis Theodorou Athanasiou Kyriakou Papadakis Stavrou Panagiotou Angelopoulos Vasileiou Kostopoulos Galanis Petridis Karras Sotiriou Markou Lambrou Charalambous Demetriou Savva Andreou'
  ],
  [
    'TUR',
    'Turkey',
    'Mehmet Ahmet Mustafa Hakan Emre Murat Serkan Tolga Ogun Ali Hasan Huseyin Ibrahim Kemal Okan Ozan Selcuk Tayfun Umit Volkan Yusuf Burak Cem Erkan Ilker Levent Orhan Suat',
    'Yilmaz Kaya Demir Sahin Celik Yildiz Yildirim Ozturk Aydin Ozdemir Arslan Dogan Kilic Aslan Cetin Kara Koc Kurt Ozkan Simsek Polat Ozcan Korkmaz Cakir Yavuz Can Acar Sen Aktas Guler Bulut Keskin Unal Turan Gunes Kaplan Tekin Bozkurt Ucar'
  ],
  [
    'RUS',
    'Russia',
    'Sergei Aleksandr Dmitri Andrei Vladimir Igor Oleg Yuri Viktor Nikolai Mikhail Pavel Alexei Valeri Konstantin Roman Denis Maxim Vitali Yevgeni Anatoli Boris Ivan Stanislav Gennadi Vadim Ruslan Artyom',
    'Ivanov Smirnov Kuznetsov Popov Vasiliev Petrov Sokolov Mikhailov Novikov Fedorov Morozov Volkov Alekseev Lebedev Semenov Egorov Pavlov Kozlov Stepanov Nikolaev Orlov Andreev Makarov Nikitin Zakharov Zaitsev Soloviev Borisov Yakovlev Grigoriev Romanov Vorobiev Sergeev Frolov Gusev Kiselev Ilyin Titov Belov Baranov Kovalenko Bondarenko Tkachenko Kravchenko Boyko Melnyk'
  ],
  [
    'POL',
    'Poland',
    'Piotr Krzysztof Tomasz Pawel Marcin Michal Grzegorz Jacek Andrzej Marek Rafal Dariusz Mariusz Jaroslaw Wojciech Adam Lukasz Kamil Slawomir Artur Maciej Tadeusz Zbigniew Bartosz Henryk Ryszard',
    'Nowak Kowalski Wisniewski Wojcik Kowalczyk Kaminski Zielinski Szymanski Wozniak Dabrowski Kozlowski Jankowski Mazur Kwiatkowski Krawczyk Piotrowski Grabowski Nowakowski Pawlowski Michalski Nowicki Adamczyk Zajac Wieczorek Jablonski Krol Majewski Olszewski Jaworski Wrobel Malinowski Pawlak Witkowski Walczak Stepien Gorski Rutkowski Michalak Sikora Baran'
  ],
  [
    'CZE',
    'Czech Republic',
    'Petr Jan Pavel Martin Tomas Jiri Josef Miroslav Karel Radek Vladimir Zdenek Lubos Marek Michal Roman Jaroslav David Milan Vratislav Patrik Ladislav Libor Stanislav Ales Rostislav',
    'Novak Svoboda Novotny Dvorak Cerny Prochazka Kucera Vesely Horak Nemec Pokorny Marek Pospisil Hajek Jelinek Kral Ruzicka Benes Fiala Sedlacek Dolezal Zeman Kolar Navratil Cermak Vanek Urban Blaha Kriz Kovar Bartos Vlcek Polak Musil Kopecky Simek Konecny Maly Holub Stastny'
  ],
  [
    'HUN',
    'Hungary',
    'Laszlo Zoltan Istvan Gabor Attila Tamas Peter Sandor Ferenc Jozsef Janos Tibor Csaba Gyorgy Imre Balazs Krisztian Zsolt Norbert Akos Szabolcs Bela Lajos Mihaly Miklos Andras',
    'Nagy Kovacs Toth Szabo Horvath Varga Kiss Molnar Nemeth Farkas Balogh Papp Takacs Juhasz Lakatos Meszaros Olah Simon Racz Fekete Szilagyi Torok Feher Balazs Gal Kis Szucs Kocsis Pinter Fodor Szalai Sipos Magyar Lukacs Gulyas Biro Kiraly Katona Laszlo'
  ],
  [
    'ROM',
    'Romania',
    'Ion Gheorghe Constantin Florin Adrian Marius Daniel Bogdan Cristian Dan Gabriel Ionut Mihai Nicolae Sorin Valentin Viorel Catalin Dorin Lucian Ovidiu Razvan Cosmin Iulian Alin Vasile',
    'Popescu Ionescu Popa Pop Radu Dumitru Stan Stoica Gheorghe Matei Ciobanu Rusu Munteanu Constantin Serban Moldovan Florea Dinu Lazar Mihai Marin Toma Barbu Tudor Neagu Nistor Ene Sandu Dobre Ilie Cristea Dragomir Nedelcu Mocanu Vasile Oprea Enache Preda Lungu Diaconu'
  ],
  [
    'YUG',
    'Yugoslavia',
    'Dragan Zoran Goran Milan Nenad Dejan Branko Vladimir Slobodan Predrag Zeljko Ivica Mladen Darko Igor Marko Nikola Sasa Aleksandar Miroslav Bojan Srdjan Davor Robert Tomislav Damir Mario Josip',
    'Jovanovic Petrovic Nikolic Markovic Djordjevic Stojanovic Ilic Pavlovic Milosevic Popovic Kovacevic Babic Maric Horvat Knezevic Juric Kovac Vukovic Matic Tomic Savic Lukic Bozic Simic Radovic Zivkovic Todorovic Mitrovic Kostic Vasic Peric Lazic Filipovic Blazevic Grgic Pavic Rakic Zoric'
  ],
  [
    'FIN',
    'Finland',
    'Mika Jari Juha Timo Kari Petri Sami Jukka Pasi Marko Janne Antti Ville Harri Ari Mikko Tommi Jani Teemu Hannu Kimmo Markku Pekka Toni Jussi Joonas',
    'Korhonen Virtanen Makinen Nieminen Makela Hamalainen Laine Heikkinen Koskinen Jarvinen Lehtonen Lehtinen Saarinen Salminen Heinonen Niemi Heikkila Kinnunen Salonen Turunen Salo Laitinen Tuominen Rantanen Karjalainen Jokinen Mattila Savolainen Lahtinen Ahonen Hirvonen Leinonen Miettinen Lindholm Aaltonen Kallio Peltonen Lindberg Hakala'
  ],
  [
    'ISR',
    'Israel',
    'Avi Yossi Eyal Moshe David Haim Itzik Ronen Alon Amir Gal Nir Shay Tal Roni Dudu Eli Yaniv Oren Guy Ofer Uri Lior Ran Idan Asaf',
    'Cohen Levi Mizrahi Peretz Biton Dahan Avraham Friedman Malka Azoulay Katz Yosef Amar Ohana Hadad Gabay Shapiro Levy Ashkenazi Golan Sasson Elkayam Revivo Barda Zohar Nahum Ezra Shalom Atar Kalfon Turgeman Saban Abergel Ganon'
  ],
  [
    'ISL',
    'Iceland',
    'Jon Gudmundur Sigurdur Gunnar Olafur Einar Kristjan Magnus Helgi Bjarni Arnar Thorvaldur Haukur Petur Runar Steinar Birkir Hermann Arnor Baldur Hjalti Atli Kari Egill',
    'Gudmundsson Jonsson Sigurdsson Gunnarsson Olafsson Einarsson Kristjansson Magnusson Stefansson Johannsson Bjornsson Arnason Helgason Petursson Thorsson Halldorsson Ragnarsson Karlsson Fridriksson Jonasson Sveinsson Hauksson Valsson Eggertsson Bergsson Gislason Hilmarsson Steinsson Thordarson'
  ]
]) {
  const o = NAT[k];
  if (o) {
    o[1] = [...new Set([...o[1], ...W2(f)])];
    o[2] = [...new Set([...o[2], ...W2(l)])];
  } else NAT[k] = [n, W2(f), W2(l)];
}
// Nations sharing another's names: [code, nation, the pool it uses].
for (const [k, n, from, from2] of [
  ['BEL', 'Belgium', 'NED', 'FRA'],
  ['AUT', 'Austria', 'GER'],
  ['SUI', 'Switzerland', 'GER', 'FRA'],
  ['UKR', 'Ukraine', 'RUS'],
  ['BUL', 'Bulgaria', 'RUS'],
  ['SVK', 'Slovakia', 'CZE'],
  ['CRO', 'Croatia', 'YUG'],
  ['CYP', 'Cyprus', 'GRE'],
  ['NIR', 'Northern Ireland', 'IRL', 'SCO']
]) {
  const a = NAT[from],
    b = from2 ? NAT[from2] : [0, [], []];
  NAT[k] = [n, [...new Set([...a[1], ...b[1]])], [...new Set([...a[2], ...b[2]])]];
}
// EU: the European Cup. One club a nation: England's champions (and the holders, if English and
// not champions), Scotland's, Sweden's and Norway's from their leagues, and a fictional
// champion for each nation in na: [code, strength band [hi, lo] of its club's reputation, club
// names]. coef: the nation's standing for seeding (England 20, Scotland 14, Sweden and Norway 9).
// Each summer a nation's club gives way to a new one (new: the chance). The rounds: two legs in
// weeks wk[2i] and wk[2i + 1] (first round, second round, quarter-finals, semi-finals), the final
// in wk[8] at a neutral ground; away goals count, in extra time too, then penalties. Money: gates
// to the home club at att times a league crowd, pz for taking part, rd for each round won, win
// for the final. base: the clubs' ids (from S.bg's start, after the leagues').
export const EU = {
  n: 32,
  wk: [9, 11, 14, 17, 34, 37, 40, 42, 44],
  att: [1.05, 1.1, 1.2, 1.3, 1.4],
  pz: 5e5,
  rd: 25e4,
  win: 1e6,
  rep: 0.3, // reputation for each round won
  conf: 3, // board confidence for each round won
  new: 0.25,
  kn: 5, // your knowledge of their players before scouting
  travel: 1000, // a scout's weekly travel cost
  coef: { ENG: 20, SCO: 14, SWE: 9, NOR: 9 },
  na: [
    [
      'ITA',
      [19.5, 18],
      19.5,
      ['AC Valdorno', 'Sportiva Castelrosso', 'US Montebruno', 'AS Arvenna', 'Calvari Calcio']
    ],
    [
      'ESP',
      [19.5, 18],
      19.5,
      ['Real Villaseca', 'Atletico Montoro', 'CD Arbesa', 'Union Torrebaja', 'Sporting Alcobre']
    ],
    [
      'GER',
      [19, 17.5],
      19,
      ['SV Rheinhaven', 'FC Eldorf', 'Borussia Kaltenbach', 'Eintracht Wesserburg', 'VfB Hohenmark']
    ],
    [
      'FRA',
      [18, 16],
      17,
      ['Olympique Valmont', 'AS Saint-Arlois', 'FC Montrevel', 'Stade Bellenac', 'RC Lorvaux']
    ],
    ['NED', [18, 16], 17, ['SC Veendijk', 'FC Oosterhaven', 'Sparta Lindewaard', 'VV Zuidmeer']],
    ['POR', [18, 16], 16.5, ['Sporting Valverde', 'FC Alcarve', 'Uniao Montemar', 'Academica Ribeira']],
    ['BEL', [16, 14], 15, ['KV Oostbrugge', 'RFC Varenne', 'Club Lierkem', 'KSV Wavrelle']],
    ['RUS', [16, 14], 15, ['Lokomotiv Severny', 'Zvezda Ural', 'Krylia Volgi', 'Dinamo Kamensk']],
    ['TUR', [15.5, 13.5], 14.5, ['Yesilkoyspor', 'Marmaraspor', 'Anadolu Gencler', 'Egespor']],
    ['GRE', [15.5, 13.5], 14.5, ['Pankyriakos', 'Aris Messinia', 'Ethnikos Larissos', 'Apollon Kerkyra']],
    ['UKR', [15.5, 13.5], 14, ['Zoria Pivden', 'Avangard Kryvets', 'Khimik Zaporizka']],
    ['CZE', [15, 13], 14, ['Bohemia Brodek', 'Slavoj Kralice', 'Dukla Tabory', 'Viktoria Melnice']],
    ['YUG', [15, 13], 13.5, ['Radnicki Morava', 'Sloga Dunav', 'Proleter Sumadija']],
    ['DEN', [14.5, 12.5], 13.5, ['Havnby BK', 'FC Norrevang', 'Ostrup IF', 'Aalholm BK']],
    ['AUT', [14.5, 12.5], 13, ['SK Innwald', 'Austria Rennfeld', 'FC Salzbrunn']],
    ['SUI', [14, 12], 12.5, ['FC Aarwil', 'FC Lemanne', 'BSC Reussberg']],
    ['ROM', [14, 12], 12.5, ['Progresul Arges', 'Universitatea Banat', 'Sportul Dobrogea']],
    ['CRO', [13.5, 11.5], 12, ['NK Adria', 'NK Slavonija', 'NK Kvarner']],
    ['BUL', [13, 11], 11.5, ['Spartak Rodopi', 'Chernomorets Varnenski', 'Rila Sofia']],
    ['POL', [13, 11], 11.5, ['Warta Siedlin', 'Pogon Borowa', 'Stal Lubiewo']],
    ['HUN', [12.5, 10.5], 11, ['Pannonia FC', 'Balaton SC', 'Tiszavarosi TE']],
    ['SVK', [12, 10], 10.5, ['Inter Tatry', 'Slovan Hornik', 'Spartak Povazie']],
    ['ISR', [12, 10], 10.5, ['Maccabi Yarden', 'Hapoel Kinneret', 'Beitar Negev']],
    ['CYP', [10.5, 8.5], 9, ['Ethnikos Troodos', 'Apollon Akamas', 'AE Kition']],
    ['FIN', [10.5, 8.5], 9, ['FC Saimaa', 'PK Karelia', 'IFK Pohjola']],
    ['IRL', [9.5, 7.5], 8, ['Liffey Rovers', 'Shannon Athletic', "St Kieran's", 'Ballymore Celtic']],
    ['NIR', [9, 7], 7.5, ['Lagan Athletic', 'Mourne United', 'Antrim Rangers']],
    ['ISL', [8.5, 6.5], 7, ['UMF Hekla', 'IF Esja', 'KF Snaefell']]
  ]
};
// CW: the Cup Winners' Cup, 16 clubs: England's Cup winners (the beaten finalists if the winners
// are in the European Cup), the runners-up of Scotland, Sweden and Norway, and a cup-winning
// club (c.cw) for each of the na nations with the highest coefficients, drop weaker than its
// champions; the holders if not already in. No club plays in both. It shares the European Cup's
// weeks from its second round on (wk: first round, quarter-finals, semi-finals over two legs, the
// final in wk[6]), which keeps it clear of the domestic cups. Money as for the European Cup.
// RISE: your players asking for a rise (ambition.js). A regular (key) with more than a year left
// asks when his demand is gap times his wage or more: once a season, n asks in any per weeks across
// the squad, ch a week each. You answer within exp weeks (silence is a no); a no costs refuse
// morale and he waits wait weeks. A bid you reject from a club rep bigger (or a higher division)
// that he'd join costs bid morale.
export const RISE = { gap: 1.25, n: 2, per: 4, ch: 0.3, exp: 3, refuse: 2, wait: 13, bid: 2, rep: 3 };
// STA: your staff's ambition (ambition.js). Renewing costs per more a point of quality above 10,
// and a man beyond your club's reach won't renew. Poaching: at most once every every weeks, with
// chance ch a week, a club up reputation bigger approaches one of your staff of quality min or
// more with offer times his renewal wage; you match it (and he signs for three years) or he goes,
// within exp weeks.
// A commercial manager (S.st.cm, yours only, an extra post like the assistant) lifts your
// commercial income by CMX at quality 20, pro rata (finance.js cmF).
export const CMX = 0.15;
// comp: weeks of his wages the poaching club pays you, at most (the rest of his contract).
export const STA = { per: 0.04, every: 13, ch: 0.1, min: 12, up: 2, offer: 1.2, exp: 2, comp: 52 };
// ABR: transfers from abroad (the European cups' foreign clubs, isEu). Their clubs charge prem
// more than the asking price, and a player asks wage more to move to England; neither applies
// to the background leagues. A foreign club keeps at least keep players. AI clubs in the
// Premier Division sign at most ai players from abroad a season between them (S.abr).
export const ABR = { prem: 0.25, wage: 0.15, keep: 18, ai: 4 };
export const CW = {
  n: 16,
  na: 12,
  drop: 1,
  wk: EU.wk.slice(2),
  att: [1, 1.1, 1.2, 1.3],
  pz: 25e4,
  rd: 125e3,
  win: 5e5,
  rep: 0.2,
  conf: 2,
  new: 0.35,
  fa: [30000, 20000] // the final's crowd: at least fa[0], up to fa[1] more
};
// The European clubs live in S.bg as a league of their own ('EU', one division), kept out of
// LGS (bg.js) so it has no fixtures, table, scouting division or transfer market.
BG.lg.EU = {
  nm: 'Europe',
  div: ['European Cup'],
  eu: true,
  n: 0,
  up: 0,
  off: [],
  rep: [[20, 6]],
  nat: 0.85,
  under: 0.5,
  gem: 2,
  close: 0.2,
  kn: [EU.kn],
  travel: EU.travel,
  slow: 1
};
