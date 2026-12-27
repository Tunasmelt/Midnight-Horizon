---
last_verified_commit: 0e67c4a
last_verified: 2026-12-26
---
# Midnight Express: product

Repo name: Midnight-Horizon. In-game title: Midnight Express.

*Plain version:* a relaxing drive you can open in a browser. You pick a car, a place and a radio station, and nothing punishes you.

## Who it is for
Someone who wants ten quiet minutes behind the wheel: no install, no account, nothing to lose.

## Vision
- Slow, cozy and flowing, in the spirit of driving games and films.
- Passes through different cities and landscapes.
- Pixelated, but not too much. Modern as well.
- Several themes: cyberpunk, gritty brutalist, pixelated 2D feel.
- Realistic cars, with interiors that work like a normal car's.

## Requirements already built (baseline v0.1)
Evidence: **unit** = `npm test`, **game** = `npm run test:game`, **eyes** = checked on still images only.

| ID | Requirement | Evidence |
| --- | --- | --- |
| PROD-01 | Collisions never take points away; they only cost speed | game |
| PROD-02 | Barriers and other cars are solid, and nothing overlaps | game |
| PROD-03 | 18 lanes in total, adjustable from 4 to 18 | unit, game |
| PROD-04 | 17 drivable cars and 23 traffic types, from authored 3D models | unit, eyes |
| PROD-05 | Working interior: dials, live mirrors, wipers, climate, radio, lights | eyes |
| PROD-06 | Three dial styles, in km/h or mph | eyes |
| PROD-07 | Eleven radio stations with 51 recorded tracks, or the player's own files, playlists and internet radio | unit |
| PROD-08 | Three modes, each with its own default view: Journey (driver's seat), Sunset Run (low chase), Drift Off (film cameras, drives itself) | game, eyes |
| PROD-09 | Six places: Neon Quarter, Harbour Works, Red Mesa, Saltline Coast, Whitepass, Amberwood | unit, game |
| PROD-10 | Ten weather types and five times of day, with visible effect on grip and glass | game |
| PROD-11 | Four art styles, from modern to 16-bit | unit, eyes |
| PROD-12 | Debug menu that can trigger every event, switch techniques and run the edge cases | game |
| PROD-13 | Quality drops by itself when the game runs slowly | not measured on a real GPU |

## Requirements still to build
These have `REQ-` IDs and live in `docs/features/`. Order and milestones: `docs/PHASES.md`.

## Success measures (proposed, not agreed)
- Holds the frame budget on the owner's laptop (RTX 4050).
- A first-time player is driving within 30 seconds of the page loading.

## Non-goals
See `docs/SPEC.md`.

## Assumptions
- Desktop Chrome or Edge with a graphics card is the main target. Phones are supported, but not yet checked on a real device.
- One player, offline after loading. No server.

## Open questions for the owner
| # | Question | Needed before |
| --- | --- | --- |
| 1 | What frame rate does F2 show on the RTX 4050? | Phase 2 |
| 2 | Is 60 fps the right target? | accepting FEAT-001 |
| 3 | Spend about $0.49 per extra radio track? | FEAT-003 |
| 4 | Host on GitHub Pages or Vercel? | FEAT-004 |
| 5 | The Markdown prompt mentioned at the start never arrived. Resend it? | any time |
