# FEAT-011 — New menu and logo

## Intent
The owner asked for the menu and logo to be reworked. The old menu was three boxed signs over the same scene, and the old logo vanished on a light background. The new menu is plain large type over a live scene that shows the mode being looked at, with the route drawn as a line to start from.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-038 | The scene behind the menu shows the mode being looked at | COMP-16 |
| REQ-039 | The player can see the route and choose the place to start in | COMP-16 |
| REQ-040 | The logo and its small mark work on any background | COMP-08 |

## Acceptance
- REQ-038.a: The scene changes only once a choice has rested for a moment, so moving quickly down the list loads none of the ones passed.
- REQ-038.b: Going back to the scene already shown before the moment is up changes nothing.
- REQ-038.c: The menu, pause menu, settings and loading screen look like one finished game. [review]
- REQ-039.a: The route line lists the mode's places in driving order, or only the chosen place when the player has fixed one.
- REQ-039.b: Starting at any stop puts the car in that place, clear of the tunnel before it.
- REQ-039.c: Sunset Run always starts at its first stage.
- REQ-040.a: The logo and the mark are vector files with a title that need no font or other site, and their lettering has a dark edge or ground behind it.
- REQ-040.b: The logo reads clearly at 24 pixels tall, across a full screen, over snow and over night. [review]

## Edge cases
- EC-1: A stop that doesn't exist starts the route from its beginning.

## Issues
- none

## Paths
- js/menu.js (planned)
- js/main.js
- js/ui/ui.js
- index.html
- style.css
- assets/logo.svg
- assets/mark.svg (planned)
- scripts/check-game.mjs
- tests/acceptance/feat-011-menu.test.js (planned)

## Open questions
- none
