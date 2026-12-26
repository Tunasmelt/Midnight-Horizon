# FEAT-008 — Graphics modes and faster drawing

## Intent
The owner asked for optimisation and different graphics modes, so the game runs smoothly on weak machines and looks its best on strong ones.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-026 | The player can choose a graphics mode, or let the game choose | COMP-14 |
| REQ-027 | The player can choose a frame rate, and frames arrive evenly | COMP-14 |
| REQ-028 | Distant traffic cars cost little to draw | COMP-05 |
| REQ-029 | The same picture costs less to draw than before | COMP-09 |

## Acceptance
- REQ-026.a: There are four graphics modes from Performance to Ultra, and each asks for at least as much as the one before in every value and more in at least three.
- REQ-026.b: On automatic, a machine too slow for its present level gets less to draw within three seconds, and ends at a level that meets the frame rate if there is one.
- REQ-026.c: On automatic, a fast machine that was slowed for a moment climbs back to its best level, and a machine on the edge does not keep switching.
- REQ-026.d: A graphics mode chosen by the player is never changed by the game.
- REQ-027.a: With the frame rate held to 60 on a 144 Hz screen, or 30 on a 60 Hz screen, the average is within 2 percent and no two waits differ by more than one screen refresh.
- REQ-028.a: Every traffic car has a middle version with at most 40 percent of its triangles and a far version with at most 15 percent.
- REQ-029.a: In Quality mode, the chase view of Neon Quarter needs at most 1,000,000 triangles, down from 1,698,000, and looks the same. [review]

## Edge cases
- EC-1: A hidden tab, seen as one very long frame, changes nothing.
- EC-2: An unknown saved graphics mode becomes automatic, and the old names low, medium and high still work.

## Issues
- none

## Paths
- js/quality.js
- js/main.js
- js/post.js
- js/sky.js
- js/world.js
- js/traffic.js
- js/car.js
- js/ui.js
- js/debug.js
- index.html
- style.css
- assets/lod.json
- assets/lod.bin
- scripts/make-lods.mjs
- scripts/check-game.mjs
- scripts/browser.mjs
- scripts/shots.mjs
- scripts/smoothness.mjs
- package.json
- package-lock.json
- tests/acceptance/feat-008-graphics.test.js
- tests/unit/quality.test.js (planned)

## Open questions
- What frame rate does the RTX 4050 reach in each mode? Nobody has measured it yet.
