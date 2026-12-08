# BuzzRoom

> Open source party quiz for friends, played on your own Wi‑Fi: one computer hosts, the TV shows the questions, phones are the buzzers. No cloud, no accounts.

## In English

BuzzRoom is a self-hosted, real-time quiz game for a living room. The game UI and the rest of this page are in Italian.

- **Run it:** Node.js 22.12+, then `npm install` and `npm run party`. The terminal prints the LAN address and the host password.
- **Play it:** the host opens `/admin`, the TV opens `/screen`, each team joins from a phone at `/play`.
- **How it works:** a custom Node server runs Next.js and Socket.io together. The server owns the game state, correct answers never reach phones before the reveal, and each team is bound to one phone.
- **Limits by design:** one process, JSON files for storage, trusted home network only. Do not expose it to the internet.
- **Read more:** [technical case study](docs/CASE_STUDY.md) (English) · [contributing](CONTRIBUTING.md)

Piattaforma quiz multiplayer in tempo reale per serate con amici e famiglia. Un host gestisce la partita dal PC, i giocatori usano il telefono come controller, e una TV o proiettore mostra domande, media e classifica — tutto sulla stessa rete Wi‑Fi, senza cloud.

**Stack:** Next.js 16 · Socket.io · TypeScript · Tailwind CSS · LowDB

[![CI](https://github.com/DavideZaninelloo/BuzzRoom/actions/workflows/ci.yml/badge.svg)](https://github.com/DavideZaninelloo/BuzzRoom/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Come si vede

A sinistra la TV, a destra il telefono di una squadra: il telefono prende il colore della squadra, e quando qualcuno preme per primo la TV si colora di quella squadra.

![Una partita: ingresso delle squadre, buzzer e scelta multipla](./public/screenshots/demo.gif)

*Partita dimostrativa giocata da uno script, non una serata vera.*

| Home | Regia (buzzer) | TV | Telefono |
|------|----------------|----|----------|
| ![Home](./public/screenshots/landing.png) | ![Regia](./public/screenshots/admin-live-buzzer.png) | ![TV](./public/screenshots/screen-buzz.png) | ![Telefono](./public/screenshots/player-buzzer.png) |

Altre schermate in [`public/screenshots/`](public/screenshots/).

## Cosa puoi fare

| Ruolo | URL | Descrizione |
|-------|-----|-------------|
| **Landing** | `/` | Introduzione al progetto |
| **Admin** | `/admin` | Crea quiz, avvia stanze, controlla il live |
| **Big Screen** | `/screen` | Vista TV/proiettore (domande, QR, leaderboard) |
| **Player** | `/play` | Controller mobile con buzzer |

### 6 tipi di round

- **Buzzer** — chi preme prima risponde a voce
- **Multiple choice** — tutti rispondono dal telefono
- **Vero/Falso** — risposta rapida
- **List guessing** — indovina voci da una lista (es. top 10)
- **Clue reveal** — indizi rivelati uno alla volta
- **Image slide** — intermezzo visivo fullscreen

## Architettura (in breve)

```
server.ts          ← entry point (HTTP + Socket.io)
├── Next.js App Router   → /admin, /play, /screen, /api/*
└── lib/socket/            → eventi di gioco, il server ha l'autorità

lib/store.ts       → stato realtime in memoria (buzzer, punteggi)
lib/storage.ts     → persistenza JSON (games + rooms)
```

Il client **non** decide lo stato di gioco: tutti gli eventi (`BUZZ`, `SUBMIT_ANSWER`, …) passano al server, che valida e fa broadcast.

Per il case study tecnico completo (sfide, trade-off, bug risolti): vedi [`docs/CASE_STUDY.md`](docs/CASE_STUDY.md).

## Requisiti

- **Node.js 22.12+** con npm
- **Git** (oppure scarica lo ZIP da GitHub)
- Computer, TV e telefoni sulla **stessa rete Wi‑Fi**

## Serata in 3 comandi

```bash
git clone https://github.com/DavideZaninelloo/BuzzRoom.git
```

```bash
cd BuzzRoom && npm install
```

```bash
npm run party
```

`npm run party` prepara il gioco e lo avvia. Nel terminale compaiono l'indirizzo di rete e la **password Master** della serata.

1. Sul computer apri `http://localhost:3000/admin`, inserisci la password e avvia una stanza
2. Apri la vista TV (`/screen`) sul televisore o proiettore
3. Gli amici scansionano il QR con il telefono, scelgono nome e colore della squadra e giocano

Se i telefoni non si collegano: controlla che siano sulla stessa Wi‑Fi (non la rete ospiti) e che il firewall del computer permetta le connessioni a Node.

## Se la porta 3000 è occupata

Altri programmi possono usare già la porta 3000: il server non parte, oppure `http://localhost:3000/admin` mostra qualcos'altro. Avvia il gioco su un'altra porta e usa quella in tutti gli indirizzi:

```bash
PORT=3001 npm run party
```

Su Windows (PowerShell):

```powershell
$env:PORT=3001; npm run party
```

## Configurazione (facoltativa)

Per avere sempre la stessa password, copia `.env.example` in `.env.local` e compila `ADMIN_PASSWORD`.

| Variabile | Descrizione |
|-----------|-------------|
| `ADMIN_PASSWORD` | Password Master. Se manca, ne viene creata una a ogni avvio |
| `PORT` | Porta HTTP (default `3000`). Va impostata dal terminale, non da `.env.local` |

## Niente trucchi

- Le risposte corrette non arrivano ai telefoni né alla TV prima di essere svelate
- Ogni squadra è legata al suo telefono; se il telefono si scarica, un altro può riprenderla
- Solo il Master (con password) può leggere i quiz e guidare la partita

BuzzRoom è pensato per una rete di casa fidata: viaggia in HTTP semplice, **non esporlo su internet**.

## Demo quiz

Al primo avvio viene creato `data/games.json` dal seed `data/games.example.json` — un quiz demo “Serata Italiana” con tutti i 6 tipi di round.

## Comandi

```bash
npm run party    # build + avvio, per giocare
npm run start    # avvio di una build già pronta
npm run dev      # sviluppo (custom server + Socket.io)
npm test         # test
npm run lint     # ESLint
npm run screenshots  # rifà le schermate (server avviato e ADMIN_PASSWORD impostata)
```

> Usa sempre questi script, non `next dev`: il progetto ha un server custom con Socket.io.

## Contribuire

Bug report e PR sono welcome. Leggi [`CONTRIBUTING.md`](CONTRIBUTING.md).

## License

MIT — vedi [LICENSE](LICENSE).
