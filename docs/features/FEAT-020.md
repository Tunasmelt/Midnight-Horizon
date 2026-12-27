# FEAT-020 — Tracks by real artists

## Intent
The owner wants R&B, hip-hop, house, pop and funk sung by people, at no cost, in a public game. He approved 19 tracks from ccMixter, all under CC BY 3.0: free for any use, as long as the makers are named. They are three times longer than the first tracks, so the radio must not fill a phone's memory with them.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-068 | Whoever made a track is named, and its licence allows use here | COMP-07 |
| REQ-069 | The stations for R&B, hip-hop, house, pop and funk have tracks | COMP-07 |
| REQ-070 | Long tracks load without filling the memory | COMP-07 |

## Acceptance
- REQ-068.a: Every track that was not made for this game carries its maker, the page it comes from and a CC BY licence.
- REQ-068.b: Every such track is listed with its maker and page in CREDITS.md and on the credits page of the menu.
- REQ-068.c: The radio display names the maker next to the title.
- REQ-069.a: Velvet, Block 96, Warehouse, Parade and Gold Mile each have at least three tracks.
- REQ-069.b: The new tracks are as loud as the first ones. [review]
- REQ-070.a: No more than two tracks are kept ready at once, and a track in use is loaded only once.

## Edge cases
- EC-1: A track with no maker shows its title alone.
- EC-2: A track that failed to load is tried again the next time it is asked for.

## Issues
- none

## Paths
- js/playlist.js
- js/audio.js
- js/ui.js
- index.html
- style.css
- assets/radio/tracks.json
- CREDITS.md
- .claude/skills/game-sound/SKILL.md
- tests/acceptance/feat-020-artists.test.js (planned)

## Open questions
- none
