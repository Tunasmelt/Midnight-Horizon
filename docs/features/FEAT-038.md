# FEAT-038 — Shore, snow and leaves

## Intent
What was still open in docs/notes/WORLD_PLAN.md: a sea with waves and a shore, a snowy road without the same long stripes, and more and rounder trees.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-118 | Saltline Coast has a beach where waves come in | COMP-02 |
| REQ-119 | Snow on the road looks driven on, not striped | COMP-02 |
| REQ-120 | Amberwood is a wood | COMP-02 |

## Acceptance
- REQ-118.a: The beach falls gently to the water, whose edge lies 24 to 44 m from the road's edge, and the sea floor drops away after that.
- REQ-118.b: Waves run up the beach and back, differently along the shore, without a jump, and never nearer than 14 m to the road's edge.
- REQ-118.c: From the car the waves can be seen to break, and wet sand shines behind them. [review]
- REQ-119.a: Lanes are worn unevenly: over two kilometres each lane is at times nearly bare and at times nearly untouched, neighbours differ, and the change is gradual.
- REQ-119.b: Pictures of Whitepass show no row of equal stripes. [review]
- REQ-120.a: At least 230 trees and bushes stand along every 160 m of Amberwood, and none within 4 m of the road's edge.
- REQ-120.b: Trees have a light side and a dark side, and look round in low sun. [review]

## Edge cases
- EC-1: Near the great bridge the beach gives way to the cliff and the strait.

## Issues
- none

## Paths
- js/ground.js (planned)
- js/world.js
- js/landmarks.js
- js/scenery.js
- index.html
- tests/acceptance/feat-038-shore.test.js (planned)

## Open questions
- none
