# FEAT-032 — Lamps that look like lamps

## Intent
The owner saw glare, too much shine, and faults in headlights, tail lights and police lights.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-106 | Nothing glares | COMP-31 |
| REQ-107 | Lamps are seen from where they point | COMP-31 |
| REQ-108 | Police lights look like police lights | COMP-31 |

## Acceptance
- REQ-106.a: No headlight or tail light is drawn brighter than white, and a police light at most half as much again.
- REQ-106.b: Wet roads, paint, glass, shop signs and the sea show no burnt-out patches, by day or night. [review]
- REQ-107.a: Headlights show from the front and not from behind; tail lights the other way round.
- REQ-107.b: A bent corner, a wreck and a parked car have no lamp there, and braking shows by day.
- REQ-107.c: Headlights of cars near by lie on the road in front of them, and brakes redden it behind.
- REQ-108.a: Blue and red take turns, never both at once, and never flash more than three times a second.
- REQ-108.b: Two police cars do not flash in step.

## Edge cases
- EC-1: A car that is upside down.

## Issues
- none

## Paths
- js/lamps.js (planned)
- js/traffic.js
- js/car.js
- js/core.js
- js/post.js
- js/world.js
- js/main.js
- tests/acceptance/feat-032-lamps.test.js (planned)

## Open questions
- none
