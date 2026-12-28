# FEAT-017 — Made for phones

## Intent
The owner asked for friendly controls on a phone: arrows on the left, accelerating and braking under the other thumb, everything else along the top, and a game that runs well there. Today steering is a thumb slider, the other buttons pile up down the right side in pale text, and a phone loads and draws as much as a computer.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-056 | Two thumbs are enough to drive | COMP-19 |
| REQ-057 | Everything else sits along the top and nothing overlaps | COMP-19 |
| REQ-058 | A phone gets less to load and to draw | COMP-14 |

## Acceptance
- REQ-056.a: On every screen from 320 by 480 pixels up, in both directions, the arrows are at the bottom left and the pedals at the bottom right, each at least 64 pixels wide and tall, and they trade places when the player asks for it.
- REQ-056.b: One finger on an arrow and one on a pedal work together, and a finger that slides from one arrow to the other steers the other way without being lifted.
- REQ-056.c: A finger that slides far off the buttons lets go of them.
- REQ-057.a: Every other touch button is in the top 40 percent of the screen, at least 44 pixels wide and tall, clear of the notch, and overlaps neither another button nor the speed.
- REQ-058.a: On automatic a phone starts at Balanced or lighter, a computer starts at Quality, and a graphics mode the player chose stays.
- REQ-058.b: A phone loads at most half the bytes of traffic cars a computer does, and still has at least four types.
- REQ-058.c: On a real phone the game holds a steady picture and the buttons feel right. [review]

## Edge cases
- EC-1: Fingers still down when the screen turns or the game pauses press nothing afterwards.
- EC-2: Players from before this change get the arrows once, and a later choice of the thumb slider is kept.

## Issues
- none

## Paths
- js/touch.js (planned)
- js/quality.js
- js/traffic.js
- js/main.js
- js/ui/ui.js
- index.html
- style.css
- vercel.json (planned)
- manifest.webmanifest (planned)
- scripts/serve.mjs
- scripts/check-game.mjs
- tests/acceptance/feat-017-touch.test.js (planned)

## Open questions
- none
