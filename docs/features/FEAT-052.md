# FEAT-052 — A steering wheel that touches nothing

## Intent
The owner saw steering wheels cut through the dials' hood. Measured in all 22 cars: the hood stands up to 2.5 cm in front of the rim in the Lowland Boxer, 2.1 cm in the Palomino, and reaches into the rim in fourteen more.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-147 | The steering wheel turns freely in every player car | COMP-44 |

## Acceptance
- REQ-147.a: Whatever stands inside the circle of the wheel ends at least 1 cm behind the rim after the wheel has been set, and a wheel that was free stays where it is.
- REQ-147.b: The wheel comes towards the driver by 9 cm at most, and stays at least 25 cm from the eye.
- REQ-147.c: In the running game a full turn of the wheel meets nothing in any of the 22 cars. [review]

## Edge cases
- EC-1: Points that are not numbers, or no points at all, move nothing.

## Issues
- none

## Paths
- js/cabins.js
- js/cockpit.js
- scripts/check-game.mjs
- tests/acceptance/feat-052-wheel-room.test.js (planned)

## Open questions
- none
