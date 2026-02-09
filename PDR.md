# 📄 PDR — Realtime Quiz Game (Local, Free, Family-Friendly)

## 1. Visione del prodotto

Realizzare una **web app realtime** per quiz serali (famiglia / amici) in cui:

- esiste un **Master / Admin** che prepara e conduce il gioco
- esiste uno **Schermo pubblico** (TV / proiettore)
- esistono **Giocatori** che partecipano dal telefono

Caratteristiche chiave:
- utilizzo **locale** (stessa rete Wi-Fi)
- **100% gratuito**
- **semplice ma professionale**
- **tempo reale**
- **ottimizzato mobile (no scroll)**

---

## 2. Ruoli e viste

### 2.1 Master / Admin (Desktop)
Responsabile di:
- creare e configurare la partita
- caricare file media
- creare domande / round
- gestire il buzzer
- confermare risposte corrette o errate
- assegnare punti

---

### 2.2 Screen / Proiettore
Mostra in tempo reale:
- domanda corrente
- media (audio / video / immagine)
- stato del round (attesa / buzzer aperto / buzzer chiuso)
- giocatore o squadra che ha buzzato
- classifica aggiornata

---

### 2.3 Player / Mobile
Ogni giocatore:
- entra tramite **QR Code**
- inserisce **nome** e seleziona **squadra**
- vede sempre:
  - domanda corrente
  - classifica
  - stato del round
- ha un **unico grande pulsante BUZZ**
- **nessuno scroll verticale**
- layout **full screen** adattato al telefono

---

## 3. Requisiti funzionali

### 3.1 Game Builder (pre-partita)

Il Master deve poter:

- creare una nuova partita
- creare più **round / domande**
- per ogni round:
  - caricare **1 file media**:
    - audio (`.mp3`, `.m4a`)
    - video (`.mp4`)
    - immagine (`.jpg`, `.png`)
  - inserire:
    - testo della domanda
    - tipo domanda:
      - `BUZZER + risposta a voce`
      - (future: multiple choice)
  - configurare:
    - punti risposta corretta
    - penalità risposta errata (opzionale)
    - possibilità di risposta per altri team dopo errore (true / false)

I file media:
- vengono caricati **localmente**
- salvati su filesystem
- serviti via HTTP dal server locale

---

### 3.2 Gestione squadre

- numero squadre libero (tipicamente 2–5)
- ogni squadra ha:
  - nome
  - colore
  - punteggio
- i giocatori scelgono la squadra al join

---

### 3.3 Join dei giocatori

- il Master crea una **Room**
- viene generato un **QR Code**
- i giocatori:
  - scansionano il QR
  - inseriscono nome
  - selezionano squadra
- non è richiesto login
- tutto avviene in tempo reale

---

### 3.4 Round di gioco (Buzzer)

Flusso standard:

1. Master clicca **START ROUND**
2. La domanda viene mostrata sullo schermo
3. Il media associato viene riprodotto
4. Master clicca **OPEN BUZZER**
5. I player vedono il pulsante BUZZ attivo
6. Il **server decide il primo buzz**
7. Il round viene bloccato
8. Tutti vedono:
   - nome giocatore
   - squadra
9. Il giocatore risponde **a voce**
10. Il Master conferma:
    - ✅ **CORRETTO** → assegna punti → round chiuso
    - ❌ **ERRATO** → applica penalità → riapre buzzer per altri team (se previsto)
11. Passaggio al round successivo

---

### 3.5 Classifica

- sempre visibile:
  - sullo schermo pubblico
  - sui telefoni dei player
- aggiornata **in tempo reale**
- ordinata per punteggio
- evidenziazione dell’ultima squadra che ha segnato

---

## 4. Requisiti UI / UX

### 4.1 Mobile (Player)

Requisiti obbligatori:
- **NO SCROLL**
- viewport fisso (`100vh`)
- layout suggerito:
  - 20% header (round + stato)
  - 50% contenuto centrale (domanda)
  - 30% pulsante BUZZ
- pulsante BUZZ:
  - grande
  - ben visibile
  - feedback immediato
  - disabilitato quando non attivo

---

### 4.2 Desktop / Screen

- font grandi e leggibili a distanza
- layout pulito
- animazioni minime (fade, highlight)
- focus sulla leggibilità

---

## 5. Requisiti realtime

- comunicazione tramite **WebSocket**
- eventi principali:
  - `ROOM_CREATED`
  - `ROOM_JOIN`
  - `ROUND_START`
  - `BUZZ_OPEN`
  - `BUZZ`
  - `BUZZ_WINNER`
  - `ANSWER_CORRECT`
  - `ANSWER_WRONG`
  - `SCORE_UPDATE`
  - `ROUND_END`

⚠️ Il **server è l’unica autorità** che decide:
- il primo buzz valido
- lo stato del round

---

## 6. Persistenza dati

- stato realtime mantenuto in memoria
- dati partita salvati in:
  - **SQLite** oppure
  - file JSON
- file media salvati su filesystem locale

Se il server viene riavviato:
- la partita può essere ricaricata

---

## 7. Stack tecnico (vincolante)

- Frontend: **Next.js**
- Realtime: **Socket.io**
- Backend: Node.js (integrato in Next.js)
- Storage:
  - SQLite o JSON
  - filesystem locale per media
- Hosting:
  - locale
  - tutti i device sulla stessa rete Wi-Fi

---

## 8. Vincoli di progetto

- 100% gratuito
- nessun servizio esterno obbligatorio
- ottimizzato per:
  - 5–15 persone
  - 2–5 squadre
- priorità:
  1. stabilità
  2. UX chiara
  3. semplicità per il Master

---

## 9. Fuori scope (per ora)

- account utenti
- cloud hosting
- matchmaking online
- chat testuale
- monetizzazione

---

## 10. Definition of Done (MVP)

Il progetto è considerato completato quando:

- il Master può creare una partita con media
- i giocatori entrano da telefono via QR
- il buzzer funziona correttamente
- il Master assegna punti manualmente
- la classifica si aggiorna in tempo reale
- l’interfaccia mobile non richiede scroll

---

## 11. Prossimi step consigliati

1. Generare architettura progetto
2. Implementare sistema Room + Join
3. Implementare buzzer realtime
4. Aggiungere scoreboard live
5. Integrare media upload
6. Rifinire UI mobile e screen