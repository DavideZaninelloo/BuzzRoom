# Team colour redesign

## Intent
The old UI looked generic (emoji icons, indigo on black, identical cards). The team colour becomes the identity of the app: it says at a glance who is who and who buzzed first.

## Approaches considered
- **A. Team colour (chosen).** The phone takes the team colour; the TV takes the colour of whoever buzzed. Colour carries meaning. Every colour needs a readable text colour.
- B. TV studio: navy and yellow, tall type. Strong theme, tiring over an evening.
- C. Light scoreboard: very legible, less festive, glaring in a dark room.

## Rules
- Neutral base: warm near-black `#17120f`, cream `#fbf4ea`. No gradients, no glow, no glass, no emoji.
- Font: Bricolage Grotesque, self-hosted by `next/font`.
- Text on a team colour uses `inkFor(colour)`, at least 4.5:1.
- Phone and TV carry the colour. Host dashboard and editor stay neutral.
- UI copy stays Italian. Game behaviour does not change.
