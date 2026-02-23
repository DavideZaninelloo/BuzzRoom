# 2026-02-23 — Phase 1 Sync Fixes: Sincronizzazione Multi-Device

## Obiettivo
Eliminare tutti i bug critici che causavano desincronizzazione tra Admin (computer), Screen (TV) e Player (telefoni) durante la partita.

---

## Fix Implementati

### 1. Server Timestamp per Sync Timer (`types/game.ts`, `lib/socket.ts`, `lib/store.ts`)
- Aggiunto campo `serverTimestamp?: number` alla Room interface
- Creato helper `broadcastRoomState()` e `sendRoomState()` in `socket.ts` che iniettano `serverTimestamp: Date.now()` in ogni ROOM_STATE emesso
- Player e Screen calcolano il clock offset: `offset = serverTimestamp - Date.now()`
- Il timer usa `serverNow = Date.now() + clockOffset` invece di `Date.now()` diretto
- **Risultato:** timer perfettamente sincronizzato anche con device che hanno orologi sfasati di secondi

### 2. `answersOpenAt` nel Payload `ROUND_START` (`lib/socket.ts`, `app/play/[roomId]/page.tsx`)
- `START_ROUND`, `NEXT_ROUND`, `JOIN_ROOM`, `RECONNECT`, `JOIN_AS_OBSERVER` ora includono `answersOpenAt` nel payload di `ROUND_START`
- Il Player applica `answersOpenAt` immediatamente dal payload senza aspettare `ROOM_STATE`
- **Risultato:** le risposte MC/TF si aprono con countdown preciso, non dopo un delay casuale

### 3. Evento `TEAM_LOCKED` Dedicato (`lib/socket.ts`, `app/play/[roomId]/page.tsx`)
- Dopo `lockTeam()` in `MARK_WRONG`, emesso `TEAM_LOCKED { teamId }` immediatamente
- Player aggiorna `isTeamLocked` al ricevimento di `TEAM_LOCKED`, senza aspettare `ROOM_STATE`
- **Risultato:** pulsante BUZZ si disabilita immediatamente dopo risposta sbagliata, nessuna finestra di bug

### 4. `lockedTeams` nel Payload `BUZZ_OPEN` (`lib/socket.ts`, `app/play/[roomId]/page.tsx`)
- Tutti i `BUZZ_OPEN` (apertura normale e retry dopo errore) includono `lockedTeams: []`
- Player aggiorna subito `isTeamLocked` basandosi sui `lockedTeams` nel payload
- **Risultato:** stato lock corretto immediatamente al riapertura buzzer dopo allowRetry

### 5. Evento `MEDIA_REVEALED` Dedicato (`lib/socket.ts`, `app/screen/[roomId]/page.tsx`)
- `REVEAL_MEDIA` ora emette `MEDIA_REVEALED { mediaUrl, mediaType }` prima di `ROOM_STATE`
- Screen mantiene `mediaRevealedLocal` state aggiornato dal nuovo evento
- `showMedia` usa `mediaRevealedLocal || room.mediaRevealed` per risposta immediata e sync su reconnect
- **Risultato:** media appare sullo schermo istantaneamente al click del Master

### 6. Evento `SCORE_UPDATED` Dedicato con Delta (`lib/socket.ts`, `app/play/[roomId]/page.tsx`)
- Tutti i cambi di punteggio (MARK_CORRECT, MARK_WRONG, SUBMIT_ANSWER, REVEAL_ANSWER) emettono `SCORE_UPDATED { teamId, points, newScore }`
- Player mostra animazione "+X" / "-X" sopra il punteggio per 2 secondi
- **Risultato:** feedback immediato visivo sui punti guadagnati/persi

### 7. Validazione Socket Ownership (`lib/socket.ts`)
- In `BUZZ` e `SUBMIT_ANSWER`: team lookup prioritizza `getTeamBySocketId(socket.id)`
- Validazione aggiuntiva: se `team.socketId !== socket.id` → reject con errore
- **Risultato:** previene buzz spoofing (un device che bizza per conto di un altro team)

### 8. Fix `handleTimerExpire` — ROOM_STATE stale (`lib/store.ts`)
- `closeBuzzer()` ritorna la room aggiornata ora catturata in `updatedRoom`
- Emissione di `ROOM_STATE` usa `updatedRoom` con `serverTimestamp`
- `TIMER_EXPIRED` emesso DOPO `ROOM_STATE` aggiornato
- **Risultato:** al timeout del timer, tutti i device vedono buzzer chiuso correttamente

### 9. Fix RAF Leak nello Screen Timer (`app/screen/[roomId]/page.tsx`)
- Aggiunto `rafId` con `cancelAnimationFrame(rafId)` nel cleanup del useEffect
- **Risultato:** nessun memory leak/loop infinito sul timer della TV

### 10. Punteggi Non Negativi (`lib/store.ts`)
- `updateTeamScore`: `team.score = Math.max(0, team.score + points)`
- **Risultato:** penalty non portano il punteggio sotto zero

### 11. `RECONNECT_FAILED` nell'Event List (`lib/useSocket.ts`)
- Aggiunto `RECONNECT_FAILED`, `TEAM_LOCKED`, `SCORE_UPDATED`, `MEDIA_REVEALED` all'array `eventNames`
- **Risultato:** questi eventi ora raggiungono i callback `onEvent` del player

### 12. Banner Riconnessione (`app/play/[roomId]/page.tsx`)
- Quando `!isConnected`: banner giallo in cima allo schermo del player "Riconnessione in corso..."
- **Risultato:** player capisce subito perché il buzzer non risponde

### 13. Fix `buzzWinner.player.name` → `buzzWinner.team.name` (`app/play/[roomId]/page.tsx`)
- Riferimento errato `buzzWinner?.player.name` corretto in `buzzWinner?.team.name`
- Aggiunto `style={{ color: buzzWinner.team.color }}` per feedback colorato
- **Risultato:** nome del vincitore nel buzzer mostrato correttamente con colore team

### 14. `MY_TEAM` su `JOIN_TEAM` (`lib/socket.ts`)
- `JOIN_TEAM` ora emette `MY_TEAM` al socket che si unisce
- **Risultato:** handoff del telefono funziona correttamente con identità confermata

---

## File Modificati
- `types/game.ts` — +1 campo Room
- `lib/socket.ts` — refactor completo con helper + tutti i fix
- `lib/store.ts` — fix handleTimerExpire + punteggi non negativi
- `lib/useSocket.ts` — +4 event names
- `app/play/[roomId]/page.tsx` — clock offset, eventi dedicati, animazioni, banner
- `app/screen/[roomId]/page.tsx` — clock offset, MEDIA_REVEALED, fix RAF leak
