# Case Study: BuzzRoom — Realtime Quiz Platform

> Portfolio-ready technical overview. Repo: [github.com/DavideZaninelloo/BuzzRoom](https://github.com/DavideZaninelloo/BuzzRoom) · License: MIT

## Project overview

**BuzzRoom** is a real-time multiplayer quiz platform that brings TV game-show energy into the living room. Players use smartphones as controllers; a TV or projector shows questions, media, and live leaderboards. Everything runs **100% on the local network** — no cloud, no accounts for players.

### Roles

| Role | Device | Responsibility |
|------|--------|----------------|
| **Master** | Desktop | Create quizzes, start rooms, score answers, drive game flow |
| **Screen** | TV / projector | Questions, buzzer state, QR join, animations, sounds |
| **Player** | Mobile | Buzzer, multiple choice, team join — one phone per team |

### Round types (6)

1. **Buzzer** — first-to-press wins the right to answer verbally
2. **Multiple choice** — simultaneous answers from all players
3. **True/False** — fast binary rounds with optional timer
4. **List guessing** — guess items from a hidden list (e.g. “top pizza toppings”)
5. **Clue reveal** — clues revealed one-by-one; points decrease per clue
6. **Image slide** — fullscreen visual interlude (no scoring)

## Tech stack

| Layer | Choice | Why |
|-------|--------|-----|
| Framework | Next.js 16 (App Router) | UI + API routes in one codebase |
| Runtime | Custom Node server (`server.ts`) | Socket.io needs long-lived WebSocket |
| Realtime | Socket.io 4.8 | Mature rooms/broadcast, LAN-friendly |
| Language | TypeScript (strict) | Shared types between client and server |
| Styling | Tailwind CSS 4 | Fast iteration, mobile-first layouts |
| Persistence | LowDB (JSON) | Zero setup; games survive restarts |

## Architecture

```
┌─────────────┐     WebSocket      ┌──────────────────────────────┐
│  Player UI  │◄──────────────────►│  server.ts                   │
│  Screen UI  │                    │  ├── Next.js (HTTP)          │
│  Admin UI   │                    │  └── Socket.io (realtime)    │
└─────────────┘                    │         │                    │
                                   │    lib/store.ts (memory)     │
                                   │    lib/storage.ts (JSON)     │
                                   └──────────────────────────────┘
```

**Server authority:** clients emit intents (`BUZZ`, `SUBMIT_ANSWER`); the server validates, updates in-memory state, and broadcasts `ROOM_STATE`. No client-side “I won the buzzer” logic.

**Dual state:** hot path in `Map<roomId, Room>`; games and active rooms are also written to JSON files in `data/`.

**Limits by design:** a single process on one computer, JSON files instead of a database, up to 20 teams per room, plain HTTP on a trusted home network. It is not built to scale out or to be exposed to the internet, and it has not been load tested.

## Challenges & solutions

### 1. Buzzer race conditions

**Problem:** Network latency makes “first press” unfair if handled client-side.

**Solution:** Server records `winnerTimestamp` on first valid `BUZZ`; locked teams and `allowRetry` after wrong answers. Documented in `BUG_FIXES.md`.

### 2. State loss on server restart

**Problem:** In-memory rooms vanish on crash or deploy.

**Solution:** `lib/storage.ts` persists rooms + games; `store.loadRoomsFromStorage()` on boot.

### 3. Duplicate answers (MC / TF)

**Problem:** Double-tap or retries could submit twice.

**Solution:** Server keeps `answeredTeams` for the current round and ignores a second answer; the client disables the buttons right away.

### 4. Admin security

**Problem:** Open admin would let anyone control live games.

**Solution:** HMAC-signed `admin_session` cookie (`lib/adminToken.ts`), `requireAdmin()` on quiz and room APIs, socket admin-event gating, `proxy.ts` route protection.

### 5. Players could cheat from the network tab

**Problem:** phones received the full round, correct answer included, and could claim another team by id.

**Solution:** everything sent to phones and TV goes through `lib/publicView.ts`; each team is bound to its phone with a per-team secret (`lib/teamToken.ts`); both covered by tests.

### 6. Socket reconnect loops

**Problem:** `useEffect` dependency bugs caused infinite reconnects.

**Solution:** Stable `useCallback` handlers, refs for event handlers — see `BUG_FIXES.md` and `lib/useSocket.ts`.

## What I’d highlight on a portfolio

- **End-to-end product:** lobby, 6 round types, media upload, QR join, sounds on screen
- **Realtime systems:** event design, server authority, reconnect handling
- **UX constraints:** player view is `100vh` no-scroll; TV view readable at distance
- **Production hygiene:** signed sessions, upload MIME checks, CI (lint + tests + tsc + build), MIT license

## Try it locally (2 minutes)

```bash
git clone https://github.com/DavideZaninelloo/BuzzRoom.git
cd BuzzRoom && npm install
npm run party   # prints the LAN address and the host password
```

1. Open `/admin` → login → use demo quiz “Serata Italiana”
2. Start a room → open `/screen` with room code on TV
3. Open `/play` on phone (same Wi‑Fi, use LAN IP from terminal)

## Future ideas (not in scope today)

- Background music tied to game state
- Question bank import (OpenTriviaDB)
- Team avatars
- Spectator / stream overlay mode

---

*Living document — last updated December 2026 (v1.1.0).*
