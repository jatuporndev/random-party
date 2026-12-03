# Random Party

An original fantasy board-game RPG for 1–4 players. Roll the die, cross the Cloverhart Isles, fight monsters and each other with mind-game battle commands, shop, level up, and finish with the highest net worth.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5180
npm test           # core rule tests + 25 full AI-vs-AI games
npm run build      # production build in apps/client/dist
```

Requires Node 20+.

## Playing

- **Local Party:** 2–4 players on one computer. Commands in player-vs-player duels are secret: a pass-the-device screen appears between picks.
- **Single Player:** you against up to 3 AI opponents.
- **Bestiary:** preview every hero and monster, with every animation, from 8 directions.
- **Keys:**
  - `Space` / `Enter`: roll or end turn
  - `1`–`4`: battle commands
  - `I`: status
  - `Esc`: pause
- The game autosaves after every action; use **Continue** on the main menu.

## Docs

- [Architecture, roadmap, risks](docs/ARCHITECTURE.md)
- [Combat rules and sources](docs/COMBAT_RESEARCH.md): which rules are documented Dokapon behaviour and which are original
- [Art pipeline](docs/ART_PIPELINE.md): SpriteCast analysis, art direction, naming, QC, costs

## Deploy (web)

`vercel.json` builds the client as a static site. Online multiplayer (Phase 3) will use Firebase. The web config goes in `apps/client/.env.local`, which is gitignored.
