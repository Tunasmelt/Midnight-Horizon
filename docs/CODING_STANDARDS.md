# Coding standards

Read by `role-verifier` at review only. Never loaded into implementers. One line per standard. `/retro` proposes additions; a human approves them.
Mechanical rules don't belong here: they become a lint rule, test or hook.

- Names use SPEC.md Terminology words, never their listed synonyms.
- Errors are handled or propagated, never swallowed.
- No debug output, dead code or commented-out code in a commit.
- One statement per line in new code. The baseline files are dense; split what you touch and leave the rest.
- New pure logic goes in its own module without DOM or WebGL, so Vitest can reach it.
- New graphics techniques get a debug switch and an off state that costs nothing.
- Visual changes are judged on rendered images from at least two places and two views, never from code alone.
