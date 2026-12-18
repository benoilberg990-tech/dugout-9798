export const DAY = 864e5,
  TV = [90000, 12000],
  DM = [1.5, 0.9],
  PRICE = [16, 11],
  WRATE = 52;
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
export const DIV = ['Premier Division', 'Division One'];
export const FM = {
  '4-4-2': { D: 4, M: 4, F: 2, a: 1, c: 1, t: 'Balanced' },
  '4-3-3': { D: 4, M: 3, F: 3, a: 1.1, c: 1.08, t: 'More goals at both ends' },
  '4-5-1': { D: 4, M: 5, F: 1, a: 0.9, c: 0.9, t: 'Tighter, lower-scoring games' }
};
export const SLOT = {
  G: ['goalkeeper'],
  D: ['left back', 'centre back', 'centre back', 'right back'],
  M3: ['midfield', 'midfield', 'midfield'],
  M4: ['left midfield', 'centre midfield', 'centre midfield', 'right midfield'],
  M5: ['left midfield', 'centre midfield', 'centre midfield', 'centre midfield', 'right midfield'],
  F1: ['striker'],
  F2: ['striker', 'striker'],
  F3: ['left forward', 'centre forward', 'right forward']
};
export const LINE = { G: 'Goalkeeper', D: 'Defence', M: 'Midfield', F: 'Attack' };
// The slots of each formation, in pitch order (goalkeeper, then each line from left to right).
// Goalkeepers and forwards have no side; a three-man midfield plays in the centre.
export const FS = Object.fromEntries(
  Object.keys(FM).map(k => {
    const F = FM[k],
      out = [];
    for (const [pos, n] of [
      ['G', 1],
      ['D', F.D],
      ['M', F.M],
      ['F', F.F]
    ]) {
      const lab = SLOT[pos === 'G' || pos === 'D' ? pos : pos + n];
      for (let i = 0; i < n; i++) {
        const l = lab[i];
        out.push({
          pos,
          s: pos === 'G' || pos === 'F' ? '' : /^left/.test(l) ? 'L' : /^right/.test(l) ? 'R' : 'C',
          lab: l
        });
      }
    }
    return [k, out];
  })
);
// Playing a player on the wrong side: a centre player out wide, a wide player in the centre,
// or a wide player on the other flank. Subtracted from his rating in that slot.
export const SIDEP = { CW: 0.6, WC: 0.3, LR: 1 };
export const BENCH = 5;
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
      'Darren',
      'Lee',
      'Gary',
      'Neil',
      'Craig',
      'Dean',
      'Paul',
      'Mark',
      'Steve',
      'Ian',
      'Andy',
      'Chris',
      'Rob',
      'Kevin',
      'Jason',
      'Wayne',
      'Danny',
      'Jamie',
      'Carl',
      'Stuart',
      'Tony',
      'Martin',
      'Simon',
      'Ryan',
      'Scott',
      'Jon',
      'Nicky',
      'Ashley',
      'Michael',
      'David',
      'Richard',
      'Shaun',
      'Graham',
      'Matt',
      'Gavin',
      'Wes',
      'Liam',
      'Adam',
      'Tom',
      'Kieran'
    ],
    [
      'Pickering',
      'Kirby',
      'Thornton',
      'Hales',
      'Rigby',
      'Ashworth',
      'Sutcliffe',
      'Brindley',
      'Cartwright',
      'Gannon',
      'Ingram',
      'Jessop',
      'Kenyon',
      'Mellor',
      'Naylor',
      'Oakes',
      'Pennock',
      'Ratcliffe',
      'Tranter',
      'Varley',
      'Whitehead',
      'Garside',
      'Haworth',
      'Ollerton',
      'Bramall',
      'Speakman',
      'Hepworth',
      'Tindall',
      'Crossley',
      'Winstanley',
      'Atherton',
      'Dobson',
      'Fairclough',
      'Greaves',
      'Horrocks',
      'Sherratt',
      'Leadbetter',
      'Kettle',
      'Proudfoot',
      'Swindells',
      'Openshaw',
      'Moss',
      'Lowe',
      'Price',
      'Hollins',
      'Brabin',
      'Catterall',
      'Duckworth',
      'Eccleston',
      'Fitton',
      'Grundy',
      'Halliwell',
      'Ibbotson',
      'Jolley',
      'Kershaw',
      'Marland',
      'Nuttall',
      'Pilling',
      'Rushton',
      'Shufflebottom',
      'Tattersall',
      'Whittle',
      'Wolstenholme'
    ]
  ],
  SCO: [
    'Scotland',
    [
      'Alan',
      'Colin',
      'Gordon',
      'Hamish',
      'Callum',
      'Duncan',
      'Fraser',
      'Ross',
      'Graeme',
      'Ally',
      'Kenny',
      'Iain'
    ],
    [
      'McKenzie',
      'Drummond',
      'Lennox',
      'McNab',
      'Sinclair',
      'Imrie',
      'Baird',
      'Crombie',
      'Dunlop',
      'Gillespie',
      'Haggart',
      'McTaggart',
      'Rennie',
      'Struthers',
      'Wishart'
    ]
  ],
  IRL: [
    'Ireland',
    ['Declan', 'Niall', 'Ciaran', 'Seamus', 'Padraig', 'Liam', 'Eoin', 'Fergal', 'Donal', 'Cathal'],
    [
      'Doherty',
      'Brennan',
      'Hegarty',
      'Kinsella',
      'Moloney',
      'Phelan',
      'Quigley',
      'Flanagan',
      'Tierney',
      'Mulcahy',
      'Geraghty',
      'Hanrahan'
    ]
  ],
  WAL: [
    'Wales',
    ['Gethin', 'Rhys', 'Dai', 'Owain', 'Huw', 'Gareth', 'Iwan', 'Emyr', 'Aled', 'Bryn'],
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
      'Watkins'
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
