# FEAT-013 — Living sky

## Intent
The owner asked to plan better skies. Pictures of all six places at three hours (2026-12-27) show the same sunset photo over five places, the same midday clouds over four, clouds that never move, and a night that is nearly black with a few dots. The full plan is in `docs/notes/WORLD_PLAN.md`.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-043 | Each place has a sky of its own at every hour | COMP-03 |
| REQ-044 | The sky moves | COMP-03 |
| REQ-045 | Night is worth driving in | COMP-03 |
| REQ-046 | Weather arrives and leaves across the sky | COMP-03 |

## Acceptance
- REQ-043.a: No two places share the same sky at the same hour in clear weather.
- REQ-043.b: The light on the road, the haze and the reflections match the sky above them. [review]
- REQ-044.a: Clouds drift with the wind of the present weather, and never jump between two frames.
- REQ-044.b: With the hour set to pass by itself, a full day goes by in a set time and every moment lies between two neighbouring hours.
- REQ-045.a: The night sky has a moon whose phase and height decide how bright the ground is.
- REQ-045.b: Stars fade as town light, cloud or the moon grows.
- REQ-045.c: Night reads as night but the road edges stay visible in every place. [review]
- REQ-046.a: Rain, snow and dust are seen in the distance before they reach the car.

## Edge cases
- EC-1: A sky picture that does not load falls back to a drawn sky.

## Issues
- none

## Paths
- js/sky.js
- js/core.js
- js/main.js
- js/skyline.js (planned)
- tests/acceptance/feat-013-sky.test.js (planned)

## Open questions
- none
