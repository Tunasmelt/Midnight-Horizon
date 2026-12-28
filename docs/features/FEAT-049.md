# FEAT-049 — True cabins

## Intent
The owner says the dashboard and nothing inside the car looks like a real one. Every car carried the same grey box of dials and the same flat screen in front of a coarse model. Each car now has a cabin of its own, built to its measurements: a moulded dashboard, dials with depth and moving needles, vents, a radio and switches with real keys, a column, a gear lever, door cards and seats.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-141 | Every player car has a cabin of its own that fits it | COMP-44 |
| REQ-142 | Dials and switches are real parts that work | COMP-44 |

## Acceptance
- REQ-141.a: Every player car has a cabin, and no two cars share the same one.
- REQ-141.b: The dashboard stays under the windscreen, in front of the steering wheel and inside the doors.
- REQ-141.c: Speed and engine speed can be read through the steering wheel: above its hub and under its rim, seen from the driver's eye.
- REQ-141.d: A cabin looks like the inside of a real car of its age. [review]
- REQ-142.a: Dials lie inside the instrument panel and do not cover each other; each car shows speed, engine speed, fuel and temperature.
- REQ-142.b: A needle turns one way as its value rises, starts and ends at the ends of its scale, and never leaves it.
- REQ-142.c: Every control of the console can still be reached by clicking a part of the dashboard, and no two keys overlap.

## Edge cases
- EC-1: A car without a row of its own gets a plain cabin instead of an error.

## Issues
- none

## Paths
- js/cabins.js
- js/car/cockpit.js
- js/car/shapes.js
- js/car/showroom.js
- js/core.js
- js/car.js
- tests/acceptance/feat-049-cabins.test.js

## Open questions
- none
