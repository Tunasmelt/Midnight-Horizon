# FEAT-071 — Parts and looks for each car

## Intent
The owner asked for more ways to change a car, seen and felt, and for a setting that opens them all.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-215 | Seven more parts, seen and felt | COMP-53 |
| REQ-216 | Looks for each car | COMP-53 |
| REQ-217 | Everything can be opened at once | COMP-37 |

## Acceptance
- REQ-215.a: Seven new parts can be seen, and each of them does something.
- REQ-215.b: The better ones open with the level.
- REQ-216.a: Finish, wheels, windows, stripes, underglow and flame can be chosen, each car by itself.
- REQ-216.b: A look above the level stays shut.
- REQ-216.c: Any colour can be the car's own.
- REQ-217.a: A setting opens all parts and looks, and words lead to it.
- REQ-217.b: Then a part costs nothing, and it stays when the setting is turned back.

## Edge cases
- EC-1: Damaged looks are cleaned, and good ones kept.

## Issues
- none

## Paths
- js/dress.js (planned)
- js/purse.js
- js/car/fitout.js
- js/car.js
- js/city/bits.js
- js/city/race.js
- js/settings.js
- js/main.js
- js/net/party.js
- js/ui/garage.js
- index.html
- style.css
- scripts/check-screens.mjs
- scripts/check-game.mjs
- tests/acceptance/feat-071-parts-looks.test.js

## Open questions
- none
