# FEAT-039 — Calm light

## Intent
The owner found the game too shiny, twice (2026-12-27). A walk through every place, hour and weather showed five sources: silver streaks on wet road, building windows that flash, a sun and moon that are far too big, hot spots on paint, and rails and road that glow at night. All of them become calmer, and the player gets one set of controls for them.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-121 | By usual settings nothing in the picture is glossy | COMP-36 |
| REQ-122 | The player decides how much things shine and glow | COMP-36 |

## Acceptance
- REQ-121.a: By usual settings paint, glass, wet road, buildings, the glow round lights and the glare of the sun all stay under fixed limits, less than half of the former look.
- REQ-121.b: Light thrown back by a surface is capped: twice as much light never gives twice the brightness above the cap, and brighter light never looks darker.
- REQ-121.c: Pictures of every place at noon, golden hour, night and in rain show no white flashes and no silver streaks. [review]
- REQ-122.a: Six sliders, for paint, road and buildings, glow, sun, lamps and brightness, each only ever raise what they stand for, and at nothing the first four switch it off.
- REQ-122.b: Matt, Calm and Glossy are ready-made mixes; Calm is the usual one, and any other mix is called your own.
- REQ-122.c: Saved values that make no sense become the usual ones.

## Edge cases
- EC-1: With the glare at nothing the sun still stands in the sky, and with the lamps at nothing the road at night can still be seen.

## Issues
- none

## Paths
- js/light.js (planned)
- js/core.js
- js/car.js
- js/traffic.js
- js/world.js
- js/sky.js
- js/post.js
- js/scenery.js
- js/showroom.js
- js/city/scene.js
- js/main.js
- js/ui.js
- index.html
- style.css
- scripts/check-game.mjs
- tests/acceptance/feat-039-light.test.js (planned)

## Open questions
- none
