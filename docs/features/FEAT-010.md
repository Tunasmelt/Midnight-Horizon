# FEAT-010 — Showroom

## Intent
The owner asked for a 3D screen for changing cars. Cars stand in a lit showroom, slide past, and can be turned, zoomed and looked into.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-035 | The player walks along the cars and picks one | COMP-15 |
| REQ-036 | The player can look at a car from every side and from inside | COMP-15 |
| REQ-037 | The car can be changed during a drive | COMP-08 |

## Acceptance
- REQ-035.a: Going forward from the last car reaches the first, by the short way round, and going through all of them returns to the start.
- REQ-035.b: The chosen car always comes to rest in the middle, however quickly the player moves on.
- REQ-036.a: The camera can circle all the way round, but never goes under the floor, into the car, or out of the room.
- REQ-036.b: The showroom looks real and shows each car well. [review]
- REQ-037.a: Changing the car keeps its place on the road and its speed, up to what the new car can do. [review]

## Edge cases
- EC-1: A car that doesn't load leaves an empty stand, and the others can still be picked.

## Issues
- none

## Paths
- js/carousel.js (planned)
- js/showroom.js (planned)
- js/car.js
- js/main.js
- js/ui.js
- index.html
- style.css
- scripts/check-game.mjs
- scripts/shots.mjs
- tests/acceptance/feat-010-showroom.test.js (planned)

## Open questions
- none
