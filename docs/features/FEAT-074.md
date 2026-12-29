# FEAT-074 — Auto drive

## Intent
The owner asked for auto drive in every mode but races with friends, modes with stages, and Downtown. The self-driver existed, hidden behind one key.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-224 | The car can drive itself where nothing is to be won | COMP-09 |

## Acceptance
- REQ-224.a: Auto drive works in Journey and Drift Off, not in Sunset Run and not in Downtown.
- REQ-224.b: It never works with friends.
- REQ-224.c: It can be switched on from the pause page and shows while it is on.

## Edge cases
- EC-1: An unknown mode has none.

## Issues
- none

## Paths
- js/modes.js
- js/main.js
- js/controls.js
- js/ui/ui.js
- js/ui/fingers.js
- js/ui/career.js (planned)
- index.html
- style.css
- scripts/check-game.mjs
- tests/acceptance/feat-074-auto-drive.test.js

## Open questions
- none
