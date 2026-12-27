---
last_verified_commit: 0e67c4a
last_verified: 2026-12-26
---
# Security

*Plain version:* the game has no accounts or database, and its one small server only introduces friends to each other, so there is little to attack. The real risks are secrets landing in a public repo, and outside code or files getting in.

## Threats
| ID | Where | Threat | Guardrail | Status |
| --- | --- | --- | --- | --- |
| SEC-01 | Repo (public) | An ElevenLabs or hosting key gets committed | Harness refuses `.env` and key-like text. No key is needed to run or build the game | in place |
| SEC-02 | `vendor/` | Altered library code | `vendor/` is guarded; update it only on purpose, from the official release | in place |
| SEC-03 | npm | Malicious or vulnerable package | One package on the server (ws) and a few for development, lockfile committed, `npm audit` at each gate | in place |
| SEC-04 | Player's own music file | File name shown as HTML | Show it with `textContent` or canvas text only | in place: the code never writes HTML strings |
| SEC-05 | Page load | Google Fonts sees the visitor's address | Bundle the two fonts | in place |
| SEC-06 | Public host | Injected scripts, framing | Content-Security-Policy and X-Frame-Options in `vercel.json`, also on the page kept on the device (ADR-027) | in place |
| SEC-07 | Local server | Serves files outside the game | Bound to 127.0.0.1, with a list of allowed paths | in place |
| SEC-08 | Room server | Other sites or scripts use it up | Only pages of the same site may connect; limits on size, pace, players per room and rooms; per address: 12 wrong codes and 20 new rooms in ten minutes, 40 lines at once. Addresses stay in memory for ten minutes. A script can fake the page it comes from, so the limits per address are the real guard, and each copy of the server counts on its own | in place |
| SEC-09 | Messages from friends | Broken or hostile values reach the game | Every number is checked and held in range, names are cut to 14 plain characters and shown as text only | in place |
| SEC-10 | Links between players | Friends can learn each other's internet address; the address finder (stun.cloudflare.com) sees it too | Only inside a room the player chose to enter; said on the room screen | accepted |
| SEC-11 | Rooms | A changed game claims gates or a win | Each game checks claims against where it saw the friend (ADR-026) | in place |
| SEC-12 | Rooms | Someone makes up having been first and becomes host | Seats carry a seal once `ROOM_SECRET` is set on Vercel | needs the secret |
| SEC-13 | Rooms | A friend floods the others | At most 160 messages a second are read from one friend; the server reads far fewer | in place |

## Secrets
None. If one is ever needed, it goes in `.env`, which is ignored by git, and only its name is written here.

## Gate checklist
| Phase | Check |
| --- | --- |
| all | `npm audit` shows 0 high or critical; no key-like text in the diff |
| 1 | Benchmark results stay on the device |
| 2 | No new outside requests |
| 3 | Licence terms for the new tracks checked |
| 4 | SEC-05 and SEC-06 closed; the build contains no docs, tests or `.claude/` |
