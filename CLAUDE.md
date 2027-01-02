# Dugout 97/98 - notes for Claude Code

A retro football management game in the spirit of Championship Manager 97/98. Plain JavaScript
modules, no build step, hosted on GitHub Pages. Ben plays it on his Mac only (not an iPad or a phone).

## Commands

- `npm start` - play locally at http://localhost:8080 (modules don't load from `file://`)
- `npm test` - lint, then unit, balance and golden tests (about five minutes; the balance test alone
  plays eight seasons). Run after every change.
- `npm run drift` - four worlds x ten seasons against their own first season (`tools/drift.mjs`,
  targets `DRIFT`; about four minutes, not part of `npm test`): each division's starters, the age
  mix, squads, Premier wages, ability against reputation and hidden gems. Run after anything that
  changes who is generated, develops, retires, renews or signs. `node tools/drift.mjs 1 6` plays
  one world and prints every season.
- `npm run test:ui` - browser smoke test through every screen. Run before pushing UI changes.
  First time: `npx playwright install chromium`.
- `npm run golden` - rewrite `tests/golden.json` (only when a behaviour change is intended).

## How the code is laid out

- `js/core/` is the game engine. **No DOM here**: no `document`, `window` or `navigator`
  (lint enforces it), so every rule can be tested in Node.
  - `state.js` holds the whole game in one object `S`; `setS()` replaces it.
  - `rng.js` seeded randomness. **All randomness goes through `rnd()`**, never `Math.random`,
    and `hsh()` for repeatable per-player decisions. This keeps games reproducible.
  - `data.js` constants: attributes and weights (`AT`, `A`, `W`), formations (`FM`), names, clubs.
  - `model.js` player and club helpers, valuations, wage demands, willingness, history.
  - `team.js` best XI for a formation (`xi`), your own team selection, division averages.
    Stars for a player's ability are against your division (`myD`): `starMid(d)` is the true
    ability of the average starter there (an aggregate, kept for the week, so no leak) and
    `starsOf(r)` gives 2.5 at it and `STAR.span` (4) of ability per 2.5 stars either way; dom.js
    `pstars`, `pstarR` (players), `stars` (staff and club reputation, fixed 5-20 scale).
    How a player fits a slot (`effAt`, `outOf`, `fitOf`): natural in his own position, or at a
    wing-back slot if a full-back or wide midfielder of that side; `POS.x` (0.2) off in one of his
    second positions (`p.x`, rated on that line's attributes if it is another line); otherwise a
    tenth off for the wrong line and `SIDEP` for the wrong side. Forwards have a side too
    (`fwdSide` in model.js, from `hsh`: `FWD` a quarter left, a quarter right; shown F/FL/FR):
    only the wide forward slots (4-3-3, 4-2-4) have one, so any forward plays striker.
    Cup-tied (`cupTied`, `setCT`): during a cup tie, `pool` skips anyone who has played in that
    cup this season for another club (`p.cu`). The squad screen marks amber up
    to `POS.amber` of cost, red beyond, nothing for natural or second positions.
  - `tactics.js` mentality, AI tactics for each match, and the week's cached elevens. AI
    managers' styles (`STY` in data.js; `styOf(cid)`, `mStyle(m)`: `m.st`, set in `newMgr` from
    `hsh` of his id and the generator state `S.rs`, so styles differ between worlds; an older
    save's managers from their id; yours, vacancies and foreign clubs B): balanced, attacking,
    cautious, pressing, long ball. Each shifts the gap `chooseMt` and `chooseIns` judge by and
    has a favourite shape, played when within `STYF` of his best (`planWeek`). The leans cancel
    out, so total goals stay put; the shapes' multipliers are not symmetric, so check the shape
    mix (4-5-1 against 4-3-3) before changing a favourite. Shown on Match day (with the
    assistant's word on it) and the Jobs screen's managers.
    Transfer styles (`TS` in data.js; `tsOf(cid)`, `mTs(m)`: `m.ts`, set in `newMgr` like `m.st`;
    an older save's managers from their id; yours and vacancies none): youth, bargains, big names,
    steady. They change who is bought, never how often or within what budget: `aiBuy` adds `tsAdd`
    to each noticed player's ranking (and a youth manager signs no one over `TS.Y.to`), and
    `aiSales` gives a listed player to one of the clubs that want him weighted `TSW` to the power
    of `tsFit` (-1/0/1; one `rnd`, as a plain pick). Free agents are unchanged. Over 8 worlds x 2
    seasons AI spending moved +1%; youth managers buy at 24.8, steady ones at 27; bargain hunters
    pay 0.88 of value against 0.94 for big names. Shown on Match day and the Jobs screen.
  - `injury.js` injury risk and length, weekly recovery, physio messages.
  - `cards.js` bookings and red cards in a match (`CARD`, two card moments a player, scaled by
    Aggression; a booked player is more careful), bans (`discipline`: 5/10/15 bookings 1/2/3
    matches, a straight red 3, two bookings 1), and the summer reset (`cardSummer`). A ban
    counts down one for each match his club plays, league or cup. Anything that picks players
    must skip `p.sb` (`pool` does).
  - `world.js` world generation. Names in use (`USED`, `pname`) follow `S.pl`, rebuilt when the
    state has changed since the last name, so a restored snapshot picks the same names and draws. `match.js` matches (in periods between injuries, with
    substitutes, always broken at half-time), ratings, crowds, tables. `playG` is the match as a
    generator: with `setHT(true)` your league, cup or play-off match yields at half-time for your changes
    (`{mt, subs: [[off, on]]}`, 's' events), and again before extra time (`ph: 'et'`; changes from
    minute 90, `hs` rows `[off, on, 90]`, the record's `htp` 2 rather than 1); `play` runs it straight
    through. Before extra time every AI side makes the substitutions it has left by the half-time
    rule (`aiET`, `aiSubs`: no `rnd`, decided before yours), so stopping still changes nothing. What it yields
    carries a half-time team sheet (`htSheet`, `HTR`: a first-half rating per player from his fit
    and what he did, no `rnd` and no noise; injuries and red cards so far). Headers come from
    `hsh`, not `rnd`, so the half-time commentary matches the full-time one. Missed chances (`CH`: saved, woodwork, blocked or
    wide; a better keeper saves more) follow the same strengths as the goals but never change
    the score. Your matches record their events in `S.cm` for the commentary.
    AI half-time changes (`aiHalf`, `AIH`): every side but yours, in every match, decides at
    half-time on the first half alone (before your changes, no `rnd`, so stopping changes
    nothing): behind, mentality a step up; ahead, a step down unless `AIH.gap` the stronger (two
    up: always); tempo untouched (two down used to mean Attacking and high tempo, which made 8+
    goal games about twice as common as in real English football); then up to `AIH.n` substitutes,
    keeping `AIH.keep` for injuries, whoever a fresh bench man beats by `AIH.sub` over the second
    half with tiredness counted. Recorded as 's' and 't' (u/d) events; `AIH.off` is for tests.
    They add about 0.07 goals a game (fresh legs widen the strength gap, and goals rise faster
    with it than they fall).
  - `commentary.js` the commentary text from those events (`lines`, phrases picked with `hsh`,
    so a match always reads the same; `cmOf`, `endOf`). Players go by surname, with an initial
    (or the first name) when two in the match share one (`surOf`).
    A second leg (play-off semi-final or European round) reads its first leg from the tie
    (`legOne(h, a, wk)`, `aggNow`; nothing extra stored in `S.cm`): the aggregate at half-time
    and full-time, who goes through, the scoreboard's "agg", and Match day's first-leg line.
    `upNext` gives a Cup replay ` replay` in `lab` and the drawn match as `rp`. Play-off matches
    stop like any of yours (`poG` in playoff.js, a generator like `cupG`, kept in their old order, so
    they carry no other scores; `poWeek` plays it straight through). The match screen (`views/match.js`)
    replays it after Continue (`S.ui.mq`; menu and Continue hidden until it ends) or reads it
    back (`S.ui.mv`) from the result message or the fixtures.
  - `market.js` transfers, AI market, incoming bids, contract talks (`negotiate`, `sign`), budgets,
    `noDeal` (why a deal can't happen) and listing at an asking price (`listFor`).
    Board requests (finance.js `ASK`, `boardView`, `askBoard`, `askWhen`, `askWin`; `S.ba` the
    window of the last ask of each budget, 'yr.s' pre-season or 'yr.j' January, an older save's
    week numbers count as never): each budget once in each window; yes only at confidence 50+ and,
    in January, at or above the target (`S.tgt`); transfer money `askShare` (`ASK.lo` at 50 to
    `ASK.hi` at 100) of the cash beyond the budget and `ASK.res` weeks' wages, refused while more
    than half of the last lot is unspent (`S.bt {n, add}`); wages up `ASK.wb`, to `ASK.cap` of
    `afford`; a no costs 3 confidence.
    Prices: `value` is what a player is worth, `ask` what an AI club charges another AI club,
    `askOf` what his club charges you (the figure shown everywhere). Keep `askOf` and
    `offerResp` in step.
    AI clubs list their surplus (`aiSurplus`, down to `SELL.keep` 22: the eleven, seven more and
    two youngsters stay), sell listed players to clubs that would start them (`aiSales`) and, when
    their wage bill is over what they can afford (`overW`), list high earners and in the end
    release one with a pay-off (`aiWages`). Free agents sign for at least `FREECUT` of their
    demand and only if the wages fit. Anything that lists an AI player uses `listAt`, so the
    weeks on the list (`p.lw`) are counted.
    Bids for your players you haven't listed (`UNL` in `bidsForMe`): any English AI club at most
    `UNL.below` divisions below you that would start him (his `kr` within half a point of its
    weakest starter there) and has `UNL.tb` of his value may bid; his weekly chance is `UNL.p`
    times the share of `UNL.cap` such clubs, `UNL.bench` times that outside your eleven. Measured
    over 6 careers x 90 weeks: one bid every 6-13 weeks, for 7-13 different players.
    Your player listed below his value (`CHEAP`, `cheapBy` in `bidsForMe`): bids up to
    1 + `CHEAP.more` times as often at half his value, and a second club may bid the same week
    (`CHEAP.rival` at half); `bidAccept` closes any rival bid. At or above his value nothing changes.
    With a rival bid open (`rivals(m)`), you can ask both for their best offer (`bestOffers`,
    `BEST`; Inbox button): each raises once, to your asking price (his value if unlisted) up to
    `BEST.top` more within its budget, or stands by its bid (`BEST.firm`); fees round down to £5k
    (`bestRound`). The better one stands as final (`a.bo`, `a.mx = a.fee`, so `bidCounter` above
    it ends the talks); level offers go to the first bidder; the other drops out. `rnd` only on
    the ask.
  - `model.js` the player lookup (`ix`): `squad`, `bill` and `byId` read per-club lists, not a
    scan of every player. **Anything that sets `p.c` uses `setC(p, to)`** (it also splits the season's record at the move, `p.sp`); anything else that
    changes `p.lo` or adds or removes players without a new `S.pl` calls `moved()`.
    `tests/index.test.mjs` checks the lists against a full scan every week of a season.
  - `model.js` prices: `LIST` discounts for an AI player unsold on the list (15%, 30% after 8
    weeks; with the debt discount capped at 35%, `offAsk`). `wkAbs` counts weeks across seasons.
    `rich(c)` is how flush a Premier AI club is (0-0.4 from £10m); it pays signings that much
    more and, in the summer, gives its players a rise of `rich * RAISE` (season.js) as a money
    sink. AI wage budgets are capped at `AIW` (95%) of what the club can afford.
  - `finance.js` sponsorship (`offers`, `chooseSpon`; every AI club signs the win bonus deal),
    kit deals (`KK`, `kitOffers`, `chooseKit`, `autoKit`, `startKit`, `kitW`; `c.kd`, yours offered
    as `S.ko`, AI clubs the fixed fee, renewed with sponsors in `summerSpon`), commercial income
    (`comm` = `comB` in model.js less `MER.kit`, the kit deal's share, with `MER.sh` moving by the
    merchandise factor `mf`: `merchParts` are the club's three best-known players against its
    division's, its league place and cup ties won, `cupWins`; the star and league parts average
    zero across a division; `cmF` your commercial manager, `CMX` in data.js, `cmGain`). The board
    budget (`wkIncome`) on normal merchandise sales (`mf` 1), as on ordinary crowds: budgeting on
    the real figure put 5-15 more players on the free list by the second summer.
    parachute payments (`para`), your ground improvements (`PJ`, `startPj`, paid 20% then
    weekly), each week's money (`weekly`), what the club can afford (`afford`) and the summer
    forecast (`fcast`). Keep `fcast` in step with `weekly` and the prize money in `rollover`
    (European entry money too: `euEntry` in europe.js, from `END` once the places are settled).
  - `cup.js` the League Cup and the Cup: draws, midweek ties (`cupWeek`, played before the
    league round, so the week's elevens are rebuilt after it), prize money, messages. Seven
    rounds for 60 clubs: the 40 below the Premier Division play the first round, Premier clubs
    wait in `wt` and join when the lowest-ranked (`lowest`) have cut the field to 32. A cup
    begun before Division Two has six rounds and no `n`; use `fin`, `rnOf`, `wkOf`, `pzOf`, never
    the round arrays directly. Both finals are at a neutral ground (`cup.nu` and `cup.ng`: no home
    side, a crowd from both clubs' support within `NF`, the gate at their average ticket price,
    shared as usual; no ground record); the Cup final is in week 43, after the last league round
    (`LW`), so `upNext` gives a final `h`/`a` null and `o` the opponent.
  - `season.js` the week (`advance`), board, summer rollover (three up and three down between
    each pair of divisions; relegation clauses: 25% off every contract at a relegated club;
    forms Division Two for older saves, electing its three strongest clubs), development,
    `startCareer`. Keeping the world's standard steady (`npm run drift`; `VET`, `GRAD`, `RENEW` in
    data.js): AI clubs decide their ending contracts together, best first (a veteran of `VET.age`
    up to the squad's middle gets a year at a time; a club under `SELL.keep` keeps anyone within
    `VET.short`), at his market rate up or down, never below `RENEW.cut` of the old wage; the
    summer's free cut goes oldest first from `VET.free`, the pool is topped up to `VET.gen`, and in
    the season one new free agent a week while there are fewer than `VET.low`; `GRAD.n` + `GRAD.p`
    graduates a club, potential `GRAD.e` under `genPA`, the reputation scale flatter above
    `GRAD.piv`. A player generated under 24 starts `young()` (world.js) under the standard. A new world's squads
    below the Premier start `LIFT` (1) above the reputation scale, wages as without it: they used to
    rise 8-9% over the first seasons to where the division settles, whatever the start. `upNext()` is your next match (`{k: l/c/p, h, a, t, lab}`; `oppOf(m)` the
    opponent) for the Match day screen (`views/pre.js`, before every match unless `S.pmo`).
    `advance({half: true})` stops after your midweek cup tie when you also play on Saturday
    (`S.hw` = half-way through the week; the next `advance()` plays the rest). Without `half`
    the week plays whole, as the tests do; `tests/matchday.test.mjs` checks both end the same.
    `advance({ht: true})` also stops at your half-time (the week is the generator `weekG`, held
    in memory; `S.htp` set, `save()` does nothing); `advance({hc})` plays on. Your match is played
    last in its round (league) or week (cups), and its commentary record carries the others
    (`os`: [home, away, home goal minutes, away goal minutes]). `tests/halftime.test.mjs` checks
    that stopping and changing nothing ends the same as not stopping.
    `formLine(cid)` (match.js) is a club's last five league results.
    Assists (`assist`, `AST` in match.js): each goal's scorer comes from `rnd` as before, the
    team-mate who set it up (or nobody, `AST.none`) from `hsh`, so assists change no result;
    a sc entry is [scorer, minute, side, assist]. Clean sheets: the one keeper who played a whole
    league match without conceding. League only; background leagues record neither. The Table
    screen's Stats tab (`views/stats.js`, `S.ui.sd` its division) shows leaders and your squad.
    Set pieces (`SP`, `TAKE`, `taker`, `edge`, `penP` in match.js): `SP.pen`, `SP.fk` and `SP.co`
    of each side's expected goals come from penalties (awarded at `SP.pen / SP.conv`, scored by
    `penP`, a miss saved, off the woodwork or wide), direct free kicks and corner headers; the
    rest is open play. Each is scaled by the side's `edge` over the other (its taker against
    theirs, keeper against keeper; heading in each box for corners), zero on average in any
    division, so total goals are unchanged. Takers: yours `S.tk`, AI clubs `bestTaker` on the
    pitch; your penalty taker goes first in a shoot-out.
    Team instructions (`INS` in data.js; `insOf`, `insMul`, `wideQ` in match.js): `c.ins`
    `{p, t, w}` pressing, tempo and width, each L/N/H (missing = N). Each multiplies the side's
    own scoring (`a`), the other side's (`c`) and how fast its players tire (`t`, in `fade` and
    `tire`, the side's `o.tf`); width also turns on `wideQ`, its wide players against its central
    ones. AI clubs choose per match (`chooseIns` in tactics.js: favourite high tempo, underdog low
    tempo and low press, high press with the legs for it, width from `wideQ`); the assistant
    suggests the same for you (`asReport`). Half-time can change them for the second half
    (`{mt, subs, ins}`).
    Reshaping at a stop (half-time or before extra time): `{fm, pl}` a shape and a player id (or 0)
    for each of its slots, exactly the men on the pitch after the substitutions, or nothing changes.
    The screen (`htPlan`, `htSubs` in views/match.js) places them by `placeXI` (team.js: the coach's
    best fit, each man short leaving a slot empty in the line you choose, never the keeper's) and
    you swap by clicking two; `shapeOf` names it ('4-4-1'). The side's `o.fm` then drives
    `expGoals`; events still to come follow their man (`follow`), each man's `played` record his
    new slot (`reslot`); a change is an 'sh' event in the commentary. AI sides place their men again
    at half-time after their substitutions (`aiPlace`, a man short where it costs least) when that
    gains `RESLOT.min`; no `rnd`, so stopping still changes nothing. `tests/ins.test.mjs` checks that no setting dominates.
  - `contract.js` contract extras for your contracts (`CT` in data.js). In talks (`negotiate(w,
    y, x)`, `x` `{sf, ab, gb, pb, rc, cc}`; a pre-contract takes them without `sf`, kept as `p.px` and set by `setExtras` when he arrives in `rollover`) a signing-on fee (from the transfer
    budget, booked `sgn`), appearance and goal bonuses (`p.ab`, `p.gb`; paid by `payBonus` at the
    end of every match you play, booked `bon`; in `fcast` per league match as `bonusBill`) and a
    release clause (`p.rcl`, `clauseFee`: 1.5x or 2x his value) count as wage to him (`extraW`,
    never more than `CT.max` of his demand). `clauses()` (weekly, yours only): the keenest club
    for whom the clause is a bargain triggers it, likelier the bigger the bargain (`keenest`).
    A promotion and trophy bonus (`p.pb`, `x.pb`): a lump sum for each honour of the season record
    (promotion or a title once, each cup once; `honBonus` at the start of `rollover`, booked `bon`),
    expected at `honP()` honours a season in `bonusWk` (`CT.hon` by your club's reputation rank,
    `expOf`, measured over 1,800 club-seasons; `CT.pbP` out of work); `fcast` takes `honCost()`, the
    honours expected until the season record is written and the real ones after. Conditional release clauses (`p.cc {k, f}`,
    `x.cc` 'r:1', 'n:1.5'; `CT.cc`): relegation, or no promotion below the Premier only; tested
    once in the summer they apply (`ccSummer`, late in `rollover`: the keenest club's bargain
    chance, no weekly `CT.rcP`). A new signing or pre-contract (not a renewal) whose `kr` is
    `CT.ins` above `starMid` of your division insists on a release clause of either kind
    (`insists`, `hasRc`; `negotiate` returns `insist`, costing no try) unless his club's `tier` is
    below yours. Selling, you can
    ask for a sell-on (`bidAccept(m, fee, pc)`, `soFee`, `p.so {c, pc}`); `sellOn` in `complete`
    pays it out of his next fee (booked `son`). Your wage-budget checks (talks, loans, staff, `wageFit`,
    `gettable`, `topDown`, the screens' wage figures) use `budB()`: `bill()` plus `bonusW()`, the
    bonuses your players expect a week; `bill()` itself, and so the weekly wages, leave them out. `complete` drops `ab`, `gb`, `pb`, `rcl` and `cc`, so AI-to-AI
    deals stay plain; none of it uses `rnd` unless one of your players has a clause.
  - `ambition.js` yours only (`RISE`, `STA` in data.js). Rises (`riseWeek`, `riseDue`,
    `answerRise` give/talk/refuse): a regular (`key`) with more than a year left whose demand is
    `RISE.gap` times his wage asks, once a season (`p.ry`), `RISE.n` asks in `RISE.per` weeks, a
    week's chance from `hsh`; silence after `RISE.exp` weeks is a no (morale, `p.rw` wait). Staff
    (`poachWeek`, `answerPoach` match/go): at most once every `STA.every` weeks, a club `STA.up`
    reputation bigger whose `reach` covers him offers one of your staff of quality `STA.min`+;
    silence and he goes. Either way they pay compensation (`compOf` in staff.js: his wages for the
    rest of his contract, `STA.comp` weeks at most), booked as `S.f.stc`. `S.rq`, `S.pw` (missing = none). A bid you turn down (`bidReject` in
    market.js: rejected, lapsed, or they walk away) from a higher division or `RISE.rep` more
    reputation that he'd join (`willing`) costs `RISE.bid` morale (`mx` 'bid').
  - `friendly.js` pre-season friendlies (`FR` in data.js), yours only: arranged on the Fixtures
    screen for the Saturdays of weeks `FR.wks` (`frOffers` from `hsh`: a smaller club at home, a
    bigger one away, a background league's club on tour; `arrange`, `callOff`, `frWhy`), played in
    `restG` (`frG`, yields at half-time like any of your matches) through `playG` with `cup.fr`:
    no table, stats, ratings, records, bans, bonuses or other money there (`fr` branch). Money in
    `frG`: your gate at home (`FR.crowd` of a league crowd), the bigger club's fee (`FR.fee`, they
    pay it), the tour's cost (`FR.tour`), booked `S.f.fr`/`S.f.frt`; `frCash` for `fcast`. Each one
    a new signing plays takes 1/`FR.settle` off his settling (`p.sf`, `settle` in model.js);
    `FR.mo` morale ('fr') for whoever played; `seen` as in any match. `upNext` gives `k: 'f'`, the
    commentary record `k: 'f'`, `nm` 'Friendly'. AI clubs play their own (`aiFr`, after yours in
    `restG`): each English AI club with chance `FR.ai` a Saturday, paired at random (never you or
    your opponent that day), through `play` with `cup.fr`; the home club keeps the gate, and the
    players gain `p.sf`, `FR.mo` morale and sharpness. friendly.js is imported by finance.js, so mind import order in
    app.js (a new import first there once broke the browser load with a cycle).
  - `loan.js` loans: who can be borrowed (`noLoan`, `need`), `startLoan`, `endLoan`, the weekly
    loan round (`loanWeek`: loans ending, recalls, offers for players you make available) and
    `loanSummer`. Loan fees (`loanFee`, `LOAN.fee` of his value, none at 21 or under) and an
    option to buy at `optPrice` (asking price plus a tenth, fixed at the start; `optWhy`, `buyOut`:
    he joins on his current contract). A player on loan has `p.c` = the club he plays for; `bill()` splits his wage.
    Anything that buys, sells or releases players must skip `p.lo`.
    AI clubs lend each other young players (`aiLoans`, `AIL`, in `loanWeek`): with chance `AIL.ch` a
    week each English AI club with over 20 of its own lends one of `AIL.age` or under outside its
    best `AIL.top` (fit, not listed, banned, pre-contracted or locked) to a smaller English club
    (lower division, or `AIL.rep` less reputation) short in his position that would play him,
    at `AIL.ws` of his wage, no fee, three months or to the end of the season. Never your club.
    About two dozen a season; news ('Loan news', tab n) for your division only; recalls and the
    summer end them as for any loan.
  - `playoff.js` play-offs below the Premier: drawn after the last league round (`startPo`),
    3rd v 6th and 4th v 5th over two legs (weeks 42-43, extra time and penalties if level on
    aggregate via `play`'s `lv`), a final at a neutral ground (week 44, `nu`). `poWinner(d)` goes up
    with the top two. Promoted clubs get promotion money (`PROMO` in season.js) and promoted
    AI clubs extra pre-season buying tries (`PBUY` in market.js); `c.pu` = season promoted for.
  - `morale.js` morale: `MO` sizes, `push` (every change goes through it), `moMatch` after each
    match (results, cup upsets, playing time; starters left out lose most, half at 21 or under;
    the captain's Influence softens drops), `moWeek` (drift to 10, faster with Determination;
    three weeks at Very low and he asks to leave: AI clubs `listAt` him, you get a 'treq'
    message), `answerReq`, `teamMo`.
    Captains (`CPT` in data.js): every side's captain leads as `lead(p)` (model.js: Influence moved
    `CPT.mo` a point of morale from 10), which both the side's rating (`finish` in team.js) and
    `soften` read; the armband goes to the best leader on the pitch. Yours: `S.cpt` (missing = that
    rule; `lineup` and `resolve` pass it to `finish`, a stand-in while he is not playing; `capId`,
    `pickCap` in morale.js: the man who loses it `CPT.strip` morale, 'cpt', the new one `CPT.up`,
    'cpu'; `fixSel` forgets one who has left, `takeOver` any). Squad screen, with the set-piece
    takers. `MOR.eff` (model.js) caps the match effect at ±0.5 of
    ability through `moEff` in `effAt`. AI buying and selling judge starters without morale
    (`base0` in market.js), so a happy eleven doesn't stop a club selling.
    Morale in talks (`MOT`, `moTalk` in model.js; yours only, so AI clubs' talks are unchanged):
    `demand` for your own player falls `MOT.happy` a point of morale above 10 (never below his
    wage) and rises `MOT.sad` a point below; at Very low he won't renew (`noRenew` in market.js,
    player screen and a rise's Talk). Another club's player asks you `MOT.keen` less a point below
    10 (`MOT.stay` more above) and `willing` takes `MOT.will` a point off the gap. Rises read
    `demand`, so a happy player asks for one less often. `rateGame` adds `MOT.rate` a point to
    his match rating (ratings change no result).
  - Fitness (`FIT`, `fiOf`, `fiDrop`, `fiRec`, `fiEff` in model.js): condition `p.fi` for his next
    match. A match takes `fiDrop` (26 less 0.6 a point of Stamina) for 90 minutes, pro rata
    (`tire` in match.js: from coming on, `s.on`, to going off); `recover(days)` (season.js) gives
    back `fiRec` a day as soon as a round is played, up to the next match day (`cupDue(w)` in
    cup.js: Wednesday if any cup ties are due, else Saturday), so `p.fi` always reads as at his
    next kick-off. `fiEff` takes `FIT.k` of ability a point below 100 in `effAt` (85% costs
    0.75), so every pick, AI or coach, rests tired players when someone fresher is better;
    `base0` adds it back. During a match a side fades as its players tire (`strNow(o, t)`). Your
    screens show it (Squad, player, Match day, half-time); `tired`, `restTired` (team.js) for the
    Match day's Rest tired players button. Reset each summer; never shown for other clubs.
    Sharpness (`SH`, `shOf`, `shEff`, `shWord`, `sharpen`, `rusty`, `sharpWeek` in model.js): `p.sh`
    0-100, missing = sharp. Every English and free player starts each season (and a new world) at
    `SH.st` (`rusty`); minutes played add `SH.g` a 90 (`sharpen` in `tire`, friendlies too); each
    league week takes `SH.l` from everyone down to `SH.lo` (`sharpWeek` in `restG`; not in
    pre-season), so a regular stays near 100 and an unused player drifts back to the floor,
    which is where he started (a lower floor pushed the bottom AI club below the balance range).
    `shEff` takes `SH.k` of ability a point below 100 in `effAt`; `base0` adds it back.
    Background and foreign players are not followed (always sharp). Shown for your players only
    (Squad, player screen, the squad card, half-time bench, Match day's Rusty line).
  - `staff.js` backroom staff: your coach, physio, youth coach and assistant manager (`S.st`;
    `AIR` the three every club pays for in `typ`, the assistant an extra, vacant at the start;
    `assist` before each of your matches raises what you know of the opponent to `asK(q)`,
    `asReport` his danger man and suggested mentality for the Match day screen), candidates (`S.sm`,
    a new one per post every `SM.every` weeks), `hire` (refused above `reach(c)` = 11 + 0.5 x reputation, or over the
    wage budget), `sack` (half the rest of the contract), `renew` (final year only, at `renW`: `STA.per` more a
    point of quality above 10; refused beyond your reach, `renWhy`), `poached` (no pay-off),
    `staffSummer` (contracts end, retirement at 65), `initStaff` (new careers, older saves).
    A commercial manager (`S.st.cm`, an extra post like the assistant; vacant at the start,
    `migrate` adds it) lifts your commercial income by `CMX` at quality 20, pro rata.
    The rules live in `model.js`: `ROLES`, `sQ(cid, k)` (your staff, `STF.vac` for a vacant
    post, `aiQ` for AI clubs from reputation, `STF.free` for free agents), `sWage`, and the
    effects `coF`/`deF`/`coA` (development), `phR`/`phX`/`phS` (injury risk and recovery),
    `yoQ`/`yoP` (youth graduates). Your staff wages are in `bill()` and booked as `stf`;
    `runC` leaves out the typical staff cost (`typ`) for your club so the money is not counted
    twice. AI clubs pay staff through `runC` as before.
  - `knowledge.js` what you know about each player (`KN` in data.js): a baseline (`kBase`: your
    squad 100, your division 40, everyone else 15), raised by playing his club (`seen`, from
    `play`) or `learn`, fading after `KN.hold` weeks. Attributes show as ranges (`attrR`, '?'
    below `KN.q`) around a perceived value (`pvA`) whose error is fixed per
    player (`hsh`), shrinks with knowledge and grows with a poorer judge (`kj`). A range is as wide
    as that error: `KN.cov` standard deviations either side, less `KN.rnd` for rounding its ends
    (ability, `estRange`: the square root of the weighted squares), so the truth is inside about
    85% of the time at every knowledge level and from any judge; one number only when a good
    judge knows him fully. `tests/knowledge.test.mjs` checks the 85% band by band. The `KN.keyN` attributes that
    count most for his position (`KEY`, `isKey`, from `W`) are read as if known at `KN.head` once
    he is known at all, so search rows and the player screen (bold) give a fair idea of quality
    before any scouting. Ability
    (`estR`, `abil` in dom.js), potential (`potEst`), the scout line (`scoutLine`) and club
    strength (`clubEst`) come from it. **No leaks**: anything a screen shows, sorts or filters
    on for another club's player must come from these or from `kr`, never `p.a`, `p.r` or
    `p.pa`; `tests/knowledge.test.mjs` scrambles the truth and requires identical pages.
    Leaving your club (`wasMine`) keeps what you knew. With two judges, the better one's view
    stands (`p.kj` only rises).
  - `scout.js` your scouts at work (hired and paid like other staff in `staff.js`; numbers in
    `SC`, data.js): up to `SC.slots` by division (3/2/1; extra ones stay after a drop until their
    contracts end). Each has one assignment `s.as`: a division (`perWk` clubs a week, in turn),
    free agents (a tenth a week) or one player (`sendTo`, a report after `repWks` 1-3 weeks with
    a verdict and his two best and two worst attributes for his position as the scout now sees
    them (`sw`: `pvAt`, with ranges), then back to `as.back`). Your shortlist (`sendList`, the Transfers shortlist's
    button): the same assignment with a queue `as.ql` (and `sl`), one report after another
    (`nextUp`: the next still on `S.sl` and `worth` a look, i.e. not watched and known less than
    `plTo`), each as quick as a single one (`wksFor`), then back; `queued(p)` for the screens. `verdict` compares what you know (`estR`) with your weakest
    starter in his position (`weakest`; `weakXI` the players themselves). `scoutView` is the
    scout's line on another club's player (player screen and reports): against your team (who he
    would replace), then his age or potential for you; your own players keep `scoutLine`; `recs` are the monthly recommendations (`SC.rec` weeks,
    up to `recN` known at `recK`%+, `gettable`, ranked by `recScore`: the gain over your weakest
    starter, less `SC.old` a year past 29, plus `SC.young` of the room to grow seen in a player
    under 24; 'New:' marks names not in the last list, `S.scf`).
    League work sends no messages of its own. Scout wages are in `bill()` (`scoutW`) and booked as
    `sco` with travel (`travel()`, England free, a background league its `travel`; `lgOf`); a
    background division is assignment `{k: 'b', lg, d, i}` ('b:SCO:0' in the list); `typ` includes `SC.slots` typical scouts so AI
    clubs pay them in running costs and yours are left out, as with staff.
  - `bg.js` background leagues (`BG` in data.js; Scotland: four divisions of ten, 36 rounds,
    one up and one down; Sweden and Norway, below): leagues you can't play in but can scout and buy from. Their clubs are
    `S.bg` (ids from `BG.base` 1000; `club()` finds them, `isBg(c)`, `c.lg` the league, `c.d` the
    division within it), fixtures `S.bgf[lg][d]`, players in `S.pl` as usual. Results come from
    the elevens' strength (`bgPlay`, `BG.g/k/home`): apps, goals and ratings, no injuries, cards
    or morale. No money: they never buy, contracts renew (`bgRenew`), squads under `BG.n` get
    local youngsters, crowded ones lose their weakest in the summer (retired, never free agents).
    No loans. Players start under-rated (`under`, half a point) with `gem` (1.5) times as many
    gems, the gap closing `close` (0.4) a year, in every background league, and knowledge by
    division (`kn`: top division 15, the rest 0). Anything that reads a player's club division
    for money or standing uses `tier(c)` (model.js: a background club's English equivalent by
    reputation, or the league's own `tier`), never `c.d`; loops over `S.cl` are English only.
    Sweden and Norway: one division of 14 each, no promotion or relegation (`up: 0`), about as
    strong as English Division One and paid like it (`tier: 1`; reputation half a point under,
    gems 1.5 times England's, the gap closing 0.4 a year), knowledge 25, travel £750 and reports a week slower (`slow`). A league
    with `off: []` plays its rounds in one block from the first English round (26 rounds, to
    week 29), then breaks until the summer. Older saves gain whichever leagues they lack at
    their next summer (`missing()`, `genBg(lgs)` in `rollover`). `NOGO` (data.js) lists real
    footballers' names that `pname` never puts together.
  - `regen.js` regens (`RG` in data.js): in the summer's retirements (`rollover`), a player whose
    peak ability (`p.pk`, kept by `notePeak` in `develop` from `RG.track` up; `peak(p)`, missing =
    his ability now) reached `starMid(0)` (the average Premier starter) comes back as a youngster
    (`regenDue` picks the club: England weighted `RG.w` by division, free agents too; a background
    league's own clubs; a European club of the same nation), made by `addYouth(c, src)` or
    `bgYouth(c, src)` in place of one of its graduates: same position, side and nationality, a new
    name, potential at that peak (`RG.sd`), a graduate's ability. `p.rg` the old player's name;
    `likeness` (knowledge.js) adds "He reminds the scouts of ..." to `scoutView` once you know him
    at `RG.k`+ (your own always). The summer news names them (`retireNote`, `RG.list`). A
    background club's summer cut spares regens up to `RG.keep`. About five a season; over 2
    worlds x 6 seasons each division's average starter stayed within 0.4 of the run without.
  - `europe.js` the European Cup (`EU` in data.js): 32 clubs, one a nation. Its 28 foreign clubs
    are background clubs of the pseudo-league `'EU'` (`isEu(c)`, `c.n` the nation code; `genEu`),
    outside `LGS`, so they have no fixtures, table or scouting division of their own; England's
    champions (`euQual`, read at the top of `rollover`), the holders and the champions of the
    background leagues join them (`startEu`, after `startCups`). Seeded draw on `coef` (`pairUp`;
    no two clubs of a nation together before the semi-finals). Weeks `EU.wk` (clear of both cups
    and their replays): two legs a round (`euG`, yours last, yields at half-time like `cupG`; the
    second leg passes `lv` and `aw` to `playG` for away goals, which count in extra time too), the
    final at a neutral ground in week `END`. `euDue(w)` for recovery, `euNext()` for `upNext`.
    Money: the home club keeps the whole gate (`cup.eu`; a foreign home crowd is `att0`, no gate),
    `EU.pz` to take part, `EU.rd` a round won, `EU.win` for the cup, booked as `S.f.eu`; reputation
    and board confidence per round won. Foreign clubs have no money (a fee paid to one goes
    nowhere, `complete`), `noLoan` and `moWeek` skip them. Transfers from abroad (`ABR`, data.js;
    `abroad(p)` in model.js): `ask` adds `ABR.prem`, `demand` `ABR.wage` (not the background
    leagues), `priceWhy` says so; `noDeal` keeps `ABR.keep` in a foreign squad, and `bgWeek` tops it
    up with youngsters; a new arrival settles in by Adaptability as before (`settle`; friendlies
    speed it, friendly.js). AI clubs:
    Premier only, `ABR.ai` a season between them (`S.abr {yr, n}`, `abN()`, missing = none). Each summer `euSummer` gives a nation a new champion with chance `EU.new` (the old
    club's players are removed, never free agents) or, in an older save, creates the clubs.
    History: `S.hi[].cu.e` (`wf`/`rf` mark a foreign winner or runner-up), `e` in the roll of
    honour for English winners. Scout assignment `{k: 'e'}` watches the clubs still in either cup.
    The Cup Winners' Cup (`CW`, `S.cw`) is the same engine: every function takes the competition
    `k` ('e', the default, or 'w'; `CO`, `EKEYS`, `stOf(k)`, `euOn(k)`, `finOf(k)`). 16 clubs:
    England's Cup winners, or the beaten finalists if the winners are in the European Cup (`q.c`
    from `euQual`), the runners-up of the background leagues (`q.b2`), a weaker cup-winning club
    (`c.cw`, `CW.drop`) for each of the `CW.na` nations with the highest coefficients, the
    holders; never a club in the European Cup (`cwEntrants`), so the two share weeks (`CW.wk` =
    `EU.wk` from the second round). Money as for the European Cup at about half (`CW.pz`, `rd`,
    `win`), also booked as `S.f.eu`. `euDue`, `euNext`, `euG`, `euLines`, `euIntro`, `startEu` and
    `euSummer` cover both; an older save gains the clubs at its next summer (`cwNote`). History
    `S.hi[].cu.w`, `w` in the roll of honour; cup-tied key 'w'; records 'w' and 'wf'.
  - `jobs.js` your jobs: `sackMe` (out of work: `S.hc = OUT` = -2, `S.ue` the week it began,
    `S.ld` the division you left; `inGame()`, `out()`), `resign`, `takeOver(cid)` (open bids, loan offers, transfer and rise requests, staff poaching
    offers and contract renewals are closed in `leave`; loans end
    both ways, staff and scouts stay with the old club, `initStaff` for the new one, `S.f` from
    zero with `S.fs` = the week, so Finances says "since you took over"; ground work in progress
    stays with its club, `c.bld`, `c.gr`), spells `S.sp`. **Out of work, `me()` is undefined**:
    anything that runs in the week or on a screen you can see out of work checks `S.hc >= 0`
    (`myD()` for your division). `tests/jobs.test.mjs` moves clubs every five weeks for two seasons.
  - `manager.js` managers (`MGR`): every English club's `S.mg` `{id, f, l, rep, by, c, s, st}` (`st` his style; names
    from `hsh`; `c` -1 = out of work), vacancies `S.vac` `{c, o, f, np}` (opened by `open(cid)`,
    filled by `fill` in `mgWeek`: the pool, or a one-level poach), AI boards (`boards`, monthly
    from `MGR.from`; `mgSummer` after relegation or a poor finish). Your reputation `S.mrep`
    (`startRep`, `repSummer`, `hurt` when sacked, `oldRep` for older saves; `repWord`). The
    market: `lookWhy(c)` (considered within `MGR.look`; never the club that sacked you), `apply`
    (`S.ap`, answered a week later), offers as messages `act: {k: 'job', cid, exp}`, `accept`,
    `decline`, `noMove` (not mid-week or with your season's matches still to play). Out of work
    (`outWks()`, weeks played out of work, `S.uw`; never `wkAbs()` differences, which count a
    summer as 8 weeks): clubs at your level come to you, smaller ones after `MGR.wide` weeks, the
    smallest vacancy after twice that, and from `MGR.make` weeks with nothing open a struggling
    club in your range sacks its manager to offer you the job (`makeRoom`); a last resort of
    either kind at most once every `MGR.remake` weeks (`S.mk`). No effect on results.
    Contracts (`MC`; `mgW(c, r)` the wage, by tier and the club's and manager's reputation;
    `wksTo`, `payOf`, `endY`): AI managers `m.w`, `m.ce` (from `hsh` in `mgCons` for any manager
    in a job without one, two or three seasons on appointment in `fill`; in `mgSummer` one ending
    is renewed for two seasons unless the club finished `MGR.gap` or more below `expOf`, when he
    leaves). Yours `S.mc` `{w, ce, of, no}` (`startCareer`, `takeOver(cid, how, t)` from the job
    offer's `act.w`/`act.ce`, `myTerms`). Wages are an earnings figure only (`S.ern`, spells' `e`;
    `earn(n)` in `mgWeek`, the summer's weeks in `rollover`): AI running costs already cover them.
    A sacking costs the club the rest of the contract from `c.bal`: AI at once (`sackAI`, and the
    boards weigh it, `costK`); yours half at once and then your wage weekly (`payMe`, `S.pof`),
    never for resigning or a contract that ran out. Your final season: from week `MC.rnw` with
    confidence `MC.conf`+, the board offer a new deal once (`renewWeek`, message `act.k` 'mct',
    `conYes`/`conNo`); with none, or turned down, the summer ends your job (`sackMe(t, 'end')`: out
    of work, no reputation lost, never barred from going back). `tests/mcontract.test.mjs`.
  - `history.js` history: `seasonRecord` (from `review` at `END`, once a season) writes `S.hi`:
    each division's champions, runners-up, promoted (play-off winner marked) and relegated clubs,
    the cup finals, the awards (`HI`: player of the season, best average league rating at 20+
    league games; young player, 21 or under and not the same man; top scorer, league goals; team of
    the season `tm`, a 4-4-2 (`TOS`) of natural positions at 20+ league games, best average rating
    slot by slot; manager of the season `mos`, `MOS`: places above `expOf` (model.js) plus the title or
    promotion, you included, worth `MOS.rep` reputation and a big-moment card) and
    your season (`me`: club, place, points, honours). Club records `S.cr` for English clubs from
    `S.crs`: `clubRec` after every match (biggest win and defeat by margin, record crowd),
    `feeRec` in `complete` (record fee paid and received), and each summer `tally` your club's
    league and cup appearances and goals per player (kept to `HI.keep`). Names are stored as text.
    `honours()` the roll of honour. Shown on the Table screen's History tab (`views/history.js`).
    No `rnd` and no effect on results.
  - `save.js` save, load, upgrades for older saves (`migrate`). A save the browser refuses (full
    storage, a private window) sets `SV.err` and every screen warns (`saveWarn` in app.js) with
    the date of the last good save (`SV.at`). A career as a file: `readSave` (checks a file or
    pasted code), `saveInfo`, `saveName` (club and game date); the Game screen downloads and loads
    it (`download`, `useSave` in app.js; loading over a career asks first), as can the new game
    screen. The golden test fails if a two-season save passes
    2 million characters (browsers keep about 5 million a site).
- Messages: `msg(t, b, act, g)` (model.js), `g` the Inbox tab (`MSGG`: t transfers, m matches, c
  club, n news); give every new message one. The week's routine news (your players fit again,
  AI transfers, AI loans) goes through `wkNews(heading, body, t, g)` into one 'Week round-up'
  (News), between `newsOpen()` and `newsClose()` in `restG`; outside a week (a test calling `heal()`
  alone) each is its own message as before. The welcome (`startCareer`) ends with a short
  checklist for pre-season. Rises and scouting go under Club, the season review
  and the new season's welcome under News (`migrate` re-tags a save made before that move).
  `msgG` guesses for an older save's messages. The
  Inbox (`views/inbox.js`, `S.ui.ib`) adds All and Needs a reply (`needsReply`).
  Transfer search filters by nationality (`nt`, `NAT`) and age down to 18 or under, and can sort by one attribute (`so` 'a' + its index, `atSort`): on `pvAt`, never the
  truth, unknowns last, injury proneness lowest first. Position (`posOk`): a line or one position
  (`POSN`; FC a centre forward, code F), with `x` his second positions too. Attribute filters
  match (`am`, `AMN`) on the best guess (g), could be (c: the range reaches it) or sure (s: all of
  it does); with filters set the results give the count for each. Results compare as columns
  (`cols`: the position's `KEY` attributes, those filtered on and the sort one; best guess over
  the range, a heading sorts), and a Scout button (`freeSc`: your best scout not on a player;
  none shown when every scout is) sends him there with `sendTo`.
- `js/ui/` screens. `app.js` renders, handles clicks and boots the game; one file per screen
  under `views/`. UI may read and change `S`, but game rules belong in `core`. The squad
  screen's player card (`pickCard` in views/squad.js, `#pcd`) shows the player under the pointer
  or the one picked to move (`S.ui.sw`), pinned above the Continue bar (`--cbh`); hovering
  redraws only the card, never the buttons. With a player picked, pointing at another shows the
  two side by side (`compare`: each in the other's slot, every attribute, the better one bright);
  Mac only, as an iPad has no hover and its second tap swaps.
  Pointing at a shirt in the lower half of the window moves the card to the top (`.pcd.up`), so it
  never covers the shirt you point at. The Table screen's tabs come in labelled groups (England,
  Records, Cups, Abroad; `.tgs`). Half-time has a second Second half button by the score.
  Before a division's first league match the Stats tab shows last season's awards from `S.hi`.
  The player screen (`views/player.js`): a name bar in his club's kit colours, tabs Skills (the
  attributes, a few status lines and this season's league and cup figures), Fitness and form,
  Contract and value, Career (`S.ui.ptab`); the scout line, actions and a wide Back on every tab.
  A big moment of bad news (relegated, sacked) dims the poster.
  Headings: a screen or panel title is the blue `.hb` bar; a section within it is a plain `h3`
  (cyan, one style everywhere). A disabled button is flat and dashed; say nearby why it is.
  Help text: explanation paragraphs carry the class `hlp`, hidden when `S.nhl` (the Game screen's
  Help text Off); give any new explanation that class, never data. Keep a copy (app.js `dlDue`):
  after `DLWAIT` real days without a download or copied code a reminder shows on every screen
  (`S.dk` `{t, f, z}`, real time, never read in core); a download also asks the browser to keep the
  site's data (`navigator.storage.persist`, `SV.kept`). Big moments (`views/moment.js`): `next()`
  compares `snap()` before and after a week and queues full-screen cards in `S.ui.bmq` (a cup won,
  the season's title, promotion, relegation or European Cup, sacked; `jobCard` on taking a job),
  shown once the match replay is over; no rules. Navigation: `go()` pushes browser history, so
  Back returns (never during a replay or a card); letter keys for the screens (`KEYV`) and C or
  Space for Continue, never while typing or with a dialog open. Transfers' filters fold behind
  a bar (`S.ui.tfo`); a new search is priced within your transfer budget (`TFD.mx` 'b'; free agents
  always shown). The Squad screen's mentality and team instructions fold behind a Tactics bar
  (`S.ui.tco`) so the pitch comes first. The nav (`#nv`) narrows at 860px and wraps below about
  680px rather than hide a tab off the edge.
- `css/style.css` the retro look. `index.html` the page shell.
- `legacy/dugout-v0.4.1.html` the original single-file version, kept for reference only.

## Rules to keep

1. **The golden test must pass.** It plays two seasons from a fixed seed and compares a hash of
   the final state. If a change alters behaviour on purpose, run `npm run golden`, check the
   summary diff makes sense, and say so in the commit message. If you didn't mean to change
   behaviour, the test has caught a bug.
2. **Never break a saved career silently.** Saves are `S` as JSON under
   `dugout9798.save.v2` (`S.v === 2`). New fields must default safely when missing (`p.h || []`),
   or get an upgrade step in `migrate()`. If a change truly can't be upgraded, bump the version,
   change the key, and tell the player on the new game screen.
3. **Keep the balance tests green.** Targets: 2.2-3.2 goals a game, home win share 0.36-0.56,
   champions on 60-110 points, bottom AI club on 8-42, squads 13-32, 40-150 free agents, all in
   each of the three divisions; the richest Premier club under £60m; by the fourth season the
   starters of every division within 5% of the first season's (`npm run drift`: within 3% over
   ten seasons, one world in four reaching 3.1% in Division Two), and at least 20% of English
   players 29 or over.
   If a feature moves these on purpose, adjust the range and explain why in the commit.
4. **Player-facing text**: UK spelling, single dashes (never em dashes), plain words,
   money as `money()` (£250k, £1.2m), dates as `fmtD()` (Sat 9.8.97).
5. **Retro look**: blue header bars, yellow values, bevelled grey buttons, Archivo Black for
   names. Designed for a Mac: a desktop window and beside a chat at about 700px. No iPad or
   touch target any more (44px buttons stay; no need to shrink them). A 390px phone should still
   not scroll sideways (the smoke test checks), but it isn't the priority.
6. **All clubs and players are fictional.** Don't add real player databases, real names or
   copied game data to this repo. See BACKLOG.md for the "bring your own database" idea.
7. Lint must pass (`npm run lint`); it catches names used without being imported.

## Data model quick reference

- Calendar: a season starts on the Saturday on or after 12 July. `S.wk` 0-3 is pre-season,
  league rounds are weeks 4-41 (`round = wk - 4`, last round `LW`), the play-offs weeks 42-44,
  `END` (44) posts the review, and the next `advance()` runs the summer (`rollover`). Use `LW`
  and `END` from data.js, never 41 or 44. `S.yr` is the year the season starts.
- Player: `a` attributes (index with `A.pac` etc., 1-20), `r` ability, `pa` hidden potential,
  `x` second positions as codes (`['DC', 'MR']`; `pc`/`posS` in model.js, shown DR/DC/MR; missing =
  none; `secondPos` sets them from `hsh` and his attributes; `S.xv` = older saves have had theirs),
  `c` club id (-1 = free agent), `w` weekly wage, `ce` year the contract ends (30 June), `ab`/`gb`/`pb`/`rcl`/`cc` your contract's
  appearance, goal and honours bonuses, release clause fee and relegation or no-promotion clause
  `{k: r/n, f}`, `px` the extras of a pre-contract with you, from 1 July, `so` `{c, pc}` the club owed pc of his next
  fee (all missing = none; contract.js), `cu` cup-tied: the club he has played each cup for this
  season `{l, c}` (missing = none),
  `ls` transfer listed, `pre` club he has a pre-contract with, `h` moves, `ss` past seasons, a row
  for each club he played for that season (`seasonRows` in model.js; a loan row reads "Club (loan)";
  one released in-season and unsigned at the summer keeps his, under the club that let him go;
  twelve seasons kept), `sp` this season's totals at each move so far (`setC` adds them; cleared
  each summer; missing = no move),
  `mr` last five match ratings, `rt`/`rn` season rating total (x10) and league games,
  `as`/`cs` league assists and clean sheets this season (missing = none; `ss` rows gain the
  season's assists as a sixth entry, missing in older rows),
  `ca`/`cg` cup appearances and goals this season (missing = none),
  `iw` matches still to miss through injury (missing = fit), `in` the injury's name,
  `sb` matches still banned, `yc`/`rc` bookings and red cards this season (all missing = none),
  `jd` date he joined his club (no move for six months after; missing = free to move),
  `lp` your asking price while he's on your transfer list (missing = his value),
  `lw` week (`wkAbs`) an AI club listed him (missing = counts from now),
  `lo` loan `{f: his own club, s: start week, e: end week, ws: wage share the borrower pays}`
  (missing = not on loan; every loan ends by the summer), `la` you've made him available for
  loan, `fi` condition 30-100 for his next match (missing = 100), `mo` morale 1-20 (missing = 10), `mx` reason for its last big change (`REASON`), `mq`
  weeks at Very low, `tq` week before which he won't ask to leave again (missing = none), `ry` season he last asked
  for a rise, `rw` week before which he won't ask again (ambition.js; missing = none),
  `pk` his peak ability (from `RG.track`; missing = his ability now), `rg` the retired player he is
  the regen of (regen.js; missing = none),
  `pr` reputation: the ability the football world thinks he has, set at birth (`r`, or `r - REP.gem`
  for a hidden gem, about 1 in 100, `gemRoll`, also rolled each summer for overlooked players) and
  closing on `r` each development step (`repStep`, faster at bigger clubs and for regulars).
  Prices, wage demands, whether he'd join and AI clubs' interest use `kr(p)` (= `pr`); AI clubs
  judge his play by `r`. `k` your knowledge of him 0-100 as last learnt, `kw` the week (`wkAbs`)
  it was, `kj` the judging (1-20) behind it (all missing = the baseline; see knowledge.js).
  Development (`develop`) comes in four
  quarters (`DEVW` weeks 14, 24, 34, then the summer), each `s = 0.25` of a year, judged by the
  player's age at the coming summer; trends scale with `s`, random swings with its square root.
  Players 23 or under with 15+ league games so far, pro rata (`DEV`), develop 15% faster. `p.dv`
  is your player's ability change this season (the player screen's Training line; cleared each
  summer, missing = none). Training focus (`TRN` in data.js, `S.tf` B/F/A/D/Y, missing = B;
  `focusOf(p)`, Staff screen): your squad's focus attributes grow by `TRN.up` and the rest by
  less, so the position-weighted ability gained stays as under Balanced; Fitness also slows the
  age decline of pace and stamina (`dec`) and speeds recovery (`rec` in `fiRec`); Youth speeds
  players of 21 or under and slows everyone else. AI clubs train Balanced.
  `tests/training.test.mjs` keeps each focus within 3% of Balanced.
- Divisions: 0 Premier, 1 Division One, 2 Division Two, 20 clubs each (`DIV`; `theDiv(d)` in a
  sentence). Loop with `divs()` or `S.fx.length`, never `[0, 1]`. Money steps down by division:
  `TV`, `DM` (wages), `PRICE`, `PZ` (prize money a place), `runC`, `comm`, crowds. New careers
  start at any club (`startCareer(cid, name, 'club')`, on the club's own budget and balance) or
  with the classic start (`'classic'`, the default: one of the five smallest Division Two clubs,
  transfer budget from reputation; `START` in data.js). Parachute payments are for Division One
  only. Free agents come from all three levels (`genFree`).
- Club: `d` division, `rep` reputation (1-20), `bal` bank balance,
  `tb` transfer budget, `wb` weekly wage budget, `cap` ground, `tp` ticket price,
  `fm` formation, `mt` mentality (D/N/A, missing = N), `t` table row [P, W, D, L, F, A, Pts],
  `sp` sponsor deal `{k: f/w/t, w weekly, b bonus, y last season, d division, nm}` (missing =
  none), `kd` kit deal `{k: f/r/s, w weekly, s shirt sales share a week at mf 1, y, d, nm}`
  (missing = none; `migrate` gives every club one), `pc` parachute seasons left after relegation (2, 1, missing = none; at 2 the overdraft
  limit `od` steps down through the season), `rl` week of its last wage release (AI only).
- `S.hc` your club id, `S.msg` inbox (bids carry `act: {k: 'bid', ...}`), `S.ng` contract talks
  in progress, `S.f` this season's money (`para`, `spon`, `bld`, `cg` cup gates, `cp` cup prizes, `po` play-off gates and prize, `sco` scouting, `fr`/`frt` friendlies' takings and tour costs may be
  missing in older saves),
  `S.so` sponsor offers waiting for you, `S.ko` kit offers (both missing or null = none), `S.f.kit`
  kit deal income and `S.f.stc` staff compensation (missing in older saves), `S.gr` your ground work built `{bx, ct, st, up}`,
  `S.bld` work in progress `{k, cost, left, wl}`, `S.fv` finance upgrade done (see `migrate`),
  `S.sl` your shortlist (player ids, missing = empty),
  `S.cup` this season's cups `{yr, n, l: {rd, wt}, c: {rd, wt}}` (`n` 7 rounds; `wt` clubs still to
  join): `rd[i]` round i's ties `{h, a, r, w}`, `r` the
  matches played `{h, hg, ag, et, pen, wk, g}`, `w` the winner (missing or null = no cups until
  next summer; see `migrate`),
  `S.svs` your saved transfer searches (up to three `{n, f}`, missing = none),
  `S.d2n` told that Division Two is coming (older saves only),
  `S.sj` the January surplus pass has run this season,
  `S.po` this season's play-offs `{yr, d: [null, {s: [ties], f: tie, w: winner}, ...]}`, ties
  `{h: higher-placed, a, r: [{h, hg, ag, et, pen, wk}], w}` (missing = none yet),
  `S.cm` this season's commentary for your matches `{id: 'yr.wk.h.a', wk, k: l/c/p, h, a, hg,
  ag, st: [shots h, a, on target h, a], ev, nm, rd, et, pen, pk}` (cleared each summer; missing =
  none); `ev` rows `[minute, kind, side, player, ...]`: g goal (1 = header; [6] who set it up, 0 = nobody; [7] p/f/k a penalty, free kick or corner), pm a
  missed penalty (s/p/w; keeper), c chance
  (s/p/b/w, h = header; keeper), y/r/r2 cards, i injury (substitute or 0); `pk` shoot-out kicks
  `[side, player, scored]`. Result messages carry `act: {k: 'cm', id}`.
  `S.st` your staff `{co, ph, yo}`, each `{id, f, l, q, ag, w, ce}` or null if vacant (missing
  = older save; `migrate` adds them), `S.sm` candidates per post (`sc` for scouts), `S.sid` staff
  id counter, `S.sc` your scouts (a list, same fields plus `as`, the assignment; missing = older
  save, `migrate` adds one), `S.scf` ids in the last recommendations (missing = none).
  `S.bg` background clubs and `S.bgf` their fixtures (missing = older save, until its summer;
  see bg.js).
  `S.tk` your set-piece takers `{p, f, c}` player ids (missing = best available; cleared on a new
  job), `S.cpt` your captain's id (missing = the best leader on the pitch; cleared on a new job), `S.pmo` Match day screen turned off (missing = on), `S.hw` stopped half-way through the week
  (missing = no), `S.htp` stopped at half-time (never saved), `S.ba` board asks `{t, w}` (missing =
  never), `S.bt` the last transfer money they gave `{n, add}` (missing = none), `S.asv` assistant candidates given to an older save (missing = check in `migrate`),
  `S.mc`, `S.ern`, `S.pof` your contract, career earnings and pay-off still owed (missing `S.ern` = an
  older save, `migrate` gives a contract and tells the player once).
  `S.mg`, `S.vac`, `S.mrep`, `S.ap`, `S.sp`, `S.ue`, `S.uw`, `S.mk`, `S.ld`, `S.fs`: managers and your jobs (see
  manager.js and jobs.js; missing in an older save, `migrate` adds them and tells the player once;
  a saved `S.over` career becomes out of work).
  `S.hi` past seasons (see history.js; missing = an older save, told once with `S.hin`), `S.cr`
  club records by club id and `S.crs` the season they began (missing = none yet).
  `S.eu` this season's European Cup `{yr, rd: [ties a round, the final last], w, hd: holders, q:
  entrants}`, ties `{h: home in the first leg, a, r: [{h, hg, ag, et, pen, wk, g}], w}` (missing =
  an older save, until its summer); `S.f.eu` its gates and prizes. `S.cw` the Cup Winners' Cup, the
  same shape (missing = an older save, until its summer).
  `p.sh` match sharpness 0-100 (missing = sharp; model.js `SH`).
  `S.fr` this season's friendlies `{yr, g: [{w, k: h/a/t, o, r: [hg, ag] once played}]}` (missing = none;
  dropped on a new job); `p.sf` friendlies he played this season (cleared each summer).
  `S.ui` screen state (not part of the golden hash).

## Working style

The owner prefers evidence over reassurance: show test output and numbers, flag trade-offs
honestly and keep explanations short. The game is played on a Mac, so check new screens at a
desktop width and at about 700px.
