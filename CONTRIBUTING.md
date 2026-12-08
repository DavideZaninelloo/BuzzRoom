# Contributing to BuzzRoom

Grazie per l’interesse nel progetto!

## Segnalare bug

Apri una issue su GitHub con:

- Cosa stavi facendo (admin / player / screen)
- Passi per riprodurre
- Cosa ti aspettavi vs cosa è successo
- Log del terminale server, se rilevante

## Pull requests

1. Fork e branch da `main`
2. `npm install` e verifica `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`
3. Una PR per feature/fix, con descrizione chiara
4. Per cambiamenti significativi, aggiungi un file in `docs/changelogs/YYYY-MM-DD-descrizione.md`

## Convenzioni

- TypeScript strict, match lo stile del file che modifichi
- Room ID sempre uppercase (`toUpperCase()`)
- Socket: il server è autorità sullo stato di gioco
- Ogni payload va validato (`lib/schemas.ts`) e tutto ciò che va a telefoni e TV passa da `lib/publicView.ts`
- Non modificare `useSocket` dependencies senza leggere `docs/BUG_FIXES.md`

## Sviluppo locale

```bash
npm run dev
```

Usa sempre il custom server (`npm run dev`), non `next dev`.
