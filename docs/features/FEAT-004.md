# FEAT-004 — Public release

## Intent
Let other people play from a link, on a computer or a phone.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-012 | One command makes a folder that any static host can serve | COMP-10 |
| REQ-013 | Everyone whose work is in the game is credited in it | COMP-10 |
| REQ-014 | The game is playable by touch and with a gamepad | COMP-09 |

## Acceptance
- REQ-012.a: The build command makes a `dist` folder holding the page, styles, scripts, vendored libraries and every asset the game loads.
- REQ-012.b: The `dist` folder holds no docs, tests, scripts, package files or `.claude` files.
- REQ-012.c: The page in `dist` makes no request to any other site.
- REQ-012.d: The public address loads and a drive can be started. [review]
- REQ-013.a: The credits file is in `dist`, and the page links to it.
- REQ-014.a: On a real phone, a full Sunset Run can be played by touch with nothing overlapping. [review]
- REQ-014.b: With a gamepad, a full Sunset Run can be played without the keyboard. [review]

## Edge cases
- EC-1: Running the build twice gives the same files, with nothing left over from the first run.

## Issues
- none

## Paths
- scripts/build.mjs (planned)
- assets/fonts/ (planned)
- package.json
- index.html
- style.css
- js/main.js
- js/ui.js
- tests/acceptance/feat-004-build.test.js (planned)

## Open questions
- GitHub Pages or Vercel? The build works for both, so the choice can wait until the address is needed.
