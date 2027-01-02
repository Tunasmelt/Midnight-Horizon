---
last_verified_commit: 0e67c4a
last_verified: 2026-12-26
---
# Midnight Express — spec

## Intent
A slow, cozy driving game in the browser for someone who wants to relax behind the wheel. It passes through several cities and landscapes, with realistic cars and a working interior, and never punishes the player. The full product view is in `docs/PRODUCT.md`.

## Tech stack
Fixed. Changes go through an ADR in `docs/DECISIONS.md`.

| Part | Choice |
| --- | --- |
| Language | JavaScript ES modules, no TypeScript, no build step, no React |
| Rendering | three.js r184 on WebGL2, vendored in `vendor/` |
| Sound | Web Audio API |
| Unit and acceptance tests | Vitest (`npm test`) |
| Browser check | puppeteer-core with installed Chrome (`npm run test:game`) |
| Tools | Node 22.12 or newer |
| Hosting | Vercel, from `main` (ADR-015) |

## Terminology
One meaning per term. Code, tests, tickets and docs use these words and no synonyms. `harness analyze` fails if this table is empty.

| Term | Meaning | Not to be confused with |
| --- | --- | --- |
| place | One of the six landscapes (`BIOMES` in code) | level, map, biome |
| route | The ordered list of places in a drive | track, course |
| chunk | A 160 m stretch of seeded scenery | tile, segment |
| mode | Journey, Sunset Run, Drift Off or Downtown | game type |
| view | A camera position: cockpit, hood, chase, arcade or cine | mode, angle |
| art style | A finished look: modern, soft, ps2 or sixteen | theme, filter |
| technique | One graphics effect with an on/off switch in the debug menu | feature, shader |
| graphics mode | How much the game draws: Performance, Balanced, Quality or Ultra, or automatic | art style, quality tier |
| step | One 1/120 s move of the driving model | frame |
| frame | One picture on the screen | step |
| lean | The body tipping sideways in a turn | tilt |
| station | One radio channel with a frequency and a name | playlist |
| maker | The person or people who made a track | author, artist account |
| track | One recorded song | route, road |
| generated tune | Music composed in code, played when a track can't load | track |
| player car | A car the player can choose | traffic car |
| traffic car | A car driven by the game | player car, NPC |
| setup | One player car's adjustable driving values: power, brakes, grip and so on | settings, tuning |
| preset | A named way of driving that sets the assists and shifts the setup: Cruise, Balanced, Sport, Drift or Raw | mode, setup |
| layout | A ready-made set of keys | preset |
| smear | How far the picture blurs along its way while the camera moves. Players see it as "motion blur" | wheel blur |
| cake | Snow and dust that stick to the player car | mark, damage |
| great bridge | The suspension bridge across the strait on Saltline Coast, called Halcyon Bridge | landmark, ramp |
| judge | The part of a player's game that checks what a friend's game says against where the friend was seen | police, score |
| landmark | A one-off sight in a place, such as a bridge or a lighthouse | scenery, chunk |
| turn-in | How long a car takes to reach 90 percent of its turn rate after full steering | response |
| tyre mark | Rubber or a track that a wheel leaves on the road | mark |
| stop | One place on the route line in the menu, where a drive can start | stage, station |
| mark | Something the place leaves on the windscreen: dust, salt, grime, pollen, bugs, mist, frost or snow | logo mark |
| showroom | The 3D screen where the player picks a car | garage, menu |
| assist | Help the player can turn down: steering help, curve help, lane assist | cheat |
| action | Something the player can do that has a key or button, such as change view | command |
| HUD | The readouts drawn over the picture while driving | dash, console |
| event | One way to play Downtown: Cruise, Blitz, Checkpoint, Circuit or Cops and Robbers | mode |
| course | The start and the gates of one event | route |
| gold | What the two sides in Cops and Robbers fight over | score |
| side | Cops or robbers | team, room |
| bank | Where the gold starts and where cops bring it | gate |
| hideout | Where robbers bring the gold | gate |
| keeper | The player in a room whose game drives a certain traffic car | host |
| plan | The city as flat shapes, from which both maps are drawn | full map, course |
| gate | A lit column in a street that an event asks the player to drive through | stop, checkpoint |
| rival | A car driven by the game that races the player in an event | traffic car |
| skill | How good the rivals are: Easy, Usual or Hard | level, mode |
| hint | The short text at the start of a drive that says what to press | toast, news |
| build | How tall and how broad somebody in the street is | model |
| pedestrian | A person walking in Downtown. The player chooses whether they can be run over | NPC |
| temper | How a traffic car's driver feels: neutral, or angry for a while | aggression, health |
| umbrella | What pedestrians carry in the rain | roof |
| gore | Blood, shoes and a ghost: what is left of a pedestrian who was run over | damage, wreck |
| blood | Drops that fly and the stains they leave when a pedestrian is run over with gore on | jelly |
| cast | The different people pedestrians are drawn from, each of a kind: walker, office, cook, builder, courier, doctor, officer, runner | model, NPC |
| heat | How badly the police want the player, in levels from one to five | score, chase |
| duty | What one police car does in a chase: chase, wait ahead, come down a street beside, block the road, or search | role |
| bash | The player driving into another car. Fast, one is the end of it; slow, two | crash, blast |
| plot | A piece of ground in Downtown that one building stands on | block, house |
| plate | The corner map with its rounded corners | circle |
| flock | Birds that peck, fly up together and settle again | crowd |
| ramp | A slope to jump from | bridge |
| damage | Dents, cracked glass, bent steering, smoke and in the end a wreck. It never costs points | score, hit |
| wreck | A car that has had enough damage and no longer drives. The player gets a fresh car after a moment | dent |
| prop | A thing in the street that gives way when a car hits it: a bin, a stall, a lamp | scenery, solid |
| police | Cars that chase a player who breaks things in front of them, until they lose sight | rival |
| marker | A spot the player sets on the full map; the arrow then points to it | gate |
| full map | Downtown on the whole screen | corner map |
| corner map | The small round map in the HUD | full map |
| room | Up to six players who drive Downtown together, found by a code of four letters | event |
| host | The player who may start an event in a room | server, owner |
| friend | Another player in the same room | rival, pedestrian |
| link | The direct connection between two players in a room | room, server |
| touch button | A button on the screen for playing without keys: an arrow, a pedal or one along the top | key |
| pedal | The touch button for going or braking | arrow |
| shine | How strongly a surface throws light back: paint, glass, wet road, windows | glow |
| glow | The soft light round a lamp or the sun in the picture ("bloom" in code) | shine |
| glare | How big and blinding the sun looks, and its rays | glow |
| light mix | The six values for shine, glow, glare, lamps and brightness: Matt, Calm, Glossy or your own | art style, graphics mode |
| page | One of the five groups of settings | tab |
| row | One setting on a page: its name on the left, its control on the right, its star at the end | line |
| set | The short list of settings a player has picked, shown first ("My set") | page, preset |
| cadence | How many refreshes of the screen each picture stays | frame rate |
| blast | A wreck going up: flash, fireball, ring, pieces, smoke | crash |
| burnt patch | What a blast leaves on the ground | tyre mark |
| NOS | A strong push for a few seconds from a tank that fills again | throttle |
| classic car | One of five older cars with invented names (`js/classics.js`) | traffic car |
| hurricane | The strongest weather: gusts, slanting rain, flying branches | storm |
| gust | A push of wind that comes and goes | weather |
| cabin | The inside of a player car: dashboard, dials, seats, doors | interior |
| dial | A round instrument with a needle | gauge |
| key | A part of the dashboard that can be clicked | button |
| slide | The car moving partly sideways, tail out | drift (the preset) |
| layer | One recording of an engine at one engine speed; several are mixed | track |
| sound file | A short recording for an effect, an engine or the weather | track |
| wear | How far the snow in one lane has been driven away, from untouched to bare | tyre mark |
| wash | How far a wave runs up the beach at a moment | tide |
| caustics | Light patterns that waves throw on the floor of shallow water | reflection |
| console | The pull-up panel for radio, climate, wipers and lights | HUD, menu |
| edge case test | A check in the debug menu that runs against the live game | acceptance test |
| benchmark run | A fixed, repeatable drive that measures frame time | edge case test |
| frame budget | The longest a frame may take: 16.7 ms for 60 fps (proposed) | frame rate |
| job | A piece of work Downtown: a ride, a delivery or a getaway | event, mission |
| offer | A job that waits for the player in a ring on the street | gate |
| ring | The low circle of light in which a car stops for a job | gate |
| part | Something bought for one car: seen, felt or both | setup, preset |
| bay | The spot of a petrol station, car wash, paint shop or drive-through where the car stands | lane |
| hiding place | An alley, a roof or a tunnel in which the police lose sight of the car | cover |
| spikes | A strip a police car throws across the road; it takes the tyres | barrier |
| cyclist | Somebody on a bicycle in the street | person, rival |
| bus stop | The spot beside a shelter where a bus stops | bay |
| Heights | The hills west of the city with their winding road | place, terrain |
| lookout | The spot at the top of the Heights to stop at | view |
| reel | The last seconds of a drive, kept for the replay | benchmark run |
| replay | Watching the reel, with film cameras or one's own | benchmark run |
| photo mode | Time stands still and the camera walks round the car | view |
| lag test | Four short drives Downtown that show what is slow | benchmark run |
| pad | Level ground under a landmark, running out into the land | bay |
| lining | The inner wall of a tunnel, 1.6 m from the road | barrier |
| cover | How much of the sky a tunnel hides, 0 to 1 | hiding place |
| look | How one car is dressed: finish, wheels, windows, colours | part, preset |
| level | How far a player has come; opens parts and looks | stage, graphics mode |
| goal | One of three things to drive for, paid when met | event, job |
| channel | A link the player put on the dial | station |
| auto drive | The car drives itself until the player takes over | Drift Off |
| old car | One of five worn classic cars that stand Downtown with a tape inside | traffic car, wreck |
| tape | What an old car holds: one stem of the song, and a piece of the story | track, channel |
| stem | One of the five strands of the song: drums, bass, chords, melody, voice | layer, track |
| restore | To wash, mend and paint an old car | part, look |
| last drive | The one drive through all six places that plays the whole song | route, event |

## Features
- FEAT-001 Benchmark run (see docs/features/FEAT-001.md)
- FEAT-002 Lighting and rock detail (see docs/features/FEAT-002.md)
- FEAT-003 Station tracks (see docs/features/FEAT-003.md)
- FEAT-004 Public release (see docs/features/FEAT-004.md)
- FEAT-005 Driving feel and car setup (see docs/features/FEAT-005.md)
- FEAT-006 Controls, HUD, menu and logo (see docs/features/FEAT-006.md)
- FEAT-007 Smooth motion and weight (see docs/features/FEAT-007.md)
- FEAT-008 Graphics modes and faster drawing (see docs/features/FEAT-008.md)
- FEAT-009 Modern controls, driving presets and small comforts (see docs/features/FEAT-009.md)
- FEAT-010 Showroom (see docs/features/FEAT-010.md)
- FEAT-011 New menu and logo (see docs/features/FEAT-011.md)
- FEAT-012 Glass that shows the place (see docs/features/FEAT-012.md)
- FEAT-013 Living sky (see docs/features/FEAT-013.md)
- FEAT-014 Places with character (see docs/features/FEAT-014.md)
- FEAT-015 Wheels that work (see docs/features/FEAT-015.md)
- FEAT-016 Eight cars, eight characters (see docs/features/FEAT-016.md)
- FEAT-017 Made for phones (see docs/features/FEAT-017.md)
- FEAT-018 Downtown (see docs/features/FEAT-018.md)
- FEAT-019 Rooms for friends (see docs/features/FEAT-019.md)
- FEAT-020 Tracks by real artists (see docs/features/FEAT-020.md)
- FEAT-021 Downtown, taken apart (see docs/features/FEAT-021.md)
- FEAT-022 A camera with a shutter (see docs/features/FEAT-022.md)
- FEAT-023 Cops and Robbers (see docs/features/FEAT-023.md)
- FEAT-024 Rooms full of life (see docs/features/FEAT-024.md)
- FEAT-025 A map that is right (see docs/features/FEAT-025.md)
- FEAT-026 Heavier crashes, everywhere (see docs/features/FEAT-026.md)
- FEAT-027 More cars, some of them earned (see docs/features/FEAT-027.md)
- FEAT-028 More music, and your own (see docs/features/FEAT-028.md)
- FEAT-029 Downtown has a street floor (see docs/features/FEAT-029.md)
- FEAT-030 Off in seconds (see docs/features/FEAT-030.md)
- FEAT-031 The player's car can take it (see docs/features/FEAT-031.md)
- FEAT-032 Lamps that look like lamps (see docs/features/FEAT-032.md)
- FEAT-033 The great bridge (see docs/features/FEAT-033.md)
- FEAT-034 Fair rooms and a locked door (see docs/features/FEAT-034.md)
- FEAT-035 Every screen, and twice is once (see docs/features/FEAT-035.md)
- FEAT-036 A plain word when it cannot start (see docs/features/FEAT-036.md)
- FEAT-037 Pedals beside the arrows (see docs/features/FEAT-037.md)
- FEAT-038 Shore, snow and leaves (see docs/features/FEAT-038.md)
- FEAT-039 Calm light (see docs/features/FEAT-039.md)
- FEAT-040 Settings in one place (see docs/features/FEAT-040.md)
- FEAT-041 Even frames (see docs/features/FEAT-041.md)
- FEAT-042 Blasts and wrecks (see docs/features/FEAT-042.md)
- FEAT-043 NOS (see docs/features/FEAT-043.md)
- FEAT-044 Tyre marks that stay (see docs/features/FEAT-044.md)
- FEAT-045 Classic cars (see docs/features/FEAT-045.md)
- FEAT-046 Hurricane (see docs/features/FEAT-046.md)
- FEAT-047 Sounds with body (see docs/features/FEAT-047.md)
- FEAT-048 My set (see docs/features/FEAT-048.md)
- FEAT-049 True cabins (see docs/features/FEAT-049.md)
- FEAT-050 Mirrors, windscreens and wipers (see docs/features/FEAT-050.md)
- FEAT-051 Raw and Drift under control (see docs/features/FEAT-051.md)
- FEAT-052 A steering wheel that touches nothing (see docs/features/FEAT-052.md)
- FEAT-053 Downtown without stutter (see docs/features/FEAT-053.md)
- FEAT-054 A city that lives (see docs/features/FEAT-054.md)
- FEAT-055 Fair rules on every road (see docs/features/FEAT-055.md)
- FEAT-056 Everything can be seen and reached (see docs/features/FEAT-056.md)
- FEAT-057 Different people, each with room (see docs/features/FEAT-057.md)
- FEAT-058 Cars that go back, blow up and shine once (see docs/features/FEAT-058.md)
- FEAT-059 Police that work together (see docs/features/FEAT-059.md)
- FEAT-060 Buildings of many kinds (see docs/features/FEAT-060.md)
- FEAT-061 A cast of twenty-six (see docs/features/FEAT-061.md)
- FEAT-062 Jobs, money and places to use (see docs/features/FEAT-062.md)
- FEAT-063 Helicopter and spikes (see docs/features/FEAT-063.md)
- FEAT-064 Cyclists, dogs, buses and better street things (see docs/features/FEAT-064.md)
- FEAT-065 The Heights (see docs/features/FEAT-065.md)
- FEAT-066 Replay, photos and the lag test (see docs/features/FEAT-066.md)
- FEAT-067 What a walk through the live game turned up (see docs/features/FEAT-067.md)
- FEAT-068 One look for every page (see docs/features/FEAT-068.md)
- FEAT-069 Scenery on the ground, tunnels without a jump (see docs/features/FEAT-069.md)
- FEAT-070 Solid cars, and a getaway one can win (see docs/features/FEAT-070.md)
- FEAT-071 Parts and looks for each car (see docs/features/FEAT-071.md)
- FEAT-072 Levels and goals (see docs/features/FEAT-072.md)
- FEAT-073 More channels (see docs/features/FEAT-073.md)
- FEAT-074 Auto drive (see docs/features/FEAT-074.md)
- FEAT-075 A song in five stems (see docs/features/FEAT-075.md)
- FEAT-076 Old cars with a tape (see docs/features/FEAT-076.md)
- FEAT-077 The last drive (see docs/features/FEAT-077.md)

## Non-goals
- Losing points or progress for a collision. Damage can be switched off (ADR-018, ADR-021)
- Cruelty: who is run over leaves blood, a pair of shoes and a small ghost, never wounds or suffering, and it can be switched off (ADR-037, ADR-039)
- Leaderboards, or races with strangers (ADR-016 allows rivals, and rooms for friends)
- Accounts, tracking, or a server that stores anything
- Real car brands or badges
- React or a build step for the game itself
