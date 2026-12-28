# FEAT-037 — Pedals beside the arrows

## Intent
The owner asked for the arrows and the pedals on the left of a phone's screen, with everything else along the top. The first version put the pedals on the right (REQ-056). That stays as a choice.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-117 | Arrows and pedals can all sit on the left | COMP-19 |

## Acceptance
- REQ-117.a: With the pedals on the left, all four big touch buttons are in the left half of every screen, at least 60 points wide, and nothing lies over anything else.
- REQ-117.b: One thumb between a pedal and an arrow holds both, and a thumb on the middle of a button holds only that one.
- REQ-117.c: Left is what a new player gets, and the three choices are kept; whoever had swapped the sides before keeps that.

## Edge cases
- EC-1: A saved choice that is not one of the three becomes left.

## Issues
- none

## Paths
- js/touch.js
- js/ui/ui.js
- js/main.js
- index.html
- style.css
- scripts/check-screens.mjs
- tests/acceptance/feat-037-pedals.test.js (planned)

## Open questions
- none
