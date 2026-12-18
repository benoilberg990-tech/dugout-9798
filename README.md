# Dugout 97/98

A retro football management game in the spirit of Championship Manager 97/98. Take over a small
Division One club with no money, trade players, haggle over fees and wages, sign Bosman free
transfers, balance the books and keep the board happy.

All clubs and players are fictional and randomly generated. Not affiliated with any real game
or league.

## Play

- **Online:** once GitHub Pages is switched on, the game lives at
  `https://<your-github-name>.github.io/<repo-name>/`. Add it to your phone's home screen.
- **On your computer:** `npm install`, then `npm start` and open http://localhost:8080.

Your career saves in the browser you play in. To move it between devices, copy the save code
from the Game screen and paste it in on the other device.

## What's in it

- Two divisions of 20 fictional clubs, three up and three down.
- 19 CM-style attributes for outfield players, plus Handling and Reflexes for keepers.
- Transfer search with attribute filters and a "would join us" filter.
- Bids, counter-offers, contract talks with hidden wage floors, Bosman pre-contracts.
- Incoming offers you must answer before the game moves on.
- Formations (4-4-2, 4-3-3, 4-5-1) with an attack-versus-defence trade-off, and player ratings
  on the pitch coloured against the division average.
- Match ratings, form, season history and transfer history for every player.
- Finances: gates, TV, commercial income, wages, ticket prices, moving transfer budget into
  wages, and a board that sacks you.

## Develop

```
npm install
npm test          # lint, unit, balance and golden tests
npm run test:ui   # browser smoke test (first time: npx playwright install chromium)
npm start         # play locally
```

See `CLAUDE.md` for how the code is organised and the rules to keep, and `BACKLOG.md` for
what's next.
