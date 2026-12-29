# FEAT-070 — Solid cars, and a getaway one can win

## Intent
The owner asked to fix rivals and other cars that stick or overlap, crashes with damage switched off, and jobs that could not be won.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-212 | Every car is solid for every other | COMP-05 |
| REQ-213 | With damage off a crash is still a crash | COMP-27 |
| REQ-214 | A getaway can be won | COMP-54 |

## Acceptance
- REQ-212.a: After one blow two cars part instead of sticking together.
- REQ-212.b: The heavy one hardly moves, the light one does.
- REQ-212.c: Rivals and police cannot stand inside each other.
- REQ-213.a: With damage off a crash still throws cars and sparks, and nothing breaks.
- REQ-214.a: A police car says whether it lost him or has him.
- REQ-214.b: With a crew on board standing still for a moment is not the end.
- REQ-214.c: The crew has time to get in.

## Edge cases
- EC-1: A mere push costs whoever pushes little.
- EC-2: Cars that do not touch leave each other alone.

## Issues
- none

## Paths
- js/shunt.js (planned)
- js/car.js
- js/traffic.js
- js/harm.js
- js/city/rival.js
- js/city/roam.js
- js/city/streets.js
- js/city/town.js
- js/city/police.js
- js/city/work.js
- js/city/wreck.js
- tests/acceptance/feat-070-solid.test.js

## Open questions
- none
