# FEAT-076 — Old cars with a tape

## Intent
Five old cars stand round Downtown, each with a tape in its radio. One finds them by ear: near one, its stem bleeds into the music. Found, the car is washed, mended and painted with money from jobs, and the change can be seen. A restored car gives its stem. Nothing runs out and nothing can be failed.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-227 | Five old cars to find by ear | COMP-61 |
| REQ-228 | An old car is restored in three steps | COMP-61 |

## Acceptance
- REQ-227.a: Five old cars stand beside streets, clear of everything solid and of the places of work, far enough apart to hear one at a time; each holds its own stem.
- REQ-227.b: The nearer the car, the louder the tape, and the radio steps back by as much. Far away nothing is heard.
- REQ-227.c: Standing still beside an old car finds it, and it leaves the street.
- REQ-227.d: Old cars and tapes are only there while cruising alone.
- REQ-227.e: Each old car has a clue in words, which can put a marker on the map. Near one the screen says so too.
- REQ-228.a: Wash, mend, paint: in this order, each for its full price. Too little money changes nothing.
- REQ-228.b: After the third step the stem is the player's. Before it is not.
- REQ-228.c: Each step can be seen on the car. [review]
- REQ-228.d: The five classic cars stay open to everyone, as before.

## Edge cases
- EC-1: A damaged save is cleaned.
- EC-2: Of two open tabs the one that is further stays.
- EC-3: An old car cannot be destroyed or pushed away.

## Issues
- none

## Paths
- js/tape.js
- js/city/oldcars.js
- js/ui/tapes.js
- js/ui/ui.js
- js/ui/focus.js
- js/audio.js
- js/main.js
- js/settings.js
- js/city/town.js
- index.html
- style.css
- tests/acceptance/feat-076-tapes.test.js

## Open questions
- none
