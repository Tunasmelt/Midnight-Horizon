# FEAT-055 — Fair rules on every road

## Intent
The audit found rules that do not hold: Sunset Run promises five stages and never ends, rivals drive through traffic, cars queue for good behind a player who has stopped, the self-driver signals the wrong way, wet roads and snow take the grip off the brakes twice, nobody hears the horn, angry drivers never hit anybody, and races have one skill for everyone. The owner asked for all of it to be fixed.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-155 | Sunset Run has the five stages it promises, and an end | COMP-49 |
| REQ-156 | Rivals and traffic cars are solid for each other | COMP-20 |
| REQ-157 | Nobody waits for ever behind a player who has stopped | COMP-20 |
| REQ-158 | Grip counts once when braking | COMP-11 |
| REQ-159 | The self-driver signals the way it moves | COMP-50 |
| REQ-160 | The horn is heard | COMP-20 |
| REQ-161 | An angry driver does not brake for people | COMP-20 |
| REQ-162 | The player chooses how good the rivals are | COMP-20 |

## Acceptance
- REQ-155.a: The fifth tunnel ends the run as made it, with points for the seconds left, and a sixth stage never begins. When the clock runs out first, the run ends as too late.
- REQ-155.b: At a steady 100 km/h all five stages are made in time.
- REQ-156.a: In a race through dense traffic no rival stays inside a traffic car, and both are pushed by the blow.
- REQ-156.b: With traffic in the street every rival still finishes.
- REQ-157.a: A player stands in a lane with a green light ahead: every car behind is past within a minute.
- REQ-157.b: A player who waits at a red light is not overtaken.
- REQ-158.a: On snow with grip 0.6 every player car needs between 1.4 and 1.8 times its dry stopping distance from 100 km/h.
- REQ-159.a: Whenever the self-driver changes lane, its indicator points to the new lane until it is there, on either side.
- REQ-160.a: Somebody on the road ahead of a car that sounds its horn hurries off the road; somebody on the pavement stays there.
- REQ-160.b: A driver who dawdles right ahead speeds up or lets the player by. A driver at a red light stays.
- REQ-161.a: Somebody stands on the road: a neutral driver stops, an angry one does not.
- REQ-162.a: Skill has Easy, Usual and Hard. Easy rivals need longer for the same course than usual ones, and hard ones less.

## Edge cases
- EC-1: The clock runs out in the same step as the fifth tunnel: made it.
- EC-2: The player stops in the middle of a junction: cars still get past.
- EC-3: The horn is held down: nobody reacts twice within two seconds.
- EC-4: An unknown skill was saved: usual.

## Issues
- none

## Paths
- js/run.js (planned)
- js/pilot.js (planned)
- js/drive.js
- js/main.js
- js/ui.js
- js/settings.js
- js/traffic.js
- js/city/rival.js
- js/city/streets.js
- js/city/people.js
- js/city/race.js
- js/city/town.js
- js/city/living.js
- js/city/police.js
- index.html
- tests/acceptance/feat-055-fair-rules.test.js (planned)

## Open questions
- none
