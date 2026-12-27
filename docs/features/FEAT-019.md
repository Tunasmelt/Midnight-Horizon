# FEAT-019 — Rooms for friends

## Intent
The owner asked to race friends in a room, with the game hosted on Vercel. One player makes a room and reads out four letters, or sends a link. Nobody signs up and nothing is stored. Two friends may reach different copies of the server, and a connection to it ends after a few minutes, so the server only introduces players. After that the race runs straight between them.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-065 | Friends find each other in a room by its code | COMP-22 |
| REQ-066 | Friends are seen moving smoothly, whatever the connection does | COMP-23 |
| REQ-067 | A room drives every event together, from the start to the ranking | COMP-23 |

## Acceptance
- REQ-065.a: Making a room gives a code of four letters, and a friend who joins with it sees everyone in the room and is seen by them.
- REQ-065.b: A seventh player and an unknown code are both turned away with the reason.
- REQ-065.c: When the host leaves, the next player is the host, and an empty room is gone.
- REQ-065.d: Only the host can start an event.
- REQ-066.a: A friend heard of 15 times a second with uneven delays is drawn within 1.5 metres of the true path and never jumps.
- REQ-066.b: Broken, oversized or unknown messages change nothing.
- REQ-066.c: When the server goes away in the middle of an event, friends still see each other move and still hear of gates.
- REQ-067.a: Everyone gets the same event and course and a different place on the grid, and the count begins only when all are ready.
- REQ-067.b: Gates and finishes told by friends give the same ranking to everyone.
- REQ-067.c: A friend who leaves is taken out of the ranking and the others can still finish.
- REQ-067.d: Two browsers meet in a room and race on the preview site. [review]

## Edge cases
- EC-1: A code typed in small letters or with spaces still works.
- EC-2: A player whose connection drops for a few seconds keeps the same place in the room.
- EC-3: A friend who never gets ready cannot hold the others up for more than 12 seconds.

## Issues
- none

## Paths
- server/rooms.js (planned)
- api/ws.js (planned)
- js/net/friend.js (planned)
- js/net/room.js (planned)
- js/net/peer.js (planned)
- js/net/party.js (planned)
- server/attach.js (planned)
- js/traffic.js
- js/city/town.js
- js/city/race.js
- js/main.js
- js/ui.js
- index.html
- style.css
- vercel.json
- package.json
- scripts/serve.mjs
- scripts/check-game.mjs
- tests/acceptance/feat-019-rooms.test.js (planned)

## Open questions
- none
