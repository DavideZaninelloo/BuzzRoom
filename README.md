# Manuel Games 🎮

Piattaforma **quiz multiplayer in tempo reale**: un host controlla la partita, i giocatori usano il telefono come controller (buzzer + risposte), e tutto è sincronizzato su uno schermo principale (TV/proiettore). Pensato per serate in casa con amici e famiglia, sulla stessa rete Wi‑Fi.

**Stack**: Next.js 16 (App Router) · Socket.io · TypeScript · Tailwind CSS · LowDB · custom Node server

## ✨ Caratteristiche

- 📱 **Controller sul telefono** — i giocatori entrano scansionando un QR code, nessuna app da installare
- ⚡ **Realtime** — buzzer istantaneo via Socket.io, con fallback automatico in polling HTTP
- 🖥️ **Modalità Schermo** — vista dedicata per TV/proiettore con domande, media, timer e classifica live
- 🎮 **6 modalità di gioco** — Buzzer, Risposta multipla, Vero/Falso, Indovina la lista, Indizi progressivi, Immagine
- 🛠️ **Dashboard Master** — creazione partite, gestione media, controllo live, correzione punteggi
- 🔒 **Pensato per il gioco in locale** — sessione admin firmata, eventi di controllo protetti, upload validati

## 📸 Screenshot

<!-- Sostituisci questi placeholder con screenshot reali (cartella docs/screenshots/):
     1. Dashboard Master  2. Vista Schermo con QR  3. Controller sul telefono (buzzer) -->

| Master | Schermo (TV) | Player (telefono) |
|--------|--------------|-------------------|
| _screenshot_ | _screenshot_ | _screenshot_ |

## 🚀 Avvio rapido

### Requisiti
- **Node.js 20.9+** (richiesto da Next.js 16) con npm incluso — [nodejs.org](https://nodejs.org/)
- **Git** (per clonare la repo) — [git-scm.com](https://git-scm.com/)
- **Rete Wi‑Fi condivisa** tra PC e telefoni

### 1. Clona e installa

```bash
git clone https://github.com/DavideZaninelloo/Manuel_Games.git
cd Manuel_Games
npm install
```

### 2. Imposta la password Master

L'area Master è protetta da password. Crea un file `.env` nella root:

```bash
echo 'ADMIN_PASSWORD=scegli-una-password' > .env
```

> Senza questa variabile il login Master non funziona. Il file `.env` non viene mai committato.

### 3. Avvia

```bash
npm run dev
```

Al primo avvio viene caricato un **quiz demo** già pronto (`data/games.example.json`). Poi apri sul PC:

- `http://localhost:3000` — landing
- `http://localhost:3000/admin` — Dashboard Master (password dal `.env`)

Lo **Schermo** e i **Player** si aprono dalla partita: dalla dashboard Master crei una room, e sullo schermo compare il QR che i telefoni scansionano per entrare.

## 📶 Giocare dai telefoni

PC e telefoni devono essere sulla **stessa Wi‑Fi**. All'avvio il server stampa nel terminale l'indirizzo di rete (es. `http://192.168.1.20:3000`). I giocatori scansionano il QR mostrato sullo Schermo — nessuna configurazione manuale.

## 🧩 Come si gioca

1. Il Master crea una partita (o usa il quiz demo) e avvia una **room**
2. Sullo Schermo compare il **QR code** → i giocatori lo scansionano e creano/uniscono le squadre
3. Il Master avvia i round e li controlla dalla dashboard live
4. Punteggi e classifica si aggiornano in tempo reale su tutti i dispositivi

## 🛠️ Comandi

```bash
npm run dev     # server di sviluppo (custom server + Socket.io)
npm run build   # build di produzione
npm run start   # avvio in produzione
npm run lint    # controllo stile del codice
```

## ❓ Problemi comuni

- **Porta 3000 occupata** → avvia su un'altra porta: `PORT=3001 npm run dev`
- **Il telefono non vede il PC** → verifica stessa Wi‑Fi e che il firewall non blocchi la porta
- **Login Master non funziona** → controlla che esista `.env` con `ADMIN_PASSWORD`

## 📄 Licenza

Progetto personale a scopo dimostrativo/portfolio.
