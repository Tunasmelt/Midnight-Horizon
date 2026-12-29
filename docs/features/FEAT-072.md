# FEAT-072 — Levels and goals

## Intent
The owner asked for proper levels. Nothing a player does may cost points.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-218 | What one does earns points, and points make levels | COMP-59 |
| REQ-219 | Three goals to drive for | COMP-59 |
| REQ-220 | A page about the player | COMP-08 |

## Acceptance
- REQ-218.a: Every level asks a little more, up to the last.
- REQ-218.b: Driving, passing, jobs, events, stages and the police all count.
- REQ-218.c: Nothing takes points away.
- REQ-218.d: A level opens parts and looks, and says what comes next.
- REQ-219.a: Three goals at a time; a met one pays and makes room for another.
- REQ-219.b: Higher levels ask for more.
- REQ-220.a: The menu and the pause page lead to the level page.

## Edge cases
- EC-1: Who played before does not start from nothing.
- EC-2: Damaged points are cleaned.
- EC-3: Of two open tabs the one with more points stays.

## Issues
- none

## Paths
- js/level.js (planned)
- js/ui/career.js (planned)
- js/ui/ui.js
- js/ui/focus.js
- js/main.js
- js/settings.js
- js/city/town.js
- js/city/work.js
- index.html
- style.css
- tests/acceptance/feat-072-levels.test.js

## Open questions
- none
