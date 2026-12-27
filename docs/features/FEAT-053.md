# FEAT-053 — Downtown without stutter

## Intent
The owner finds Downtown very laggy even at 30 frames a second, in any weather and at any hour. Measured: the cloudy sky is worked out for the whole screen and then covered by houses, people behind the camera are drawn in full detail, the light on paint is worked out again every second while the weather changes, and everything nearby is laid out anew in one go every 45 metres.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-148 | Only what can be seen is drawn in detail | COMP-47 |
| REQ-149 | Costly work is spread out or left out | COMP-47 |

## Acceptance
- REQ-148.a: Nobody who stands in the picture is left out, whichever way the camera looks, and of a crowd all around at least half is left out.
- REQ-148.b: A busy street on Balanced draws at most two thirds of the points it drew before, and looks the same. [review]
- REQ-149.a: The light on paint is worked out again only when the light has changed enough to see, at most every 3 seconds, and at once after a jump to another hour.
- REQ-149.b: Refilling the streets takes one small portion for each picture, and the nearest squares are never empty.

## Edge cases
- EC-1: The camera looks straight down, or its angle is not a number: everybody is drawn.
- EC-2: The car is put down on the other side of the city: everything is there in the first picture.

## Issues
- none

## Paths
- js/city/view.js
- js/city/crowd.js
- js/city/scene.js
- js/city/town.js
- js/sky.js
- js/quality.js
- js/city/poses.js
- js/cockpit.js
- js/world.js
- js/main.js
- js/traffic.js
- tests/acceptance/feat-053-no-stutter.test.js

## Open questions
- none
