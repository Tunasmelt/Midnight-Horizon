# FEAT-045 — Classic cars

## Intent
The owner asked for classic cars in the manner of well-known makers. The shapes are free models; names are invented, and badges and plates are left out (non-goal: real brands).

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-133 | Five classic cars can be driven | COMP-41 |
| REQ-134 | They meet the other cars on the road and in rooms | COMP-41 |

## Acceptance
- REQ-133.a: Five classic cars are open from the start, each with a model, a driving model, four wheels, a steering wheel, a dashboard and a name of its own that is no real maker.
- REQ-133.b: Each drives in its own way: no two have the same power, top speed and grip.
- REQ-133.c: Every maker of a model is credited in the file and in the game.
- REQ-134.a: Each has a lighter shape for traffic and for friends to see, which is not part of the first load.
- REQ-134.b: Outside, in the showroom and from the driver's seat each looks right. [review]

## Edge cases
- EC-1: A saved classic car is still the player's car after a restart.

## Issues
- ISS-003: the test of REQ-134.a asks that `assets/lod.json` does not name the classic shapes, but FEAT-008 (REQ-028.a, locked) needs every traffic car named there. The shapes themselves are not in the first load.

## Paths
- js/classics.js
- js/car.js
- js/drive.js
- js/traffic.js
- js/quality.js
- js/main.js
- js/ui.js
- js/debug.js
- js/net/party.js
- js/city/town.js
- assets/cars.json
- assets/lod-more.json
- CREDITS.md
- index.html
- tests/acceptance/feat-045-classics.test.js

## Open questions
- none
