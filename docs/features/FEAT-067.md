# FEAT-067 — What a walk through the live game turned up

## Intent
The owner asked for walkthroughs of the live game. Every mode, place, event, car and a room were played there; this mends what was seen.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-201 | Both tunnels are open from end to end | COMP-57 |
| REQ-202 | Nothing on the screen hides what one needs | COMP-21 |
| REQ-203 | The places to drive into look like places | COMP-54 |
| REQ-204 | The view out of every car is clear | COMP-18 |

## Acceptance
- REQ-201.a: No rock stands across a tunnel, at any height a car or its driver can see.
- REQ-202.a: The map explains every letter on it.
- REQ-202.b: The car console leaves the road above it in sight.
- REQ-202.c: Messages, the held speed, the arrow and the menu on small phones do not cover one another, and the pause page names the NOS key. [review]
- REQ-203.a: Shop windows show shelves, the paint shop is lit, and the long walls carry stripes and the name. [review]
- REQ-204.a: No strut, slit or mirror stalk stands in the view of the Hoshi, the Raijin and the Astral. [review]

## Edge cases
- EC-1: Beside the tunnels the bank of the hills still reaches the ground.

## Issues
- none

## Paths
- js/city/heights.js
- js/city/lots.js
- js/car/cockpit.js
- js/ui/ui.js
- index.html
- style.css
- tests/acceptance/feat-067-walkthrough.test.js

## Open questions
- none
