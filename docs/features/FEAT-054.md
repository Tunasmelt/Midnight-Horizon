# FEAT-054 — A city that lives

## Intent
The owner wants drivers who lose their temper and calm down again, people who do unexpected things and use what stands in the street, people who can be run over with funny gore, and a city that feels alive. Other modes get only small touches. Nothing here takes points.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-150 | Some drivers lose their temper for a while | COMP-48 |
| REQ-151 | Pedestrians use what stands in the street and do unexpected things | COMP-48 |
| REQ-152 | Pedestrians can be run over, in a cartoon way, when the player wants that | COMP-48 |
| REQ-153 | The city follows its hour and weather | COMP-48 |
| REQ-154 | Small signs of life in the other modes | COMP-48 |

## Acceptance
- REQ-150.a: In ten minutes of traffic somebody gets angry, never more than a fifth of the drivers at once; each calms down within 30 seconds and then stays calm for at least 40.
- REQ-150.b: An angry driver goes faster and keeps less distance; a neutral one drives exactly as before.
- REQ-150.c: Being hit by the player makes a driver angry, and an angry driver near the player steers at the player's car.
- REQ-151.a: Within four minutes the pedestrians around the player sit, buy, read and phone, using at least five kinds of props, and nobody uses a broken one or a seat that is taken.
- REQ-151.b: Afterwards they walk on, and a few of them jog, dance, or stop to look at a wreck.
- REQ-151.c: They cross at the lights only while the cars there have red, and always reach the other pavement.
- REQ-152.a: At 80 km/h through a crowd some are knocked down, each once; at walking pace nobody is.
- REQ-152.b: With Tumble everybody gets up again and walks on; with Gore the unlucky ones are gone within 20 seconds and others take their place.
- REQ-152.c: With They get away nobody is touched and nobody leaves the pavement, as before.
- REQ-152.d: The knocks, the red jelly, the shoes and the ghost look funny, not cruel, and can be switched off in the settings. [review]
- REQ-153.a: At night and in bad weather fewer people are out, and in rain most of them carry umbrellas.
- REQ-153.b: Birds peck at the ground, fly up when a car comes close, and settle again somewhere else.
- REQ-154.a: On the expressway at most two drivers at a time are impatient: they go faster, change lanes more often, and calm down within 30 seconds.

## Edge cases
- EC-1: A hit on somebody who already lies down, or a blow that is not a number, changes nothing.
- EC-2: The setting is switched while somebody flies through the air: the flight ends normally.

## Issues
- none

## Paths
- js/city/temper.js
- js/city/living.js
- js/city/birds.js
- js/harm.js
- js/car.js
- js/main.js
- js/city/life.js
- js/city/poses.js
- js/city/people.js
- js/city/crowd.js
- js/city/streets.js
- js/city/town.js
- js/city/bits.js
- js/city/race.js
- js/city/flock.js
- js/traffic.js
- js/audio.js
- js/settings.js
- index.html
- tests/acceptance/feat-054-living-city.test.js

## Open questions
- none
