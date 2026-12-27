# FEAT-046 — Hurricane

## Intent
The owner wants a hurricane.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-135 | Hurricane is a weather of its own, on the expressway and in Downtown | COMP-42 |
| REQ-136 | Its gusts push the car, and the car can be held | COMP-42 |

## Acceptance
- REQ-135.a: Hurricane has more wind than every other weather, full rain and lightning, and can be chosen for the expressway and for Downtown.
- REQ-136.a: Gusts come and go, never the same twice within a minute, and change smoothly: no jump from one step to the next.
- REQ-136.b: With steering help every car can be held in its lane at 100 km/h through a minute of gusts, and without any hands on the wheel a tall car drifts further than a low one.
- REQ-136.c: Rain slants, trees bend, leaves and branches fly, and the sound rises with each gust. [review]

## Edge cases
- EC-1: In a tunnel there are no gusts.
- EC-2: In all other weather the wind does not push the car.

## Issues
- none

## Paths
- js/gale.js (planned)
- js/sky.js
- js/scenery.js
- js/car.js
- js/city/race.js
- js/glass.js
- js/main.js
- tests/acceptance/feat-046-hurricane.test.js (planned)

## Open questions
- none
