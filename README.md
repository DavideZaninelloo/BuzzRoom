# BuzzRoom

Piattaforma quiz multiplayer in tempo reale per serate con amici e famiglia. Un host gestisce la partita dal PC, i giocatori usano il telefono come controller, e una TV o proiettore mostra domande, media e classifica — tutto sulla stessa rete Wi‑Fi, senza cloud.

**Stack:** Next.js 16 · Socket.io · TypeScript · Tailwind CSS · LowDB

[![CI](https://github.com/DavideZaninelloo/Manuel_Games/actions/workflows/ci.yml/badge.svg)](https://github.com/DavideZaninelloo/Manuel_Games/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Screenshots

| Landing | Admin live (buzzer) | TV screen | Mobile player |
|---------|---------------------|-----------|---------------|
| ![Landing](./public/screenshots/landing.png) | ![Admin](./public/screenshots/admin-live-buzzer.png) | ![Screen](./public/screenshots/screen-round.png) | ![Player](./public/screenshots/player-buzzer.png) |

Altri: `admin-dashboard`, `admin-game-editor`, `screen-lobby`, `player-join-team` in [`public/screenshots/`](public/screenshots/).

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
└── lib/socket.ts          → stato di gioco autorità server

lib/store.ts       → stato realtime in memoria (buzzer, punteggi)
lib/storage.ts     → persistenza JSON (games + rooms)
```

Il client **non** decide lo stato di gioco: tutti gli eventi (`BUZZ`, `SUBMIT_ANSWER`, …) passano al server, che valida e fa broadcast.

Per il case study tecnico completo (sfide, trade-off, bug risolti): vedi [`CASE_STUDY.md`](CASE_STUDY.md).

## Requisiti

- **Node.js 20.9+** (richiesto da Next.js 16) con npm
- **Git** (se cloni la repo)
- **Wi‑Fi condivisa** tra PC host, TV e telefoni

## Quick start

```bash
git clone https://github.com/DavideZaninelloo/Manuel_Games.git buzzroom
cd buzzroom
npm install

cp .env.example .env.local
# Modifica ADMIN_PASSWORD in .env.local

npm run dev
```

Apri sul PC:

- http://localhost:3000 — landing
- http://localhost:3000/admin — dashboard (richiede password)
- http://localhost:3000/screen — collega la TV
- http://localhost:3000/play — controller giocatori

Il server stampa l’**IP locale** nel terminale: usa quello sui telefoni (`http://IP:3000/play`).

> **Importante:** usa `npm run dev`, non `next dev`. Il progetto ha un custom server con Socket.io integrato.

## Configurazione

| Variabile | Obbligatoria | Descrizione |
|-----------|--------------|-------------|
| `ADMIN_PASSWORD` | Consigliata | Password admin + firma HMAC dei cookie di sessione |
| `PORT` | No | Porta HTTP (default `3000`) |

Senza `ADMIN_PASSWORD` il login admin non funziona.

## Demo quiz

Al primo avvio viene creato `data/games.json` dal seed `data/games.example.json` — un quiz demo “Serata Italiana” con tutti i 6 tipi di round.

## Comandi

```bash
npm run dev      # sviluppo (custom server + Socket.io)
npm run build    # build produzione
npm run start    # avvio produzione
npm run lint     # ESLint
```

## Giocare da telefono

1. PC e telefoni sulla **stessa Wi‑Fi**
2. Avvia una stanza dall’admin live control
3. Scansiona il QR sullo schermo TV oppure apri `http://IP-DEL-PC:3000/play` e inserisci il codice stanza

## Deploy

Ideale per **LAN party** (stessa rete). Per hosting cloud serve un VPS con processo Node persistente (Railway, Fly.io, ecc.) — Vercel serverless **non** supporta WebSocket long-lived. Dettagli in [`DEPLOYMENT.md`](DEPLOYMENT.md).

## Contribuire

Bug report e PR sono welcome. Leggi [`CONTRIBUTING.md`](CONTRIBUTING.md).

## License

MIT — vedi [LICENSE](LICENSE).
