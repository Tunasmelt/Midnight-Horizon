# FEAT-022 — A camera with a shutter

## Intent
The owner sent a reel about a snow rally that switches on twelve graphics techniques one after another, and asked whether the game had missed any. The game had noise, normal and roughness pictures, a real sky, soft shadows, mirrored wet roads and a colour grade. It lacked motion blur, ambient occlusion, light in the air, and most of what makes snow look like snow. Only the techniques are taken, not the reel's art.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-077 | What the car passes smears at speed, and the cars that keep pace stay sharp | COMP-25 |
| REQ-078 | Corners and gaps are softly darker | COMP-25 |
| REQ-079 | Headlights stand in the air, more so in fog, rain and snow | COMP-05 |
| REQ-080 | Snow glows, flies off the wheels, takes tracks and sticks to the car | COMP-25 |

## Acceptance
- REQ-077.a: The smear covers the same distance at 30, 60 and 144 frames a second, and is nothing when time stands still or the camera jumps.
- REQ-077.b: A car beside the player is followed by its own movement, the nearest ones first, never more than eight.
- REQ-078.a: The Performance graphics mode runs neither the smear nor the dark corners, heavier modes run more, and a technique that is switched off stays off in every mode.
- REQ-079.a: Beams are thin on a clear night and thicker in fog, with no hard edge on the road. [review]
- REQ-080.a: Snow builds up on a car that drives through it, never on one that stands in a tunnel, and rain takes it off again.
- REQ-080.b: Tracks, glow, flying snow and caked cars look right in pictures. [review]

## Edge cases
- EC-1: A damaged frame time or position gives no smear instead of a broken picture.

## Issues
- none

## Paths
- js/optics.js
- js/car/crush.js
- js/post.js
- js/core.js
- js/quality.js
- js/sky.js
- js/traffic.js
- js/car.js
- js/marks.js
- js/main.js
- js/ui/ui.js
- js/ui/debug.js
- index.html
- scripts/check-game.mjs
- tests/acceptance/feat-022-optics.test.js

## Open questions
- none
