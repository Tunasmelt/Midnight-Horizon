# FEAT-041 — Even frames

## Intent
The owner still feels lag at 60 frames a second. A picture that arrives after two refreshes, then three, then two looks uneven although the average is right.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-125 | Every picture stays on the screen for the same number of refreshes | COMP-38 |
| REQ-126 | A machine that cannot keep up gets a slower, even rate, and a faster one again when it can | COMP-38 |
| REQ-127 | The player can see what the screen and the graphics card really do | COMP-38 |

## Acceptance
- REQ-125.a: On screens of 60, 75, 90, 120, 144, 165 and 240 refreshes a second, asked for 60, each picture stays for the same number of refreshes and the rate lies between 45 and 90.
- REQ-125.b: The time a picture moves the game on is a whole number of refreshes, even when the clock reports it up to 2 ms early or late, and over a minute no time is lost.
- REQ-126.a: When every second picture is late, the rate drops to one that is met, and stays there while the machine stays slow.
- REQ-126.b: When the machine is fast again, the faster rate returns within a minute, and a machine that keeps failing is tried less and less often.
- REQ-127.a: The Picture page names the screen, the rate that is reached, and the graphics card, with a hint when the browser uses the built-in one. [review]

## Edge cases
- EC-1: One long pause, such as a hidden tab, changes nothing.
- EC-2: While automatic graphics can still draw less, the rate does not fall below three quarters of what was asked for.

## Issues
- none

## Paths
- js/cadence.js (planned)
- js/quality.js
- js/main.js
- js/ui.js
- index.html
- tests/acceptance/feat-041-even.test.js (planned)

## Open questions
- none
