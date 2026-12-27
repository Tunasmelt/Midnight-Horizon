# FEAT-024 — Rooms full of life

## Intent
Rooms had empty streets, friends whose cars never showed a dent, and friends whose cars moved in small jerks. The owner asked for all of it and for even movement in every kind of room.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-084 | A room has traffic and police, the same for everyone | COMP-23 |
| REQ-085 | Damage and broken things are shared in a room | COMP-23 |
| REQ-086 | Friends move evenly | COMP-23 |

## Acceptance
- REQ-084.a: A friend sees every nearby traffic car within a metre of where its keeper had it a moment ago.
- REQ-084.b: Friends who drive together divide the traffic instead of doubling it.
- REQ-084.c: A traffic car stays for as long as a friend is near it, also when its keeper has driven off.
- REQ-085.a: Dents and wrecks of a friend show on the friend’s car.
- REQ-085.b: Broken things are told by number, and only numbers that exist are believed.
- REQ-086.a: On connections with up to 120 ms of unevenness and a tenth of the messages lost, a friend stays within half a metre of the driven line and changes speed by less than 1.5 m/s between two frames, 95 frames in 100.
- REQ-086.b: Friends near each other hear from each other at least 25 times a second, those far apart seldom.
- REQ-086.c: Two browsers in one room show the same cars, dents and traffic lights. [review]

## Edge cases
- EC-1: Nonsense from a friend changes nothing.
- EC-2: One message about traffic stays under 2,500 characters.

## Issues
- none

## Paths
- js/net/share.js
- js/net/friend.js
- js/net/room.js
- js/net/party.js
- js/city/town.js
- js/city/streets.js
- js/city/scene.js
- js/city/police.js
- js/city/heist.js
- js/traffic.js
- js/main.js
- style.css
- tests/acceptance/feat-024-alive.test.js

## Open questions
- none
