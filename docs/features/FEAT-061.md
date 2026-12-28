# FEAT-061 — A cast of twenty-six

## Intent
The owner: people do not render properly, run away from cars that are far, bleed red balls, and all of them do the same stale things.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-180 | People of many kinds, each in the places that suit them | COMP-48 |
| REQ-181 | People move as people do and keep themselves busy | COMP-48 |
| REQ-182 | People only run when a car is close | COMP-20 |
| REQ-183 | Blood is drops and stains | COMP-21 |

## Acceptance
- REQ-180.a: There are at least twenty different people of at least seven kinds, and offices, works and parks have their own mix.
- REQ-180.b: Everybody has a body, three levels of detail, and every movement the game asks for.
- REQ-181.a: On a busy street people show at least twelve different movements, and everybody who walks has feet that keep pace with the ground.
- REQ-181.b: Stalls have a cook behind them, and somebody who dances gathers people who watch.
- REQ-182.a: Where people can be run over nobody runs from a car that is more than a second away or passes a metre clear of them.
- REQ-182.b: Where they cannot be hurt they still always get away.
- REQ-183.a: Drops fly on in the way of the blow and leave marks on the ground where they land; nothing round is left lying.
- REQ-183.b: Skin, clothes, hats, bags and what is in the hand look right near and far. [review]

## Edge cases
- EC-1: A phone shows fewer different people: whoever is missing is played by somebody of the same kind.
- EC-2: A stall was knocked over: nobody stands behind it.

## Issues
- none

## Paths
- js/city/folk.js (planned)
- js/city/crowd.js
- js/city/people.js
- js/city/life.js
- js/city/wear.js
- js/city/bits.js
- js/city/living.js
- assets/cast/people.bin
- assets/cast/people.json
- assets/cast/people.webp
- assets/cast/LICENSE.txt
- tests/acceptance/feat-061-cast.test.js (planned)

## Open questions
- none
