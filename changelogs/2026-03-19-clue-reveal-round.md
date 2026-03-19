# Round CLUE_REVEAL (Indizi Progressivi)

**Data:** 2026-03-19

## Descrizione

Aggiunto il tipo di round `CLUE_REVEAL`: il master conosce una risposta nascosta (es. titolo di un film) e rivela una lista di indizi uno alla volta. I player possono buzzare in qualsiasi momento per tentare la risposta. I punti assegnabili scendono opzionalmente ad ogni indizio rivelato.

## Dettagli Tecnici

### Nuovi tipi in `types/game.ts`

```typescript
// su Round
clues?: string[];          // lista indizi
pointsDecrement?: number;  // punti persi per ogni indizio rivelato (default 0)
// 'question' = risposta nascosta (mostrata solo al master)

// su Room
revealedClues: number[];   // indici degli indizi già rivelati

// nuovo payload socket
interface RevealCluePayload { roomId: string; clueIndex: number; }
```

### Store (`lib/store.ts`)

- `createRoom`: inizializza `revealedClues: []`
- `revealClue(roomId, clueIndex)`: aggiunge l'indice, no duplicati
- `resetRevealedClues(roomId)`: reset a `[]`
- `loadRoomsFromStorage`: `revealedClues: room.revealedClues ?? []` per retrocompatibilità

### Socket (`lib/socket.ts`)

1. **`START_ROUND`**: chiama `resetRevealedClues()`, e se `round.type === "CLUE_REVEAL"` auto-apre il buzzer (nessun pulsante "Apri Buzzer" necessario)
2. **Nuovo `REVEAL_CLUE`**: valida room/round/indice, chiama `store.revealClue()`, emette `CLUE_REVEALED { clueIndex }` + `ROOM_STATE`
3. **`MARK_CORRECT`**: se tipo CLUE_REVEAL, calcola punti dinamici:
   ```
   points = max(0, round.points - revealedClues.length × (round.pointsDecrement ?? 0))
   ```
4. **`NEXT_ROUND`**: chiama `resetRevealedClues()` insieme agli altri reset

### `lib/useSocket.ts`

Aggiunto `"CLUE_REVEALED"` all'array `eventNames` per il forwarding verso i client.

### Admin form (`app/admin/game/[id]/page.tsx`)

- Opzione "Indizi Progressivi (Clue Reveal)" nel `<select>` tipo
- Label "Domanda" → "Risposta nascosta (visibile solo al Master)"
- Lista dinamica di indizi (+ Aggiungi / Rimuovi)
- Campo "Decremento punti per indizio" (number, default 0)
- Round card: mostra "Risposta: X · N indizi" invece della domanda

### Live panel (`app/admin/game/[id]/live/page.tsx`)

- Box con risposta nascosta prominente (solo per il master)
- Lista indizi con pulsante "Rivela" per ciascuno (disabilitato se già rivelato)
- Indicatore "Punti disponibili ora" aggiornato in tempo reale
- Controlli MARK_CORRECT/MARK_WRONG mostrati quando qualcuno buzza

### Screen view (`app/screen/[roomId]/page.tsx`)

- Placeholder "????" per la risposta nascosta
- Lista indizi: rivelati in ambra con animazione, nascosti grigi con `??`
- Badge "Punti disponibili" aggiornato ad ogni reveal
- Stato buzzer APERTO/CHIUSO sotto alla lista

### Player view (`app/play/[roomId]/page.tsx`)

- La risposta (`question`) NON viene mostrata ai player
- Pulsante buzz identico al BUZZER classico ma in colore ambra
- Testo "SO LA RISPOSTA!" quando il buzzer è aperto
- Testo "Guarda gli indizi..." quando il buzzer è chiuso

## Impatto

- Nessuna breaking change su round esistenti.
- I round CLUE_REVEAL salvati precedentemente senza `revealedClues` vengono gestiti con fallback `?? []`.
