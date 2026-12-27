# FEAT-043 — NOS

## Intent
The owner wants the car to be able to blast off.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-130 | Holding the NOS key gives a strong push for a few seconds | COMP-40 |
| REQ-131 | NOS works on keys, gamepad and touch, and shows how much is left | COMP-40 |

## Acceptance
- REQ-130.a: From 100 km/h with full NOS every car gains at least a third more speed in 3 s than without it, and can pass its own top speed by at least a fifth.
- REQ-130.b: A full tank lasts 4 to 6 s, fills again in 10 to 20 s of driving, and gives nothing when empty until a tenth is back.
- REQ-130.c: A car on NOS can be steered: a lane change ends in the lane, without a spin.
- REQ-131.a: NOS has a key in every layout, and a touch button that covers no other one on any screen.
- REQ-131.b: Flames, camera, sound and the gauge follow NOS. [review]

## Edge cases
- EC-1: NOS does nothing while braking, in reverse, standing still without the throttle, or in a wreck.
- EC-2: Letting go and pressing again quickly gives no more than holding.

## Issues
- none

## Paths
- js/nitro.js (planned)
- js/drive.js
- js/controls.js
- js/touch.js
- js/car.js
- js/city/roam.js
- js/main.js
- js/ui.js
- js/audio.js
- index.html
- style.css
- tests/acceptance/feat-043-nos.test.js (planned)

## Open questions
- none
