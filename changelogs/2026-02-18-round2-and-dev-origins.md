## Fix: Round 2 sul telefono e accesso da LAN

- **Round 2 (e successivi)**: In `lib/socket.ts`, nel handler `NEXT_ROUND`, quando si passa al round successivo il server ora emette anche `ROUND_START` con il nuovo round e imposta `answersOpenAt` (stesso delay di 1,5 s usato in `START_ROUND`). Il client riceve così sempre l’evento `ROUND_START` al cambio round e può mostrare correttamente domanda e opzioni (MC/TF) e resettare `hasAnswered`.
- **Accesso da telefono in dev**: In `next.config.ts` è stato aggiunto `allowedDevOrigins: ["*"]` in development, così le richieste cross-origin da telefono (es. apertura via IP/QR sulla stessa LAN) non vengono bloccate su `/_next/*` e l’app si carica correttamente senza “uscire” o ricaricare.

Impatto: risolti il problema delle risposte non visibili dal round 2 in poi e il blocco delle risorse quando si accede da telefono tramite IP del computer.
