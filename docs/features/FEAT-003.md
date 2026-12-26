# FEAT-003 — Station tracks

## Intent
Each station has one track, so it repeats about every 80 seconds. Give stations several tracks and move between them like a real radio.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-009 | Every station has more than one track | COMP-07 |
| REQ-010 | A station moves through its tracks without repeating itself back to back | COMP-07 |
| REQ-011 | The radio display shows the title of the track that is playing | COMP-07 |

## Acceptance
- REQ-009.a: Every station lists at least two tracks, each with a title and a sound file that exists.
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
- js/playlist.js (planned)
- js/audio.js
- assets/radio/ (planned)
- tests/acceptance/feat-003-tracks.test.js (planned)

## Open questions
- Will the owner spend about 0.49 US dollars per extra track, so about 2.46 for one more per station? Buying tracks waits for a yes.
