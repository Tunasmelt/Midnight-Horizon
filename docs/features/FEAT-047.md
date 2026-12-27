# FEAT-047 — Sounds with body

## Intent
The owner finds the sounds too hard and too much like an old game. Recorded-quality sounds take the place of the ones made in code.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-137 | Engines, crashes, weather and lamps use sound files | COMP-43 |
| REQ-138 | Sounds are mixed: what matters is heard, nothing is cut or clipped | COMP-43 |

## Acceptance
- REQ-137.a: Every sound the game asks for has at least one file, is free (CC0) or made for this game, and is credited; all of them together are under 4 MB and none is part of the first load.
- REQ-137.b: The engine moves through its layers without a gap: at every engine speed the layers together are equally loud, and none is played more than an octave off.
- REQ-137.c: Two crashes in a row never sound the same.
- REQ-138.a: Engine, road and weather, effects and radio have a level each, and a blast lowers the others for a moment.
- REQ-138.b: A sound far away is quieter and duller than a near one, and comes from its side.
- REQ-138.c: The owner has listened to it. [review]

## Edge cases
- EC-1: Files that do not load leave the old sounds in place.

## Issues
- none

## Paths
- js/samples.js (planned)
- js/audio.js
- js/settings.js
- js/main.js
- index.html
- assets/sfx/list.json (planned)
- CREDITS.md
- tests/acceptance/feat-047-sound.test.js (planned)

## Open questions
- none
