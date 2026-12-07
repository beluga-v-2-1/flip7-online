# Flip 7 — Online Multiplayer

**Play now:** **https://flip7-online-six.vercel.app**

Real-time online multiplayer for the press-your-luck card game **Flip 7**.  
Friends join from phones or laptops — no account required, just a nickname.

---

## Quick start (zero config)

```bash
# 1. Install (Node 18+)
npm install

# 2. Run server + client in parallel
npm run dev
```

- **Client** → http://localhost:5173  
- **Server** → http://localhost:3001  
- Share `http://localhost:5173/?room=XXXXX` or the room code with friends on the same network.

For **internet play** (friends on different networks), expose the server port or deploy behind a reverse proxy (see _Deployment_ below).

---

## Project layout

```
flip 7 game/
├── shared/          Pure TypeScript rules engine & types (no UI, no networking)
│   ├── src/
│   │   ├── types.ts       All shared types
│   │   ├── deck.ts        Official 94-card deck
│   │   ├── rng.ts         Seeded RNG + Fisher-Yates shuffle
│   │   ├── scoring.ts     calcRoundScore() + scoreBreakdown()
│   │   └── engine.ts      Deterministic game-state machine
│   └── tests/
│       └── engine.test.ts 21 unit tests (vitest)
│
├── server/          Node.js + Express + Socket.io authoritative server
│   └── src/
│       ├── rooms.ts       Room/roster management
│       └── index.ts       Socket.io event handlers
│
└── client/          React + Vite + Tailwind CSS (mobile-first)
    └── src/
        ├── App.tsx                Root: routing between screens
        ├── lib/
        │   ├── socket.ts          socket.io-client helpers
        │   └── identity.ts        localStorage nickname + stable player ID
        ├── screens/
        │   ├── NicknameScreen.tsx Login / create / join
        │   ├── Lobby.tsx          Pre-game lobby with invite link
        │   └── Game.tsx           Main game screen
        └── components/
            ├── Scoreboard.tsx     Always-visible ranked table w/ progress bars
            ├── PlayerBoard.tsx    Every player's face-up cards
            ├── Controls.tsx       Pinned HIT / STAY buttons (mobile-first)
            ├── Feed.tsx           Live activity log
            ├── TargetModal.tsx    Freeze / Flip Three target picker
            ├── GiveModal.tsx      Second Chance give-away picker
            ├── RulesModal.tsx     In-app quick-reference rules
            ├── RoundSummaryModal  Round math breakdown
            └── GameOverModal.tsx  Final standings + winner
```

---

## Available scripts

| Command | What it does |
|---------|-------------|
| `npm run dev` | Start server + client in parallel (uses `concurrently`) |
| `npm run dev:server` | Server only (tsx watch, hot reload) |
| `npm run dev:client` | Client only (Vite HMR) |
| `npm run build` | Production build of the client (`client/dist/`) |
| `npm run test` | Run the 21 unit tests in `shared/` |

---

## Rules engine

The engine in `shared/src/engine.ts` is a pure, deterministic state machine:

- **All functions are immutable** — they take a `GameState` and return a new `GameState` (via `structuredClone`). No side-effects.
- **RNG is injected** — pass a `seededRng(seed)` for reproducible tests or `randomRng()` in production.
- **The server is the only runtime caller** — the client receives `state` over Socket.io and renders it; it never mutates state locally.

### Scoring formula (official)

```
Round Score = (sum of number cards × (2 if ×2 held, else 1))
            + sum of +2…+10 modifiers
            + 15 if Flip 7
```

Busted players always score **0**, overriding the above.

---

## Official 94-card deck

| Type | Count | Detail |
|------|-------|--------|
| Number cards | 79 | 1×0, 1×1, 2×2, 3×3, … 12×12 |
| Modifier cards | 6 | +2, +4, +6, +8, +10, ×2 |
| Action cards | 9 | 3× Freeze, 3× Flip Three, 3× Second Chance |

---

## Deployment

### Fly.io / Railway / Render (recommended)

Deploy `server/` as a Node.js service. Set `PORT` env var. Serve `client/dist/` from a CDN or the same service.

```bash
# Build client first
npm run build -w client
# Output is at client/dist/ — serve as static files alongside the server
```

**Environment variables**

| Var | Default | Purpose |
|-----|---------|---------|
| `PORT` | `3001` | Server listen port |

For Socket.io over HTTPS, the reverse proxy (nginx / Caddy) must forward WebSocket upgrades. The client proxy config in `vite.config.ts` handles this in dev automatically.

---

## Reconnection

Each browser gets a stable `playerId` stored in `localStorage`. On page refresh or mobile app-switch:

1. The client reconnects to Socket.io and re-emits `room:join` with the stored `playerId`.
2. The server finds the existing seat, re-attaches the socket, and re-sends the current state.
3. If the game is running, a 60-second auto-action fires for the disconnected player (auto-stay / auto-target / auto-give) to keep the round moving.

---

## Testing

```bash
npm run test
```

21 tests covering:

- **Scoring**: ×2 order-of-operations, +15 Flip 7 bonus, 0-card uniqueness, bust override
- **Deck**: exact 94-card composition
- **Round flow**: deal counts, cumulative scoring, bust mechanics, Flip 7 termination, reshuffle
- **Action cards**: Freeze, Flip Three chaining, Second Chance save/consume/give-away/discard
- **Victory**: tiebreaker logic, full game simulation with a winner
