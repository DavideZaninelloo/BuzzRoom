## 2026-02-16 – Realtime round stability & admin UX

- Migliorata la gestione del server custom:
  - Gestione esplicita dell'errore `EADDRINUSE` con messaggio chiaro e suggerimento su `PORT`.
  - Migrazione da `middleware.ts` a `proxy.ts` per Next.js 16, mantenendo la protezione delle route admin/API.

- Stabilità gameplay round:
  - Aggiunto fallback per l'apertura delle risposte MC / TRUE_FALSE quando `answersOpenAt` manca o arriva in ritardo.
  - Resa più robusta la UI mobile: pulsanti sempre visibili, ma abilitati solo quando il round è effettivamente pronto.

- Migliorata UX admin:
  - `startRoom` ora gestisce correttamente errori di rete/HTTP e include i cookie admin nelle chiamate a `/api/rooms`.

