---
name: game-drive-feel
description: Change how cars drive, steer, brake, lean or how the camera follows. Use for "sluggish", "jittery", "heavy", "floaty", "twitchy", a new handling idea, or a new car's numbers.
---
# Tune the driving

`js/drive.js` is pure numbers, so every feeling can be measured before anyone drives. Turn the word into a number first.

| Word | Measure | Now (sedan, 100 km/h) |
|---|---|---|
| jittery on screen | speed seen from frame to frame, `scripts/smoothness.mjs` | within 1 km/h at any refresh rate |
| jerky turns | fastest change of sideways push in a lane change | 115 (was 497), limit 160 |
| sawing wheel | times the front wheels change direction | 2 |
| sluggish | time to cross a 3.5 m lane | under 0.9 s |
| heavy | lean in the same turn, dip under braking | 3.6 degrees; settles in 1.5 s |

- **Smoothness has two halves.** Steps are 1/120 s; the picture falls between them (`js/motion.js`). Anything new that moves on the road needs its last step remembered and drawn with `between`.
- Between `player.show()` and `player.hide()` the car holds drawn numbers. Never change the car there: `hide()` throws the change away.
- Steering constants `AIM CHASE CATCH SMOOTH TURN` depend on each other. Changing one by hand makes the wheel saw. Search all of them against the measures above, over all eight cars.
- Give a car its character with `DRIVE` values (`answer`, `swing`, `rock`, `bite`, `tall`, `springs`, `steering`, `balance`), not with special cases. `feat-016-character` measures all eight side by side.
- `treadF` and `treadR` are how fast each axle's tyres turn. They drive the look, marks and smoke, not the push on the car.
- Check snow (grip 0.55 to 0.68), 45 m/s, and steering help off.
- Follow with weight, not lag: cameras use `follow`, which never overshoots.
- `tests/acceptance/feat-005*` and `feat-007*` are frozen. If one is wrong, that is a `reopen-red`, the owner's call.
