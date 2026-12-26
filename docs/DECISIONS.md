# Decisions

Append-only. Supersede, never edit.

## ADR-001 — Straight world, bent in the shader
- Context: collisions, traffic and wet-road reflections all get harder on a curved road.
- Decision: simulate a straight road and bend it only when drawing.
- Alternatives: a real curved mesh with spline physics.
- Consequences: exact, cheap collisions. Every new material must go through `bend()`.

## ADR-002 — Real authored car models
- Context: two earlier versions built cars from boxes in code and looked wrong.
- Decision: use CC BY 4.0 models, measured and scaled before they are placed.
- Alternatives: cars modelled in code; AI-generated models.
- Consequences: credits must ship with the game (`CREDITS.md`). The models take most of the download.

## ADR-003 — Collisions never cost points
- Context: the owner asked for no score deduction.
- Decision: a hit costs speed only.
- Alternatives: smaller penalties.
- Consequences: Sunset Run gets its tension from the clock, not from punishment.

## ADR-004 — Plain modules, no React, no build step
- Context: the whole screen is redrawn many times a second, which React does not help with.
- Decision: ES modules, with three.js vendored in the repo.
- Alternatives: React Three Fiber; a Vite project.
- Consequences: any static host works. A React or Next.js site can still embed the page.

## ADR-005 — Recorded radio with a generated fallback
- Context: the owner asked for proper tracks.
- Decision: one ElevenLabs track per station, looped. A generated tune plays if the file can't load.
- Alternatives: generated music only; licensed music.
- Consequences: extra tracks cost money, so each purchase needs the owner's yes.

## ADR-006 — Built features are a baseline, not harness features
- Context: the harness locks tests that fail first. Finished code can't produce an honest failing test.
- Decision: v0.1 is recorded in `docs/PRODUCT.md` and guarded by `npm test` and `npm run test:game`. Only new work gets a `FEAT` file.
- Alternatives: write feature files for finished work and fake the red step.
- Consequences: `harness regress` does not cover the baseline. Run both checks at every gate.

## ADR-007 — A tyre model per car, with help on top
- Context: one shared formula made every car feel alike, and two stacked delays made steering slow.
- Decision: simulate front and rear tyres, weight and engine power per car in `js/drive.js`. Steering help sits on top and can be turned down. Tyres grip about 1.5 times more than real ones, so lane changes feel quick at cruising speed.
- Alternatives: raise the old numbers; a physics engine.
- Consequences: handling is tested without a browser. Real figures can't be copied straight in, because grip is scaled.
