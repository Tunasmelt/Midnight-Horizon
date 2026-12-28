# FEAT-006 — Controls, HUD, menu and logo

## Intent
The owner asked for a proper game logo, HUD and menu, and controls the player can fine-tune.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-019 | Every control can be changed and tuned | COMP-12 |
| REQ-020 | The HUD shows what a driver needs, and no more than the player wants | COMP-08 |
| REQ-021 | Menus work with mouse, keyboard, gamepad and touch | COMP-08 |
| REQ-022 | The game has its own logo | COMP-08 |

## Acceptance
- REQ-019.a: Giving an action a new key makes that key trigger it, and the old key no longer does.
- REQ-019.b: Giving an action a key that another action uses swaps the two, so no key does two things and no action is left without one.
- REQ-019.c: Resetting the controls brings back every original key.
- REQ-019.d: A gamepad stick inside the dead zone gives exactly zero, a full push gives exactly one, and the values between rise without a jump.
- REQ-020.a: The HUD reading gives speed in the chosen unit, gear, engine speed, held speed, station and distance to the next place.
- REQ-020.b: With the HUD set to minimal it gives the speed alone, and with the HUD off it gives nothing.
- REQ-020.c: The HUD is readable over snow, desert sun and night, and covers no part of the road ahead. [review]
- REQ-021.a: Every menu screen can be opened, used and left with the keyboard alone and with a gamepad alone. [review]
- REQ-022.a: The logo is a vector file with a title, and needs no font or other site to draw.
- REQ-022.b: The logo reads clearly at 24 pixels tall and across a full screen. [review]

## Edge cases
- EC-1: Saved controls that are damaged or name an unknown action are ignored, and the rest still load.
- EC-2: Escape always pauses the game, whatever keys are chosen.

## Issues
- none

## Paths
- js/controls.js (planned)
- js/hud.js (planned)
- js/main.js
- js/ui/ui.js
- js/car.js
- index.html
- style.css
- assets/logo.svg (planned)
- scripts/check-game.mjs
- tests/acceptance/feat-006-interface.test.js (planned)
- tests/unit/controls.test.js (planned)

## Open questions
- none
