---
name: game-add-car
description: Add or replace a player car or a traffic car model. Use when a new vehicle, model file or interior is wanted, or when wheels, mirrors, glass or lamps on a car look wrong.
---
# Add a car

**Player car**: `assets/<id>.glb`, a row in `assets/cars.json`, `CARS` in `js/car.js`, `DRIVE` in `js/drive.js`, `CABINS` in `js/cabins.js`, `MIRRORS` in `js/fittings.js`.
- Front is -z, up is +y, metres, wheels touching y = 0.
- Part names start with their job, then `¦`: `paint`, `glass`, `windshield`, `int`, `steer`, `head`, `tail`, `blink`, `lens`, `wheel_FL` `FR` `RL` `RR`. Lamps, wipers, paint and dials are found by these names.
- `cars.json` holds wheel centres and radii, steering wheel, dash, windscreen and mirror glass. Measure them from the model.
- Check the axles: three models here came with the front wheels already turned. `squareWheels` fixes that; `npm run test:game` checks it.
- Interior: sit in it (`shots.mjs view=cockpit`). Dials readable, mirror not over the road, no gap at the roof.
- Give it its own `tall`, `springs`, `steering` and engine sound, then use `game-drive-feel`.

**Traffic car**: `assets/t_<id>.glb`, a row in `TYPES` in `js/traffic.js`, about 9,000 triangles, two materials: body and `glass`. Point colours say what a part is: red = paint, green = headlamp, blue = tail lamp, alpha = indicator. Then `node scripts/make-lods.mjs`.

No real maker's names, badges or number plates. Note where every model came from, and its licence, in `CREDITS.md`.
