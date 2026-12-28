# FEAT-063 — Helicopter and spikes

## Intent
The owner asked for police spikes and a helicopter at heat 5.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-189 | At heat five a helicopter with a searchlight joins the chase | COMP-55 |
| REQ-190 | At heat four police cars that block the road throw spikes | COMP-55 |

## Acceptance
- REQ-189.a: It comes at heat five, finds the car, keeps its light on it and flies home when the heat is low.
- REQ-189.b: It does not see into an alley, below a roof or into a tunnel; what it sees, the police cars know.
- REQ-189.c: It flies over every roof on its way.
- REQ-190.a: A police car that blocks the road throws one strip, across the way.
- REQ-190.b: Driving over a strip takes the tyres at any speed; going round it or jumping over it does not.
- REQ-190.c: Each flat tyre costs some pull, speed and grip, and an uneven number pulls to one side.

## Edge cases
- EC-1: The chase ends while the helicopter is on its way: it turns round.
- EC-2: Strips do not lie there for ever.

## Issues
- none

## Paths
- js/city/air.js (planned)
- js/city/heli.js (planned)
- js/city/town.js
- js/audio.js
- tests/acceptance/feat-063-air.test.js (planned)

## Open questions
- none
