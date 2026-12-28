# FEAT-064 — Cyclists, dogs, buses and better street things

## Intent
The owner asked for dogs, cyclists, buses that pick people up, and new models for stalls, bins and phone booths.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-191 | Cyclists share the streets | COMP-56 |
| REQ-192 | Some people walk a dog | COMP-56 |
| REQ-193 | Buses stop at shelters for passengers | COMP-56 |
| REQ-194 | Street things have round parts | COMP-56 |

## Acceptance
- REQ-191.a: Cyclists ride at the edge of the street, wait at red lights and never stand still for good.
- REQ-191.b: A car knocks them off, unless people are set to be safe; the bicycle stays lying there.
- REQ-191.c: They sit on the saddle and turn the pedals.
- REQ-192.a: Some walkers have a dog; it keeps close and sits when they stand.
- REQ-192.b: No car ever gets a dog, however fast.
- REQ-193.a: A bus stops beside a shelter, waits and drives on.
- REQ-193.b: Other cars do not stop there.
- REQ-193.c: Whoever gets off walks to the pavement and on.
- REQ-194.a: Fifteen kinds of street things have round parts and stand on the ground.
- REQ-194.b: They look like what they are from the pavement and from the car. [review]

## Edge cases
- EC-1: The owner of a dog falls: the dog runs a few steps and waits.
- EC-2: A street with nobody on it stays empty.

## Issues
- none

## Paths
- js/city/riders.js (planned)
- js/city/beasts.js (planned)
- js/city/things.js (planned)
- js/city/streets.js
- js/city/people.js
- js/city/crowd.js
- js/city/living.js
- tests/acceptance/feat-064-riders.test.js (planned)

## Open questions
- none
