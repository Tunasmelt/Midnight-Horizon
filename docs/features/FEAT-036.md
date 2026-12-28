# FEAT-036 — A plain word when it cannot start

## Intent
On a browser without 3D the loading screen stayed at 0 % with a raw error under it. Seen on the live page on 2026-12-27.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-116 | When the game cannot start, the player reads why and what to do | COMP-08 |

## Acceptance
- REQ-116.a: Without 3D graphics the text says so in plain words and names what to try, and never shows the raw error.
- REQ-116.b: When a file did not arrive, the text speaks of the connection and offers another try.
- REQ-116.c: The loading line and the percentage are gone, and one button tries again. [review]

## Edge cases
- EC-1: An error without a message still gives a full sentence.

## Issues
- none

## Paths
- js/stopped.js (planned)
- js/main.js
- js/ui/ui.js
- index.html
- style.css
- tests/acceptance/feat-036-stopped.test.js (planned)

## Open questions
- none
