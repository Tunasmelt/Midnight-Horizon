---
name: game-sound
description: Change engine, tyre, rain or crash sounds, or add radio stations and tracks. Use for anything heard in the game.
---
# Sound

- Engine, tyres, wind, rain, horn and thunder are made live in `js/audio.js`. Pitch follows `rpm`, loudness follows throttle and speed, so a gear change is heard without extra work.
- Stations and their tracks are listed in `assets/radio/tracks.json`; the files sit beside it as mp3. A station with no tracks is left out, one whose tracks won't load plays a generated tune. Songs waiting to be recorded are in `docs/notes/SONGS.md`.
- Sound starts only after the first key or click. Browsers block it before that.
- New generated music costs credits. Say the price and wait for the owner's yes. No artist or song names in the prompt.
- Track checks: no silence at either end, about -17 LUFS like the others, under 2 MB, listed in `CREDITS.md`.
- Pause, losing focus and unplugging a gamepad must all stop the horn.
