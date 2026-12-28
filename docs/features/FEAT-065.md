# FEAT-065 — The Heights

## Intent
The owner asked for curved streets, a hill district and a tunnel. The grid of Downtown is locked by many tests and by traffic, so the hills lie west of it and are reached through two tunnels.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-195 | A winding road climbs the hills west of the city | COMP-57 |
| REQ-196 | The hills can be driven like the city | COMP-57 |
| REQ-197 | Both maps show the hills | COMP-21 |

## Acceptance
- REQ-195.a: The road leaves the grid and comes back to it, through a tunnel each time, with bends that can be driven.
- REQ-195.b: It climbs at least 45 metres, never steeper than one in nine, and the wheels stand on it.
- REQ-195.c: Nothing stands on it.
- REQ-195.d: From the lookout one sees the city. [review]
- REQ-196.a: A car drives it from end to end at 50 km/h without touching anything or leaving the ground.
- REQ-196.b: Barriers hold a car where the land falls away.
- REQ-196.c: Traffic takes the road, and police and rivals find their way over it.
- REQ-197.a: Both maps reach that far, and a marker up there lands on the road.

## Edge cases
- EC-1: The grid itself is as it was, and opening the ring of houses twice changes nothing.

## Issues
- none

## Paths
- js/city/hills.js (planned)
- js/city/heights.js (planned)
- js/city/map.js
- js/city/roam.js
- js/city/rival.js
- js/city/streets.js
- js/city/plan.js
- js/city/atlas.js
- js/core.js
- tests/acceptance/feat-065-hills.test.js (planned)

## Open questions
- none
