# FEAT-007 — Smooth motion and weight

## Intent
The owner likes the driving but finds turns jittery, and wants it to feel like GTA 6: cars with visible weight that dip, lean and settle, yet stay easy to drive. Measured cause of the jitter: at a steady 100 km/h the picture moved at between 51 and 150 km/h from frame to frame on a 60 Hz screen.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-023 | Movement on screen is even at any refresh rate | COMP-13 |
| REQ-024 | Turns build and fade smoothly | COMP-11 |
| REQ-025 | Cars show and feel their weight | COMP-11 |

## Acceptance
- REQ-023.a: At a steady 100 km/h, the speed seen on screen stays within 3 percent of the true speed at 60, 75, 120, 144 and 165 Hz, with uneven frame times.
- REQ-023.b: Everything that moves on the road is drawn between its last two steps, never ahead of the newest one.
- REQ-024.a: In a full lane change at 100 km/h, the sideways push of the sedan never changes faster than 160 m/s per second per second.
- REQ-024.b: From full steering to letting go, the front wheels change direction no more than twice.
- REQ-025.a: Hard braking dips the nose, and it settles level within 1.5 seconds of stopping, after no more than one visible bounce.
- REQ-025.b: In the same turn the cab leans at least half as much again as the touring car, and every player car leans away from the turn.
- REQ-025.c: Without help, a car turns tighter when braking lightly into a turn than when accelerating hard through it.
- REQ-025.d: Turns, camera and car body look smooth and heavy from the cockpit, hood and chase views. [review]

## Edge cases
- EC-1: When the player car is moved to a new spot, it appears there at once and is never drawn in between.
- EC-2: A frame of 100 ms moves the car by the right distance.

## Issues
- none

## Paths
- js/motion.js
- js/drive.js
- js/car.js
- js/main.js
- js/traffic.js
- js/ui/debug.js
- scripts/check-game.mjs
- tests/acceptance/feat-007-motion.test.js
- tests/unit/drive.test.js
- tests/unit/motion.test.js

## Open questions
- Does it feel right at the wheel? Only the owner can judge. Suspension and steering can be changed in each setup.
