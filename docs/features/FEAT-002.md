# FEAT-002 — Lighting and rock detail

## Intent
Add the three techniques from the owner's game prompt playbook that are still missing, and fix rock faces that look stretched up close.

## REQs
| ID | Requirement | COMP |
| --- | --- | --- |
| REQ-004 | New techniques can be switched and never slow down weak machines | COMP-09 |
| REQ-005 | Ambient occlusion darkens the places where surfaces meet | COMP-06 |
| REQ-006 | Water shows moving caustics | COMP-02 |
| REQ-007 | Fog is ray-marched, so light beams have depth | COMP-06 |
| REQ-008 | Steep rock keeps its natural texture scale | COMP-02 |

## Acceptance
- REQ-004.a: Ambient occlusion, caustics and ray-marched fog are in the technique list, each with a label and an on/off default.
- REQ-004.b: In the Performance graphics mode all three are off, whatever the defaults say.
- REQ-004.c: Switching a technique off by hand keeps it off when the graphics mode changes.
- REQ-005.a: Ground under cars, barriers and buildings darkens softly, with no dark outlines against the sky. [review]
- REQ-006.a: Shallow water at Saltline Coast shows drifting light patterns that fade with distance. [review]
- REQ-007.a: Lamp and headlight beams in fog have depth, with no visible bands or shimmer while driving. [review]
- REQ-008.a: Cliffs at Red Mesa and Whitepass show no stretched texture from the cockpit or chase view. [review]

## Edge cases
- EC-1: An unknown technique name in saved settings is ignored and the defaults still apply.

## Issues
- none

## Paths
- js/tech.js (planned)
- js/main.js
- js/post.js
- js/world.js
- js/sky.js
- js/debug.js
- tests/acceptance/feat-002-techniques.test.js (planned)

## Open questions
- How much frame time is free for these? The first benchmark run answers this.
