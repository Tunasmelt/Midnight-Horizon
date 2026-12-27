# FEAT-057 — Different people, each with room

## Intent
The audit found people standing inside each other, people walking through bins and signs, and only five different people in new colours.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-169 | People keep apart from each other and from things | COMP-20 |
| REQ-170 | People look different | COMP-48 |

## Acceptance
- REQ-169.a: In a crowded street at most one check in a thousand finds two people inside each other.
- REQ-169.b: At most one check in a thousand finds somebody walking through something that stands on the pavement.
- REQ-170.a: Among 100 people at least 40 differ in body, build or what they wear, and somebody keeps their look for as long as they are there.
- REQ-170.b: Hats, bags and builds sit right while people walk, run and sit. [review]

## Edge cases
- EC-1: A thing was knocked over: people walk where it stood.
- EC-2: Somebody is pushed towards the road: they stay on the pavement.

## Issues
- none

## Paths
- js/city/wear.js (planned)
- js/city/people.js
- js/city/crowd.js
- js/city/life.js
- js/city/map.js
- tests/acceptance/feat-057-different-people.test.js (planned)

## Open questions
- none
