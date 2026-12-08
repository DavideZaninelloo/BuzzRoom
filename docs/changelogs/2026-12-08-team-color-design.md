# 2026-12-08 — "Team colour" redesign

## Changed
- New visual language on every screen: warm dark base, no gradients or glow, Bricolage Grotesque.
- The phone takes the team colour; the TV takes the colour of the team that buzzed and of the winner.
- New eight-colour team palette with readable text on each colour (`lib/teamColors.ts`, contrast tested). Teams already saved keep their old colour.
- The first free colour is preselected when a team is created.
- The phone that buzzed first shows "Tocca a te!".
- Large page files split into components and hooks next to each route.

## Fixed
- Theme colour utilities (`bg-surface`, `bg-primary`, …) now work through `@theme inline`.
- Editor preview layout on wide screens.

## Removed
- Unused `components/BuzzButton.tsx`.

## Verified
- A scripted game through all six round types, plus a wrong answer, page reloads and a 320×568 phone.
- Not tested: sounds, media upload, a real evening with real phones.
