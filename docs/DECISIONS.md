# Decisions

Append-only. Supersede, never edit.

## ADR-001 — Straight world, bent in the shader
- Context: collisions, traffic and wet-road reflections all get harder on a curved road.
- Decision: simulate a straight road and bend it only when drawing.
- Alternatives: a real curved mesh with spline physics.
- Consequences: exact, cheap collisions. Every new material must go through `bend()`.

## ADR-002 — Real authored car models
- Context: two earlier versions built cars from boxes in code and looked wrong.
- Decision: use CC BY 4.0 models, measured and scaled before they are placed.
- Alternatives: cars modelled in code; AI-generated models.
- Consequences: credits must ship with the game (`CREDITS.md`). The models take most of the download.

## ADR-003 — Collisions never cost points
- Context: the owner asked for no score deduction.
- Decision: a hit costs speed only.
- Alternatives: smaller penalties.
- Consequences: Sunset Run gets its tension from the clock, not from punishment.

## ADR-004 — Plain modules, no React, no build step
- Context: the whole screen is redrawn many times a second, which React does not help with.
- Decision: ES modules, with three.js vendored in the repo.
- Alternatives: React Three Fiber; a Vite project.
- Consequences: any static host works. A React or Next.js site can still embed the page.

## ADR-005 — Recorded radio with a generated fallback
- Context: the owner asked for proper tracks.
- Decision: one ElevenLabs track per station, looped. A generated tune plays if the file can't load.
- Alternatives: generated music only; licensed music.
- Consequences: extra tracks cost money, so each purchase needs the owner's yes.

## ADR-006 — Built features are a baseline, not harness features
- Context: the harness locks tests that fail first. Finished code can't produce an honest failing test.
- Decision: v0.1 is recorded in `docs/PRODUCT.md` and guarded by `npm test` and `npm run test:game`. Only new work gets a `FEAT` file.
- Alternatives: write feature files for finished work and fake the red step.
- Consequences: `harness regress` does not cover the baseline. Run both checks at every gate.

## ADR-007 — A tyre model per car, with help on top
- Context: one shared formula made every car feel alike, and two stacked delays made steering slow.
- Decision: simulate front and rear tyres, weight and engine power per car in `js/drive.js`. Steering help sits on top and can be turned down. Tyres grip nearly twice as well as real ones, so lane changes feel quick at cruising speed.
- Alternatives: raise the old numbers; a physics engine.
- Consequences: handling is tested without a browser. Real figures can't be copied straight in, because grip is scaled.

## ADR-008 — Draw between steps, and steer by turn rate
- Context: steps of 1/120 s never line up with a screen. At a steady 100 km/h the picture moved at 51 to 150 km/h from frame to frame at 60 Hz, and the old steering help jolted the car sideways.
- Decision: draw everything on the road between its last two steps. Steering help first picks a turn rate, then the wheel angle that holds it, with values found by searching all eight cars for the calmest wheel that still changes lane within 0.9 s.
- Alternatives: one step per frame (the car would drive differently on every screen); more steps a second (less jitter, never none).
- Consequences: the picture is up to 1/120 s behind the driving. Anything new that moves on the road must remember its last step.

## ADR-009 — Graphics modes as a table, and automatic tries again
- Context: one hidden three-step level gave no choice, and a machine that dropped once could stay low.
- Decision: four modes in `js/quality.js`, each asking for at least as much as the one before. Automatic moves down quickly, moves up after a calm while, and waits three times longer after each try that fails. It stops at Quality; Ultra is only by choice.
- Alternatives: changing only the picture size; guessing from the name of the graphics card.
- Consequences: a new effect needs a value in the table. On an uncertain machine automatic may dip once or twice before it settles.

## ADR-010 — Presets sit between the car and the player's own setup
- Context: driving help and car setup were two separate sets of controls, and most players want one choice.
- Decision: a preset sets the assists and multiplies the setup. The player's own changes to a car stay underneath and are never overwritten. Touching an assist turns the choice into "own".
- Alternatives: presets that write into the setup sliders.
- Consequences: a car's factory values are only seen unchanged in Balanced.

## ADR-011 — The showroom borrows the player car models
- Context: a second copy of eight cars would double the memory.
- Decision: the showroom moves the real models onto its stands and gives the chosen one back on leaving. It turns the car, not the camera, so light moves over the paint.
- Alternatives: separate display models; pictures.
- Consequences: nothing on the road may be drawn while the showroom is open.

## ADR-012 — The menu builds its scenes, and the glass remembers
- Context: the menu showed one scene for every mode, and the windscreen only knew about the weather.
- Decision: the menu loads the real place and look of a mode once the choice has rested for a third of a second. The windscreen keeps two amounts of every mark, inside and outside the wiper arc, in `js/glass.js`, and the shader only draws them.
- Alternatives: recorded pictures for the menu; dirt textures per place.
- Consequences: a new place needs a row in `js/glass.js`, or its glass stays plain.

## ADR-013 — Axles have their own speed, and the road has a height
- Context: every wheel turned with the car, so nothing could lock, spin or mark the road. The road surface lay 2 cm above where cars stood and cut the bottom off every tyre.
- Decision: `js/drive.js` gives each axle a tread speed that the brakes, throttle and handbrake can pull away from the car's speed. It changes how wheels look and what they leave behind, not how the car is pushed: grip limits stay where they were. `ROAD.top` is the height everything with tyres stands on.
- Alternatives: full wheel dynamics with slip curves, which would undo the search behind ADR-008.
- Consequences: anything new that stands on the road uses `ROAD.top`.

## ADR-014 — Character lives in four numbers per car
- Context: the steering help hid the differences between cars, and six of eight turned in within 17 ms of each other.
- Decision: each car has `answer`, `swing`, `rock` and `bite` beside its size and weight, and front-drive cars run wide under throttle. `answer` fades as steering help is turned down, so in Raw the weight and tyres speak for themselves.
- Alternatives: separate steering constants per car.
- Consequences: a new car needs these numbers. `tests/acceptance/feat-016-character.test.js` says whether it is different enough and still calm.

## ADR-015 — Vercel serves the game from main
- Context: the owner asked for the game on Vercel. It is plain files with no build step.
- Decision: the Vercel project `midnight-express` follows this repo. A push to `main` goes live, any other branch gets a preview address. `vercel.json` sets caching and keeps tests, docs and tools out of the public copy.
- Alternatives: GitHub Pages, which cannot run the small room server that racing with friends needs.
- Consequences: merging to `main` is a release. It stays the owner's call.

## ADR-016 — Rivals and friends are welcome, strangers and stored data are not
- Context: racing opponents, multiplayer and a server were non-goals. On 2026-12-27 the owner asked for a city mode like Midtown Madness and for racing friends in a room.
- Decision: Downtown has rivals and rooms. A room lives only in memory, has no accounts and stores nothing. A crash still costs nothing but speed, and pedestrians cannot be hit.
- Alternatives: a separate game, which would split the cars, sound and weather in two.
- Consequences: "No punishment" stays a non-goal to break. The expressway modes stay as they are.

## ADR-017 — The server introduces, the players carry the race
- Context: on Vercel two players of one room can reach different copies of a function, and every connection ends when the function's time is up. A shared store would need an account with another company.
- Decision: a room lives in the memory of one copy. A player who does not find the code tries again on a new connection. Once in, players open direct links to each other, and positions, gates and finishes go over those. The server passes the same messages on for players whose networks do not allow a link. In a room there is no other traffic, because every player's own would differ.
- Alternatives: Redis, which is right when many rooms run at once; a server that runs the race, which costs money for as long as anyone drives.
- Consequences: friends in a room can learn each other's internet address, as in any direct call. Each player's own game says when it passed a gate, which is fine among friends and not for strangers.
- Added after the audit: each player keeps a number from their first arrival, and the lowest is the host, so every copy of the server sorts them alike. A player whose host is on another copy asks again every few seconds until the room is one.

## ADR-018 — Cars break in Downtown
- Context: ADR-016 kept damage out. On 2026-12-27 the owner asked to be able to trash cars totally, with more to destroy, just like Midtown Madness.
- Decision: in Downtown every car has damage at its four corners, folds where it was hit, and ends as a wreck. The player gets a fresh car after a moment and keeps the place in the event. Lamps and signals snap. Police chase whoever breaks things near them, and give up. Damage and police each have a switch. Pedestrians still cannot be hit, no points are lost, and the expressway stays as it was.
- Alternatives: damage everywhere, which would break the calm of Journey; ending the event on a wreck, which punishes.
- Consequences: this replaces the "damage" part of ADR-016. In a room each player sees their own damage and their own broken things; friends' cars look whole.

## ADR-019 — Movement smears in one pass, from depth
- Context: the owner sent a reel that switches on twelve graphics techniques one by one and asked what the game was missing. Seven were there. Missing: motion blur, dark in corners, light standing in the air, and snow that glows, flies, takes tracks and sticks.
- Decision: the finished world is read once more with its depth. Every point is followed back to where it was one frame ago, by the camera's movement and, for the nearest cars, by theirs. The player's own car stays sharp. Corners darken from the same depth at half size. Performance does neither, Balanced only smears.
- Alternatives: writing a movement picture for every object, which doubles the drawing; blurring from the middle of the screen outwards, which smears cars that keep pace.
- Consequences: the depth of the main picture is kept, so it costs memory. The coarse pixel styles go without. This does the dark in corners that FEAT-002 planned as REQ-005.

## ADR-020 — In a room every car has one keeper
- Context: ADR-017 left rooms without traffic, because every player's own would differ. On 2026-12-27 the owner asked for traffic, police and shared damage in rooms.
- Decision: each game drives the traffic and police it brought in, and tells friends within 200 m about them nine times a second. Friends who are close share the usual number of cars between them. A knock is told to the keeper, who decides what comes of it. Dents of a player's own car and the numbers of broken props are told too. The host's clock sets the traffic lights.
- Alternatives: the host drives all traffic, which costs one player's connection up to six times as much and stops everything when the host leaves; a server that drives it, which costs money for as long as anyone plays.
- Consequences: this replaces "no other traffic in a room" in ADR-017 and the last line of ADR-018. When a player leaves, the cars they kept leave too. Without a direct link friends hear about traffic a third as often.

## ADR-021 — Cars break everywhere, and it shows in the driving
- Context: ADR-018 kept damage to Downtown. On 2026-12-27 the owner asked for the damage that was missing outside it, with GTA 6 as the reference for destruction.
- Decision: the expressway uses the same damage as Downtown. Bent corners pull the steering and cost power, but the car always gets home. Bumpers fall off, the bonnet springs open, wrecks burn and go up, and that pushes cars near them. People run first, and still cannot be hurt. While the player's car is a wreck the clock of the mode stands still, so a crash costs neither points nor time.
- Alternatives: parts as real bodies with joints, which needs a physics engine; damage that ends the drive, which punishes.
- Consequences: this replaces "the expressway stays as it was" in ADR-018. Journey can be kept calm with the damage switch.

## ADR-022 — Own music comes by link or file, without accounts
- Context: on 2026-12-27 the owner asked for ways to connect one's own playlists.
- Decision: a link from Audius plays through the car radio, because Audius lets any program play its tracks if it gives its name and names the maker. YouTube plays in YouTube's own player, visible, at least 200 by 200 pixels, with nothing over it, and pauses when it is hidden. Internet radio, M3U and PLS links and the player's own files play too. For Spotify, Apple Music, Deezer, Tidal, Amazon Music and SoundCloud the radio goes quiet and the player uses their own app.
- Alternatives: signing in with Spotify, whose developer policy does not allow games; Apple Music, which needs a paid developer account; a server that passes music on, which nobody has the rights for.
- Consequences: these services see the player's internet address. Nothing about the music is sent to the game's own server. On pages that block other sites, such as a preview inside another page, only files work.

## ADR-023 — The game is kept on the device, by content
- Context: on 2026-12-27 the owner asked for shorter loading and caching. A repeat visit still asked the server about 124 files, and a day after a release the browser could mix old pictures with new code.
- Decision: `sw.js` keeps files under a print of their contents. `files.json`, made by `server/files.mjs` when Vercel releases, says which print each file has now. A visit asks for that list first, for at most 2.5 seconds, then fetches only what is new. The page itself starts with small copies of the big pictures and three traffic cars, and brings the rest while the menu is open.
- Alternatives: a bundler, which would end "no build step" for everyone who works on this; long cache times with names that change, which needs the same bundler.
- Consequences: `node scripts/make-first.mjs` after adding a module or changing a big picture; a test says so when it was forgotten. If `sw.js` ever has to go, release one that deletes its caches first.

## ADR-024 — Draw less, then make it up
- Context: the cost of a frame grows with the points drawn. Lighter modes drew 70 to 90 % of each side and let the browser stretch the result, which looked soft.
- Decision: the finished picture is drawn up to the screen in one pass that weighs twelve neighbours along the edge they form, holds the result between the nearest four, and sharpens a little. The lighter modes draw fewer points for it. The coarse pixel styles go without.
- Alternatives: gathering detail over several frames, which smears at speed and needs movement for every object; AI upscalers, which browsers do not offer.
- Consequences: Performance has no edge smoothing, so it is sharpened less.

## ADR-025 — Bodywork and life are counted apart for the player's car
- Context: one number stood for dents and for how much a car had left, so what looked right on traffic cars ended the player's car in two or three crashes.
- Decision: a blow bends the player's car as before but takes only part of it from its life: 30 % for another car, a quarter for a blast, a fifth for a lamp. Walls count in full from 70 km/h, which REQ-071.a fixes. No blow takes more than 34.5 %. After six seconds of quiet, life comes back. Traffic cars take 60 % more from the player.
- Alternatives: a tougher car on every count, which would hardly dent; no wrecks for the player, which the owner asked for earlier.
- Consequences: `ownBlow` is the only way the player's car takes damage.

## ADR-026 — Players judge each other, and only on strong evidence
- Context: on 2026-12-27 the owner asked for anti-cheat. Rooms have no server that drives the race (ADR-017), so each player's game reports its own gates and finish.
- Decision: every game keeps nine seconds of where it saw each friend. A gate or a finish that this rules out does not count there, and the player is told once. When the connection was too poor to say, it counts. The debug menu stays shut in a room.
- Alternatives: a server that runs the race, which costs money for as long as anyone drives; locking down the page, which a browser does not allow.
- Consequences: someone who changes their own game can still fool themselves, and a clever one can drive a bit better than their car. Earned cars stay on the device and are taken on trust, because they give nobody else anything.

## ADR-027 — The page says what it may run
- Context: SEC-06 was open, and the game now plays music from other sites.
- Decision: `vercel.json` sends a Content-Security-Policy: scripts only from the game itself, the two small ones inside the page named by their print; frames only from YouTube's player; sound and lists of songs from any https address, because the player chooses it. `sw.js` hands the same rules out with the page it keeps. A seat in a room carries a seal when `ROOM_SECRET` is set, so nobody can make up being first.
- Alternatives: a list of music sites, which would break internet radio.
- Consequences: after changing a script inside `index.html`, run `node scripts/make-rules.mjs`; a test says so when it was forgotten.

## ADR-028 — Lit fog is walked through at a quarter of the size
- Context: lamp beams were cones laid over the picture. They looked flat from below and did not fade behind things.
- Decision: a pass after the scene walks from the eye through the fog in 10 to 22 steps and adds up what street lamps and the player's headlights throw on it. It works from formulas for where lamps stand, at a quarter of the picture's width and height, and is spread back along edges in depth. It is skipped when the air is clear or nothing shines. Performance and Balanced keep the cones.
- Alternatives: fog in a 3D texture, which costs more memory and setup; shadows in the fog, which would double the cost.
- Consequences: a new kind of lamp needs its place told to `lit()` in `js/post.js`.

## ADR-029 — Shore and snow follow one set of formulas
- Context: the ground is shaped in shaders, while trees, landmarks and tests ask for it in JavaScript.
- Decision: `js/ground.js` holds the beach, the wash and the wear as plain formulas, once for each side, side by side. Every rhythm fits a whole number of times into 4,096 m and one hour, because the road's numbers and the clock start again there.
- Alternatives: a wave simulation, which nobody would see from a moving car.
- Consequences: change both halves together.

## ADR-030 — Shine is limited in one place
- Context: glare had been fixed material by material, and came back with every new one.
- Decision: `bend()` in `js/core.js` adds one line to every lit material: thrown-back light times a factor from the light mix, then capped below the brightness at which glow begins. `js/light.js` holds the six values and what they mean. Cars, glass and the world each have their own factor.
- Alternatives: lower values per material, which did not last; a tone curve for the whole picture, which also dulls lamps.
- Consequences: a new material is calm by itself. `envMapIntensity` has no effect on light from the whole scene in this three.js version, so use `fill` or the factors.

## ADR-031 — Pictures are held for whole refreshes
- Context: the owner felt lag at 60 although the average was right. On a 144 Hz screen a limit of 60 held pictures for two refreshes, then three; a machine just short of the screen's rate alternated between one and two.
- Decision: `js/cadence.js` counts refreshes on a grid and holds every picture for the same number. A limit means the nearest rate that divides the screen evenly (144 gives 72, 165 gives 55). Too many late pictures move it to the next slower even rate; faster ones are tried again, each failure doubling the wait. While automatic graphics can still draw less, that comes first.
- Alternatives: a fixed 60 with blended pictures, which smears; leaving it to the browser, which is what caused it.
- Consequences: `Pacer` and `EvenClock` stay in the code for their locked tests, but the game no longer uses them.

## ADR-032 — Classic cars live in a table of their own
- Context: the locked test of FEAT-027 counts seventeen cars in `CARS`, and changing a locked test is the owner's call.
- Decision: `js/classics.js` holds all rows of the five classic cars; `GARAGE` in `js/car.js` joins both tables, and the game reads only `GARAGE`.
- Alternatives: reopening FEAT-027 to add the rows to `CARS`.
- Consequences: a new classic car is one entry in one file. If the owner reopens FEAT-027, the tables can be merged.

## ADR-033 — Effects come from sound files, with the code sounds behind them
- Context: the owner found the sounds hard and dated. They were built from raw waves and noise bursts.
- Decision: 68 short files in `assets/sfx`: free recordings (CC0), layered and brought to one loudness, and engine loops computed from a model of cylinders and pipes at four engine speeds. They load after the first click. Engine, road, effects and radio have a level each, and a blast lowers the rest for a moment.
- Alternatives: a paid library, whose raw files may not lie in a public repository; paid generation, which needs the owner's yes.
- Consequences: a sound whose file is missing falls back to the old one. The files were built outside this repo; `assets/sfx/list.json` names every source.

## ADR-034 — The player's own set borrows the real controls
- Context: the owner finds the settings a hindrance.
- Decision: settings open on "My set": six settings, up to twelve, chosen with a star. The set moves the real control out of its page and back, so there is one control for each setting. Pages show at most seven settings, the rest is under More.
- Alternatives: copies of the controls, which can disagree.
- Consequences: a new setting needs `data-pin` in `index.html` and a name in `PINS`.

## ADR-035 — Cabins are built in code, to each car's measure
- Context: the owner wants interiors that look real. The models come with a few hundred coarse triangles inside, all different, and free models with a detailed cabin do not exist for these 22 cars.
- Decision: `js/cabins.js` holds colours and layout, `js/car/cockpit.js` builds the parts from measurements taken off the model: glass, steering wheel, inner door skin. The model's own dashboard, front seats and door cards are hidden while somebody sits inside, and stay for the view from outside. Parts are made the first time a car is entered. The dashboard is one surface that swells over the dials and in the middle; nothing is stuck onto it, because the owner found separate boxes blocky.
- Alternatives: modelling 22 interiors by hand; one interior stretched to fit.
- Consequences: about 100,000 triangles in some 20 draws, only in the cockpit view. A new car needs a row in `CABINS` and in `MIRRORS`. Model points are stored interleaved: read them with `points()`, never from the raw array.

## ADR-036 — A slide is held inside an angle, not prevented
- Context: Raw and Drift had little steering help, and a keyboard steers fully or not at all. Half a second of handbrake spun the car.
- Decision: those presets carry `slide`: `catch`, `tail` and `loose`. Inside `tail` the tyres speak for themselves; beyond it the slide is scrubbed off, and letting go of the steering hands the wheel to the same controller that steering help uses. The player's own mix is caught the more, the less help it has.
- Alternatives: more steering help, which takes the slide away as well.
- Consequences: Cruise, Balanced and Sport carry no `slide` and drive as before.

## ADR-037 — Pedestrians can be run over, if the player wants that
- Context: until now pedestrians always got away (ADR-016, FEAT-018, FEAT-021). On 2026-12-27 the owner asked to be able to run them over, with funny gore.
- Decision: a setting with three choices. Gore is the usual one: red jelly, a pair of shoes and a small ghost. Tumble: they fly, get up and shake a fist. They get away: the old rules, exactly, including that nobody leaves the pavement. The locked lines REQ-062.a, REQ-062.b and REQ-073.a describe that third choice, and their tests stay as they are.
- Alternatives: reopening the locked tests and dropping the old rules; realistic injuries.
- Consequences: it costs no points and ends no event. Police who see it give chase. In a room everybody has pedestrians of their own, as before.

## ADR-038 — One formatter for the code
- Date: 2026-12-28
- Decision: `js/` is formatted by Prettier with the settings in `.prettierrc.json` (160 wide), through `npm run format`. It is fetched when needed and is not a dependency.
- Why: 307 lines were longer than 400 characters, up to 1,331. Mistakes such as the wrong indicator sat in the middle of them, and every change showed up as a whole changed line.
- Cost: the code is about a tenth larger to download, and older line numbers no longer fit.

## ADR-039 — Blood instead of jelly
- Date: 2026-12-28
- Context: ADR-037 chose red jelly. The owner saw red balls on the road and asked for better.
- Decision: a short mist, drops that fly the way the blow went, and stains where they land. The shoes and the ghost stay, wounds stay out, and the three choices of the setting stay as they are. This replaces the word jelly in ADR-037, nothing else.
- Consequences: darker and less of a cartoon. "They fly" and "They get away" are one tap away in the settings.

## ADR-040 — One hit or two for the cars the player drives into
- Date: 2026-12-28
- Context: a wreck went up three to seven seconds after its end, and a single slow hit could be the end. The owner wants one hit at high speed, two when slow.
- Decision: `bash()` in `js/city/wreck.js`, at 70 km/h of closing speed. It covers every car the player drives into: rivals, police, traffic, Downtown and on the expressway. Cars that crash without the player keep the old rules and the fuse of REQ-089.b.
- Consequences: the strength of a model no longer matters for the player's hits, only the speed.

## ADR-041 — People and walls from free collections
- Date: 2026-12-28
- Decision: pedestrians come from the Microsoft Rocketbox avatars (MIT), 26 adults of 115, with 30 recorded movements, baked into three files of 1.8 MB together. Children are left out on purpose, because people can be run over. Walls come from CC0 photographs. Shop fronts with names of real shops were not used.
- Alternatives: more MakeHuman people with made-up movements; whole building models, which weigh far more than walls on simple forms.
- Consequences: all bodies lie in tables on the graphics card, so any mix of people takes three draw calls. A phone gets half of the cast.

## ADR-042 — Money that is never taken away
- Date: 2026-12-28
- Context: the owner wants jobs, money and upgrades, and has said from the start that a collision must never cost points. The non-goals rule out accounts and stored data on a server.
- Decision: money lies in the saved settings of the device (`purse`). It grows with jobs and shrinks only when the player presses a button or drives into a bay. A place takes its price or whatever there is, so nobody is ever turned away. Jobs exist only while cruising alone; the parts that can be felt do nothing in a room.
- Alternatives: fines, repair bills, a wallet on the server. All of them break a non-goal.
- Consequences: a player can edit his own savings. It harms nobody, because rooms ignore it.

## ADR-043 — The hills stand beside the grid
- Date: 2026-12-28
- Context: the owner wants curved streets, a hill district and a tunnel. The grid of Downtown is the base of traffic, police, events, maps and many locked tests.
- Decision: the grid stays as it is. West of it lies new land with one winding road, a chain of points every two metres (`js/city/hills.js`). It hangs between the streets at 300 m and 800 m, through two tunnels under the ring of houses. `ground()` answers for both. Rivals and police treat the road as one long piece between two junctions.
- Alternatives: bending the grid itself, which would have meant reopening a dozen features.
- Consequences: rooms see the hills too, because the land is worked out the same way everywhere. Events stay inside the grid.

## ADR-044 — Folders by what they do, as far as the locked tests allow
- Date: 2026-12-28
- Context: `js/` held more than fifty files side by side, and one of them held every screen. The owner asked for order. Locked tests name most of the other files by their path.
- Decision: `js/ui/` holds the interface, one file for each screen; `js/car/` holds what draws a car; `js/city/` and `js/net/` stay; `docs/notes/` holds lists that are not specs. The four modes moved to `js/modes.js`, so the interface no longer imports the whole game. The files that locked tests name stay where they are.
- Alternatives: moving everything and reopening the features whose tests name a path. That is the owner's call, and the player would notice nothing.
- Consequences: a new screen goes into `js/ui/`, and `js/` still has 54 files side by side.

## ADR-045 — Levels that only go up, and a switch that opens everything
- Date: 2026-12-29
- Context: the owner wants proper levels and more to put on a car, and also a way to have all of it at once. A collision must never cost points, and the non-goals rule out accounts.
- Decision: points lie in the saved settings of the device (`career`). No action has a negative worth. A level opens parts and looks for buying; the setting "Parts and looks" opens all of them for nothing, and what is fitted then stays. Kilometres the car drives by itself earn no points. Parts still do nothing in a room.
- Alternatives: levels that open modes or places, which would have locked away what players have now; points on a server.
- Consequences: a player can open everything in two clicks. It harms nobody, because rooms ignore it.

## ADR-046 — A story one can ignore, and a song made in code
- Date: 2027-01-02
- Context: the owner wants The Last Tape: a story of a lost album, told through old cars. Stems of one song are needed, which the free tracks on the radio do not have, and ADR-005 says paid tracks need the owner's yes.
- Decision: the song is notes in code (`js/song.js`), played by the game's own synth on one clock, with a level for each stem. The voice is a sung vowel made by filters, without words. The five classic cars are the old cars; they stay open to everyone. The story adds no clock and takes nothing away, and its station comes onto the dial only at its end.
- Alternatives: a recorded song in stems, better to hear but paid; new car models, which would have meant new assets; closing the classics until they are found, which takes away what players have.
- Consequences: the song is as good as the synth. Recorded stems can take its place later: only `js/deck.js` would change.
