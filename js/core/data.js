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
  exact: 95, // from here a single number
  wMax: 6, // half the width of an attribute's range at knowledge 0
  rH: 0.5, // the ability range as a share of an attribute's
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
      nat: 0.82, // share of Scots; then English, Irish and a few from abroad
      under: 0.5, // reputation starts this far under ability: less known than English players
      gem: 3, // hidden gems are this many times as common as in England
      close: 0.2, // share of the gap between reputation and ability closed a year
      kn: [15, 0, 0, 0], // your knowledge of each division's players before scouting
      travel: 250, // a scout's weekly travel cost there
      slow: 0 // extra weeks for a scout's report on one of its players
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
  recK: 50,
  imp: 0.5,
  sq: 1.5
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
  '4-3-3': { D: 4, M: 3, F: 3, a: 1.1, c: 1.08, t: 'More goals at both ends' },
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
// Goalkeepers and forwards have no side; in defence and midfield, left and right slots want
// left and right-sided players and the rest play in the centre.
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
            s: pos === 'F' ? '' : /^left/.test(lab) ? 'L' : /^right/.test(lab) ? 'R' : 'C',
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
// Home advantage expressed as team rating: where 1.42e^(0.19g) = 1.08e^(-0.19g).
export const HOMEADV = Math.log(1.42 / 1.08) / 0.38;
// Playing a player on the wrong side: a centre player out wide, a wide player in the centre,
// or a wide player on the other flank. Subtracted from his rating in that slot.
export const SIDEP = { CW: 0.6, WC: 0.3, LR: 1 };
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
    ['Ola', 'Tore', 'Rune', 'Kjetil', 'Stig', 'Eirik', 'Lasse', 'Trond', 'Vegard', 'Havard'],
    ['Haugen', 'Lunde', 'Moen', 'Strand', 'Bakke', 'Solheim', 'Aasen', 'Nygaard', 'Ruud', 'Vik']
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
export const FOREIGN = ['BRA', 'NED', 'NOR', 'FRA', 'ITA', 'NGA', 'DEN'];
