# Handoff

The Stop hook rewrites the auto block below. Read it at session start; never @-import it.

## Notes
- 2026-12-26: FEAT-005 and FEAT-006 on `feat/driving-and-interface` (PR 1). FEAT-007 and FEAT-008 on `feat/smooth-and-graphics`, stacked on it. All wait for the owner to drive and accept.
- 2026-12-27: FEAT-003, FEAT-009 and FEAT-010 on `feat/controls-garage-radio`, stacked on FEAT-008. 19 written songs in `docs/notes/SONGS.md` still need recording: the owner chooses where.
- 2026-12-27: FEAT-011 and FEAT-012 on `feat/menu-logo-glass`, stacked on FEAT-010.
- 2026-12-27: FEAT-015 and FEAT-016 on `feat/wheels-and-handling`, stacked on FEAT-012.
- 2026-12-27: PRs 1 to 5 merged by the owner. FEAT-017 on `feat/mobile`.
- 2026-12-27: FEAT-018 on `feat/downtown`, stacked on `feat/mobile`. Audited, ten findings fixed.
- 2026-12-27: FEAT-019 on `feat/rooms`, stacked on `feat/downtown`. Two browsers against `npm start` is the way to try a room.
- 2026-12-27: FEAT-020 on `feat/free-songs`, stacked on `feat/rooms`. The songs in `docs/notes/SONGS.md` are no longer needed for the stations.
- 2026-12-27: FEAT-021 on `feat/smash`, stacked on `feat/free-songs`; FEAT-022 on `feat/reel-look`, stacked on that. A fifth event (Cops and Robbers) needs `reopen-red FEAT-018`: its locked test counts four events.
- 2026-12-27: FEAT-024 and FEAT-025 on `feat/cops-rooms-map`, FEAT-026 on `feat/heavy-crashes`, FEAT-027 on `feat/garage`, FEAT-028 on `feat/music-links`, FEAT-013, FEAT-014 and FEAT-029 on `feat/skies`, each stacked on the one before, the first on `feat/reel-look`.
- 2026-12-27: FEAT-030 and FEAT-031 on `feat/fast-start`, stacked on `feat/skies`. After adding a module run `node scripts/make-first.mjs modules`; after changing a big picture run it without `modules`.
- 2026-12-27: FEAT-032 to FEAT-035 on `feat/lights-bridge`, stacked on `feat/fast-start`. After changing a script inside `index.html` run `node scripts/make-rules.mjs`. `ROOM_SECRET` is not set on Vercel yet (SEC-12): the owner's call.
- YouTube playback was never seen working: from the build machine YouTube wants proof that no robot is asking. Its window opens and the list loads. Audius and a local stream did play.
- 2026-12-27: PRs 6 to 18 merged by the owner's word. FEAT-001, 002, 004, 023, 036, 037 and 038 on `feat/all-the-rest`, with FEAT-018 and FEAT-021 reopened by the owner's yes.
- 2026-12-27: FEAT-041 to FEAT-048 on `feat/blast-and-boost`, stacked on `feat/less-shine`. One locked test is wrong: FEAT-045 REQ-134.a wants the classic shapes left out of `assets/lod.json`, while FEAT-008 REQ-028.a wants every traffic car in it (ISS-003). Corrected on 2026-12-28 with the owner's yes.
- 2026-12-27: PRs 19 and 20 merged by the owner. FEAT-049 to FEAT-051 on `feat/true-interiors`, stacked on `feat/blast-and-boost`. A new player car needs a row in `js/cabins.js` and `js/fittings.js`.
- 2026-12-27: PRs 21 and 22 merged by the owner. FEAT-052 to FEAT-054 on `feat/living-city`. The classes `People` and `Streets` start with the old rules (`rule: 'safe'`, `alive`, `moody` off), so the older locked tests keep their meaning; `js/city/living.js` switches the new ones on.
- 2026-12-28: PR 23 merged by the owner. FEAT-055 to FEAT-057 on `fix/audit-findings`: the 20 findings of the audit. Skill (`SKILL` in `js/city/race.js`) only changes rivals. Hats and bags hang on joints (`HANGS` in `js/city/wear.js`).
- 2026-12-28: PR 24 merged by the owner. FEAT-058 to FEAT-061 on `feat/city-life`. Buildings come from `js/city/build.js` (pure) and are drawn by `js/city/walls.js`; the plan in `js/city/map.js` still decides what is solid. The cast in `assets/cast` was baked outside the repo from the Rocketbox files; `js/city/folk.js` must keep its order.
- 2026-12-28: PR 25 merged by the owner. FEAT-062 to FEAT-066 on `feat/reasons-to-drive`. The city is now `furnish(pierce(buildCity()))`, then `plant()` and `sort()`: `buildCity()` itself is unchanged, because locked tests describe it. A new place goes into `SITES` in `js/city/places.js`, a new part into `PARTS` in `js/purse.js`. The bicycle pose is worked out when the cast loads (`riding()` in `js/city/beasts.js`).
- 2026-12-28: PR 26 merged by the owner. FEAT-067 on `fix/walkthrough`: faults seen while playing the live game in a real browser. A panel that covers only part of the game picture must not be fully solid: Chrome then cuts the wrong half of the picture away.
- 2026-12-28: PR 27 merged by the owner. FEAT-068 on `feat/interface`. A new setting is a `row` in `index.html` with a `data-pin`, a name in `PINS` and everyday words in `ALSO` (`js/settings.js`). A new screen is a file in `js/ui/`. Most of `js/` cannot move: locked tests name the paths (ADR-044).
- 2026-12-29: PR 28 merged by the owner. FEAT-069 to FEAT-074 on `feat/levels-and-parts`. The world radio directory was only tried with stand-in answers: its robots rule keeps tools out. Names on `Game` that are taken: `level` (graphics), `free` (self-driver); the player's level is `rank`, the open-all switch `allOpen`.
- 2026-12-27: FEAT-039 and FEAT-040 on `feat/less-shine`, stacked on `feat/all-the-rest`. A new setting goes into `js/settings.js` (page, usual value, check) first; the page test fails until its control stands in the right page.
- Walls are softer Downtown only: FEAT-026 has a locked test (REQ-091.a) that says three hard crashes end in a wreck on the expressway. Opening it is the owner's call.
- Next: the owner's numbers from the speed test; what the owner says after driving on a phone.
- Harness state (`.harness/`) is not in git, so a fresh clone shows every feature as draft.
- Not yet checked: frame rate on a real graphics card, the radio by ear, a real phone, a gamepad.
- 2027-01-02: FEAT-075 to FEAT-077 (The Last Tape) on `feat/last-tape`. Tests were written first and run with `npx vitest run`, since on Windows the harness cannot start its test runner (ENOENT). Run it in WSL: a clone in `~/midnight-verify` with Node 24 in `~/.local` (Node 26 needs libatomic1). Its state is kept in that clone, not here. The red was recorded there afterwards, with `js/`, `index.html` and `style.css` as on main. Names on `Game` that are taken: `last` (the last drive is on), `oldShown` (the old car in the showroom), `listening`. Nobody has judged the song by ear yet (REQ-225.e).

<!-- auto:start -->
Updated: 2027-01-02T12:45:15.811Z
Branch: feat/last-tape
Last commits:
- 40cf10c Refresh the handoff note's automatic block
- 1c53d18 FEAT-075 to FEAT-077: The Last Tape, a story to find, restore and drive
- b7f479b Merge pull request #29 from Tunasmelt/feat/levels-and-parts
Features:
- none started
Active run: none
<!-- auto:end -->
