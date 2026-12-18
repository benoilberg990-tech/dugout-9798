# Backlog

Ordered roughly by what Ben asked for first. Each feature should come with tests, and most will
change the golden test on purpose (see CLAUDE.md).

## Big features

1. **Pick your own team.** Choose the starting eleven and substitutes; players' sides
   (left/centre/right) should matter, with a penalty for playing out of position. Foundation for
   tactics, injuries and morale.
2. **Tactics.** More formations (3-5-2, 5-3-2, 4-2-4), mentality (defensive / normal /
   attacking), and AI clubs that choose tactics by opponent (underdogs go defensive). Today AI
   clubs only pick the shape that suits their squad.
3. **Injuries.** Use Injury proneness and Stamina. Injury length, a physio report in the inbox,
   injured players unavailable for selection, value and morale effects.
4. **Morale.** Driven by results, playing time, being transfer listed, contract talks and
   Influence of the captain. Feeds into match ratings and performance.
5. **Loans.** Loan players in and out, wage split, recall clause, loan listing.
6. **Cup competitions.** A knockout cup for both divisions (replays, giant-killings, gate split)
   and a league cup. Fixtures fitted into midweeks.
7. **Match commentary.** CM-style text commentary minute by minute, built from match events
   (chances, goals, cards, injuries) rather than invented after the result.

## Smaller improvements

- Sort transfer search results by any attribute; show more than the best 50.
- Cards and suspensions (uses Aggression).
- Premier Division clubs build up too much cash over several seasons (the richest reach
  £30m+ by season four). Needs a money sink: wage inflation, ground costs or spending AI.
- AI clubs should sell surplus players and manage wages, not only buy.
- Board: ask for more money, ground expansion, sacking warnings with more notice.
- Scouting: hide other clubs' attributes until scouted (currently all visible, as in CM).
- A third division, so careers can start lower.
- Players should be matched to sides when the coach picks the team.

## Ideas to think about

- **Bring your own database.** Load a player file from your own device (for example
  exported from a game you own) without ever committing it to this repo. Real player data
  belongs to whoever compiled it, so it must stay out of the public repo and the public site.
