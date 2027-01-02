# FEAT-075 — A song in five stems

## Intent
The Last Tape is a small story inside the game: a producer vanishes before the album comes out, and the pieces of one song lie in old cars round the city. This feature is the song itself. It is made in code, so it costs nothing and its five stems can be heard alone or together.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-225 | One song in five stems: drums, bass, chords, melody, voice | COMP-60 |
| REQ-226 | Any choice of stems can sound, and the choice changes smoothly | COMP-60 |

## Acceptance
- REQ-225.a: Each of the five stems plays notes, and at least three minutes pass before the song comes round again.
- REQ-225.b: The same step always gives the same notes.
- REQ-225.c: Everything with a pitch stays in the key of the song.
- REQ-225.d: The song has at least four different sections, and all five stems sound together in the last one before the end.
- REQ-225.e: It is pleasant to hear, alone and together. [review]
- REQ-226.a: Only the chosen stems are heard.
- REQ-226.b: A stem comes and goes over at least half a second, without a jump.
- REQ-226.c: All stems run on one clock: one that joins later is in time with the others.

## Edge cases
- EC-1: No choice, or a stem that does not exist, is silence and no error.
- EC-2: After a long pause the song goes on from now and does not play all it missed.

## Issues
- none

## Paths
- js/song.js
- js/deck.js
- js/audio.js
- index.html
- tests/acceptance/feat-075-song.test.js

## Open questions
- none
