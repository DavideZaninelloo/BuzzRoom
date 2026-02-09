# 2026-02-09 — Visual Implementation for New Game Modes

## New Features

### Multiple Choice (Risposta Multipla)
- **Player (Mobile)**: Shows the question + 4 colored option buttons (A=Red, B=Blue, C=Yellow, D=Green)
- **Screen (TV)**: Displays the question + 4 option cards with matching colors
- **Admin**: Sees options with correct answer highlighted; players answer autonomously

### True/False (Vero o Falso)
- **Player (Mobile)**: Shows the question + two large buttons (✓ Vero / ✗ Falso) with tactile 3D press effect
- **Screen (TV)**: Displays the question + VERO/FALSO labels
- **Admin**: Players answer autonomously from phone

### List Guessing (Indovina la Lista)
- **Player (Mobile)**: Sees the question only + "Rispondi a voce" instruction + answer count
- **Screen (TV)**: Shows a grid of numbered answer cards. Unrevealed answers show "??????????" with blur effect. Revealed answers slide in with green highlight
- **Admin**: Sees all answers listed. Each answer row has per-team colored buttons. Clicking a team button reveals the answer and awards points to that team

## Backend Changes
- Added `SUBMIT_ANSWER` socket event (MC/TF player answer submission)
- Added `REVEAL_ANSWER` socket event (Admin reveals List Guessing answer + awards points)
- Added `revealedAnswers: number[]` to `Room` interface
- Added `revealAnswer()` and `resetRevealedAnswers()` to store
- `START_ROUND` now resets `revealedAnswers`

## Files Modified
- `types/game.ts` — Added `revealedAnswers` to Room, `SubmitAnswerPayload`, `RevealAnswerPayload`
- `lib/store.ts` — Added `revealAnswer`, `resetRevealedAnswers` methods
- `lib/socket.ts` — Added `SUBMIT_ANSWER`, `REVEAL_ANSWER` handlers
- `app/play/[roomId]/page.tsx` — Dynamic player UI per round type
- `app/screen/[roomId]/page.tsx` — Dynamic screen UI per round type
- `app/admin/game/[id]/live/page.tsx` — Dynamic admin controls per round type
