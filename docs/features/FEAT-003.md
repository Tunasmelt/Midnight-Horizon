# FEAT-003 — Station tracks

## Intent
Each station has one track, so it repeats about every 80 seconds. Give the radio many tracks, new stations (R&B, hip-hop, house, pop, funk), and move between tracks like a real radio.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-009 | A station can hold many tracks | COMP-07 |
| REQ-010 | A station moves through its tracks without repeating itself back to back | COMP-07 |
| REQ-011 | The radio display shows the title of the track that is playing | COMP-07 |

## Acceptance
- REQ-009.a: Every listed track has a title and a sound file that exists, and every sound file is listed once.
- REQ-009.b: A station with no tracks is left out of the radio.
- REQ-010.a: When a track ends, the next one is a different track from the same station.
- REQ-010.b: Every track on a station plays once before any track plays again.
- REQ-010.c: The change from one track to the next has no click or gap. [review]
- REQ-011.a: The title given to the display belongs to the track that is playing.

## Edge cases
- EC-1: If one track can't load, the station moves on to its next track.
- EC-2: If no track on a station can load, the station plays the generated tune.

## Issues
- none

## Paths
- js/playlist.js
- js/audio.js
- js/ui/ui.js
- js/main.js
- index.html
- assets/radio/tracks.json
- assets/radio/velvet-1.mp3
- CREDITS.md
- docs/notes/SONGS.md
- scripts/check-game.mjs
- tests/unit/baseline.test.js
- tests/acceptance/feat-003-tracks.test.js

## Open questions
- Where do the other 19 written songs get made? Free on this machine, on a free website, or about 9 US dollars at ElevenLabs. New files only need a line in tracks.json.
