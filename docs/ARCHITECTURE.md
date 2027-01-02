---
last_verified_commit: 0e67c4a
last_verified: 2026-12-26
---
# Architecture

Stack: see SPEC.md Tech stack.

*Plain version:* the game believes the road is perfectly straight. Bends and hills are added at the last moment, when the picture is drawn. That keeps driving and collisions simple and exact.

| ID | Component | Allowed imports |
| --- | --- | --- |
| COMP-01 | Core: maths, road shape, shared shader code (`js/core.js`) | three |
| COMP-02 | World: places, route, terrain, scenery (`js/world.js`, `landmarks.js`, `footing.js`, `scenery.js`, `names.js`) | COMP-01, three, GLTFLoader |
| COMP-03 | Sky: skies, weather, sun, rain and snow (`js/sky.js`, `js/skyline.js`) | COMP-47, COMP-01, three |
| COMP-04 | Car: player car, physics, collisions, interior, glass (`js/car.js`) | COMP-01, COMP-11, COMP-17, COMP-18, COMP-44, COMP-45, COMP-46, three |
| COMP-05 | Traffic: traffic cars and their lamps (`js/traffic.js`), and how two cars part (`js/shunt.js`) | COMP-48, COMP-01, COMP-13, COMP-14, three |
| COMP-06 | Picture: art styles, bloom, grading (`js/post.js`) | COMP-01, three |
| COMP-07 | Audio: engine, weather sound, radio (`js/audio.js`) | COMP-01 |
| COMP-08 | Interface: menus, HUD, console, debug menu, benchmark run, start-up trouble (`js/ui/`, one file for each screen, put together in `js/ui/ui.js`; `js/modes.js`, `js/bench.js`, `js/stopped.js`) | COMP-01 to COMP-07, COMP-11, COMP-12, COMP-14, COMP-15, COMP-16, COMP-19, three |
| COMP-09 | Game: modes, cameras, input, frame loop (`js/main.js`) | all |
| COMP-11 | Driving model: engine, tyres, steering, setups (`js/drive.js`). Pure numbers, no graphics | none |
| COMP-12 | Controls: actions, keys, gamepad shaping (`js/controls.js`), and the HUD reading (`js/hud.js`) | none |
| COMP-13 | Motion: turns fixed steps into even movement on screen (`js/motion.js`) | none |
| COMP-14 | Quality: graphics modes, automatic choice, frame rate (`js/quality.js`) | none |
| COMP-15 | Showroom: the car-picking screen (`js/car/showroom.js`, `js/carousel.js`) | COMP-01, COMP-06, COMP-44, three |
| COMP-16 | Menu logic: which scene to show, the route line (`js/menu.js`) | none |
| COMP-17 | Glass: what builds up on the windscreen and what clears it (`js/glass.js`) | none |
| COMP-18 | Wheels: steering angles, blur, when a tyre leaves a mark (`js/wheels.js`, pure numbers), and the tyre marks (`js/marks.js`) | COMP-01, three |
| COMP-19 | Touch: where the touch buttons go and what the fingers press (`js/touch.js`). Pure numbers | none |
| COMP-20 | City rules: map, free driving, traffic, pedestrians, events, rivals (`js/city/map.js`, `bump.js`, `roam.js`, `streets.js`, `people.js`, `race.js`, `rival.js`). Pure numbers | COMP-51, COMP-48, COMP-11 |
| COMP-21 | City picture: ground, buildings, crowd, birds, gates, map (`js/city/scene.js`, `crowd.js`, `birds.js`, `living.js`, `town.js`, `gate.js`) | COMP-52, COMP-47, COMP-48, COMP-01, COMP-02, COMP-05, COMP-20, three |
| COMP-24 | Breaking things: how cars fold and end, what flies off, police, the full map (`js/city/wreck.js`, `police.js`, `atlas.js`, `bits.js`, `js/car/crush.js`) | COMP-01, COMP-20, three |
| COMP-25 | The camera's work: smear, dark in corners, what a graphics mode allows, cake (`js/optics.js`) | — |
| COMP-26 | Cops and Robbers: the gold and the two sides (`js/city/heist.js`). Pure numbers | COMP-20, COMP-24 |
| COMP-27 | Damage on the expressway (`js/harm.js`) | COMP-48, COMP-01, COMP-24, three |
| COMP-28 | Cars to earn: what counts and what it opens (`js/deeds.js`). Pure numbers | — |
| COMP-29 | The player's own music: links, playlist files, YouTube's player (`js/music.js`, `js/channels.js`, `js/jukebox.js`) | COMP-07 |
| COMP-30 | Start: small first pictures, files kept on the device (`js/keep.js`, `sw.js`, `server/files.mjs`, `scripts/make-first.mjs`) | none |
| COMP-31 | Lamps of other cars (`js/lamps.js`, pure numbers) | none |
| COMP-32 | The great bridge and its strait (`js/strait.js`, pure numbers; drawn by `js/scenery.js` and `js/world.js`) | none |
| COMP-33 | The judge in rooms (`js/net/judge.js`, pure numbers) | none |
| COMP-34 | Techniques: the list, their names, and which of them a graphics mode allows (`js/tech.js`, pure numbers) | none |
| COMP-35 | Ground rules: the beach, the wash and the wear of snow, with their shader twins (`js/ground.js`, pure numbers) | none |
| COMP-36 | Light mix: what the six values do to paint, road, glow, sun, lamps and brightness (`js/light.js`, pure numbers) | none |
| COMP-38 | Cadence: how many refreshes each picture stays (`js/cadence.js`, pure numbers) | none |
| COMP-39 | Blast: stages, colours and pieces (`js/blast.js`, pure numbers; drawn by `js/city/bits.js`) | none |
| COMP-40 | NOS: the tank and its push (`js/nitro.js`, pure numbers) | none |
| COMP-41 | Classic cars: their rows in every table (`js/classics.js`, pure numbers) | none |
| COMP-42 | Gale: gusts and what flies in them (`js/gale.js`, pure numbers) | none |
| COMP-43 | Sound files: which there are, engine layers, levels, distance (`js/samples.js`, pure numbers; played by `js/audio.js`) | none |
| COMP-44 | Cabins: colours, dials, keys and where everything goes inside each car (`js/cabins.js`, pure numbers; drawn by `js/car/cockpit.js` from the shapes in `js/car/shapes.js`) | COMP-01, COMP-45, three |
| COMP-45 | Fittings: side mirrors, wipers, the edge of the windscreen (`js/fittings.js`, pure numbers; drawn by `js/car/cockpit.js`) | none |
| COMP-46 | Presets: help, slides and setup changes of each named way of driving (`js/presets.js`, pure numbers) | COMP-11 |
| COMP-47 | What needs drawing: who is in the picture, when light is worked out again, work in portions (`js/city/view.js`, pure numbers) | none |
| COMP-48 | City life: temper, what people do with props, poses, birds (`js/city/temper.js`, `life.js`, `folk.js`, `flock.js`, `wear.js`, pure numbers; drawn by `js/city/crowd.js` and `bits.js`) | COMP-20 |
| COMP-49 | Sunset Run: its stages, clock and end (`js/run.js`, pure numbers) | none |
| COMP-50 | Self-driver: which lane, how fast, which indicator (`js/pilot.js`, pure numbers) | none |
| COMP-51 | Police force: heat, duties, where they look (`js/city/heat.js`, pure numbers) | COMP-20 |
| COMP-52 | Buildings: what stands on each plot (`js/city/build.js`, pure numbers; drawn by `js/city/walls.js`) | COMP-20 |
| COMP-53 | Purse: money and parts for each car (`js/purse.js`, pure numbers; looks in `js/dress.js`; both drawn by `js/car/fitout.js`) | COMP-01, three |
| COMP-54 | Work: jobs, places to drive into, what happens there (`js/city/jobs.js`, `places.js`, pure numbers; `work.js`; drawn by `js/city/lots.js`) | COMP-01, COMP-20, COMP-48, COMP-53, three |
| COMP-55 | Air: helicopter and spikes (`js/city/air.js`, pure numbers; drawn by `js/city/heli.js`) | COMP-01, COMP-20, three |
| COMP-56 | Riders: cyclists, dogs, bus stops (`js/city/riders.js`, pure numbers; drawn by `js/city/beasts.js`), and street things (`js/city/things.js`) | COMP-01, COMP-20, COMP-48, three |
| COMP-57 | The Heights: land, road, tunnels (`js/city/hills.js`, pure numbers; drawn by `js/city/heights.js`) | COMP-01, COMP-20, three |
| COMP-58 | Film: replay, photos, lag test (`js/reel.js`, `js/lag.js`, pure numbers; `js/film.js`) | COMP-01, COMP-20 |
| COMP-59 | Level: points, goals, what opens when (`js/level.js`, pure numbers; shown by `js/ui/career.js`) | COMP-53 |
| COMP-60 | Song: its notes (`js/song.js`, pure numbers), played by `js/deck.js` on the radio's clock | COMP-01 |
| COMP-61 | Tapes: old cars, clues, restoring (`js/tape.js`, pure numbers; `js/city/oldcars.js` in the street; shown by `js/ui/tapes.js`) | COMP-20, COMP-53, COMP-60 |
| COMP-62 | Tale: story texts and the last drive (`js/tale.js`, pure words and numbers) | COMP-60, COMP-61 |
| COMP-37 | Settings: usual values, which page each belongs to, cleaning what was saved (`js/settings.js`, pure numbers) | COMP-11, COMP-12, COMP-14, COMP-19, COMP-20, COMP-28, COMP-34, COMP-36 |
| COMP-22 | Room server: who is in which room, passes messages on (`server/rooms.js`, `api/ws.js`) | ws |
| COMP-23 | Rooms in the game: finding friends, links between players, friends in motion, shared traffic and dents (`js/net/`) | COMP-20 |
| COMP-10 | Tools: local server, browser check, public build (`scripts/`) | Node, puppeteer-core |

Pure logic that a feature adds goes in its own small module (for example `js/bench.js`), so Vitest can test it without a browser.

## How a frame works
1. **Move.** Physics runs in fixed 1/120 s steps on two numbers: `s` (distance along the road) and `lat` (sideways). Collisions compare plain numbers.
2. **Bend.** A vertex shader moves every point onto the road's curve, a sum of sine waves. `bend(material, mode)` adds this to a material. Modes: `BEND` per vertex, `ANCHOR` for a rigid object, `FLIPY` for the player car.
3. **Draw.** Wet-road reflection, mirror view, world, then the player car.
4. **Finish.** Bloom, tone curve, grade, art style.

## Downtown
Downtown is flat and open, so the road bend is switched off (`flat()` in `js/core.js`). The player car keeps `lat` as metres east and `s` as metres north, and `yaw` may be any angle. `js/city/roam.js` runs the usual driving model as if the car pointed straight up the road and turns the result.

## Rules that are easy to break
- Every material in the world needs `bend()`, or it floats away on curves.
- Flat things on the road must bend per vertex, or they flicker against it on hills.
- `js/drive.js` moves the car; `js/car.js` handles collisions and drawing. Tests set `s`, `lat`, `v` and `yaw` on the player car directly, so the model reads them back at every step.
- Wheels hang from `chassis`, not `body`, so they stay on the road while the body leans.
- All scenery comes from one seed. Never call `Math.random()` for it.
- Tunnels hide the change between places. Keep `TUN` longer than the sight line.
- Skip the reflection and mirror passes until shadow maps exist, or WebGL reports a sampler mismatch.
- Recorded tracks carry 1 s of wrapped audio at each end. The loop runs inside it.

## Data
- `assets/*.glb`: models, measured and scaled to metres. Measurements are in `assets/cars.json`.
- `assets/radio/*.mp3`: one track per station.
- `localStorage` key `mx-settings`: the player's settings. Nothing else is stored.

## Test hook
`window.game` offers `state()`, `advance(seconds, input)`, `frame()`, `set()`, `view()` and `scene({place, mode, style, view, s, hour, weather})`. Adding `?test=1` stops the live loop. There is no other API, so this project has no `API.md`.

## Source of truth
| Question | Look in |
| --- | --- |
| What should it do? | `docs/PRODUCT.md`, then the feature file |
| Is a feature done? | `node .claude/harness/harness.mjs status` |
| Why was it built this way? | `docs/DECISIONS.md` |
| What does it do today? | the code |

## Known limits
- The scripts that converted the original models and built the sound files are not in this repo. A new car needs them rebuilt.
- Oncoming traffic does not react to anything, because the median can't be crossed.
- Trees are flat cutouts that face the camera, and can look flat from high up.
- Source files use very long lines. Split what you touch; don't reformat whole files.
