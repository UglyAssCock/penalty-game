# Grow record: spot-kick

| Step | Result |
|---|---|
| 1 Reference | same-seed replay of the one-shot: `exact yes` (reference.png) |
| 2 Copy | web project, still JavaScript: `match yes` (copy.png) |
| 3 TypeScript | `src/game/rules.ts`, `src/game/types.ts`, `src/config.ts`, `src/main.ts`: `match yes` (typescript.png) |
| 4 Rules under test | Vitest 11 passed (shootout, swipe-to-shot, judging, flight time); Playwright 2 passed (boot, same-seed shot-and-dive run); the rule broken once and the test seen to fail |
| 5 Checks | `npm run build` exit 0 · `test-run.sh web` rule `web:pass` (13 passed) · `npm run smoke` 1 passed |

Seen in: `typescript.png`, beside `reference.png`: the same frame.

NOT ASSESSED: nothing in the five steps. The game's feel and difficulty rates are not yet played by a person.

Still `Loose`: the match state, the keeper, the ball, the taker, the touch and the audio graph in `src/main.ts`, and the club and options objects passed to the drawing functions.
