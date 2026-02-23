## Modifica: Login team-only e rimozione giocatori singoli

- Passaggio da modello con `Player` multipli per squadra a modello **solo squadre**, un telefono per squadra.
- Aggiornati i tipi in `types/game.ts`:
  - `Room` ora contiene solo `teams` e `answeredTeams` (rimosso `players`, `answeredPlayers`).
  - `Team` esteso con `socketId` e `isConnected` per tracciare il telefono della squadra.
  - Payload socket/API aggiornati per usare `teamId` (es. `BuzzPayload`, `SubmitAnswerPayload`).
- Rifattorizzato lo store in `lib/store.ts`:
  - Rimosse tutte le operazioni su `Player`.
  - Aggiunte operazioni per connessioni di squadra (`updateTeamSocket`, `getTeamBySocketId`, `setTeamDisconnected`).
  - Timer e `cleanupTimerIfRoomEmpty` ora ragionano in termini di squadre connesse.
- Aggiornato server Socket.io in `lib/socket.ts`:
  - `JOIN_ROOM` non crea più player; il client entra nella room e poi crea/associa la squadra.
  - `CREATE_TEAM` / `JOIN_TEAM` associano `socketId` direttamente alla squadra.
  - `BUZZ` e `SUBMIT_ANSWER` lavorano solo con `teamId` e `answeredTeams`.
  - `RECONNECT` e `disconnect` ora operano su squadre (`TEAM_RECONNECTED`, `TEAM_DISCONNECTED`).
- Allineata API polling in `app/api/rooms/[id]/route.ts`:
  - Logica di buzz/risposta e aggiornamento punteggio basata su squadre, con `teamId`.
- Ridisegnato il flusso player in `app/play/[roomId]/page.tsx`:
  - Rimosso step di inserimento nome giocatore: ora si sceglie/crea solo il **nome squadra**.
  - Sessione persistita come `team_${roomId}` con `teamId`; reconnect lato socket per squadra.
  - Buzzer e risposte MC/TF limitati a **una azione per squadra** via `answeredTeams`.
- Aggiornate le viste admin e schermo:
  - `app/admin/game/[id]/live/page.tsx` e `app/screen/[roomId]/page.tsx` mostrano solo squadre (nessuna lista giocatori).
  - Eventi di vittoria buzzer e risposte mostrano solo info di squadra.
- Aggiornato `lib/useSocket.ts`:
  - Eventi generici ripuliti da `PLAYER_*` in favore di eventi `TEAM_*`.
  - Polling mode ora invia `teamId` per BUZZ e SUBMIT_ANSWER.

Impatto: l’esperienza utente ora è completamente centrata sulla **squadra**; ogni dispositivo rappresenta una sola squadra, con login semplificato e stato realtime coerente lato server e lato client.

