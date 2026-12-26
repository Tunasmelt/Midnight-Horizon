---
name: game-sound
description: Change engine, tyre, rain or crash sounds, or add radio stations and tracks. Use for anything heard in the game.
---
# Sound

- Engine, tyres, wind, rain, horn and thunder are made live in `js/audio.js`. Pitch follows `rpm`, loudness follows throttle and speed, so a gear change is heard without extra work.
- Stations are in `STATIONS`; their files are in `assets/radio/` as mp3. A station without a file plays the built-in player.
- Sound starts only after the first key or click. Browsers block it before that.
- New generated music costs credits. Say the price and wait for the owner's yes. No artist or song names in the prompt.
- Track checks: loops without a gap, no silence at either end, about as loud as the others, under 2 MB, listed in `CREDITS.md`.
- Pause, losing focus and unplugging a gamepad must all stop the horn.
