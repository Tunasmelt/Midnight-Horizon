# Changelog

Append-only, newest last, with IDs.

- 2026-12-26: v0.1 baseline. Game rebuilt from scratch: 8 player cars, 6 places, 3 modes, 4 art styles, debug menu (PROD-01 to PROD-13).
- 2026-12-26: Five recorded radio tracks (ADR-005). Fixed mirrors, cab roof, tail lights, bonnet view, desert sky, forest light and contact shadows.
- 2026-12-26: Solo Harness, docs, unit baseline and browser check added (ADR-006). FEAT-001 to FEAT-004 drafted.
- 2026-12-26: FEAT-005. Driving model per player car (`js/drive.js`), car setup, driving help presets. Front wheels squared on the touring car, truck and concept; the concept has new tyres; wheels stay on the road while the body leans (REQ-015 to REQ-018).
- 2026-12-26: FEAT-006. Logo, new menus, tabbed settings, HUD with three levels, keys that can be changed, full gamepad support (REQ-019 to REQ-022).
- 2026-12-26: Audit of FEAT-005 and FEAT-006: nine faults fixed, including inverted body pitch, a horn that could stick on, and sliders that ignored the arrow keys. `npm run test:game` now checks wheels and wiring.
- 2026-12-26: Machines under 2 frames a second now drop quality too, and a chosen graphics load applies at once.
- 2026-12-26: FEAT-007. The picture is drawn between steps, so speed looks steady at any refresh rate. New steering law, body on springs, weight moves between the axles, cameras follow with weight. Reverse now needs a second press of the brake (REQ-023 to REQ-025).
- 2026-12-26: FEAT-008. Four graphics modes and automatic, a frame rate setting, three versions of every traffic car, shaders loaded before driving. Neon Quarter from 1,698,000 to about 361,000 triangles (REQ-026 to REQ-029).
- 2026-12-26: Five project skills (`game-*`) and the tools `scripts/shots.mjs` and `scripts/smoothness.mjs`. `npm run test:game` now fails on an empty picture.
- 2026-12-26: Audit of FEAT-007 and FEAT-008: nine of ten findings fixed, including automatic graphics dropping on 50 Hz screens, a short speed-up after a missed refresh, a dark picture after a graphics card reset, and shaders loading while driving. Left as is: a muscle car or concept set to minimum grip and maximum tail happiness can spin near top speed.
- 2026-12-27: FEAT-003. Stations hold many tracks, shuffled, laid one over the other, with a next-track key and the player's own files as a playlist. Five new stations are ready; Velvet (R&B) has its first track, and 19 more songs are written in `docs/SONGS.md` (REQ-009 to REQ-011).
- 2026-12-27: FEAT-009. Modern key layout and two others, five driving presets, back on the road, driving by itself, the last drive kept, right-stick and touch steering, full screen (REQ-030 to REQ-034). Players who never changed the first keys move to the modern layout.
- 2026-12-27: FEAT-010. 3D showroom, also from the pause menu (REQ-035 to REQ-037).
- 2026-12-27: Audit of FEAT-003, FEAT-009 and FEAT-010: all twelve findings fixed, including a car left behind in the showroom, a car that won't load trapping the player there, a station that stayed silent after one failed download, and being put back in front of fast traffic. `npm run test:game` now covers them.
- 2026-12-27: FEAT-011. New logo and mark, a menu over live scenes with a route line to start from, reworked pause, settings and loading screens (REQ-038 to REQ-040).
- 2026-12-27: FEAT-012. The windscreen shows the place: road film, salt, dust, frost, snow, pollen and mist, cleared by wipers, rain and defog (REQ-041, REQ-042).
- 2026-12-27: Audit of FEAT-011 and FEAT-012: ten findings, all fixed, including a wiped arc that ended up dirtier than the glass around it and text cut off on phones.
- 2026-12-27: Lyrics rewritten in `docs/SONGS.md`. Epidemic Sound shortlist in `docs/EPIDEMIC_SHORTLIST.md`. Plan for skies and places in `docs/WORLD_PLAN.md`, FEAT-013 and FEAT-014 drafted.
- 2026-12-27: FEAT-015. Tyres stand on the road instead of in it, traffic too. Wheels lock, spin and blur, the inner front wheel turns further, tyres cast a shadow and leave marks, smoke and snow tracks (REQ-051 to REQ-053).
- 2026-12-27: FEAT-016. Every player car answers, leans and settles in its own way: turn-in runs from 158 ms in the concept to 425 ms in the truck, where it was 200 to 283 (REQ-054, REQ-055).
- 2026-12-27: Live at https://midnight-express-one.vercel.app. A push to `main` updates it (ADR-015).
- 2026-12-27: FEAT-017. New phone controls: arrows left, pedals right, the rest along the top as icons. Fingers can slide between arrows. Full screen lying down, a lighter start and fewer traffic cars on phones (REQ-056 to REQ-058).
- 2026-12-27: FEAT-018. Downtown: a whole city to drive in, with Cruise, Blitz, Checkpoint and Circuit, five rivals, traffic lights, pedestrians who step out of the way, a broken bridge to jump, and a map. No police and no damage (REQ-059 to REQ-064, ADR-016). Fixed before release: an expressway mode started after a city race stopped with an error.
- 2026-12-27: Audit of FEAT-017 and FEAT-018: ten faults fixed. Rivals keep to the streets and bridges and free themselves, a result survives switching apps, damaged saved courses and times no longer break events, Keep driving around stays where you are, the countdown shows 3, less traffic takes effect at once, and rain, radio and splashes no longer leak between modes.
- 2026-12-27: FEAT-019. Rooms: up to six friends drive or race Downtown together, found by a code of four letters or a link. Players connect directly, with a small server on Vercel to introduce them. No other traffic in a room. `npm start` runs the same server (REQ-065 to REQ-067, ADR-017).
- 2026-12-27: Audit of FEAT-019: ten faults fixed. Everyone agrees on the host by a number that travels with the player, news said during a reconnect is said again, a pause in the countdown wins nothing, killed tabs leave the room, and each address has limits on codes, rooms and lines.
- 2026-12-27: FEAT-020. 19 tracks by real artists from ccMixter, CC BY 3.0, fill Velvet, Block 96, Warehouse, Parade and Gold Mile. Makers are named on the radio, in the menu and in CREDITS.md. Long tracks are fetched before they are needed, and only two are kept ready (REQ-068 to REQ-070).
