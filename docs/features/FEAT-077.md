# FEAT-077 — The last drive

## Intent
With all five cars restored one drive is left: through all six places, one more stem in each, until the whole song plays in the last. The story is told in short texts. Who does not care for it loses nothing.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-229 | The last drive plays the whole song | COMP-62 |
| REQ-230 | The story in short texts | COMP-62 |

## Acceptance
- REQ-229.a: The last drive opens when all five old cars are restored, not before.
- REQ-229.b: It passes all six places once. The first five bring one stem each, and the sixth has all five.
- REQ-229.c: No clock and no way to lose. Kept and resumed, it goes on in the same place as the last drive.
- REQ-229.d: At the end of the sixth place the song becomes a station on the dial, and stays there.
- REQ-230.a: There is an opening, one text for each tape, and an ending. Each can be read from the moment it is earned, and never before.
- REQ-230.b: The menu and the pause page lead to the page with the tapes.
- REQ-230.c: The texts read well. [review]

## Edge cases
- EC-1: Who ignores the story has the same stations and the same Journey as before.
- EC-2: Driving on after the end does not end it twice.

## Issues
- none

## Paths
- js/tale.js
- js/tape.js
- js/controls.js
- js/main.js
- js/audio.js
- js/jukebox.js
- js/ui/tapes.js
- js/ui/ui.js
- index.html
- style.css
- tests/acceptance/feat-077-last-drive.test.js

## Open questions
- none
