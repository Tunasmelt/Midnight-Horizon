---
last_verified_commit: 0e67c4a
last_verified: 2026-12-26
---
# Phases

Phases hold milestones, and each milestone maps to requirements. A phase closes only when its gate passes. Work features in this order. The roadmap is proposed from known gaps; reorder it freely.

| Phase | Goal | Features | Status |
| --- | --- | --- | --- |
| 0 | Playable baseline | none (ADR-006) | built |
| 1 | Drives and looks like a finished game | FEAT-005, FEAT-006, FEAT-007, FEAT-008, FEAT-009, FEAT-010, FEAT-011, FEAT-012, FEAT-015, FEAT-016, FEAT-017 | in progress |
| 1a | A city to play in | FEAT-018, FEAT-019, FEAT-021, FEAT-022, FEAT-024, FEAT-025, FEAT-026, FEAT-027, FEAT-029, FEAT-023, FEAT-043, FEAT-045 | built, live except FEAT-023, waits for the owner |
| 1b | Know how fast it runs | FEAT-001 | built, waits for the owner's numbers |
| 2 | Finish the look | FEAT-013, FEAT-014, FEAT-002, FEAT-038, FEAT-039, FEAT-040, FEAT-041, FEAT-042, FEAT-044, FEAT-046, FEAT-048, FEAT-049, FEAT-050, FEAT-051 | built, waits for the owner |
| 3 | More music and sound | FEAT-003, FEAT-020, FEAT-028, FEAT-047 | built with free tracks |
| 4 | Let others play | FEAT-004, FEAT-030 to FEAT-037 | live on Vercel; the clean build is `npm run build`; a real phone and a gamepad are still to be tried |

## Every gate runs
1. `npm test`: all green
2. `npm run test:game`: 23/23 edge cases, all wheels square, wiring good, 30 scenes, 0 errors
3. `node .claude/harness/harness.mjs regress`
4. The phase's line in `docs/SECURITY.md`

## Phase 0: baseline (v0.1)
| Milestone | Covers | State |
| --- | --- | --- |
| M0.1 Rebuilt game: cars, places, weather, modes | PROD-01 to PROD-13 | done |
| M0.2 Recorded radio, and visual fixes to cars, cabins and views | PROD-05, PROD-07 | done |
| M0.3 Unit baseline, browser check, harness and docs | — | done |

Still open from this phase: nobody has yet measured it on a real graphics card or listened to the radio in the game.

## Phase 1: drives and looks like a finished game
Added 2026-12-26 at the owner's request, ahead of the benchmark.

| Milestone | Covers |
| --- | --- |
| M1.1 Wheels fixed | REQ-015 |
| M1.2 A driving model per car | REQ-016, REQ-017 |
| M1.3 Car setup screen | REQ-018 |
| M1.4 Controls that can be changed | REQ-019 |
| M1.5 HUD, menu and logo | REQ-020 to REQ-022 |
| M1.6 Even motion, smooth turns, weight | REQ-023 to REQ-025 |
| M1.7 Graphics modes and faster drawing | REQ-026 to REQ-029 |
| M1.8 Modern controls, presets, showroom | REQ-030 to REQ-037 |
| M1.10 Working wheels, a character per car | REQ-051 to REQ-055 |
| M1.11 Made for phones | REQ-056 to REQ-058 |
| M1.9 New menu and logo, glass per place | REQ-038 to REQ-042 |

Gate: FEAT-005 to FEAT-008 accepted, and the owner has driven every car.

## Phase 1a: a city to play in
Added 2026-12-27 at the owner's request.

| Milestone | Covers |
| --- | --- |
| M1a.1 Downtown with traffic, pedestrians and four events | REQ-059 to REQ-064 |
| M1a.2 Rooms for friends | REQ-065 to REQ-067 |

Gate: FEAT-018 and FEAT-019 accepted, and the owner has raced a friend.

## Phase 1b: know how fast it runs
| Milestone | Covers |
| --- | --- |
| M1b.1 Frame times are summarised correctly | REQ-001 |
| M1b.2 A benchmark run can be started from the debug menu | REQ-002 |
| M1b.3 The owner runs it on the RTX 4050 and records the result here | REQ-003 |

Gate: FEAT-001 accepted, and a decision written down: optimise first, or go to Phase 2.

## Phase 2: finish the look
| Milestone | Covers |
| --- | --- |
| M2.1 New techniques have switches and respect graphics modes | REQ-004 |
| M2.2 Ambient occlusion | REQ-005 |
| M2.3 Water caustics | REQ-006 |
| M2.4 Ray-marched fog | REQ-007 |
| M2.5 Rock faces without stretching | REQ-008 |

Gate: FEAT-002 accepted, and a new benchmark run still meets the frame budget.

## Phase 3: more music
| Milestone | Covers |
| --- | --- |
| M3.1 Owner approves the cost and the style of each track | — |
| M3.2 Stations hold several tracks and move between them | REQ-009, REQ-010 |
| M3.3 The display shows the real title | REQ-011 |

Gate: FEAT-003 accepted, and the owner has listened to every track.

## Phase 4: let others play
| Milestone | Covers |
| --- | --- |
| M4.1 A clean public build | REQ-012 |
| M4.2 Credits ship with it | REQ-013 |
| M4.3 Checked on a real phone and with a gamepad | REQ-014 |
| M4.4 Live at a public address | REQ-012 |

Gate: FEAT-004 accepted. The owner does the production deploy.
