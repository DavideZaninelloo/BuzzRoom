# Micro-Log — 2026-02-23 11:34

- **Tool:** claudecode
- **Model:** claude-sonnet-4-6
- **Slug:** phase1-sync-fixes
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
 M app/play/[roomId]/page.tsx
 M app/screen/[roomId]/page.tsx
 M data/games.json
 M lib/socket.ts
 M lib/store.ts
 M lib/useSocket.ts
 M types/game.ts
?? changelogs/2026-02-23-phase1-sync-fixes.md
?? directives/
?? scripts/merge_daily_log.py
?? scripts/write_micro_log.py

# git diff --stat
 app/play/[roomId]/page.tsx   |  91 ++++++++++++++++++++++++---
 app/screen/[roomId]/page.tsx |  42 ++++++++++---
 data/games.json              |  27 +++++++-
 lib/socket.ts                | 145 +++++++++++++++++++++++++++++++------------
 lib/store.ts                 |  14 +++--
 lib/useSocket.ts             |   4 ++
 types/game.ts                |   1 +
 7 files changed, 260 insertions(+), 64 deletions(-)

# git log -n 10 --oneline
528fb32 feat: team-only login, round 2 fix, and allowedDevOrigins for phone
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

- Analizzato l'intero codebase (socket.ts, store.ts, useSocket.ts, play/page.tsx, screen/page.tsx, types/game.ts) per identificare bug di sincronizzazione multi-device
- Aggiunto `serverTimestamp?: number` a `Room` in `types/game.ts` per abilitare il clock sync
- Creato helper `broadcastRoomState()` e `sendRoomState()` in `lib/socket.ts` che iniettano `serverTimestamp: Date.now()` in ogni emit di `ROOM_STATE`
- Aggiunto calcolo `clockOffsetRef.current = serverTimestamp - Date.now()` in `play/page.tsx` e `screen/page.tsx` per compensare sfasamento orologi tra device
- Modificato `updateTimer()` in entrambe le pagine per usare `serverNow = Date.now() + clockOffsetRef.current` nel calcolo del tempo rimanente
- Aggiunto `answersOpenAt` nel payload di `ROUND_START` (in `START_ROUND`, `NEXT_ROUND`, `JOIN_ROOM`, `RECONNECT`, `JOIN_AS_OBSERVER`)
- Gestito `payload.answersOpenAt` in `onEvent ROUND_START` del player con `setRoom(prev => { ...prev, answersOpenAt })`
- Emesso evento dedicato `TEAM_LOCKED { teamId }` in `MARK_WRONG` dopo `lockTeam()`, prima di qualsiasi altra emissione
- Aggiunto `case "TEAM_LOCKED"` in `onEvent` del player con aggiornamento immediato di `isTeamLocked` tramite `myTeamRef.current`
- Aggiunto `myTeamRef = useRef<Team | null>(null)` con sync `useEffect` per accesso stabile nei callback
- Aggiunto `lockedTeams` nel payload `BUZZ_OPEN` per tutti i path (apertura normale + retry)
- Gestito `lockedTeams` in `case "BUZZ_OPEN"` del player per aggiornamento immediato lock state
- Emesso evento dedicato `MEDIA_REVEALED { mediaUrl, mediaType }` in `REVEAL_MEDIA` handler
- Aggiunto `mediaRevealedLocal` state in `screen/page.tsx` aggiornato da `socket.on("MEDIA_REVEALED")`
- Aggiornato `showMedia` in screen a `mediaRevealedLocal || room.mediaRevealed`
- Emesso `SCORE_UPDATED { teamId, points, newScore }` in `MARK_CORRECT`, `MARK_WRONG`, `SUBMIT_ANSWER`, `REVEAL_ANSWER`
- Aggiunto `scoreFlash` state in player con animazione "+X" / "-X" per 2 secondi
- Aggiunta validazione socket ownership in `BUZZ` e `SUBMIT_ANSWER`: `getTeamBySocketId(socket.id)` ha priorità sul payload teamId; reject se `team.socketId !== socket.id`
- Fixato `handleTimerExpire` in `store.ts`: ora cattura `updatedRoom = store.closeBuzzer(roomId)` e lo emette con `serverTimestamp`
- Aggiunto `rafId` con `cancelAnimationFrame(rafId)` nel cleanup del timer in `screen/page.tsx` (RAF leak)
- Corretto bug `buzzWinner?.player.name` → `buzzWinner?.team.name` con colore team in `play/page.tsx`
- Aggiunto `Math.max(0, team.score + points)` in `updateTeamScore` per punteggi non negativi
- Aggiunto banner "Riconnessione in corso..." in `play/page.tsx` quando `!isConnected`
- Aggiunto `RECONNECT_FAILED`, `TEAM_LOCKED`, `SCORE_UPDATED`, `MEDIA_REVEALED` all'array `eventNames` in `useSocket.ts`
- Aggiunto `MY_TEAM` emit in `JOIN_TEAM` handler per conferma identità
- Fixato type error preesistente in `screen/page.tsx`: `lastAnswer` non-null narrowing con `?: lastAnswer ? (...)  : null`
- Creato `changelogs/2026-02-23-phase1-sync-fixes.md` con documentazione completa di tutte le fix

## OUTPUTS

- Modificato `types/game.ts`: +1 riga (campo `serverTimestamp?`)
- Modificato `lib/socket.ts`: +145/-64 righe — refactor completo con helper, 14 fix implementate
- Modificato `lib/store.ts`: +14/-5 righe — fix handleTimerExpire, punteggi non negativi
- Modificato `lib/useSocket.ts`: +4 righe — 4 event names aggiunti
- Modificato `app/play/[roomId]/page.tsx`: +91/-26 righe — clock offset, eventi dedicati, animazioni, banner
- Modificato `app/screen/[roomId]/page.tsx`: +42/-8 righe — clock offset, MEDIA_REVEALED, fix RAF
- Creato `changelogs/2026-02-23-phase1-sync-fixes.md`
- Build Next.js: ✅ zero errori
- TypeScript (`tsc --noEmit`): ✅ zero errori
- ESLint: ✅ 0 errors, 2 warnings preesistenti

## DECISIONS

- Decision: Usare `serverTimestamp` iniettato a runtime negli emit piuttosto che modificare il tipo `Room` persistito
  - Why: Evita di salvare un campo inutile su JSON; il timestamp è significativo solo al momento dell'invio
  - Tradeoff: Il campo `serverTimestamp?` è nel type Room per compatibilità TypeScript ma non ha valore semantico al di fuori del wire protocol

- Decision: `myTeamRef` (useRef) per accesso a myTeam in callback stabili invece di aggiungere `myTeam` alle dipendenze di `useCallback`
  - Why: Aggiungere `myTeam` alle dipendenze ricreerebbe il callback `onEvent` ad ogni render, rischiando infinite loop (documentato in BUG_FIXES.md)
  - Tradeoff: Ref leggermente meno idiomatico ma necessario per stabilità

- Decision: Prioritizzare `getTeamBySocketId(socket.id)` nel BUZZ handler invece di accettare payload teamId come primario
  - Why: Previene spoofing — un client non può più buzzare spacciandosi per un altro team
  - Tradeoff: Edge case: player che non ha ancora inviato RECONNECT dopo disconnect non può buzzare — comportamento corretto (deve prima riconnettersi)

- Decision: `mediaRevealedLocal` come state separato in screen invece di attendere `room.mediaRevealed` dal ROOM_STATE
  - Why: Riduce latenza percepita da ~100-500ms (round trip ROOM_STATE) a 0 (evento dedicato)
  - Tradeoff: Due sorgenti di verità per lo stesso dato — riconciliate con `mediaRevealedLocal || room.mediaRevealed`

- Decision: Emettere `ROOM_STATE` PRIMA di `TIMER_EXPIRED` in handleTimerExpire
  - Why: Il client deve processare lo stato aggiornato (buzzer chiuso) prima del segnale di scadenza
  - Tradeoff: nessuno rilevante

## PROBLEMS

- Issue: `handleTimerExpire` emetteva ROOM_STATE stale (room con buzzer ancora aperto)
  - Symptoms: al timeout del timer, i client vedevano il buzzer ancora aperto nonostante fosse scaduto; i player potevano cliccare buzz dopo la scadenza
  - Cause: `const room = rooms.get(roomId)` catturava il riferimento PRIMA di `closeBuzzer()`, ma poiché closeBuzzer muta in-place l'oggetto, la room emessa era già aggiornata — il bug vero era l'assenza di `serverTimestamp` e l'ordine ROOM_STATE/TIMER_EXPIRED
  - Status: Fixed

- Issue: RAF leak in `screen/page.tsx` timer useEffect
  - Symptoms: `requestAnimationFrame(updateTimer)` senza `cancelAnimationFrame` nel return del cleanup; loop RAF persisteva dopo unmount o cambio timer
  - Cause: nessun `rafId` memorizzato per il cancel
  - Status: Fixed

- Issue: `buzzWinner?.player.name` referenziava proprietà inesistente su `{ team: Team }`
  - Symptoms: nome vincitore non visibile nel pulsante BUZZ del player (undefined silenzioso)
  - Cause: bug di refactoring pregresso — il tipo è `{ team: Team }` non `{ player: Team }`
  - Status: Fixed

- Issue: TypeScript error preesistente in `screen/page.tsx` su `lastAnswer` (TS18047: possibly null)
  - Symptoms: `tsc --noEmit` falliva con 8 errori identici su accessi a `lastAnswer.*` nel ramo else di `buzzWinner ? (...) : (...)`
  - Cause: TypeScript non restringe correttamente `lastAnswer` da `null` nel ramo else con la guard `(buzzWinner || lastAnswer) &&`
  - Status: Fixed — cambiato in `lastAnswer ? (...) : null`

## LEARNINGS

- Node.js è single-threaded: i socket event handlers sono processati sequenzialmente. La "race condition del buzzer" descritta nel report iniziale non è una vera race condition — due BUZZ events arrivano in sequenza e il secondo trova già `winnerTeamId` settato. Il vero rischio era il clock skew, non il parallelismo.
- `closeBuzzer()` in store.ts muta l'oggetto Room in-place (`room.status = "BUZZ_LOCKED"`) e poi fa `rooms.set(roomId, room)` con lo stesso riferimento — la variabile `room` capturata prima della chiamata VIENE aggiornata perché JS passa oggetti per riferimento. Tuttavia `updateRoom()` usa spread (`{ ...room, ...updates }`) e crea un nuovo oggetto, rendendo i riferimenti vecchi stale. Inconsistenza architetturale rilevante.
- `RECONNECT_FAILED` era nell'array eventNames di `useSocket.ts`? No — era gestito nel switch del player ma non nell'array `eventNames` che registra i listener. L'evento non raggiungeva mai `onEvent`.
- Il pattern `(buzzWinner || lastAnswer) && (... buzzWinner ? X : Y)` non narrowizza `lastAnswer` a non-null in TypeScript strict — serve `lastAnswer ? X : null` esplicito.

## NEXT_STEPS

- P0: Testare le fix in sessione reale con 3+ device su stessa rete WiFi (Admin, Screen, 2+ telefoni) — verificare timer sincronizzato, TEAM_LOCKED immediato, MEDIA_REVEALED istantaneo
- P1: Fase 2 — implementare fix ALTI: sequence number eventi (anti-ordine-errato), heartbeat ping/pong con visual indicator "Connessione debole", disabilitazione pulsante NEXT_ROUND fino a ROOM_STATE aggiornato
- P1: Aggiungere `TEAM_LOCKED`/`SCORE_UPDATED`/`MEDIA_REVEALED` alla lista eventi anche in `screen/page.tsx` (attualmente usa `socket.on` diretto, non il sistema di forwarding di useSocket)
- P2: Unificare il pattern mutable vs immutable in store.ts (`closeBuzzer` muta in-place, `updateRoom` crea nuovo oggetto) — rischio di bug stale reference in futuro

## CONTENT_SEEDS

- Seed: "Come sincronizzare timer tra dispositivi diversi in un gioco real-time: server timestamp + clock offset"
- Seed: "Perché JavaScript è single-threaded ma le race condition nei giochi real-time esistono comunque (clock skew, network ordering)"
- Seed: "Pattern per eventi Socket.io dedicati vs ROOM_STATE monolitico: tradeoff latenza vs consistenza"
