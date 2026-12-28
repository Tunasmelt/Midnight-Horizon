# FEAT-033 — The great bridge

## Intent
The owner asked for a drive across a massive suspension bridge high over the sea. It has a name and shape of its own, and stands on Saltline Coast.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-109 | A suspension bridge carries the road across a strait | COMP-32 |
| REQ-110 | Everything around it makes room | COMP-32 |

## Acceptance
- REQ-109.a: Every crossing of Saltline Coast has one bridge, halfway and clear of the tunnels, and it can be chosen as a place of its own.
- REQ-109.b: Under the bridge lies open water far below, and the road keeps its height.
- REQ-109.c: The cables hang from the towers and never come lower than two metres over the road.
- REQ-110.a: No tree, house or gantry stands over the water; only what belongs at sea.
- REQ-110.b: It looks grand by day, at sunset, at night, in fog and from the driver's seat. [review]

## Edge cases
- EC-1: A journey without Saltline Coast has no bridge.

## Issues
- none

## Paths
- js/strait.js (planned)
- js/world.js
- js/scenery.js
- js/landmarks.js
- js/main.js
- js/ui/ui.js
- tests/acceptance/feat-033-bridge.test.js (planned)

## Open questions
- none
