# FEAT-001 — Benchmark run

## Intent
Find out how fast the game really runs on the owner's laptop, so the next step (optimise, or add the missing techniques) is decided by numbers.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-001 | Frame times are summarised into numbers a person can act on | COMP-08 |
| REQ-002 | A benchmark run is the same drive every time | COMP-08 |
| REQ-003 | The owner can start a benchmark run and read the result | COMP-08 |

## Acceptance
- REQ-001.a: Given a list of frame times, the summary gives the average frame rate, the median frame time and the average frame rate of the slowest 1 percent of frames.
- REQ-001.b: The summary says "within budget" when the median frame time is at or below the frame budget it is given, and "over budget" when it is above.
- REQ-002.a: The benchmark run visits each of the six places exactly once, for ten seconds each.
- REQ-002.b: Two benchmark runs use the same seed, car, view, weather and time of day.
- REQ-003.a: Starting a benchmark run from the debug menu shows the summary for each place at the end, then puts the drive back as it was. [review]

## Edge cases
- EC-1: An empty list of frame times gives "no data", never NaN or Infinity.
- EC-2: Frames longer than 500 ms, such as when the tab was hidden, are left out and counted separately.

## Issues
- none

## Paths
- js/bench.js (planned)
- js/ui/debug.js
- js/main.js
- tests/acceptance/feat-001-benchmark.test.js (planned)

## Open questions
- Is 60 fps the right target, making the frame budget 16.7 ms? The code takes the budget as a setting, so the answer can come later.
