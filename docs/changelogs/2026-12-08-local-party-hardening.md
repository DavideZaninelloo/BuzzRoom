# 2026-12-08 — Local party hardening

## Fixed
- Phones and the TV received the correct answer, all list answers and all clues in advance
- Any phone could take over another team by sending its id
- Team name and colour were not validated
- Ending a game with no teams crashed the handler and `GAME_END` was never sent
- A phone whose saved team had expired saw an empty team list
- A late buzz showed a full-screen "connection error" on the phone
- Phones stopped reconnecting after 5 attempts
- On a clue round reached with "next round" the buzzer never opened

## Changed
- Quiz and room HTTP APIs are host-only, reads included
- A team can be taken over only when its phone is disconnected
- Socket payloads are validated with Zod; login is rate limited
- `npm run party` builds and starts; without `ADMIN_PASSWORD` one is generated and printed
- Removed the HTTP polling fallback, cloud deployment guide and open CORS
- Dependencies updated (`npm audit`: 0 vulnerabilities); Vitest tests added to CI; CI on Node 22
