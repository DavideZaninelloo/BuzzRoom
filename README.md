# Manuel Games

Piattaforma quiz multiplayer in tempo reale: un host controlla la partita, i giocatori usano il telefono come controller, il tutto sincronizzato su uno schermo principale.

**Stack**: Next.js, Socket.io, Tailwind, LowDB

## Requisiti (PC nuovo, senza niente installato)

1. **Node.js LTS (18+ o 20+)** con npm incluso.
   - Scarica l'installer ufficiale oppure usa il package manager del tuo sistema.
2. **Git** (solo se vuoi clonare la repo via terminale).
3. **Rete Wi‑Fi condivisa**: PC + telefoni devono stare sulla stessa rete per giocare insieme.

Link utili:
- [Node.js](https://nodejs.org/)
- [Git](https://git-scm.com/)

## Installazione guidata per sistema operativo

**Windows 10/11**
1. Installa Node.js LTS dal sito ufficiale (include npm).
2. Installa Git dal sito ufficiale (opzionale, solo se vuoi clonare).
3. Verifica da PowerShell:
   ```powershell
   node -v
   npm -v
   git --version
   ```

**macOS**
1. Installa Homebrew (se non ce l'hai):
   ```bash
   /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
   ```
2. Installa Node.js e Git:
   ```bash
   brew install node git
   ```
3. Verifica:
   ```bash
   node -v
   npm -v
   git --version
   ```

**Linux (Ubuntu/Debian)**
1. Installa Node.js 18+ con nvm (consigliato):
   ```bash
   curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
   ```
2. Riavvia il terminale e installa Node.js:
   ```bash
   nvm install 18
   nvm use 18
   ```
3. Installa Git:
   ```bash
   sudo apt update
   sudo apt install -y git
   ```
4. Verifica:
   ```bash
   node -v
   npm -v
   git --version
   ```

## Ottenere il progetto

Hai due opzioni:

1. **Clona la repo (consigliato)**
   ```bash
   git clone https://github.com/DavideZaninelloo/Manuel_Games.git
   cd Manuel_Games
   ```

2. **Hai già la cartella da un amico**
   - Copia la cartella sul PC
   - Apri il terminale nella cartella del progetto

## Installazione dipendenze

Dentro la cartella del progetto:

```bash
npm install
```

## Configurazione Admin (opzionale ma consigliata)

Per usare la sezione admin serve una password. Crea un file `.env.local` nella root del progetto e aggiungi:

```env
ADMIN_PASSWORD=una_password_a_scelta
```

## Avvio in locale

```bash
npm run dev
```

Poi apri nel browser del PC:
- `http://localhost:3000` (landing)
- `http://localhost:3000/screen` (schermo principale)
- `http://localhost:3000/play` (controller giocatori)
- `http://localhost:3000/admin` (admin, richiede password)

## Giocare da telefono

Assicurati che telefono e PC siano sulla **stessa Wi‑Fi**.

Dal telefono apri:
- `http://IP-DEL-PC:3000/play`

Esempio: `http://192.168.1.20:3000/play`

## Problemi comuni

- **Porta 3000 occupata**: chiudi altri server o cambia la porta con `PORT=3001 npm run dev`.
- **Il telefono non vede il PC**: controlla che siano sulla stessa rete e che il firewall non blocchi la porta 3000.

## Comandi utili

- `npm run dev` avvia il server di sviluppo
- `npm run build` crea la build di produzione
- `npm run start` avvia la build in produzione
- `npm run lint` controlla lo stile del codice
