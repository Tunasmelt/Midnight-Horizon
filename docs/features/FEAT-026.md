# FEAT-026 — Heavier crashes, everywhere

## Intent
The owner asked for car destruction and mechanics that take after GTA 6, and for damage outside Downtown. A damaged car should drive like one, lose parts, burn and go up, and the city should give way. Feel only: no assets, names or layouts of that game are used.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-088 | A damaged car drives like one | COMP-24 |
| REQ-089 | Parts come off, and a wreck goes up | COMP-24 |
| REQ-090 | A hit turns a car | COMP-20 |
| REQ-091 | Damage on the expressway | COMP-27 |
| REQ-092 | Trees and railway pillars give way | COMP-20 |

## Acceptance
- REQ-088.a: Damage at a front corner pulls the car to that side and takes power, and never so much that it cannot drive on.
- REQ-089.a: The bumpers come off before the bonnet springs open, and what is gone stays gone.
- REQ-089.b: A wreck goes up between three and seven seconds later, after the same time for every player in a room.
- REQ-089.c: Cars near it are pushed away, less the further they stand, and beyond ten metres not at all.
- REQ-089.d: People run from a wreck before it goes up.
- REQ-090.a: A hit behind the middle turns the car one way, a hit in front of it the other.
- REQ-091.a: Three hard crashes end in a wreck, a moment later the player has a fresh car, and points and time are untouched.
- REQ-091.b: The damage switch holds on the expressway too: looks only never ends in a wreck, off leaves no mark.
- REQ-091.c: Other cars on the expressway break, stop and go up as well.
- REQ-092.a: A tree or a pillar falls at speed and stops a car that touches it slowly.
- REQ-092.b: Crashes look heavy and physical in both places. [review]

## Edge cases
- EC-1: A blast on the very spot of a car, and a wreck that is hit again.

## Issues
- none

## Paths
- js/harm.js (planned)
- js/city/wreck.js
- js/city/bits.js
- js/city/map.js
- js/city/roam.js
- js/city/scene.js
- js/city/people.js
- js/city/town.js
- js/car/crush.js
- js/car.js
- js/traffic.js
- js/world.js
- js/post.js
- js/audio.js
- js/main.js
- index.html
- tests/acceptance/feat-026-crash.test.js (planned)

## Open questions
- none
