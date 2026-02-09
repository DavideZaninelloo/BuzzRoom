# 🚀 Deployment Guide

## Opzioni di Deployment

### 1. Locale (Consigliato per uso in famiglia)

Il modo più semplice è eseguire l'app localmente:

```bash
npm run dev
```

- ✅ Funziona offline
- ✅ Zero costi
- ✅ Realtime con Socket.io
- ✅ Bassa latenza

> **Tip**: Assicurati che tutti i dispositivi siano sulla stessa rete WiFi.

---

### 2. Vercel (Per uso pubblico)

⚠️ **Limitazioni importanti su Vercel:**

| Feature | Locale | Vercel |
|---------|--------|--------|
| Socket.io realtime | ✅ | ❌ (usa polling) |
| Persistenza giochi | ✅ File JSON | ⚠️ Richiede DB |
| Stato room in memoria | ✅ | ❌ Richiede Redis/Upstash |

#### Per deployare su Vercel:

1. **Installa Vercel CLI**:
   ```bash
   npm i -g vercel
   ```

2. **Configura variabili d'ambiente** (opzionali):
   ```env
   DATABASE_URL=...  # Per persistenza (Vercel Postgres, Supabase, etc.)
   UPSTASH_REDIS_REST_URL=...  # Per stato realtime
   ```

3. **Deploy**:
   ```bash
   vercel
   ```

#### Alternative Consigliate per Realtime:

- **Railway.app** — Supporta server persistenti con Socket.io
- **Render.com** — Supporta WebSocket
- **Fly.io** — Ottimo per app realtime

---

### 3. Railway (Consigliato per deploy cloud con Socket.io)

Railway supporta server custom con Socket.io:

```bash
# Login
railway login

# Crea progetto
railway init

# Deploy
railway up
```

Vantaggi:
- ✅ Socket.io funziona
- ✅ Persistenza su disco
- ✅ $5/mese credit gratuito

---

## Variabili d'Ambiente

| Variabile | Descrizione | Default |
|-----------|-------------|---------|
| `PORT` | Porta del server | 3000 |
| `NODE_ENV` | Ambiente | development |
| `DATABASE_URL` | URL database (opzionale) | - |

---

## QR Code

Il QR code viene generato automaticamente usando l'URL della request:

- **Locale**: http://[IP-LOCALE]:3000/play/ROOMID
- **Produzione**: https://tuodominio.com/play/ROOMID

Assicurati che il dominio sia accessibile dal telefono.
