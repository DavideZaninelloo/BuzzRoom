# Micro-Log — 2026-02-18 18:30

- **Tool:** cursor
- **Model:** unknown
- **Slug:** team-only-round2-dev-origins
- **Repo:** Manuel_Games
- **Branch:** main

---

## Evidence

```bash
# git rev-parse --show-toplevel
/Users/davidezaninello/CODING/Personal Project/SOFTWARE/Manuel_Games

# git branch --show-current
main

# git status --porcelain
 M app/admin/game/[id]/live/page.tsx
 M app/admin/page.tsx
 M app/api/rooms/[id]/route.ts
 M app/play/[roomId]/page.tsx
 M app/screen/[roomId]/page.tsx
 M data/games.json
 M lib/socket.ts
 M lib/store.ts
 M lib/useSocket.ts
 M next.config.ts
 M types/game.ts
?? changelogs/2026-02-18-round2-and-dev-origins.md
?? changelogs/2026-02-18-team-only-login.md
?? directives/
?? scripts/merge_daily_log.py
?? scripts/write_micro_log.py

# git diff --stat
 app/admin/game/[id]/live/page.tsx |  50 +++-------
 app/admin/page.tsx                |   5 +-
 app/api/rooms/[id]/route.ts       |  55 +++--------
 app/play/[roomId]/page.tsx        | 197 +++++++++++++-------------------------
 app/screen/[roomId]/page.tsx      |  41 ++------
 data/games.json                   |  42 +++++++-
 lib/socket.ts                     | 157 ++++++++++++++----------------
 lib/store.ts                      | 114 +++++++++-------------
 lib/useSocket.ts                  |  16 +---
 next.config.ts                    |   2 +
 types/game.ts                     |  19 +---
 11 files changed, 270 insertions(+), 428 deletions(-)

# git log -n 10 --oneline
c05d05e chore: tighten admin auth and remove legacy middleware
303b667 feat: stabilize player rounds and answer flow
03cfdb2 fix: improve server startup and admin room creation
e6e36a1 Fix: Resolve infinite reload loop and mobile QR code issues
93c0a91 docs: Add Project Case Study and update README
52a7b4e feat: add visual UI for Multiple Choice, True/False, and List Guessing modes
be44a48 fix: Risolti 6 bug critici nel gioco quiz realtime
28521d4 Initial commit from Create Next App
```

---

## REAL_ACTIONS

- Refactored types in `types/game.ts`: removed `Player` and `players` from `Room`; added `answeredTeams`, team `socketId`/`isConnected`; updated socket/API payloads to use `teamId`.
- Refactored `lib/store.ts`: removed player APIs; added team-connection APIs (`updateTeamSocket`, `getTeamBySocketId`, `setTeamDisconnected`); replaced answered-player logic with `addAnsweredTeam`/`resetAnsweredTeams`; `setBuzzWinner(roomId, teamId, timestamp)`.
- Updated `lib/socket.ts`: `JOIN_ROOM` only joins socket; `CREATE_TEAM`/reconnect/disconnect by team; `BUZZ`/`SUBMIT_ANSWER` by `teamId`; in `NEXT_ROUND` when advancing round, set `answersOpenAt` and emit `ROUND_START` with next round before `ROOM_STATE`.
- Aligned `app/api/rooms/[id]/route.ts` with team-only model (all actions use `teamId`, `answeredTeams`).
- Redesigned `app/play/[roomId]/page.tsx`: single flow (team → playing), session as `team_${roomId}` with `teamId`; `MY_TEAM` sets team and step; no use of `socket` inside `onRoomState` to avoid init order bug.
- Updated `app/admin/page.tsx`, `app/admin/game/[id]/live/page.tsx`, `app/screen/[roomId]/page.tsx` to show only teams (no player list).
- Updated `lib/useSocket.ts`: events and polling use `teamId`; removed `PLAYER_*` references.
- Added `allowedDevOrigins: ["*"]` in `next.config.ts` for development so phone access via LAN IP does not block `/_next/*`.
- Created changelogs: `changelogs/2026-02-18-team-only-login.md`, `changelogs/2026-02-18-round2-and-dev-origins.md`.
- Created micro-log at `logs/micro/2026-02-18/2026-02-18_18-30_cursor_team-only-round2-dev-origins.md`.

## OUTPUTS

- 11 files modified (270 insertions, 428 deletions): `types/game.ts`, `lib/store.ts`, `lib/socket.ts`, `app/api/rooms/[id]/route.ts`, `app/play/[roomId]/page.tsx`, `app/admin/page.tsx`, `app/admin/game/[id]/live/page.tsx`, `app/screen/[roomId]/page.tsx`, `lib/useSocket.ts`, `next.config.ts`, `data/games.json`.
- 2 new changelog files; 1 new micro-log file.
- No new commit yet (commit performed after this log).

## DECISIONS

- Emit `ROUND_START` on `NEXT_ROUND` for the next round (with `answersOpenAt`) so the client always receives an explicit round start event for round 2+ and can show MC/TF options and reset `hasAnswered`.
  - Why: Client previously derived round only from `room.currentRoundIndex` + game in a `useEffect`; race or sync issues caused round 2 options not to appear.
  - Tradeoff: Slight redundancy with `ROOM_STATE` but guarantees consistent UX.
- Use `allowedDevOrigins: ["*"]` only when `NODE_ENV === "development"`.
  - Why: Unblock cross-origin requests from phone (e.g. 172.20.10.x) to `/_next/*` when opening via QR.
  - Tradeoff: In dev, any origin can access; acceptable for local LAN testing.

## PROBLEMS

- Issue: On phone, first question not answerable; then user was “kicked out”; after re-entering could answer.
  - Symptoms: Blocked cross-origin request from phone IP to `/_next/*`; possible reload/state loss.
  - Cause: Next.js blocking dev resources from non-localhost origin; session/round state could be lost on reload.
  - Status: Fixed (allowedDevOrigins; round flow fixed).
- Issue: Second question did not show answer buttons (MC/TF) on phone.
  - Symptoms: After moving to round 2, options to press did not appear.
  - Cause: Server did not emit `ROUND_START` when advancing in `NEXT_ROUND`; client only got `ROOM_STATE` and effect to derive round could miss update.
  - Status: Fixed (emit `ROUND_START` + `answersOpenAt` in `NEXT_ROUND`).

## LEARNINGS

- Next.js in development can block cross-origin requests to `/_next/*` from other origins (e.g. LAN IP); `allowedDevOrigins` must be set for multi-device local testing.
- For round-based quiz UIs, emitting an explicit `ROUND_START` on every round transition (including from `NEXT_ROUND`) avoids client drift when state is derived from room + game.

## NEXT_STEPS

- P0: Commit all changes (code + changelogs + micro-log).
- Optional: Retest full flow from phone (join, round 1, round 2 MC/TF) after restarting dev server.

## CONTENT_SEEDS

- Seed: Why emitting explicit ROUND_START on server beats deriving round from ROOM_STATE on client for realtime quiz UIs.
- Seed: allowedDevOrigins and local LAN testing with Next.js dev server.
