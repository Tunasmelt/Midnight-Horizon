# FEAT-028 — More music, and your own

## Intent
The owner asked for more music and for ways to connect one’s own playlists. Twenty-six more tracks fill every station, a rock station is new, and players bring a link, an internet radio station or their own files.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-096 | More tracks, more stations | COMP-07 |
| REQ-097 | A pasted link is understood | COMP-29 |
| REQ-098 | Own music from Audius, YouTube, internet radio and files | COMP-29 |

## Acceptance
- REQ-096.a: There are at least eleven stations with at least three tracks each.
- REQ-096.b: Every maker is named on the radio, in CREDITS.md and on the credits page.
- REQ-097.a: Links from Audius, YouTube and internet radio, and playlist files, are told apart; anything else is looked for as words.
- REQ-097.b: Services that allow no game to play them are named and not played.
- REQ-097.c: A playlist file gives its https links with their names, and nothing else.
- REQ-098.a: An Audius playlist gives the tracks that may be played, with their makers.
- REQ-098.b: The player’s own files play in the order of their names.
- REQ-098.c: The YouTube player is never smaller than YouTube asks for.
- REQ-098.d: The music sounds as if it comes from the car, and going back to a station always works. [review]

## Edge cases
- EC-1: A link that cannot work says why.

## Issues
- none

## Paths
- js/music.js (planned)
- js/jukebox.js (planned)
- js/audio.js
- js/ui/ui.js
- js/main.js
- index.html
- style.css
- assets/radio/tracks.json
- CREDITS.md
- tests/acceptance/feat-028-music.test.js (planned)

## Open questions
- none
