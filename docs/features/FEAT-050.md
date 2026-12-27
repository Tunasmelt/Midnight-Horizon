# FEAT-050 — Mirrors, windscreens and wipers

## Intent
The owner says side mirrors do not match the models, windscreens differ from car to car, and the wipers are too small. The game now takes the model's own mirrors off and hangs ones of its own, with the live picture inside the housing. Every windscreen gets the same edge, tint and glass, and wipers with an arm and a blade.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-143 | Side mirrors belong to the car and show the road behind | COMP-45 |
| REQ-144 | Wipers are as long as the glass allows | COMP-45 |
| REQ-145 | All windscreens are finished alike | COMP-45 |

## Acceptance
- REQ-143.a: Every player car has two side mirrors of a kind that suits it, the same on both sides.
- REQ-143.b: The mirror glass is between 12 and 26 cm wide or tall, sits outside the door and ahead of the driver, and can be seen from the driver's seat.
- REQ-143.c: No car shows a second mirror, an empty housing or glass beside its housing. [review]
- REQ-144.a: The longer blade reaches at least nine tenths of the way up the glass or half its width, and never over the edge.
- REQ-144.b: Together the wipers clear at least two thirds of the glass in front of the driver.
- REQ-145.a: The dark edge of the glass follows its outline at the same width on every car.

## Edge cases
- EC-1: Glass too low for a long blade still gets one that fits.

## Issues
- none

## Paths
- js/fittings.js
- js/car.js
- tests/acceptance/feat-050-fittings.test.js

## Open questions
- none
