# FEAT-021 — Downtown, taken apart

## Intent
The owner wants Downtown to be like Midtown Madness as a whole: cars that can be trashed totally, far more to destroy, more pedestrians, a full map that opens, and a night to drive in. Police belong to that too. Nothing here takes points or ends an event.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-071 | Every car in Downtown takes damage and can be wrecked | COMP-24 |
| REQ-072 | The streets are full of props that give way | COMP-20 |
| REQ-073 | Many more pedestrians, who still always get away | COMP-20 |
| REQ-074 | A full map opens with a key, a touch button or the gamepad, and takes a marker | COMP-24 |
| REQ-075 | The player chooses the time and the weather in Downtown, night included | COMP-21 |
| REQ-076 | Police chase, and can be lost | COMP-24 |

## Acceptance
- REQ-071.a: A bump at walking pace leaves no damage, one crash at 30 km/h never makes a wreck, three at 70 km/h into a wall wreck any other car, and the player's car takes six.
- REQ-071.b: The corner nearest the blow takes the most damage.
- REQ-071.c: A wrecked traffic car stays where it stopped, and the traffic behind it finds a way past within a minute.
- REQ-071.d: With damage set to dents only, no number of crashes makes a wreck.
- REQ-072.a: The city has at least 6,000 props of at least 20 kinds, and none stands in a driving lane.
- REQ-072.b: A lamp snaps when a car hits it at 50 km/h and the car drives on; at walking pace the lamp holds.
- REQ-073.a: A hundred pedestrians fit within 110 m of the player, many of them in company, and a car driven through them at 80 km/h touches nobody.
- REQ-074.a: On every screen size a tap on the full map gives the spot that is drawn there, and a marker never lands in the water.
- REQ-074.b: The full map has its own key in every layout, and keys saved before it existed keep working.
- REQ-075.a: Day, sunset and night, and rain, fog and snow, can each be chosen, and anything else that was saved falls back to the usual.
- REQ-075.b: Downtown at night, a wreck, the full map and the crowd look right in pictures from a computer and a phone. [review]
- REQ-076.a: Police ignore a careful driver, and give chase when something breaks near them.
- REQ-076.b: They reach a car that stands still, and give up on one that is far away for long enough.

## Edge cases
- EC-1: A blow to a wreck, or a blow that is not a number, changes nothing.
- EC-2: A car thrown into the air always comes to rest on its wheels, its side or its roof.

## Issues
- ISS-002: Three walls at 70 km/h end the player's own car, which the owner finds too soon (2026-12-27).

## Paths
- js/city/wreck.js
- js/city/police.js
- js/city/atlas.js
- js/city/bits.js
- js/car/crush.js
- js/city/map.js
- js/city/roam.js
- js/city/people.js
- js/city/streets.js
- js/city/rival.js
- js/city/race.js
- js/city/scene.js
- js/city/crowd.js
- js/city/town.js
- js/controls.js
- js/touch.js
- js/car.js
- js/traffic.js
- js/audio.js
- js/main.js
- js/ui/ui.js
- js/ui/debug.js
- index.html
- style.css
- scripts/check-game.mjs
- tests/unit/wreck.test.js
- tests/acceptance/feat-021-wreck.test.js

## Open questions
- none
