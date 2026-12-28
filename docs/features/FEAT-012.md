# FEAT-012 — Glass that shows the place

## Intent
The owner reported that the windscreen does not change with the place. The glass only reacted to rain and snow, and the default climate settings kept mist and frost from ever forming, so five of six places had the same clean glass. Each place now leaves its own marks, and the wipers, rain and defog clear them.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-041 | The windscreen shows which place the car is driving through | COMP-17 |
| REQ-042 | The driver can clear the windscreen | COMP-17 |

## Acceptance
- REQ-041.a: Each of the six places leaves a different set of marks on the glass, and no place leaves it spotless.
- REQ-041.b: Weather adds its own marks in any place: dust in a dust storm, frost in snow, mist in fog.
- REQ-041.c: Driving into another place changes the glass gradually, with no jump between two frames.
- REQ-041.d: The middle of the glass always lets most of the view through, whatever the place and weather.
- REQ-041.e: The glass looks real in every place, by day and by night. [review]
- REQ-042.a: Running the wipers clears the part they pass over and leaves the rest dirty.
- REQ-042.b: Rain washes dust, salt and pollen off the whole glass.
- REQ-042.c: Defog clears mist and frost within twenty seconds.

## Edge cases
- EC-1: An unknown place or weather leaves plain glass and causes no error.

## Issues
- ISS-1: The windscreen looked the same in every place.

## Paths
- js/glass.js (planned)
- js/car.js
- js/main.js
- js/ui/debug.js
- scripts/check-game.mjs
- tests/acceptance/feat-012-glass.test.js (planned)

## Open questions
- none
