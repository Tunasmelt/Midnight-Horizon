---
name: game-graphics
description: Make the game draw faster or look better, change a graphics mode, add an effect, or find a slowdown or stutter. Use for fps, lag, optimisation, shadows, reflections, bloom, fog or quality settings.
---
# Graphics

1. **Measure first.** Debug menu (the backquote key) shows draws, triangles, frame time and the present mode. Turn techniques off one at a time there: the biggest drop is where to work.
2. One frame is: road reflection, rear-view mirror, world, car, then glow and colour (`js/main.js` `draw`). A mesh in the world is drawn up to four times, shadows included.
3. Everything that varies by graphics mode lives in `GRAPHICS` in `js/quality.js`, and each mode must ask for at least as much as the one before. A new effect needs a value there, and is off in Performance.
4. Anything many times on screen is an `InstancedMesh`. Traffic has three versions; after changing a traffic model run `node scripts/make-lods.mjs`.
5. Never update shadows or world movement every second frame. It saves time and looks jittery. The mirror may skip frames.
6. New shader code goes through `bend(...)` in `js/core.js`, or it won't follow the road, the fog and the wet mirror image.
7. Load it before driving: `warmUp` sends pictures and shaders to the card so nothing stutters when first seen.
8. Finish with `npm run test:game` (it fails above 1,000,000 triangles or on an empty picture), then the `game-look` skill.

Traps met here: a picture made without its blurred copies draws as black. A picture's size, edge samples and shadow size need new memory, so change them only when the mode changes.
