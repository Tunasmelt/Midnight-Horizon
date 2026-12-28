# FEAT-014 — Places with character

## Intent
The owner asked to plan better scenery in every place. The places differ in colour but share one road, one lamp and one barrier, and most have nothing to look forward to. Each place gets landmarks, its own roadside and things that move. The full plan is in `docs/notes/WORLD_PLAN.md`.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-047 | Each place has landmarks the driver meets along the way | COMP-02 |
| REQ-048 | Each place has its own road and roadside | COMP-02 |
| REQ-049 | Each place has life beyond the traffic | COMP-02 |
| REQ-050 | The road answers to the weather and the cars | COMP-02 |

## Acceptance
- REQ-047.a: Every place has at least three landmarks, spaced so that one comes into view at least every 40 seconds at cruising speed.
- REQ-047.b: The same seed puts every landmark in the same spot, and none stands on the road.
- REQ-048.a: Lamps, barriers, road surface and signs differ between places.
- REQ-049.a: Every place has at least one thing that moves on its own and never touches the road.
- REQ-050.a: Cars leave tracks in snow that fill again while it snows.
- REQ-050.b: Each place looks finished at every hour and in its usual weather. [review]
- REQ-050.c: The new scenery stays inside each graphics mode, with no more than 15 percent added drawing work in Quality. [review]

## Edge cases
- EC-1: A landmark beside a tunnel mouth moves on instead of cutting through it.

## Issues
- none

## Paths
- js/world.js
- js/landmarks.js (planned)
- js/scenery.js (planned)
- js/marks.js
- js/car.js
- tests/acceptance/feat-014-places.test.js (planned)

## Open questions
- none
