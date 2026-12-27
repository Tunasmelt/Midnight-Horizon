# FEAT-051 — Raw and Drift under control

## Intent
The owner says Raw and Drift always go out of control. Measured: half a second of handbrake in Downtown turned the car up to 455 degrees, and one second of steering on the expressway sent it over 30 metres of road. The tail may still step out, but only while the driver asks for it, and it comes back when the steering is let go.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-146 | A slide in Raw or Drift ends when the driver lets go | COMP-46 |

## Acceptance
- REQ-146.a: Half a second of handbrake in a corner turns no car more than 150 degrees, dry or wet, and the turning stops within a second of letting go.
- REQ-146.b: One second of full steering at 108 km/h moves no car more than 20 metres sideways, and it points straight again within two seconds.
- REQ-146.c: Drift holds a slide of 15 to 32 degrees for as long as throttle and steering are held, and Raw slides less than Drift.
- REQ-146.d: Cruise, Balanced and Sport drive exactly as before.

## Edge cases
- EC-1: The player's own mix with little steering help is caught as well.
- EC-2: On snow a slide ends too.

## Issues
- none

## Paths
- js/drive.js
- js/presets.js
- js/car.js
- js/city/town.js
- tests/acceptance/feat-051-slides.test.js

## Open questions
- none
