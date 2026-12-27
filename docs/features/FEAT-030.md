# FEAT-030 — Off in seconds

## Intent
The owner asked for shorter loading, caching, and faster drawing with better technique. Before this, a phone on a 9 Mb/s line fetched 7 MB, mostly one file after another, and did so with the same waits on every visit.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-100 | The menu opens on little data | COMP-30 |
| REQ-101 | What was left out follows by itself | COMP-30 |
| REQ-102 | What was fetched stays on the device | COMP-30 |
| REQ-103 | Fewer points are drawn and made up to a sharp picture | COMP-06 |

## Acceptance
- REQ-100.a: Every module is named in the page, so the browser fetches them side by side, and nothing comes from another site.
- REQ-100.b: Each big picture has a small first copy, and all of those together weigh less than 250 kB.
- REQ-101.a: The full picture takes the place of the small one without anything else having to know.
- REQ-102.a: On a later visit every file comes from the device; only the list of files is asked for.
- REQ-102.b: After an update only what changed is fetched, and what no version needs is thrown away.
- REQ-102.c: The game opens without a connection.
- REQ-103.a: The lighter graphics modes draw at least a third fewer points than the screen shows, and Quality and Ultra still draw every point they did.
- REQ-103.b: Balanced looks at least as sharp as it did. [review]

## Edge cases
- EC-1: A new version goes live between the list and a file: that file is used but not kept.
- EC-2: Songs do not fill the device: the last twelve stay.
- EC-3: Rooms and other sites are never answered from the device.
- EC-4: A first copy is missing: the full picture comes straight away.

## Issues
- none

## Paths
- sw.js (planned)
- js/keep.js (planned)
- server/files.mjs (planned)
- scripts/make-first.mjs (planned)
- scripts/serve.mjs
- vercel.json
- index.html
- style.css
- js/core.js
- js/world.js
- js/sky.js
- js/traffic.js
- js/quality.js
- js/post.js
- js/main.js
- tests/acceptance/feat-030-start.test.js (planned)

## Open questions
- none
