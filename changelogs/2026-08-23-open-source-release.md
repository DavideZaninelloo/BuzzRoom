# Open source release (v1.0.0)

**Data:** 2026-08-23

## Descrizione

Chiusura del progetto per pubblicazione su GitHub e portfolio: licenza MIT, documentazione allineata, CI, demo completa e fix sicurezza proxy.

## Dettagli tecnici

- Aggiunto `LICENSE` (MIT) e `package.json` v1.0.0 con `private: false`
- `.env.example` + eccezione in `.gitignore`
- `proxy.ts`: validazione token HMAC (`isValidAdminToken`) invece di solo presenza cookie
- Nuova route `/screen` (landing con codice stanza, come `/play`)
- Demo quiz: round `IMAGE_SLIDE` + asset `public/demo/serata-italiana.svg`
- GitHub Actions: lint, `tsc`, build
- README, `CASE_STUDY.md`, `CONTRIBUTING.md` aggiornati per portfolio/OSS
- Landing: badge Open Source, link GitHub, CTA Big Screen
- Fix ESLint in `app/play/[roomId]/page.tsx`

## Impatto

- Repo pronto per essere pubblicato e clonato da chiunque
- Admin UI protetta anche con cookie falsificati
- Portfolio: `CASE_STUDY.md` come pagina tecnica standalone
