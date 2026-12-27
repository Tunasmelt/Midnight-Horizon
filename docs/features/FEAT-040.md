# FEAT-040 — Settings in one place

## Intent
Settings had grown over seven pages, and what belongs together stood apart: motion blur on one, camera shake on another, effects only in the debug menu, and the dials were forgotten after closing the page. The owner asked to consolidate and fix them.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-123 | Every setting has one place | COMP-37 |
| REQ-124 | Settings are kept, checked and can be put back | COMP-37 |

## Acceptance
- REQ-123.a: Every setting belongs to exactly one of five pages: Driving, Controls, World, Picture and Sound.
- REQ-123.b: Every control stands exactly once in the page it belongs to.
- REQ-124.a: Whatever was saved, the game starts with a valid value for every setting, keeps every good one, and cleaning twice changes nothing.
- REQ-124.b: Each page can be put back to the usual, and the other pages stay as they are.
- REQ-124.c: On a phone and a computer the pages read well, and each control does what it says. [review]

## Edge cases
- EC-1: Older saves are carried over: motion blur that was off stays off, and swapped touch sides stay swapped.
- EC-2: Someone whose device asks for less motion starts without camera shake and motion blur.

## Issues
- none

## Paths
- js/settings.js (planned)
- js/main.js
- js/ui.js
- js/debug.js
- index.html
- style.css
- scripts/check-game.mjs
- scripts/check-screens.mjs
- tests/acceptance/feat-040-settings.test.js (planned)

## Open questions
- none
