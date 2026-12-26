# Agent guide

For coding agents that don't read `CLAUDE.md` (Codex, Cursor and others). Claude Code uses `CLAUDE.md`, whose rules are the full set and win if the two differ.

1. Read `docs/HANDOFF.md`, `docs/SPEC.md`, then the first unfinished feature in `docs/PHASES.md`.
2. Work on a branch, never on `main`.
3. Use only the words in the Terminology table in `docs/SPEC.md`.
4. Tests in `tests/acceptance/` are locked once frozen. If one looks wrong, stop and say so.
5. Don't edit `.claude/`, `vendor/` or `vitest.config.mjs`.
6. Don't spend money, deploy or change a non-goal without the owner's yes.
7. Before saying something works, run `npm test` and `npm run test:game`, and look at rendered images for visual changes.

The harness hooks only run in Claude Code. In other tools these rules depend on you.
