# FEAT-048 — My set

## Intent
The owner finds the settings a hindrance: there are too many. Settings now open on a short set the player puts together, and each page shows the few that matter first.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-139 | Settings open on a short set of the player's own | COMP-37 |
| REQ-140 | Each page shows few settings first and the rest on demand | COMP-37 |

## Acceptance
- REQ-139.a: A new player's set holds five to seven settings, and any setting with a control can be put in or taken out.
- REQ-139.b: The set is remembered, never holds anything unknown or twice, and never more than twelve.
- REQ-139.c: A setting in the set is the same control as on its page: there is never a second one that disagrees.
- REQ-140.a: No page shows more than seven settings before More is opened.
- REQ-140.b: The set can be changed with mouse, keys, gamepad and touch, and reads well on every screen. [review]

## Edge cases
- EC-1: An empty set says how to fill it.

## Issues
- none

## Paths
- js/settings.js
- js/ui.js
- index.html
- style.css
- scripts/check-screens.mjs
- tests/acceptance/feat-048-myset.test.js (planned)

## Open questions
- none
