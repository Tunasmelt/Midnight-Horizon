# FEAT-059 — Police that work together

## Intent
The owner: police cars do not co-ordinate when there is a heat level.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-175 | What the player does raises a heat level that everybody can see | COMP-51 |
| REQ-176 | At each heat level the police cars share the work | COMP-51 |
| REQ-177 | A car that is held up backs out before it starts afresh | COMP-20 |

## Acceptance
- REQ-175.a: Damage in a chase raises the heat step by step to five and never above it, and what no police car knows about raises nothing.
- REQ-175.b: Out of sight for long enough, the heat falls to nothing and the chase ends.
- REQ-175.c: The heat shows as five lamps, and the map marks where the police last saw the player. [review]
- REQ-176.a: More cars take part at higher levels, each with a duty of its own: one chases, others wait ahead or come down the streets beside.
- REQ-176.b: What one car sees all know; when nobody sees the player they spread out around the place where he was last seen.
- REQ-177.a: A police car or rival with its nose against something drives backwards before it is set down elsewhere.

## Edge cases
- EC-1: A police car is wrecked: its duty goes to another.
- EC-2: The player turns round: the cars ahead move to the other side.

## Issues
- none

## Paths
- js/city/heat.js (planned)
- js/city/police.js
- js/city/rival.js
- js/city/town.js
- js/city/plan.js
- js/ui/ui.js
- tests/acceptance/feat-059-police-together.test.js (planned)

## Open questions
- none
