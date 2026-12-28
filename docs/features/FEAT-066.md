# FEAT-066 — Replay, photos and the lag test

## Intent
The owner asked for a replay camera, a photo mode, and a way to find the lag on a phone.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-198 | The last seconds of a drive can be watched again | COMP-58 |
| REQ-199 | Time can be stopped to take a picture | COMP-58 |
| REQ-200 | One tap measures where the lag comes from | COMP-58 |

## Acceptance
- REQ-198.a: The last twenty seconds are kept, and any moment of them can be shown evenly.
- REQ-198.b: Cars turn the short way round, do not slide when they have jumped, and stay who they are.
- REQ-198.c: The film cameras change every few seconds and use every kind.
- REQ-199.a: Photo mode has lens, tilt, looks and a button that saves the picture.
- REQ-199.b: Dragging walks round the car, and the drive goes on where it stopped. [review]
- REQ-200.a: One tap runs four short drives and ends by itself.
- REQ-200.b: The result says what is slow and what helps, and one button does it.
- REQ-200.c: The result can be copied as text.
- REQ-200.d: During the test the car drives itself and stops for whoever is ahead.

## Edge cases
- EC-1: A reel with nothing in it shows nothing.
- EC-2: A hidden tab does not spoil the lag test.

## Issues
- none

## Paths
- js/reel.js (planned)
- js/film.js (planned)
- js/lag.js (planned)
- js/main.js
- js/ui.js
- index.html
- style.css
- tests/acceptance/feat-066-film.test.js (planned)

## Open questions
- none
