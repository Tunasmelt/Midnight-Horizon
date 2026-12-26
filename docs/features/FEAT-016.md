# FEAT-016 — Eight cars, eight characters

## Intent
The owner asked for better handling per car. Measured in Cruise at 100 km/h, six of the eight cars start a turn within 17 ms of each other, so they feel like one car with different paint. Each car should answer, lean and settle in its own way and stay easy to drive.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-054 | Every player car can be told apart by how it drives | COMP-11 |
| REQ-055 | Every player car stays calm and easy | COMP-11 |

## Acceptance
- REQ-054.a: In Cruise at 100 km/h the cars turn in from quickest to slowest in this order: concept, touring, compact, sedan, wagon, cab, truck. The truck takes at least twice as long as the concept.
- REQ-054.b: Any two player cars differ by at least 10 percent in two or more of turn-in, lean, lane change, stopping or pick-up.
- REQ-054.c: Full throttle in a turn widens the line of the front-drive compact clearly more than that of the rear-drive muscle car.
- REQ-054.d: After a sharp turn the cab rocks for longer than the touring car, and the concept hardly moves.
- REQ-055.a: In every preset with steering help above one half, no player car swings past straight by more than 15 percent after the steering is let go.
- REQ-055.b: In Cruise the front wheels of every car change direction no more than three times after the steering is let go.
- REQ-055.c: Each car feels right for what it is, from the driver's seat and from behind. [review]

## Edge cases
- EC-1: Every car stays under control on snow at 45 m/s in Cruise through a full lane change.

## Issues
- none

## Paths
- js/drive.js
- js/presets.js
- tests/acceptance/feat-016-character.test.js (planned)

## Open questions
- none
