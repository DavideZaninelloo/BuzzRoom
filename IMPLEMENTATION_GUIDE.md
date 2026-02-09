# 🎮 Realtime Quiz Game — Guida all'Implementazione

> **Versione**: 1.0 (MVP)
> **Data creazione**: 2026-02-09

---

## 📋 Indice

1. [Panoramica](#panoramica)
2. [Stack Tecnologico](#stack-tecnologico)
3. [Architettura](#architettura)
4. [Struttura del Progetto](#struttura-del-progetto)
5. [Data Model](#data-model)
6. [Eventi Socket.io](#eventi-socketio)
7. [Flussi Utente](#flussi-utente)
8. [Step di Implementazione](#step-di-implementazione)
9. [Checklist MVP](#checklist-mvp)

---

## 🎯 Panoramica

Web app realtime per quiz serali in locale (famiglia/amici).

### Ruoli
| Ruolo | Device | Funzione |
|-------|--------|----------|
| **Master** | Desktop | Crea partite, gestisce round, assegna punti |
| **Screen** | TV/Proiettore | Mostra domande, media, classifica |
| **Player** | Telefono | Buzza e risponde a voce |

### Requisiti chiave
- ✅ 100% locale (stessa rete Wi-Fi)
- ✅ 100% gratuito
- ✅ Realtime (WebSocket)
- ✅ Mobile-first (no scroll)


## 📜 Changelog System (MANDATORY)

To keep track of all changes and features, a strict changelog system is in place:
1.  **Directory**: `changelogs/` folder in the root.
2.  **File Naming**: `YYYY-MM-DD-feature-name.md` (e.g., `2024-02-09-admin-improvements.md`).
3.  **Rule**: Every time a new feature is added, a bug is fixed, or an improvement is made, a **NEW** file must be created. **DO NOT** edit existing files.
4.  **Content**: Brief description of changes, technical details, and impact.

---

## 🛠️ Stack Tecnologico

| Componente | Tecnologia |
|------------|------------|
| Framework | Next.js 14+ (App Router) |
| Linguaggio | TypeScript |
| Stile | Tailwind CSS + Shadcn/UI |
| Realtime | Socket.io |
| Storage | JSON (lowdb) + filesystem |
| Media | Upload su `/public/uploads` |

---

## 🏗️ Architettura

```
┌─────────────────────────────────────────────────────────┐
│                    Next.js Server                       │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │
│  │  API Routes │  │  Socket.io  │  │  Static Files   │  │
│  │  /api/*     │  │  Server     │  │  /public/*      │  │
│  └─────────────┘  └─────────────┘  └─────────────────┘  │
└─────────────────────────────────────────────────────────┘
          │                │                  │
          ▼                ▼                  ▼
   ┌──────────┐     ┌──────────┐       ┌──────────┐
   │  Master  │     │  Screen  │       │  Player  │
   │ Desktop  │     │    TV    │       │  Mobile  │
   └──────────┘     └──────────┘       └──────────┘
```

### Server Custom
Il server Next.js viene esteso con Socket.io per gestire la comunicazione realtime.

```typescript
// server.ts (entry point)
import { createServer } from "http";
import next from "next";
import { Server } from "socket.io";

const dev = process.env.NODE_ENV !== "production";
const app = next({ dev });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const httpServer = createServer((req, res) => handle(req, res));
  const io = new Server(httpServer, { cors: { origin: "*" } });
  
  // Attach socket handlers
  require("./lib/socket").initSocket(io);
  
  httpServer.listen(3000);
});
```

---

## 📁 Struttura del Progetto

```
Manuel_Games/
├── server.ts                 # Entry point con Socket.io
├── lib/
│   ├── socket.ts             # Event handlers Socket.io
│   ├── store.ts              # Game state in memoria
│   ├── storage.ts            # Persistenza JSON
│   └── network.ts            # Utility per IP locale
├── app/
│   ├── admin/
│   │   ├── page.tsx          # Dashboard Master
│   │   └── game/[id]/page.tsx # Controllo partita live
│   ├── play/
│   │   ├── page.tsx          # Join via QR
│   │   └── [roomId]/page.tsx # Vista Player
│   ├── screen/
│   │   └── [roomId]/page.tsx # Vista TV/Proiettore
│   └── api/
│       ├── upload/route.ts   # Upload media
│       └── games/route.ts    # CRUD partite
├── components/
│   ├── ui/                   # Shadcn components
│   ├── BuzzButton.tsx        # Pulsante buzzer
│   ├── Scoreboard.tsx        # Classifica
│   └── MediaPlayer.tsx       # Player audio/video
├── public/
│   ├── uploads/              # Media caricati
│   └── sounds/               # Effetti sonori
├── data/
│   └── games.json            # Storage partite
└── types/
    └── game.ts               # Type definitions
```

---

## 📊 Data Model

```typescript
// types/game.ts

interface Game {
  id: string;
  name: string;
  createdAt: Date;
  rounds: Round[];
}

interface Round {
  id: string;
  type: "BUZZER" | "MULTIPLE_CHOICE";
  question: string;
  mediaUrl?: string;
  mediaType?: "audio" | "video" | "image";
  points: number;
  penalty: number;
  allowRetry: boolean; // Altri team possono rispondere dopo errore
}

interface Room {
  id: string;
  gameId: string;
  status: RoomStatus;
  currentRoundIndex: number;
  teams: Team[];
  players: Player[];
  buzzerState: BuzzerState;
}

type RoomStatus = 
  | "LOBBY"
  | "ROUND_INTRO"
  | "BUZZ_OPEN"
  | "BUZZ_LOCKED"
  | "SCORING"
  | "ROUND_END"
  | "GAME_END";

interface Team {
  id: string;
  name: string;
  color: string;
  score: number;
}

interface Player {
  id: string;
  socketId: string;
  name: string;
  teamId: string;
  isConnected: boolean;
}

interface BuzzerState {
  isOpen: boolean;
  winnerId?: string;      // Player ID che ha buzzato
  winnerTeamId?: string;
  lockedTeams: string[];  // Team che non possono più buzzare
}
```

---

## 📡 Eventi Socket.io

### Client → Server

| Evento | Payload | Descrizione |
|--------|---------|-------------|
| `JOIN_ROOM` | `{ roomId, playerName }` | Giocatore entra nella stanza |
| `CREATE_TEAM` | `{ roomId, teamName, color }` | Crea nuova squadra |
| `JOIN_TEAM` | `{ roomId, teamId }` | Si unisce a squadra esistente |
| `BUZZ` | `{ roomId, playerId }` | Giocatore preme buzzer |
| `RECONNECT` | `{ roomId, playerId }` | Riconnessione giocatore |

### Server → Client

| Evento | Payload | Descrizione |
|--------|---------|-------------|
| `ROOM_STATE` | `Room` | Stato completo della stanza |
| `PLAYER_JOINED` | `Player` | Nuovo giocatore entrato |
| `TEAM_CREATED` | `Team` | Nuova squadra creata |
| `ROUND_START` | `{ round, roundIndex }` | Inizio round |
| `BUZZ_OPEN` | `{}` | Buzzer aperto |
| `BUZZ_WINNER` | `{ player, team }` | Chi ha buzzato per primo |
| `ANSWER_CORRECT` | `{ team, points }` | Risposta corretta |
| `ANSWER_WRONG` | `{ team, penalty }` | Risposta errata |
| `SCORE_UPDATE` | `Team[]` | Classifica aggiornata |
| `ROUND_END` | `{}` | Fine round |
| `GAME_END` | `{ winner }` | Fine partita |

### Admin → Server

| Evento | Payload | Descrizione |
|--------|---------|-------------|
| `START_ROUND` | `{ roomId }` | Avvia round corrente |
| `OPEN_BUZZER` | `{ roomId }` | Apre i buzzer |
| `CLOSE_BUZZER` | `{ roomId }` | Chiude i buzzer |
| `MARK_CORRECT` | `{ roomId }` | Risposta corretta |
| `MARK_WRONG` | `{ roomId }` | Risposta errata |
| `NEXT_ROUND` | `{ roomId }` | Passa al round successivo |

---

## 🔄 Flussi Utente

### Flusso Creazione Partita (Master)
```
1. Master apre /admin
2. Clicca "Nuova Partita"
3. Per ogni round:
   - Carica media (opzionale)
   - Inserisce domanda
   - Configura punti/penalità
4. Salva partita
5. Clicca "Avvia Stanza"
6. Viene generato QR Code
```

### Flusso Join (Player)
```
1. Scansiona QR Code → /play/[roomId]
2. Inserisce nome
3. Sceglie: "Crea Squadra" o "Unisciti"
   - Se crea: inserisce nome squadra
   - Se unisce: seleziona dalla lista
4. Entra nella stanza
5. Vede schermata buzzer (inattivo)
```

### Flusso Round (Tutti)
```
1. Master: START_ROUND
   → Screen/Player vedono domanda e media
2. Master: OPEN_BUZZER
   → Player vedono buzzer attivo
3. Player preme BUZZ
   → Server decide vincitore
   → Tutti vedono chi ha buzzato
4. Player risponde A VOCE
5. Master: MARK_CORRECT o MARK_WRONG
   → Punti aggiornati
   → Se wrong e allowRetry: buzzer riaperto per altri team
6. Master: NEXT_ROUND
```

---

## 📝 Step di Implementazione

### Fase 1: Setup Progetto
```bash
# 1. Crea progetto Next.js
npx create-next-app@latest ./ --typescript --tailwind --eslint --app --src-dir=false

# 2. Installa dipendenze
npm install socket.io socket.io-client lowdb uuid qrcode

# 3. Setup Shadcn (OPZIONALE)
npx shadcn@latest init
npx shadcn@latest add button card input
```

### Fase 2: Server Socket.io
1. Crea `server.ts` con HTTP server + Socket.io
2. Crea `lib/store.ts` per stato in memoria
3. Crea `lib/socket.ts` con tutti gli event handler
4. Aggiorna `package.json`:
   ```json
   "scripts": {
     "dev": "ts-node --project tsconfig.server.json server.ts"
   }
   ```

### Fase 3: Admin UI
1. Dashboard con lista partite
2. Game Builder (form per round)
3. Upload media
4. Controlli live partita

### Fase 4: Player UI
1. Schermata join (nome + team)
2. Schermata buzzer (100vh, no scroll)
3. Feedback visivo (waiting, buzzed, locked)

### Fase 5: Screen UI
1. Layout domanda + media
2. Classifica live
3. Animazioni transizione

### Fase 6: Polish
1. Effetti sonori
2. Riconnessione automatica
3. Gestione errori

---

## ✅ Checklist MVP

- [ ] **Setup**
  - [ ] Next.js + TypeScript
  - [ ] Socket.io integrato
  - [ ] Shadcn/UI configurato

- [ ] **Backend**
  - [ ] Gestione Room (create/join/leave)
  - [ ] Gestione Team (create/join)
  - [ ] Logica Buzzer (server authority)
  - [ ] Storage JSON
  - [ ] Upload media

- [ ] **Admin UI**
  - [ ] Creazione partita
  - [ ] Creazione round con media
  - [ ] Controlli live (start, buzzer, scoring)
  - [ ] QR Code per join

- [ ] **Player UI**
  - [ ] Join con nome
  - [ ] Crea/Unisciti squadra
  - [ ] Buzzer 100vh
  - [ ] Feedback realtime

- [ ] **Screen UI**
  - [ ] Mostra domanda/media
  - [ ] Mostra chi ha buzzato
  - [ ] Classifica live

- [ ] **Extra**
  - [ ] Riconnessione player
  - [ ] Effetti sonori
  - [ ] IP locale per QR

---

## 🚀 Comandi Rapidi

```bash
# Avvia in sviluppo
npm run dev

# Il server sarà disponibile su:
# - http://localhost:3000 (o IP locale)

# Per trovare IP locale (Mac):
ipconfig getifaddr en0
```

---

**Pronto per iniziare l'implementazione!** 🎉
