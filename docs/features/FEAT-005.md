# FEAT-005 — Driving feel and car setup

## Intent
The owner reported that the tyres don't work properly and the driving feels sluggish. Each player car should drive like the car it is, answer at once, and be adjustable by the player.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-015 | Wheels roll, steer and stand like real wheels | COMP-04 |
| REQ-016 | The player car answers its controls at once | COMP-11 |
| REQ-017 | Each player car drives according to its own weight, power, grip and size | COMP-11 |
| REQ-018 | The player can change how each player car drives | COMP-11 |

## Acceptance
- REQ-015.a: A wheel that was modelled turned by up to 25 degrees is straightened, so its axle is within half a degree of level and square to the car.
- REQ-015.b: While driving forward at any speed up to 250 km/h, the drawn wheel never appears to turn backwards.
- REQ-015.c: Wheels stay on the road and upright while the body leans and dives above them. [review]
- REQ-016.a: At 100 km/h on a dry road, holding full steering moves the sedan one lane across within 0.9 seconds.
- REQ-016.b: With steering help on, letting go of the steering points the sedan straight along the road again within 0.9 seconds.
- REQ-016.c: Pressing the throttle fully at 50 km/h gives at least 90 percent of the final pull within 0.25 seconds.
- REQ-017.a: From standstill to 80 km/h, the concept is quicker than the muscle car, which is quicker than the sedan, which is quicker than the truck.
- REQ-017.b: From 100 km/h, the truck needs more distance to stop and more time to change lane than the touring car.
- REQ-017.c: On snow, every player car needs at least 30 percent more distance to stop than on a dry road.
- REQ-018.a: Raising power, brakes, tyre grip or steering speed in a setup makes the car accelerate harder, stop shorter, corner harder or turn in faster.
- REQ-018.b: A changed setup belongs to one player car only, and resetting it brings back that car's own values.
- REQ-018.c: Saved setup values outside their range are brought back inside it.

## Edge cases
- EC-1: Ten minutes of random input at the most extreme setups never gives an infinite or missing number, and speed stays below 400 km/h.
- EC-2: A damaged saved setup is ignored and the car's own values are used.
- EC-3: In reverse, steering right moves the back of the car to the right.

## Issues
- none

## Paths
- js/drive.js (planned)
- js/car.js
- js/main.js
- js/ui/ui.js
- js/ui/debug.js
- index.html
- style.css
- scripts/check-game.mjs
- tests/acceptance/feat-005-driving.test.js (planned)
- tests/unit/drive.test.js (planned)

## Open questions
- Is the default balance right by feel? Only the owner can judge it at the wheel. All values can be changed in the game.
