# FEAT-025 — A map that is right

## Intent
The corner map showed bare streets with a beach that was too narrow, no houses and no alleys, and things outside it sat in the wrong place. The owner asked for an accurate one.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-087 | Both maps are drawn from the data the city is built from | COMP-24 |

## Acceptance
- REQ-087.a: At ten thousand random spots the plan shows a street, a house or water exactly where there is one, give or take half a metre at an edge.
- REQ-087.b: The corner map keeps the player’s heading up, and distances and directions on it are true.
- REQ-087.c: What lies outside the corner map sits on its rim in its true direction.
- REQ-087.d: Houses, alleys, park paths, ramps and the railway can be made out on a computer and a phone. [review]

## Edge cases
- EC-1: Something at the player’s own spot is drawn there.

## Issues
- none

## Paths
- js/city/plan.js
- js/city/atlas.js
- js/city/town.js
- tests/acceptance/feat-025-map.test.js

## Open questions
- none
