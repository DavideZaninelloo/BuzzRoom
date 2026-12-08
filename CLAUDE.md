# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**BuzzRoom** è una web app realtime per quiz serali in locale (famiglia/amici) con architettura multi-ruolo: Master (desktop), Screen (TV/proiettore) e Player (mobile). Il sistema gestisce partite con buzzer realtime, media multimediali e classifica live.

**Caratteristiche chiave:**
- 100% locale (stessa rete Wi-Fi)
- Realtime via Socket.io
- Mobile-first (no scroll, 100vh)
- Server con autorità su stato di gioco e buzzer

## Tech Stack

- **Framework**: Next.js 16+ (App Router)
- **Runtime**: Node.js con custom server (server.ts)
- **Realtime**: Socket.io 4.8
- **Storage**: lowdb (JSON) + filesystem per media
- **Linguaggio**: TypeScript strict mode
- **Styling**: Tailwind CSS 4

## Comandi Principali

```bash
# Development (custom server con Socket.io)
npm run dev

# Build
npm run build

# Production (custom server)
npm run start

# Build + avvio per una serata
npm run party

# Test (Vitest)
npm test

# Lint
npm run lint
```

**IMPORTANTE**: Il progetto usa un **custom server** (`server.ts`) con Socket.io integrato, NON il server Next.js standard. Il comando `dev` esegue `ts-node --project tsconfig.server.json server.ts`.

## Architettura

### Custom Server Pattern

Il progetto usa un **hybrid architecture** con custom Node.js server che integra Next.js e Socket.io:

```
server.ts (entry point)
    ├── Next.js App Router (HTTP)
    │   ├── /admin → Dashboard Master
    │   ├── /play/[roomId] → Vista Player mobile
    │   ├── /screen/[roomId] → Vista TV/Proiettore
    │   └── /api/* → REST endpoints
    └── Socket.io Server (WebSocket)
        └── Gestisce tutti gli eventi realtime
```

**Punti critici:**
- `server.ts` è l'unico entry point
- Socket.io instance è globale: `(global as any).io`
- Next.js viene wrappato dentro HTTP server custom
- Storage JSON inizializzato all'avvio del server

### Dual TypeScript Config

Il progetto ha **due tsconfig separati**:

1. **`tsconfig.json`** → Frontend (App Router, React)
   - Module: `esnext`, Bundler resolution
   - JSX: `react-jsx`
   - Target: Next.js client

2. **`tsconfig.server.json`** → Backend (server.ts, lib/)
   - Module: `CommonJS`, Node resolution
   - Target: `ES2020`
   - Esclude `app/` directory

**IMPORTANTE**: Usare sempre `tsconfig.server.json` per eseguire `server.ts` con `ts-node`.

### State Management Pattern

Il progetto usa un **dual-layer state system**:

1. **In-memory store** (`lib/store.ts`)
   - Map di Room attive
   - Stato realtime (buzzer, player, team)
   - Source of truth durante partita attiva

2. **Persistent storage** (`lib/storage.ts`)
   - lowdb (JSON file in `data/games.json`)
   - Salva solo Games/Rounds (struttura partita)
   - NON salva Room state (volatile)

**Pattern di utilizzo:**
- All'avvio: carica Games da JSON → in-memory store
- Durante partita: tutte le operazioni su in-memory store
- Salvataggio Game: scrivi su JSON via `storage.ts`

### Socket.io Event Flow

Il server è **autorità assoluta** su stato di gioco. Pattern principale:

```
Client → SERVER (valida + aggiorna store) → Broadcast a tutti
```

**Eventi critici per il buzzer:**
1. Master: `START_ROUND` → Resetta buzzerState
2. Master: `OPEN_BUZZER` → `buzzerState.isOpen = true`
3. Player: `BUZZ` → Server decide vincitore (first-to-press)
4. Server: `BUZZ_WINNER` → Broadcast con player vincitore
5. Master: `MARK_CORRECT` / `MARK_WRONG` → Aggiorna score
6. Se wrong + allowRetry: riapre buzzer con team locked

**Gestione riconnessione:**
- Player salva `playerId` in localStorage
- Usa evento `RECONNECT` per aggiornare socketId
- Server mantiene `isConnected` flag

### Media Upload Pattern

Media vengono salvati su filesystem locale:

```
/public/uploads/[gameId]/[roundId]/[filename]
```

- Upload via `/api/upload` (multipart/form-data)
- Server pubblicamente accessibili via `/uploads/*`
- Tipi supportati: audio, video, image

### Room Lifecycle

```
1. Admin crea Game → salva in JSON
2. Admin avvia Room → store.createRoom() in-memory
3. Genera Room ID (uppercase)
4. QR code con URL: http://[LOCAL_IP]:3000/play/[ROOM_ID]
5. Player entrano → JOIN_ROOM → CREATE_TEAM / JOIN_TEAM
6. Partita inizia → ciclo di round
7. Game end → Room rimane in memoria (non persisted)
```

## Convenzioni UI

### Mobile Player (100vh, No Scroll)

**Vincolo obbligatorio**: Layout mobile deve essere **fixed height 100vh** senza scroll verticale.

Struttura tipica:
- 20% header (round status)
- 50% content (domanda, classifica)
- 30% pulsante BUZZ

Usare sempre Tailwind classes: `h-screen overflow-hidden`

### Stati del Buzzer

Il pulsante BUZZ ha questi stati visivi:
- `DISABLED` → Grigio, non cliccabile (buzzer chiuso)
- `ACTIVE` → Verde, pulsante grande (buzzer aperto)
- `LOCKED` → Rosso (qualcuno ha già buzzato)
- `TEAM_LOCKED` → Giallo (il tuo team non può più buzzare)

### Responsive Breakpoints

- **Mobile-first**: Default per player
- **Desktop**: Admin dashboard con form complessi
- **TV/Screen**: Font grandi, leggibili a distanza

## File Critici

### Core Backend

- **`server.ts`** → Entry point con HTTP + Socket.io
- **`lib/socket/`** → Event handler Socket.io (`index` autenticazione, `teamHandlers`, `roundHandlers`, `scoringHandlers`, `broadcast`)
- **`lib/store.ts`** → In-memory game state
- **`lib/storage.ts`** → Persistenza JSON (lowdb)
- **`lib/network.ts`** → Utility per rilevare IP locale

### Type Definitions

- **`types/game.ts`** → Tutti i tipi core:
  - `Game`, `Round` → Struttura partita
  - `RoundType` → "BUZZER" | "MULTIPLE_CHOICE" | "TRUE_FALSE" | "LIST_GUESSING"
  - `Room`, `RoomStatus` → Stato realtime (include timer, answeredPlayers, revealedAnswers)
  - `Team`, `Player` → Entità di gioco
  - `BuzzerState` → Stato buzzer (include winnerTimestamp)
  - Socket payload types (JOIN_ROOM, BUZZ, etc.)

### Frontend Routes

- **`app/admin/page.tsx`** → Dashboard creazione partite
- **`app/admin/game/[id]/page.tsx`** → Editor game
- **`app/admin/game/[id]/live/page.tsx`** → Controllo live partita
- **`app/play/[roomId]/page.tsx`** → Vista player mobile
- **`app/screen/[roomId]/page.tsx`** → Vista TV/proiettore
- Ogni pagina ha accanto i suoi componenti e l'hook con la logica (`usePlayerRoom`, `useScreenRoom`, `useLiveRoom`)
- **`lib/teamColors.ts`** → colori squadra e testo leggibile sopra (`teamStyle`); regole di design in `docs/superpowers/specs/2026-12-08-team-color-design.md`

### API Routes

- **`app/api/games/route.ts`** → CRUD games
- **`app/api/rooms/route.ts`** → Creazione room
- **`app/api/upload/route.ts`** → Upload media

### Shared Components

- **`app/play/[roomId]/BuzzPad.tsx`** → Pulsante buzzer con stati
- **`components/Scoreboard.tsx`** → Classifica live
- **`components/MediaPlayer.tsx`** → Player audio/video/image

## Testing Locale

Per testare su più device:

1. Avvia server: `npm run dev`
2. Il server stampa Local IP nel banner
3. Usa IP locale per accedere da telefoni sulla stessa rete
4. Admin: `http://[IP]:3000/admin`
5. Player: scansiona QR code generato dalla dashboard

**Tip**: Su macOS, trova IP locale con `ipconfig getifaddr en0`

## Documentazione Progetto

- **`docs/PDR.md`** → Product Design Requirements (visione completa)
- **`docs/IMPLEMENTATION_GUIDE.md`** → Architettura e data model dettagliati
- **`docs/CASE_STUDY.md`** → Case study tecnico del progetto
- **`docs/BUG_FIXES.md`** → 6 bug critici risolti (LEGGERE prima di modificare socket/room)
- **`README.md`** → Overview del progetto per esterni

Il gioco è solo locale (LAN): niente deploy cloud, niente fallback in polling.

## Note Importanti

- **Room IDs** sono sempre uppercase (normalizzati ovunque: socket, API, client)
- **Case sensitivity fix**: TUTTI i Room ID devono essere normalizzati con `.toUpperCase()` prima dell'uso
- **Socket.io namespaces** non usati, tutto su default namespace
- **Niente CORS**: tutte le pagine sono servite dallo stesso server
- **Dati verso telefoni/TV** solo tramite `lib/publicView.ts`; payload validati in `lib/schemas.ts`
- **Quiz e room via HTTP** solo per il Master (`proxy.ts`)
- **Server Authority**: client NON decide mai lo stato di gioco
- **Buzzer Timing**: il server usa timestamp per decidere first press (race condition safe)
- **allowRetry flag**: determina se altri team possono rispondere dopo errore
- **useSocket dependencies**: NON creare infinite loops (vedi BUG_FIXES.md)
- **Room cleanup**: lastActivity timestamp per rimuovere room inattive

## Modalità di Gioco

Il sistema supporta 4 tipi di round:

### 1. BUZZER (Classico)
- Player buzzano per rispondere
- Risposta data a voce
- Master conferma corretto/errato
- Se errato + allowRetry: altri team possono rispondere

### 2. MULTIPLE_CHOICE
- Domanda con 2-4 opzioni
- Player selezionano risposta dal telefono
- Validazione automatica server-side
- Timer opzionale

### 3. TRUE_FALSE
- Domanda Vero/Falso
- Player selezionano dal telefono
- Validazione automatica
- Timer opzionale

### 4. LIST_GUESSING
- Lista di risposte da indovinare (es: "Top 10 film")
- Player inviano risposte testuali
- Master rivela risposte una alla volta
- Punti per ogni risposta corretta

## Hook Pattern: useSocket

**IMPORTANTE**: L'hook `useSocket` gestisce la connessione Socket.io client-side. Pattern critico:

```typescript
// ❌ WRONG - causa infinite loop
useEffect(() => {
  socket.on('EVENT', handler);
  return () => socket.off('EVENT', handler);
}, [handler]); // handler ricreato ogni render

// ✅ CORRECT - handler stabile
const handleEvent = useCallback((data) => {
  // logic here
}, []); // dependencies solo se necessarie

useEffect(() => {
  socket.on('EVENT', handleEvent);
  return () => socket.off('EVENT', handleEvent);
}, [handleEvent]);
```

**Pitfall comuni:**
- NON includere funzioni nelle dependencies se non necessario
- Usa `useCallback` con dependencies vuote quando possibile
- Per polling/timers, usa ref invece di state nelle dependencies
- Vedi `BUG_FIXES.md` per dettagli su bug critici risolti

## Sistema Timer

Round possono avere timer opzionali:

```typescript
// Nel Round type
timeLimit?: number; // secondi

// Nel Room state
timer?: {
  duration: number;    // durata totale in ms
  expiresAt: number;   // timestamp Unix di scadenza
}
```

Pattern:
1. Master avvia round con timer
2. Server crea `timer` object e broadcast
3. Client mostrano countdown basato su `expiresAt`
4. Alla scadenza: server chiude automaticamente il round

## Changelog System

**OBBLIGATORIO**: Ogni modifica significativa richiede un changelog:

```bash
docs/changelogs/
  └── YYYY-MM-DD-feature-name.md
```

**Regole:**
- File nuovo per ogni feature/fix/improvement
- NON editare file esistenti
- Formato: data ISO + descrizione breve
- Contenuto: descrizione cambiamento, dettagli tecnici, impatto

**Files esistenti:**
- `BUG_FIXES.md` → 6 bug critici risolti (studiare prima di modificare socket/room logic)
- `docs/changelogs/2026-02-09-visual-game-modes.md` → Aggiunta UI per nuove modalità

## Modifiche Future

Quando aggiungi nuove feature:

1. **Nuovi eventi Socket.io**: aggiungi nel modulo adatto di `lib/socket/` E documenta in `types/game.ts`
2. **Nuovi stati Room**: aggiorna type `RoomStatus` e gestisci transizioni
3. **Nuovi tipi Round**: aggiungi in `RoundType` union type
4. **Media types**: espandi `mediaType` union type e aggiorna MediaPlayer
5. **CREA CHANGELOG**: file in `docs/changelogs/` con data e descrizione

## Troubleshooting Comuni

**Problema**: Socket non si connette
- Verifica che `server.ts` sia in esecuzione (non `next dev`)
- Controlla console per errori CORS

**Problema**: Room non trovata
- Room ID è case-insensitive (uppercase nel server)
- Room esistono solo in memoria (restart = perso)

**Problema**: Buzzer non risponde
- Verifica `buzzerState.isOpen` nel Room state
- Controlla se team è in `lockedTeams` array

**Problema**: Media non caricano
- File devono essere in `/public/uploads/`
- Path deve essere `/uploads/...` (senza `public`)

**Problema**: Socket connection loops infiniti
- Verifica dependencies di useEffect nell'hook useSocket
- NON includere funzioni callback ricreate ogni render
- Usa useCallback con dependencies corrette
- Consulta `BUG_FIXES.md` per esempi concreti

**Problema**: Room persistente non trovata dopo restart
- Room vengono salvate in JSON con lastActivity
- Caricamento automatico all'avvio in `server.ts`
- Verifica che `store.loadRoomsFromStorage()` sia chiamato
