# Critical Bug Fixes - 2026-02-11

## Sommario

Risolti **4 bug critici** che causavano memory leak, perdita dati e comportamenti inconsistenti.

---

## 🔴 Bug Fix #1: Timer Memory Leak su Room Deletion

**Problema:**
- Quando una room veniva cancellata, il timer attivo in `timerTimeouts` Map NON veniva cleared
- Il timeout continuava a girare in background e tentava di accedere a una room inesistente
- Memory leak garantito su ogni room cancellata con timer attivo

**Impatto:**
- Spreco di memoria crescente nel tempo
- Possibili errori quando il timeout scadeva

**Soluzione:**
```typescript
// lib/store.ts:deleteRoom()
if (timerTimeouts.has(roomId)) {
    clearTimeout(timerTimeouts.get(roomId));
    timerTimeouts.delete(roomId);
}
```

**File modificati:**
- `lib/store.ts`

---

## 🔴 Bug Fix #6: Punti Duplicati in LIST_GUESSING

**Problema:**
- Nel round tipo LIST_GUESSING, se il Master cliccava rapidamente due volte sullo stesso team/risposta
- `revealAnswer()` preveniva l'aggiunta duplicata nell'array, MA
- `updateTeamScore()` assegnava comunque i punti una seconda volta
- Risultato: punti doppi per la stessa risposta

**Impatto:**
- Punteggi incorretti
- Gameplay unfair

**Soluzione:**
```typescript
// lib/socket.ts:REVEAL_ANSWER
if (room.revealedAnswers.includes(answerIndex)) {
    console.log(`Answer ${answerIndex} already revealed, ignoring duplicate`);
    return; // Exit BEFORE assigning points
}
```

**File modificati:**
- `lib/socket.ts`

---

## 🔴 Bug Fix #4: Timer Non Puliti su Player Disconnect

**Problema:**
- Quando tutti i player si disconnettevano da una room con timer attivo
- Il timer continuava a girare e consumare risorse
- Alla scadenza, tentava di emettere eventi a una room senza player connessi
- Spreco di risorse + comportamento inconsistente

**Impatto:**
- CPU usage inutile per timer di room abbandonate
- Possibili eventi inviati a room vuote

**Soluzione:**
```typescript
// lib/store.ts:cleanupTimerIfRoomEmpty()
const hasConnectedPlayers = room.players.some(p => p.isConnected);
if (!hasConnectedPlayers && room.players.length > 0) {
    // Clear timer solo se TUTTI disconnessi
    clearTimeout(timerTimeouts.get(roomId));
}
```

**File modificati:**
- `lib/store.ts` (nuova funzione `cleanupTimerIfRoomEmpty`)
- `lib/socket.ts` (chiamata nel disconnect handler)

---

## 🔴 Bug Fix #3: Storage Debounce Race Condition

**Problema:**
- Il salvataggio delle room su JSON è debounced di 2 secondi
- Se il server viene killato (SIGTERM/SIGINT) durante il debounce window:
  - Le modifiche in `pendingSaves` sono perse
  - Punteggi, team, player creati negli ultimi 2 secondi scompaiono
- Nessun graceful shutdown implementato

**Impatto:**
- Perdita dati su restart improvviso
- Stato di gioco inconsistente dopo deploy

**Soluzione:**
```typescript
// lib/storage.ts:flushPendingSaves()
export async function flushPendingSaves(): Promise<void> {
    // Forza salvataggio immediato senza debounce
    clearTimeout(saveRoomDebounceTimer);
    // ... salva tutte le pendingSaves
}

// server.ts:shutdown handlers
process.on("SIGTERM", async () => {
    await flushPendingSaves();
    httpServer.close();
});
```

**File modificati:**
- `lib/storage.ts` (nuova funzione `flushPendingSaves`)
- `server.ts` (SIGTERM/SIGINT handlers)

---

## 🎯 Risultati

### Prima dei Fix:
- ❌ Memory leak su ogni room cancellata con timer
- ❌ Punti duplicati assegnabili in LIST_GUESSING
- ❌ Timer che girano per room abbandonate
- ❌ Perdita dati su shutdown improvviso

### Dopo i Fix:
- ✅ Timer sempre puliti correttamente
- ✅ Punti assegnati una sola volta per risposta
- ✅ Cleanup automatico timer su disconnect completo
- ✅ Graceful shutdown con flush garantito

---

## 🧪 Testing

### Test Manuali Consigliati:

1. **Timer Cleanup su Room Delete:**
   - Crea room, avvia round con timer
   - Cancella la room
   - Verifica che il timer non scada più (check log)

2. **Punti Duplicati LIST_GUESSING:**
   - Crea round LIST_GUESSING
   - Clicca rapidamente 2x sulla stessa risposta
   - Verifica che i punti siano assegnati solo una volta

3. **Timer Cleanup su Disconnect:**
   - Crea room, avvia round con timer
   - Tutti i player si disconnettono
   - Verifica log per "Cleared timer ... (all players disconnected)"

4. **Graceful Shutdown:**
   - Modifica una room (crea team, assegna punti)
   - Entro 2 secondi: `Ctrl+C` sul server
   - Riavvia e verifica che le modifiche siano salvate

---

## 📝 Note Tecniche

### Graceful Shutdown Pattern
```typescript
// Timeout di 10 secondi per forced exit se qualcosa si blocca
setTimeout(() => {
    console.error("Forced shutdown after timeout");
    process.exit(1);
}, 10000);
```

### Timer Cleanup Logic
- Pulisce timer solo se **TUTTI** i player sono `isConnected: false`
- Conservativo: meglio lasciare un timer attivo che killarlo troppo presto
- Non interferisce con riconnessioni rapide

---

## 🚀 Follow-up Consigliati

1. **Monitoring:** Aggiungere metriche per timer attivi e pending saves
2. **Health Check:** Endpoint `/api/health` con info su room/timer/pendingSaves
3. **Admin Dashboard:** Visualizzare timer attivi e pending saves count
4. **Tests:** Unit test per `cleanupTimerIfRoomEmpty` e `flushPendingSaves`

---

**Tutti i bug critici sono stati risolti in modo conservativo senza breaking changes! 🎮**
