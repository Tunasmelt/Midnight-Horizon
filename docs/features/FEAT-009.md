# FEAT-009 — Modern controls, driving presets and small comforts

## Intent
The owner asked for modern controls, driving presets and quality of life changes.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-030 | The player can pick a ready-made layout of keys | COMP-12 |
| REQ-031 | The player can pick a driving preset | COMP-11 |
| REQ-032 | A driver in trouble can be put back on the road | COMP-11 |
| REQ-033 | The game remembers the last drive | COMP-12 |
| REQ-034 | Steering by touch is gradual | COMP-12 |

## Acceptance
- REQ-030.a: There are at least three layouts, and in each one every action has its own key and driving needs no two keys that are the same.
- REQ-030.b: The game can tell which layout is in use, and says none when the player has changed a key.
- REQ-031.a: There are at least five driving presets, and no two drive the same.
- REQ-031.b: In a full lane change, Sport crosses sooner than Cruise, and Drift slides at least twice as far sideways as Cruise.
- REQ-031.c: A preset never removes the player's own changes to a car, and going back to Balanced gives the car's own values again.
- REQ-031.d: Every player car stays under control in every preset: a full second of steering at 100 km/h ends pointing ahead within three seconds.
- REQ-032.a: Putting the car back gives the middle of the nearest lane, pointing ahead, clear of every other car.
- REQ-033.a: A saved drive brings back the mode, place on the route and car, and a damaged one is ignored.
- REQ-034.a: Dragging a finger sideways steers in proportion, up to full steering, and letting go steers straight.
- REQ-034.b: The new controls feel natural with keys, gamepad and touch. [review]

## Edge cases
- EC-1: An unknown saved preset becomes the player's own values.
- EC-2: Putting the car back works when every lane beside it is full.

## Issues
- none

## Paths
- js/controls.js
- js/drive.js
- js/presets.js (planned)
- js/car.js
- js/main.js
- js/ui.js
- js/debug.js
- index.html
- style.css
- scripts/check-game.mjs
- tests/acceptance/feat-009-controls.test.js (planned)
- tests/unit/controls.test.js

## Open questions
- none
