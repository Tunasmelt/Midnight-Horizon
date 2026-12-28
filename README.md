# Midnight Express

A slow, cozy driving game in the browser. Pick a car, a place and a radio station, and drive. Nothing punishes you.

22 cars with working interiors · 6 places and a city · 18 lanes · rooms for up to six friends · 11 radio stations, or your own music · 4 art styles, from modern to 16-bit

## Play
Needs Node 22.12 or newer.

```bash
npm start        # then open http://127.0.0.1:8080
```

There is no build step, and playing needs no `npm install`. Press Esc while driving to see the keys. F2 opens the debug menu.

## Check
```bash
npm install
npm test             # unit and acceptance tests
npm run test:game    # opens Chrome: 23 edge cases, 30 scenes
npm run test:screens # every menu at fifteen screen sizes
```

## Work on it
| Folder | What is inside |
| --- | --- |
| `js/ui/` | The interface, one file for each screen |
| `js/car/` | What draws a car: cabin, dents, parts, showroom |
| `js/city/` | Downtown: streets, houses, people, police, jobs, races |
| `js/net/` | Rooms with friends |
| `js/` | Driving, picture, sound, weather, places, settings |
| `assets/` | Models, pictures, sounds, music |
| `api/`, `server/` | The small server that introduces friends to each other |
| `tests/` | Locked acceptance tests and unit tests |
| `scripts/` | Checks in a real browser, pictures, the build |
| `docs/` | Spec, decisions, feature files; `docs/notes/` for lists |

Start with [docs/PRODUCT.md](docs/PRODUCT.md) for what and why, and [docs/PHASES.md](docs/PHASES.md) for what comes next. Features are built with [Solo Harness](https://github.com/Tunasmelt/solo-harness): on a branch in Claude Code, run `/slice-loop`.

## Credits
Car, bus and plant models are CC BY 4.0. Everyone is listed in [CREDITS.md](CREDITS.md).
