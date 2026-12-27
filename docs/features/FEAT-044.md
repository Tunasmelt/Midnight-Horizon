# FEAT-044 — Tyre marks that stay

## Intent
The owner sees tyre marks come and go. Two causes: the store of marks held only about 110 m of road, and the strength of a mark followed every flicker of the tyre.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-132 | A tyre mark is unbroken and stays until it fades by itself | COMP-18 |

## Acceptance
- REQ-132.a: After a skid of 600 m on four tyres the first metre is still there.
- REQ-132.b: A tyre that slips on and off ten times a second leaves one unbroken mark, and a tyre that stops slipping leaves none after 6 m at 100 km/h.
- REQ-132.c: A straight skid needs less than half as many pieces as a curved one of the same length, and neither has a gap.

## Edge cases
- EC-1: Being put back on the road never draws a mark across it.

## Issues
- none

## Paths
- js/marks.js
- js/wheels.js
- js/car.js
- tests/acceptance/feat-044-marks.test.js (planned)

## Open questions
- none
