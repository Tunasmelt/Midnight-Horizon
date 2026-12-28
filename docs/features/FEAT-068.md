# FEAT-068 — One look for every page

## Intent
The owner asked to fix the settings and the layouts, to improve the interface everywhere, and to put the project folder in order.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-205 | Every setting looks and works the same way | COMP-08 |
| REQ-206 | A setting can be found by a word | COMP-08 |
| REQ-207 | The pause page is in groups | COMP-08 |
| REQ-208 | Every page opens where it should and covers nothing | COMP-08 |
| REQ-209 | The folders say what is inside | COMP-08 |

## Acceptance
- REQ-205.a: A setting is a row: its name first, then its control.
- REQ-205.b: On phones the control takes the width of the screen, and lying down nothing is cut off. [review]
- REQ-206.a: Every setting answers to its own name.
- REQ-206.b: Everyday words such as lag, shiny, mph or cops lead to the right setting.
- REQ-207.a: Keep driving comes first, then what belongs to this drive, then what belongs to the game.
- REQ-208.a: A page is on the screen before it is turned to its place, so Car setup opens at the car setup.
- REQ-208.b: At fifteen screen sizes no button is covered, cut off or too small for a finger. [review]
- REQ-209.a: The interface lies in `js/ui`, the drawing of cars in `js/car`, notes in `docs/notes`, and the interface no longer imports the whole game. [review]

## Edge cases
- EC-1: Nothing typed is no search, and a word nobody knows finds nothing.
- EC-2: More words narrow the search, in any order and any case.
- EC-3: What is typed is never kept as a setting.

## Issues
- none

## Paths
- index.html
- style.css
- js/settings.js
- js/modes.js (planned)
- js/main.js
- js/ui/ui.js
- js/ui/settings.js
- js/ui/dom.js
- scripts/check-screens.mjs
- tests/acceptance/feat-068-interface.test.js

## Open questions
- none
