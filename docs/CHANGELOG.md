# Changelog

Append-only, newest last, with IDs.

- 2026-12-26: v0.1 baseline. Game rebuilt from scratch: 8 player cars, 6 places, 3 modes, 4 art styles, debug menu (PROD-01 to PROD-13).
- 2026-12-26: Five recorded radio tracks (ADR-005). Fixed mirrors, cab roof, tail lights, bonnet view, desert sky, forest light and contact shadows.
- 2026-12-26: Solo Harness, docs, unit baseline and browser check added (ADR-006). FEAT-001 to FEAT-004 drafted.
- 2026-12-26: FEAT-005. Driving model per player car (`js/drive.js`), car setup, driving help presets. Front wheels squared on the touring car, truck and concept; the concept has new tyres; wheels stay on the road while the body leans (REQ-015 to REQ-018).
- 2026-12-26: FEAT-006. Logo, new menus, tabbed settings, HUD with three levels, keys that can be changed, full gamepad support (REQ-019 to REQ-022).
- 2026-12-26: Audit of FEAT-005 and FEAT-006: nine faults fixed, including inverted body pitch, a horn that could stick on, and sliders that ignored the arrow keys. `npm run test:game` now checks wheels and wiring.
- 2026-12-26: Machines under 2 frames a second now drop quality too, and a chosen graphics load applies at once.
