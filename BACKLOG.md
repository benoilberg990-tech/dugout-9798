# Backlog

Ordered roughly by what Ben asked for first. Each feature should come with tests, and most will
change the golden test on purpose (see CLAUDE.md).

## Big features

1. ~~**Pick your own team.**~~ Done: tap-to-swap selection on the Squad screen, side and
   position penalties for every club. Substitutes come on for injured players (see Injuries).
2. ~~**Tactics.**~~ Done: 3-5-2, 5-3-2 and 4-2-4; Defensive / Normal / Attacking mentality;
   AI clubs set mentality per match from the strength gap. Left for later: AI clubs switching to
   a defensive or attacking shape (tried; stacked with mentality it cut goals too far), and
   reacting to your tactics.
3. ~~**Injuries.**~~ Done: risk from Injury proneness and Stamina, lengths from a week to six
   months, a physio report in the inbox, injured players can't be picked, up to three
   substitutes during a match (the result changes with who is on the pitch), long injuries cut a
   player's value and AI clubs won't buy injured players. Left for later: morale effects (part of
   Morale) and AI clubs signing cover when several players are out. A fitness model since added:
   condition falls with minutes played (less with Stamina), comes back by the next match day,
   costs ability below 100 and tires a side through a match; your screens show it and the Match
   day can rest tired players.
4. ~~**Morale.**~~ Done: each player's morale (1-20, shown as Superb to Very low for your own
   players) moves with results, playing time, the transfer list, new contracts and failed talks;
   the captain's Influence softens drops, and it drifts back each week (faster with
   Determination). It is worth up to half a point of ability in a match either way. Three weeks
   at Very low and a player asks for a transfer: AI clubs list him, you choose List or Refuse.
   ~~Morale in contract and wage talks, and in match ratings~~: done (`MOT`, `moTalk` in
   model.js): your happy players ask up to 8% less, unhappy ones up to 11% more, and at Very
   low they won't renew; another club's unhappy player asks you less and is keener to come.
   AI clubs' talks are unchanged. A point of morale is worth 0.02 on a match rating.
5. ~~**Loans.**~~ Done: borrow players outside their club's best eleven (three months or to the
   end of the season, 50-100% of the wage, up to four at once, no fee); make your own players
   available and accept offers; recalls after four weeks (AI clubs recall when short in his
   position); every loan ends by the summer. Young players with 15+ league games develop 15%
   faster. Loan fees (3% of his value for three months, 6% to the end of the season, none at 21 or
   under) and an option to buy (his asking price plus a tenth, fixed at the start) since added.
   AI clubs lending to each other since added (`aiLoans`). Left for later: a rule that a loan player can't play against his own club (cut: it needs the opponent threaded
   through every team selection).
6. ~~**Cup competitions.**~~ Done: the League Cup (extra time and penalties on the night) and the
   Cup (replays), all 60 clubs over seven rounds (Premier clubs join in the second or third), ties on
   the Wednesday before a league match, 45% of the gate to each club, prize money per round, board
   and reputation effects. Cup-tied players since added (one club per cup per season). Both finals
   since moved to a neutral ground (a crowd from both clubs' support, 25,000-80,000, the gate shared),
   the Cup final to the Wednesday after the last league round (week 43). Left for later: a separate
   cup team, and a Saturday Cup final (cup ties are midweek; a Saturday in week 42 or 43 would clash
   with the play-offs for a Division One or Two finalist).
7. ~~**Match commentary.**~~ Done: after Continue your match plays out on a match screen (clock,
   score, one line at a time; Normal about 30 seconds, Quick, or Skip to result), cup tie first
   in a cup week, and can be read again from the result message or the fixtures this season.
   Built from the match: goals, cards, injuries and substitutions as before, plus missed chances
   (about 12 shots a side, 5-6 on target, a goal in about one shot in nine; a better keeper saves
   more) and the shoot-out kick by kick. Shots are in every result message. Honest limit: the
   missed chances follow the same strengths as the goals but never change the score, because
   the goal model the balance is tuned on is unchanged. Half-time changes (up to
   your substitutions left and a second-half mentality, with the Match day screen on) and the
   round's other scores since added; your match is played last so the others are in. AI sides
   now change at half-time too (`aiHalf`, `AIH` in match.js): behind they push on, ahead they
   sit back, and up to two tired or weaker men come off, one change kept for injuries; your
   commentary says what they changed. AI managers also have a transfer style (youth, bargains,
   big names, steady; `TS`), shown on Jobs and Match day, which steers who they buy. AI clubs lend
   young fringe players to smaller English clubs (`aiLoans`, about two dozen a season). Left for
   later: a chance-by-chance engine where every shot is rolled against the keeper, changes at
   any other minute, and possession (the engine has none, so it would be invented).
- ~~Backroom staff.~~ Done: a coach, a physio and a youth coach on a new Staff screen, quality
  1-20, hired from five candidates per post (a new one every eight weeks) on 1-3 year contracts,
  sacked with half the rest of the contract paid, renewed in the final year. Wages count in the
  wage bill (£400 a week at 10, about £1,950 at 18). Measured effects against an average 10:
  a coach of 18 grows players 21 or under about 19% faster (3: 18% slower) and slows decline
  at 31+ by about 16%; a physio of 18 cuts a six-week injury to about 5.2 weeks (3: 7.0) and
  injuries are 8% less likely; a youth coach of 18 adds about 0.6 ability and 1.4 potential to
  graduates against one of 3. Development now comes in four quarters (weeks 14, 24, 34 and the
  summer) with the same yearly total, so your youngsters visibly improve in the season. AI
  clubs' staff come from reputation, gently (Division Two about 8-9, Premier 11-13): a steeper
  slope widened the Premier-Division Two ability gap by about a point over four seasons. As
  built it widens it by about 0.4 (6.1 to 6.5, measured just after the fourth summer), a little
  more yo-yo risk for promoted clubs. Scouts and an assistant manager (an
  optional fourth post: a report on each opponent, their danger man and a suggested mentality)
  since added. Staff who ask for rises or leave for bigger clubs since added: renewing costs more the better
  the man (4% a point of quality above 10), he won't renew beyond your reach, and now and then a
  bigger club makes one of your better staff an offer you match or lose him. Your underpaid regulars
  ask for rises (give, talk or refuse), and a bid you turn down from a bigger club unsettles a player
  who'd have gone.

8. ~~**History, awards and records.**~~ Done: every season kept from now on (champions,
   promoted and relegated clubs, cup finals), the awards in each division (player of the
   season, young player of the season, top scorer), a roll of honour, your club's records
   (biggest win and defeat, record crowd, record fees, most appearances and goals under you) and
   your career, on the Table screen's History tab. Older saves start from the season they are
   in: nothing before it was stored. Team and manager of the season came later (AI manager styles).
   Left for later: records for clubs you've never managed beyond matches and fees.
9. ~~**The European Cup.**~~ Done: the champions of England and of 31 other nations (Scotland,
   Sweden and Norway from their leagues, 28 fictional nations' clubs with real squads), a seeded
   first round, two legs a round with away goals, extra time and penalties, a final at a neutral
   ground in May. The holders defend it. Full matches (commentary, half-time, Match day). The home
   club keeps the gate; £500k to take part, £250k a round won, £1m more for the cup. A quarter of
   the nations have a new champion each summer. Their players can be scouted ("European Cup
   clubs") but not bought or borrowed. The Cup Winners' Cup since added: 16 clubs (England's Cup
   winners, or the beaten finalists if the winners are in the European Cup; the runners-up of
   Scotland, Sweden and Norway; a cup-winning club for each of the 12 strongest nations; the
   holders), never a club in both, so it shares the European Cup's weeks from its second round;
   about half the European Cup's money. A two-season save grew from 1.56m to 1.67m characters
   (314 more players). Transfers from abroad since
   opened: a quarter more on the fee, 15% more in wages, a squad of 18 kept, the usual settling-in by
   Adaptability, and Premier AI clubs signing four a season between them. Left for later: more than one club for the big
   nations, and a third competition (the UEFA Cup) for the league's next-best clubs.
10. ~~**The manager job market.**~~ Done: every English club has a fictional manager, boards sack
   them when results fall well short of the club's standing (about seven a season across 60
   clubs, more after relegation) and vacancies are filled two to four weeks later, from managers
   out of work or by poaching from a smaller club. Your reputation (1-20, shown as a word) follows
   the level of club you manage and what you win, and drops when you're sacked. Jobs screen:
   vacancies, applications (an interview answer within a week), offers, resigning, your career
   spells, the managers of your division. Bigger clubs approach you. Sacked, you're out of work in
   the same world until a club takes you on. Staff and scouts stay with their club. AI managers now have
   tactical styles and transfer styles, and there's a manager of the season. Managers have
   contracts (`MC`): a wage that counts as your career earnings (Jobs, History), a pay-off when
   sacked (from the club's bank; AI boards weigh it before sacking), the board's renewal offer in
   your final season, and leaving when it runs out. Left for later: the Table screen naming
   managers (they're on Jobs and Match day), and compensation when a club poaches a manager.

## Smaller improvements

- ~~Sort transfer search results; show more than the best 50.~~ Done in the transfer review:
  sort by ability, price, age or wage, 50 more at a time, and a shortlist. ~~Sorting by a single
  attribute~~ done too (on what you think he has; unknowns last).
- ~~Pricing a listed player below his value brings no more bids.~~ Done: up to twice as many at
  half his value, and a rival club may bid the same week; you can then ask both for their best
  offer (each raises once, the better one stands as final). Bid replies are
  instant; replies by the next week, CM-style, were considered and left out for phone pace.
  Clubs accept down to about 83% of the asking price because fees are rounded.
- ~~Cards and suspensions (uses Aggression).~~ Done: about 3 bookings a match, a red card
  every 7-8 matches, bans served in league or cup. The rules are a simple modern scheme, not
  checked against the 1997/98 English rules. Attribute filters got plus and minus buttons.
- ~~Premier Division cash.~~ Done with AI selling: flush Premier AI clubs pay more for signings
  and give summer rises. Over 8 seasons (6 worlds) the richest club levels off at about £42m
  (peak £53m) where it kept climbing to £61m (peak £75m) before. Debt is mostly in Division One.
- Finances, left from the finance work: AI clubs don't build. (Done with the cups: a relegated
  manager the board keep starts on 30 confidence or more, and every contract has a relegation
  clause of 25%.) The forecast leaves out win bonuses and future signings.
- ~~AI clubs should sell surplus players and manage wages, not only buy.~~ Done: surplus listed
  to 22, prices fall the longer a player is unsold, about 58% of listed players sell, and clubs
  over their wage budget list and release. Side effect: team ratings in Division One and Division Two are
  about 0.2-0.3 lower, because clubs no longer overspend on wages. Watch it in play.
- ~~Board: ask for more money.~~ Done: once every 13 weeks for each budget on the Finances screen;
  a quarter of the spare cash for transfers, up to a tenth more wages (never past what the club
  can afford); only when the board are Satisfied or better, and a no costs a little confidence.
- ~~Scouting help.~~ Done: position templates, saved searches, hidden gems (1 in 100) and a
  potential range for young players. Knowledge (step 2 of the club choice and scouting brief)
  now hides other clubs' attributes behind ranges, and scouts (step 3) narrow them, with reports,
  verdicts and monthly recommendations. Step 4a: Scotland as a background league
  (four divisions, results by strength, scout travel, cheaper gems). Step 4b: Sweden and
  Norway (one division of 14 each, cheap, a quarter known, a winter break).
- ~~A third division.~~ Done: Division Two, 20 clubs, three up and three down between each pair,
  new careers start there, older saves gain it at their next summer. It doesn't fix yo-yoing:
  promoted clubs are still well below the division above (best Division One team rating about
  14.0 against a Premier median of 14.6; 37% of promoted clubs went straight back down when
  measured before this change). Play-offs and promotion money since added: 16 worlds x 4
  seasons, straight back down from the Premier 58% -> 38%, from Division One 43% -> about 30%
  (28-32% across runs, a little under the 35-45% aimed for). Play-offs alone changed little
  (53% and 44%). The cost: promoted clubs spend more, so the poorest clubs' balances are lower
  (poorest Premier club -£1.9m at worst, was +£0.5m). Still open: a bigger gap in wages or
  quality between Division One and Two if Division Two proves too easy.
  In the morale sweep (16 worlds x 4 seasons) the lowest AI club in any division finished on 13
  points (the test floor is 8); an earlier run had one promoted Premier club on 6.

- ~~Forwards have no side.~~ Done: a quarter left-sided, a quarter right (from `hsh`, so worlds
  are otherwise unchanged); 4-3-3's wide forwards and 4-2-4's wingers want one, strikers don't.
- ~~4-3-3 slightly better than 4-4-2 at almost every strength gap.~~ Done: x1.07 scored (was
  x1.1), x1.08 conceded. Measured expected points against 4-4-2: +0.024 a game between equal
  sides before, -0.003 now; it still helps a stronger side, as 4-2-4 does.
- ~~Pre-season friendlies.~~ Done: up to three, on the Fixtures screen (a smaller club at home,
  a bigger one away for a fee, a tour abroad at a cost); settling, knowledge, a little morale.
  ~~AI clubs playing friendlies among themselves, and match sharpness~~: done (`SH` in model.js,
  `aiFr` in friendly.js).

## Engine and upkeep (to review in a future version)

Left from the efficiency pass (December 2026). Failed saves now warn on every screen, and a per-club
player lookup halved the time a season takes.
- **Cache each club's eleven only when it's asked about.** `key()` in team.js works out the best
  eleven of all 128 clubs whenever any club's is needed: about a quarter of a season's time.
  Working them out one club at a time would be faster, but it changes results: today's cache
  takes every club's eleven at the same moment, before later injuries or bans in the week. So it
  is a behaviour change (golden test, balance sweep), not a free speed-up.
- ~~**Download and upload a save.**~~ Done: Download save file and Load a save file on the Game
  screen (and Load on the new game screen), named from the club and the game date; loading over
  a career names both and asks first. The failed-save warning offers the download.
- **The lower divisions still creep up.** After the drift fix (January 2027; `npm run drift`,
  four worlds x ten seasons), the Premier's starters stay within 1.5% of the first season and
  the age mix holds, but Division One rises 8-10% and Division Two 7-13% by the tenth season
  (about 5% and 4% by the fourth, slowing after the sixth). What's left is mostly measured as
  money and reputation: Division One balances grow from about £1.5m to £9-10m (half a balance is
  the transfer budget, and the Premier money sink, `rich`, stops at the Premier), and players
  below the Premier are rated 0.3-0.7 under their ability (reputation closes at 0.45 and 0.3 a
  year there), which AI clubs, judging the truth, pick up cheaply. Tried and not kept: closing
  reputation at 0.6 everywhere (two points better, half the hidden gems). Untested: 0.6/0.5/0.4,
  and a money sink for Division One. Squads average 21-21.6 against 24 at the start.
- **A quicker test suite.** `npm test` takes about 45 seconds, mostly tests that play several
  full seasons (the balance test plays eight). Shorter runs, or splitting the slow files so they
  run side by side, would cut it, at some cost in what the tests cover.

## Ideas to think about

- **Bring your own database.** Load a player file from your own device (for example
  exported from a game you own) without ever committing it to this repo. Real player data
  belongs to whoever compiled it, so it must stay out of the public repo and the public site.
