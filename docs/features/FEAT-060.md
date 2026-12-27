# FEAT-060 — Buildings of many kinds

## Intent
The owner: the map of Downtown is too round and all buildings are just blocks; import variety.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-178 | Every plot has a building with a form, walls and a roof of its own | COMP-52 |
| REQ-179 | The corner map is a plate, not a circle | COMP-20 |

## Acceptance
- REQ-178.a: Downtown has at least fifteen styles of building and all five forms, and no style makes up more than a fifth of it.
- REQ-178.b: Every building stands on its plot: nothing solid at street level reaches further than its walls, so what is seen is what is hit.
- REQ-178.c: At least ten different walls from photographs are used.
- REQ-178.d: Buildings look right by day, at night and in snow, from the street and from afar. [review]
- REQ-179.a: Whatever is on the plate is drawn to scale, and what is further away sits on its edge in the true direction.

## Edge cases
- EC-1: A plot is narrow: no tower or court that does not fit.
- EC-2: The same city twice gives the same buildings.

## Issues
- none

## Paths
- js/city/build.js (planned)
- js/city/walls.js (planned)
- js/city/scene.js
- js/city/map.js
- js/city/plan.js
- js/world.js
- assets/town/walls.webp
- tests/acceptance/feat-060-buildings.test.js (planned)

## Open questions
- none
