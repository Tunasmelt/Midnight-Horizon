# FEAT-062 — Jobs, money and places to use

## Intent
The owner asked for all recommended ideas: work to do in the city, money and visible parts for the cars, places to drive into, and ways to lose the police by hiding or a new colour. The non-goals stay: money lives on the device, and nothing ever takes it away for a crash.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-184 | Downtown offers three kinds of job: taxi, delivery and getaway | COMP-54 |
| REQ-185 | Jobs pay money, which is only earned or spent | COMP-53 |
| REQ-186 | Money buys parts for each car, some to be seen and some to be felt | COMP-53 |
| REQ-187 | Petrol station, car wash, paint shop and drive-through can be driven into and used | COMP-54 |
| REQ-188 | A hiding place ends a chase sooner | COMP-51 |

## Acceptance
- REQ-184.a: Each kind is offered near by at the kerb, and starts when the car stands still in its ring.
- REQ-184.b: A ride has one stop and a delivery three; each is paid at the last.
- REQ-184.c: A getaway is won only after the police have come and have been lost.
- REQ-185.a: Being quick pays more; being late, a crash or a wreck takes nothing away.
- REQ-185.b: Money stays in the saved settings, and a damaged save is made safe.
- REQ-185.c: A place takes its price, or what there is.
- REQ-186.a: A part is bought once, then goes on and off for nothing, for that car alone.
- REQ-186.b: Engine work and soft tyres can be measured; the parts for the looks change nothing.
- REQ-186.c: Wing, roof lamps, underglow and stripes fit every car. [review]
- REQ-187.a: All four kinds stand twice, and a car can drive from the street into each bay.
- REQ-187.b: Nothing of the old plot is left standing there.
- REQ-187.c: The petrol station changes tyres and fills NOS, the car wash cleans, the paint shop mends and ends a chase nobody sees. [review]
- REQ-188.a: Alleys, roofs and the railway hide a car; the open street does not.
- REQ-188.b: In a hiding place the police see the player only from close by, and forget him sooner.

## Edge cases
- EC-1: With the police switched off no crew waits.
- EC-2: A job can be dropped, and costs nothing.
- EC-3: Furnishing the city twice changes nothing.

## Issues
- none

## Paths
- js/purse.js (planned)
- js/fitout.js (planned)
- js/city/jobs.js (planned)
- js/city/places.js (planned)
- js/city/lots.js (planned)
- js/city/work.js (planned)
- js/city/heat.js
- js/city/town.js
- js/city/scene.js
- js/settings.js
- js/car.js
- js/ui.js
- index.html
- tests/acceptance/feat-062-jobs.test.js (planned)

## Open questions
- none
