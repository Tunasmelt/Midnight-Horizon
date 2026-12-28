# FEAT-027 — More cars, some of them earned

## Intent
The owner asked for more cars, and cars to unlock were on the list of what was missing. Nine new ones to drive, eleven more shapes in traffic, and friends see the car you really drive.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-093 | Nine more player cars with their own cabin, sound and way of driving | COMP-04 |
| REQ-094 | More shapes in traffic, and friends in their real car | COMP-05 |
| REQ-095 | Cars to earn by driving | COMP-28 |

## Acceptance
- REQ-093.a: Each player car has a model with four wheels, a steering wheel and a dashboard, a name of its own and a driving model that fits its wheels.
- REQ-093.b: Every maker of a model is named in the credits.
- REQ-094.a: Every player car has its own shape for friends to see.
- REQ-094.b: The new shapes load after the start on a computer and only when needed on a phone, so the first load does not grow.
- REQ-095.a: The eight cars from before and three new ones are open from the start.
- REQ-095.b: Six cars open by doing something: driving, winning, breaking things, wrecking cars or losing the police. The showroom says what is left to do.
- REQ-095.c: One switch opens them all.
- REQ-093.c: Every new car looks right outside and from the driver’s seat. [review]

## Edge cases
- EC-1: Saved counts that are damaged count as nothing.

## Issues
- none

## Paths
- js/deeds.js (planned)
- js/car.js
- js/drive.js
- js/traffic.js
- js/quality.js
- js/main.js
- js/ui/ui.js
- js/harm.js
- js/city/town.js
- js/city/race.js
- index.html
- style.css
- assets/cars.json
- assets/lod-more.json (planned)
- scripts/make-lods.mjs
- CREDITS.md
- tests/unit/baseline.test.js
- tests/acceptance/feat-027-garage.test.js (planned)

## Open questions
- none
