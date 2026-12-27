# FEAT-042 — Blasts and wrecks

## Intent
The owner finds wrecks and blasts poor to look at. A blast is now a flash, a rolling fireball, a ring of dust, pieces with a shape of their own and a column of smoke, and it leaves a mark.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-128 | A blast has stages that follow each other | COMP-39 |
| REQ-129 | A wreck leaves pieces, smoke and a burnt patch | COMP-39 |

## Acceptance
- REQ-128.a: The flash is over within 0.2 s, the fireball is brightest before 0.4 s and gone by 1.6 s, and smoke is still rising 6 s later.
- REQ-128.b: The fireball cools from white through orange to dark red and soot, never the other way.
- REQ-129.a: A blast throws off wheels, doors and sheets, and leaves a burnt patch on the ground that is still there after 30 s.
- REQ-129.b: However many cars blow up at once, the number of pieces and puffs stays within what one draw holds.
- REQ-129.c: On the expressway and in Downtown a blast looks right by day, by night and in rain. [review]

## Edge cases
- EC-1: A phone gets half the pieces and still gets every stage.

## Issues
- none

## Paths
- js/blast.js (planned)
- js/city/bits.js
- js/harm.js
- js/city/town.js
- js/main.js
- tests/acceptance/feat-042-blast.test.js (planned)

## Open questions
- none
