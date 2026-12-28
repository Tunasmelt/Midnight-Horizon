# FEAT-018 — Downtown

## Intent
The owner asked for a mode with a whole city, played like Midtown Madness: drive anywhere, race through gates, jump, scatter people who always get away. People are made from the owner's own character models in NOIR Horror Hotel. The city, its names and its courses are our own.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-059 | A city to drive anywhere in | COMP-20 |
| REQ-060 | Every car drives freely in it, and walls, jumps and water behave | COMP-20 |
| REQ-061 | Traffic lives in the streets | COMP-20 |
| REQ-062 | Pedestrians always get away | COMP-20 |
| REQ-063 | Events: Cruise, Blitz, Checkpoint and Circuit | COMP-20 |
| REQ-064 | It looks, plays and reads well on a computer and a phone | COMP-21 |

## Acceptance
- REQ-059.a: Every junction can be reached from every other one along open streets, and the same seed builds the same city.
- REQ-059.b: Nothing solid stands in the roadway of an open street.
- REQ-060.a: At 30 km/h every car can turn a corner inside a circle of 14 metres radius.
- REQ-060.b: Two minutes of random driving never leave a car inside a building, and never give a missing number.
- REQ-060.c: The broken bridge is cleared at 80 km/h and not at 25 km/h, and a car that falls into the river is reported so it can be set back.
- REQ-061.a: A traffic car never starts across a junction while its light is red.
- REQ-061.b: After two minutes more than half of the moving traffic is still moving, and no two traffic cars stand in each other.
- REQ-062.a: A car driven through the pedestrians at 80 km/h never touches one.
- REQ-062.b: Left alone, pedestrians stay off the roadway.
- REQ-063.a: In Blitz only the next gate counts, and the event ends when the clock runs out.
- REQ-063.b: In Checkpoint the gates count in any order, and the finish counts only after all of them.
- REQ-063.c: In Circuit three laps are needed, and the ranking follows who is really ahead.
- REQ-063.d: Every rival finishes every course.
- REQ-064.a: Streets, people, gates and the map are clear in pictures from a computer and a phone. [review]

## Edge cases
- EC-1: Asking for a course number that does not exist gives one that does, and there are five events with Cops and Robbers (FEAT-023).
- EC-2: A pedestrian against a wall still gets away.

## Issues
- ISS-001: The list of events is locked at four, so Cops and Robbers, which the owner asked for, cannot be chosen.

## Paths
- js/city/map.js
- js/city/bump.js
- js/city/streets.js
- js/city/people.js
- js/city/roam.js
- js/city/race.js
- js/city/rival.js
- js/city/scene.js
- js/city/crowd.js
- js/city/town.js
- js/core.js
- js/main.js
- js/ui/ui.js
- js/car.js
- js/traffic.js
- js/sky.js
- js/marks.js
- js/ui/debug.js
- tests/unit/city.test.js
- index.html
- style.css
- assets/cast/people.bin
- assets/cast/people.json
- CREDITS.md
- scripts/check-game.mjs
- tests/acceptance/feat-018-downtown.test.js

## Open questions
- none
