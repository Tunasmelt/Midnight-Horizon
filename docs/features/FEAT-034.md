# FEAT-034 — Fair rooms and a locked door

## Intent
The owner asked for security across the project and for anti-cheat. There are no accounts and no public scores, so cheating matters in rooms: every player's own game says when it passed a gate or finished.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-111 | A result counts only if the others could have seen it | COMP-33 |
| REQ-112 | The page runs only the game's own code | COMP-30 |
| REQ-113 | The room server and the players' games stand up to bad messages | COMP-33 |

## Acceptance
- REQ-111.a: A gate a friend was not near does not count, and one they passed does.
- REQ-111.b: Driving no car can do, again and again, is a foul; being put back on the road, or a new race, is not.
- REQ-111.c: A finish sooner than any car can be there does not count.
- REQ-111.d: A bad connection never costs an honest friend a gate.
- REQ-112.a: The rules in vercel.json fit the page as it is: only its own scripts, no plugins, and no other site may frame it, also when the page comes from the device.
- REQ-113.a: With a secret set, a made-up place in the queue does not make anyone host.
- REQ-113.b: What one friend sends beyond a sane pace is not read.

## Edge cases
- EC-1: A seal of the right length with odd characters does not bring the server down.

## Issues
- none

## Paths
- js/net/judge.js (planned)
- js/net/party.js
- js/net/room.js
- js/main.js
- server/rooms.js
- server/files.mjs
- sw.js
- vercel.json
- scripts/make-rules.mjs (planned)
- tests/acceptance/feat-034-fair.test.js (planned)

## Open questions
- none
