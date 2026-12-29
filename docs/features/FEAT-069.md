# FEAT-069 — Scenery on the ground, tunnels without a jump

## Intent
The owner saw houses and landmarks floating or standing beside their place in every mode but Downtown, and a jump at every tunnel mouth.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-210 | Scenery along the expressway stands on the ground that is drawn | COMP-02 |
| REQ-211 | A tunnel closes and opens bit by bit | COMP-02 |

## Acceptance
- REQ-210.a: No house and no container hangs in the air.
- REQ-210.b: A landmark on land has level ground under it.
- REQ-210.c: Landmarks follow the bend and the climb of the road; what spans the road stays square to it.
- REQ-211.a: Daylight goes and comes back over many metres.
- REQ-211.b: The rock begins behind the lining, on both sides.

## Edge cases
- EC-1: A drive that stays in one place has no tunnel.
- EC-2: Level ground never lifts the verge beside the road.

## Issues
- none

## Paths
- js/footing.js (planned)
- js/world.js
- js/landmarks.js
- js/scenery.js
- js/sky.js
- js/core.js
- js/car.js
- js/audio.js
- js/main.js
- tests/acceptance/feat-069-grounded.test.js

## Open questions
- none
