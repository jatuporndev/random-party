# Random Party: architecture, roadmap and risks

## 1. Starting point

`C:\projects\random-party` was empty, and no other project mentioned Random Party, so the game was built from scratch with the preferred stack. Online play targets **Vercel**, which cannot host a long-lived Socket.IO server, so online play uses **Firebase** instead (section 3).

## 2. Code layout

```
packages/core     @rp/core: pure TypeScript game rules (no DOM, no network)
  src/types.ts         plain-JSON state, actions and events
  src/rng.ts           seeded, serialisable PRNG (its state is stored in GameState)
  src/game.ts          applyAction(state, actor, action, expectedVersion), the authoritative reducer
  src/combat/          battle state machine, interaction rules, monster AI
  src/ai.ts            AI players: movement scoring, shopping, expected-damage combat choices
  src/data/            classes, skills, items, monsters, encounter tables, events, maps
  test/                Vitest: rule tests, flow tests, 25 complete AI-vs-AI games as fuzzing
apps/client       @rp/client: Vite + React 18 + React Three Fiber
  src/host/localHost.ts   runs the core in the browser (hotseat + single player), queues events for the presenter, autosaves
  src/scene/              3D board, toon figures, camera rig
  src/ui/                 menus, setup, HUD, town/shop, battle, status, gallery, results
  src/audio.ts            Web Audio sound effects and music, all synthesized in code (no licensed assets)
```

**Design rules**

- `applyAction` is pure: it clones its input, draws all randomness from `state.rngState`, and checks who may act.
  - Clients never roll dice or compute damage.
  - The reducer rejects actions from the wrong player and stale `expectedVersion` values (duplicate requests).
- Every rule is data-driven. Classes, skills, monsters, items, events and maps are data, and the combat code never branches on a class id.
- `redact(state, viewerId)` hides the First card's position and the opponent's locked command, for online play.
- The client never mutates game state. It renders `shown`, a snapshot that trails the true state while the event queue plays animations.

## 3. Online plan (Phase 3): Firebase instead of Socket.IO

```
Client ──callable fn "act" {roomId, action, expectedVersion}──▶ Cloud Function
                                                                 │ RTDB transaction:
                                                                 │   applyAction(@rp/core)
                                                                 ▼
RTDB  /rooms/{code}/public   (redacted state, read by room members only)
      /rooms/{code}/secret   (server-only: First card, locked commands)
      /rooms/{code}/presence (onDisconnect → connected=false, reconnect restores the seat)
Firestore  users/{uid}, matches/{id}, saves/{uid}/{gameId}
Auth       anonymous sign-in, plus an optional Google account link
```

- **Security rules:** clients can read the public room state. Only Cloud Functions write game state. Clients can write only their own presence and lobby-ready flag.
- **Lobby:**
  - 6-letter room codes and private rooms.
  - A ready system; the host can start the game and kick players.
  - A disconnected player's seat is held for N minutes, and the AI can take over the seat.
- **Cost:** Cloud Functions need the Firebase **Blaze** plan. It has a free tier but requires a billing account. This needs your approval before enabling.
- **Approval status:** you approved deploying the security rules. Nothing is deployed yet.

## 4. Roadmap

| Phase | Scope | Status |
|---|---|---|
| 1. Playable core | Menu, 2–4 local hotseat, single player vs AI, one map, dice, movement, turn order, monsters, battle system, stats, autosave | **Done and tested** |
| 2. RPG systems | Leveling, EXP, gold, equipment, inventory, 6 classes, skills, shops, inn | **Mostly done** (built alongside Phase 1). Missing: skill trees, job changes, field magic |
| 3. Online | Firebase Auth, RTDB rooms, Cloud Function authority, lobby, reconnect, redaction | Not started. Needs the Blaze plan decision |
| 4. World systems | Town liberation and ownership, tax, quests (hunt, delivery, treasure), boss missions, more maps, Give/Prank loot options, a comeback mechanic | Not started. The data model (`townsOwned`, town values) is ready |
| 5. Art and polish | Production models through the art pipeline (`docs/ART_PIPELINE.md`), VFX, composed music, UI polish, bundle splitting | Phase 1 prototype figures done |
| 6. Release | Vercel web deploy (`vercel.json` ready), Tauri desktop build for Windows/macOS, error reporting, docs | Web build verified locally |

## 5. Risks and limitations

- **Dokapon accuracy.** The damage formulas are fan-documented, not official. Card redraw timing and simultaneous command choice are unconfirmed (see `COMBAT_RESEARCH.md`).
- **Balance.** In 120 simulated AI games, class win rates ranged from 18% (Cleric) to 34% (Knight); even odds would be 25%. Results depend on AI quality, so human playtesting is needed.
- **Art.** The current figures are procedural stand-ins. Final art needs either paid generation (OpenAI, Tripo) or hand modelling. Nothing has been generated yet.
- **Bundle size.** The three.js bundle is 1.1 MB (315 KB gzipped). Code-splitting the 3D scenes is planned for Phase 5.
- **Hotseat secrecy** relies on players looking away during the pass-the-device screen.
- **Firebase.** Cloud Function cold starts (about 1–2 s) are acceptable for a turn-based game; keep functions warm or batch AI turns server-side.
