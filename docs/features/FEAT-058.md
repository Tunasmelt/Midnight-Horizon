# FEAT-058 — Cars that go back, blow up and shine once

## Intent
The owner: no reverse in the cars, windscreens that do not update, two lights for each tail lamp, and opponents that should blow up at once at high speed and with the second hit when slow.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-171 | Every car has a reverse gear that is easy to find | COMP-10 |
| REQ-172 | The windscreen shows what happens to it, from inside and outside | COMP-04 |
| REQ-173 | Each lamp of another car shines in one place | COMP-05 |
| REQ-174 | What the player drives into blows up by one rule | COMP-24 |

## Acceptance
- REQ-171.a: Holding the brake at a standstill puts the car in reverse within a second, and it reaches at least 30 km/h backwards.
- REQ-171.b: Without the game asking for it, holding the brake keeps the car still, and the throttle brings it out of reverse.
- REQ-172.a: Every weather in the game has its marks on the glass, and after a change of weather the glass follows within ten seconds.
- REQ-172.b: Cracks, drops, snow and blood are seen on the glass from outside too. [review]
- REQ-173.a: The glow of a lamp stands where the lamp of that model is, for all traffic models with marked lamps.
- REQ-173.b: The glow stays on the lamp when it is seen from close by and from the side. [review]
- REQ-174.a: At 70 km/h or more one hit is the end; below that the first hit never is and the second always.
- REQ-174.b: A car that is hit twice within the same bump counts one hit, and a touch below 20 km/h counts none.

## Edge cases
- EC-1: The brake is held on a slope: the car waits, then goes back.
- EC-2: A lamp is not marked on a model: the glow falls back to the usual place.

## Issues
- none

## Paths
- js/drive.js
- js/main.js
- js/glass.js
- js/car.js
- js/lamps.js
- js/traffic.js
- js/city/wreck.js
- js/city/town.js
- js/harm.js
- js/ui/ui.js
- js/ui/debug.js
- tests/unit/motion.test.js
- tests/acceptance/feat-058-reverse-and-bash.test.js (planned)

## Open questions
- none
