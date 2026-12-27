# FEAT-029 — Downtown has a street floor

## Intent
The owner asked to fix the models and scenery of the city. Walls met the pavement with windows cut in half; now every building starts with shops or a lobby.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-099 | Buildings meet the street with shops, doors and lobbies | COMP-02 |

## Acceptance
- REQ-099.a: The street floor is drawn for every building Downtown, and nowhere on the expressway.
- REQ-099.b: It reads as shops by day and lights the pavement at night. [review]

## Edge cases
- EC-1: A building that starts higher up, on the roof of another, gets no shop.

## Issues
- none

## Paths
- js/world.js
- js/city/map.js
- tests/acceptance/feat-029-street.test.js (planned)

## Open questions
- none
