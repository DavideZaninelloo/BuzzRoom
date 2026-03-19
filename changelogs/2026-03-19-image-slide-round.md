# Round IMAGE_SLIDE (Intermezzo Immagine)

**Data:** 2026-03-19

## Descrizione

Aggiunto il tipo di round `IMAGE_SLIDE`: un intermezzo visivo senza domanda che mostra un'immagine a schermo intero. Il master clicca "Prossimo Round" quando vuole avanzare.

## Dettagli Tecnici

### Nuovo tipo in `types/game.ts`

```typescript
RoundType = "BUZZER" | "MULTIPLE_CHOICE" | "TRUE_FALSE" | "LIST_GUESSING" | "IMAGE_SLIDE" | "CLUE_REVEAL";

interface Round {
  caption?: string; // didascalia opzionale in sovrimpressione
}
```

### Guard in `lib/socket.ts`

Handler `OPEN_BUZZER`: reject con errore se `round.type === "IMAGE_SLIDE"` — il buzzer non ha senso per una slide.

### Admin form (`app/admin/game/[id]/page.tsx`)

- Opzione `<select>` con "Slide Immagine (Intermezzo)"
- Quando selezionato: nasconde domanda/punti/penalità/timer/allowRetry
- Mostra solo upload immagine (obbligatorio) + campo caption opzionale
- Validazione: solo `mediaUrl` richiesto

### Live panel (`app/admin/game/[id]/live/page.tsx`)

Sezione IMAGE_SLIDE: mostra thumbnail immagine + caption, messaggio "Slide immagine in corso", solo pulsante "Prossimo Round".

### Screen view (`app/screen/[roomId]/page.tsx`)

Layout fullscreen (`fixed inset-0`): immagine con `object-contain`, caption in overlay sfumato in basso.

### Player view (`app/play/[roomId]/page.tsx`)

Mostra icona TV grande + "Guarda lo schermo!" al posto dei controlli interattivi.

## Impatto

- Nessuna breaking change su round esistenti.
- I round IMAGE_SLIDE non modificano punteggi né interagiscono con il buzzer.
