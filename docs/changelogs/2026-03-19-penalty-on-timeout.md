# Penalità alla Scadenza del Timer

**Data:** 2026-03-19

## Descrizione

Aggiunta la possibilità di applicare una penalità a tutti i team quando il timer di un round BUZZER scade senza che nessuno abbia risposto correttamente.

## Dettagli Tecnici

### Nuovo campo in `Round`

```typescript
penaltyOnTimeout?: boolean; // applica -penalty a tutti i team alla scadenza
```

### Logica in `lib/store.ts`

In `handleTimerExpire`: se `round.penaltyOnTimeout === true && round.penalty > 0 && !room.buzzerState.winnerTeamId`, applica `-round.penalty` a **tutti i team** e emette `SCORE_UPDATED` per ciascuno.

- `updateTeamScore` garantisce score ≥ 0 (nessun punteggio negativo).
- Funziona solo per round BUZZER (dove il timer è già collegato ad `openBuzzer`).

### UI Admin (`app/admin/game/[id]/page.tsx`)

Aggiunto checkbox "Applica penalità alla scadenza del timer" visibile solo quando `penalty > 0 && timeLimit > 0`.

## Impatto

- Nessuna breaking change su round esistenti.
- I round salvati senza `penaltyOnTimeout` funzionano normalmente (campo opzionale, default `undefined` = falso).
