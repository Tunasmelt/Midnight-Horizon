# FEAT-035 — Every screen, and twice is once

## Intent
The owner asked for a check of the whole project: interface, phone sizes, load time, and doing things twice.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-114 | Every menu works at every size | COMP-08 |
| REQ-115 | Doing a thing twice does it once | COMP-09 |

## Acceptance
- REQ-114.a: From 320 pixels wide to 2560, no button is off the screen, covered or too small for a finger, as `npm run test:screens` checks. [review]
- REQ-115.a: Pressing start twice starts one race.
- REQ-115.b: Saving twice changes nothing, and two tabs do not wipe out each other's earned cars.

## Edge cases
- EC-1: Saved numbers that are damaged.

## Issues
- none

## Paths
- style.css
- js/ui/ui.js
- js/main.js
- js/deeds.js
- js/net/party.js
- scripts/check-screens.mjs (planned)
- scripts/browser.mjs
- package.json
- tests/acceptance/feat-035-twice.test.js (planned)

## Open questions
- none
