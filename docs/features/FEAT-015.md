# FEAT-015 — Wheels that work

## Intent
The owner asked for better wheels. Close pictures show tyres sunk into the road, front wheels turned by 50 degrees that cut through the bumpers, no shadow where a tyre meets the road, and wheels that only ever turn with the road speed. Wheels should stand on the road, steer like real ones, lock, spin and blur, and leave marks.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-051 | Wheels turn the way the road and the pedals make them | COMP-11 |
| REQ-052 | Steered wheels look right | COMP-18 |
| REQ-053 | Wheels look real standing, rolling and sliding | COMP-18 |

## Acceptance
- REQ-051.a: The handbrake stops the rear wheels while the front ones keep rolling with the road.
- REQ-051.b: Full throttle from a standstill spins the driven wheels of the muscle car faster than the car moves, and never the undriven ones.
- REQ-051.c: Full braking on snow makes the wheels turn slower than the car, and never backwards.
- REQ-051.d: At a steady speed every wheel turns within 2 percent of the road speed.
- REQ-052.a: In a turn the inner front wheel is turned further than the outer one, and neither more than 36 degrees.
- REQ-052.b: Left and right turns mirror each other, and the drawn angle grows without a jump.
- REQ-053.a: Wheel blur is absent at walking pace, full at motorway speed and only grows in between.
- REQ-053.b: Ordinary driving leaves no tyre marks on a dry road, a locked or spinning wheel does, and snow always shows tracks.
- REQ-053.c: Every wheel is round, stands on the road with a shadow under it, and clears the bodywork at full steering. [review]

## Edge cases
- EC-1: Ten seconds of random pedals, handbrake and steering never give a wheel an infinite or missing speed.

## Issues
- none

## Paths
- js/wheels.js (planned)
- js/marks.js (planned)
- js/drive.js
- js/car.js
- js/traffic.js
- js/main.js
- js/car/showroom.js
- js/ui/debug.js
- js/core.js
- scripts/check-game.mjs
- tests/acceptance/feat-015-wheels.test.js (planned)

## Open questions
- none
