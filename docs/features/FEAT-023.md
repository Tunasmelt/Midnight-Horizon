# FEAT-023 — Cops and Robbers

## Intent
The fifth way to play Downtown, as in Midtown Madness: two sides fight over one load of gold. The owner asked for it on 2026-12-27. It works alone, with the game driving the other five cars, and in a room. On 2026-12-27 the owner said yes to opening the locked test that counted four events.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-081 | Two sides fight over one load of gold | COMP-26 |
| REQ-082 | The game can drive both sides | COMP-24 |
| REQ-083 | In a room everyone sees the same gold | COMP-23 |

## Acceptance
- REQ-081.a: Whoever drives to the gold takes it, but a cop cannot take it while it is still at the bank.
- REQ-081.b: A hard hit from the other side shakes the gold loose, a light one or one from the own side does not, and whoever lost it has to wait before taking it again.
- REQ-081.c: Robbers score at the hideout and cops at the bank. The first side with three wins, and after seven minutes the side that is ahead.
- REQ-082.a: Left to the game, matches on every course end, and gold gets home.
- REQ-083.a: The host decides about the gold, every friend has the same gold and score, and the next host carries on when the first one leaves.
- REQ-083.b: Sides are even in size and change over with every start, and friends' games believe the event when the host starts it.

## Edge cases
- EC-1: Gold that is lost over water or beside a house lies in the nearest street.

## Issues
- none

## Paths
- js/city/heist.js
- js/city/race.js
- js/city/police.js
- js/city/town.js
- js/net/room.js
- index.html
- tests/acceptance/feat-023-robbers.test.js (planned)

## Open questions
- none
