---
name: game-look
description: Look at the real game before calling any change to it finished. Use after any change to graphics, cars, cameras, places, weather, the HUD or the menu, or when something is said to look wrong.
---
# Look at the game

Tests can all pass while the screen is black. That has happened here. Open the picture.

1. Take pictures: `node scripts/shots.mjs place=neon,coast view=chase,cockpit do=cruise,turn`. Settings: `place view car mode style weather hour do`. They land in `shots/`, which git ignores.
2. **Compare with before.** Take the same shots on the last good commit in a separate worktree. Put them side by side.
3. Zoom in on what changed. Small cars, lamps and lettering hide faults at full size.
4. Look for: one flat colour, missing reflections, floating or sunken wheels, cars painted like tyres, dials with no needles, HUD over the menu.
5. Movement cannot be seen in a still. Use `node scripts/smoothness.mjs`, and ask the owner to drive.

| Place | Best at showing |
|---|---|
| neon, rain | reflections, rain on glass, glow, traffic lamps |
| harbour, sunset | shadows, low sun, haze |
| alpine, snow | trees, snow cover, grip |
| coast, midday | plain light: car shape, lean, road marks |

This container has no graphics card: frame times from it mean nothing for a real one. Compare triangles, draws and pixels, and say so.
