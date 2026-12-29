# FEAT-073 — More channels

## Intent
The owner asked to fix the ways to bring other music in, and for more of them.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-221 | Internet radio and free albums can be found from the game | COMP-29 |
| REQ-222 | The player's own channels are on the dial | COMP-29 |
| REQ-223 | More kinds of links work | COMP-29 |

## Acceptance
- REQ-221.a: Stations are found by word or kind; only those a secure page may play.
- REQ-221.b: When one server of the directory is silent the next one is asked.
- REQ-221.c: An album of the Internet Archive plays each song once, in order.
- REQ-222.a: The dial runs through the stations, then through the player's channels, and round.
- REQ-222.b: A channel is kept once, on the device.
- REQ-222.c: The channels can be saved as a file that the game reads again.
- REQ-223.a: Album links, several links at once and XSPF lists work.
- REQ-223.b: The page has places to look in, kinds of music and my channels.

## Edge cases
- EC-1: A full dial says so.
- EC-2: Damaged channels are cleaned.

## Issues
- none

## Paths
- js/channels.js (planned)
- js/music.js
- js/jukebox.js
- js/main.js
- js/settings.js
- index.html
- style.css
- tests/acceptance/feat-073-channels.test.js

## Open questions
- none
