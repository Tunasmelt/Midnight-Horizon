# FEAT-056 — Everything can be seen and reached

## Intent
The audit found a black box with white glare in events, showroom buttons under the car list and places below the edge on laptop windows, a handbrake no thumb can reach, texts that are hard to read, shop names made of white blocks, and a cabin too dark to see at the start of Journey.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-163 | No light is worked out from impossible numbers | COMP-21 |
| REQ-164 | Every button of the menu and the showroom can be seen on a laptop | COMP-08 |
| REQ-165 | The handbrake is under a thumb | COMP-19 |
| REQ-166 | Texts over the road are easy to read and out of the way | COMP-12 |
| REQ-167 | Shops have real names | COMP-21 |
| REQ-168 | The cabin can be seen at night | COMP-04 |

## Acceptance
- REQ-163.a: The light of a gate is a number between 0 and 2 at every height, also just above its top edge.
- REQ-163.b: No point of the picture is broken in any event, in any view. [review]
- REQ-164.a: At 1366 by 620, 1280 by 585, 1536 by 730 and 1100 by 620 no button of the menu or the showroom is covered or cut off. [review]
- REQ-165.a: On every screen size and with every choice of pedals there is a big handbrake button in the lower part of the screen, clear of every other button.
- REQ-166.a: A distance under 1000 metres is always in metres, or in yards with miles, and never switches between two events.
- REQ-166.b: The hint at the start stands clear of the road ahead in the driver’s view, and the lap can be read on a phone over any scene. [review]
- REQ-167.a: There are at least 24 invented shop names, no two the same, none longer than 12 letters.
- REQ-167.b: The names can be read from the car. [review]
- REQ-168.a: At night the dashboard and the doors can be made out without the cabin lamp, and the road stays the brightest. [review]

## Edge cases
- EC-1: The smallest phone, lying down: the handbrake is at least 44 points wide and still clear of the rest.
- EC-2: The window is resized in the showroom: the buttons stay in view.

## Issues
- none

## Paths
- js/city/gate.js (planned)
- js/names.js (planned)
- js/city/scene.js
- js/world.js
- js/post.js
- js/touch.js
- js/hud.js
- js/ui.js
- js/car.js
- js/city/town.js
- style.css
- index.html
- scripts/check-screens.mjs
- scripts/check-game.mjs
- tests/acceptance/feat-056-seen-and-reached.test.js (planned)

## Open questions
- none
