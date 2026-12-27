# FEAT-031 — The player's car can take it

## Intent
The owner found that the player's own car is destroyed far too easily, while a traffic car may go in one crash. Walls at 70 km/h count more than anything else; REQ-071.a says how many it takes.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-104 | The player's car survives ordinary crashes | COMP-24 |
| REQ-105 | A traffic car goes in one good hit | COMP-24 |

## Acceptance
- REQ-104.a: It takes at least eight hits on traffic cars at 70 km/h to wreck the player's car, and at least eight walls at 40 km/h.
- REQ-104.b: No single blow wrecks a whole car, however fast.
- REQ-104.c: After six seconds without a crash the car gathers itself: it drives straight and strong again, and the dents stay.
- REQ-105.a: One hit by the player at 70 km/h wrecks a traffic car, on the expressway and Downtown alike.

## Edge cases
- EC-1: A wreck does not gather itself.

## Issues
- none

## Paths
- js/city/wreck.js
- js/harm.js
- js/city/town.js
- js/car.js
- tests/acceptance/feat-031-tough.test.js (planned)

## Open questions
- none
