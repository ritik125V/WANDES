# Wanderlust team workflow

Two AI agents work on this game, with the project owner passing prompts between them.

| Role | Who | Owns |
|---|---|---|
| **Lead** (manager, final say) | Claude Code, in the owner's main session | All game code (`src/`, `index.html`, `scripts/`), `BOARD.md`, `DECISIONS.md` |
| **Tester** | A second AI, given `TESTER_PROMPT.md` | `reports/`, `tools/` (test scripts only) |

The tester **measures and recommends**; the lead **decides and builds**. The tester never edits game code.

## The loop

1. The lead writes tasks in `BOARD.md` (each has an id like `T3`, a goal and what to hand back).
2. The owner gives the tester `TESTER_PROMPT.md` (once) and then says "do the open tasks on the board".
3. The tester runs the game, tests, and writes one report per task in `reports/`, named
   `YYYY-MM-DD-T<id>-<short-topic>.md`, using `reports/TEMPLATE.md`. Screenshots go in `reports/shots/`.
4. The tester ticks the task in `BOARD.md` (`[x]`) and adds the report's file name next to it. Nothing else there.
5. The owner tells the lead "new reports are in". The lead reads them, decides what to do with each finding
   (accepted, rejected and why, or later), logs it in `DECISIONS.md`, builds the fixes, and adds new tasks.

## Files

- `BOARD.md`: open and done tasks (the lead writes tasks; the tester only ticks them).
- `TESTER_PROMPT.md`: the brief for the tester agent. Paste it once at the start of its session.
- `reports/TEMPLATE.md`: the shape of a report.
- `reports/`: the tester's reports. `reports/shots/`: their screenshots.
- `DECISIONS.md`: what the lead did with each finding.
- `tools/drive.mjs`: drives the game in Chrome over the DevTools protocol (see `tools/README.md`).

## Ground rules

- Every finding needs **where** (world `x, z` from `__wl.player.pos`, or a travel-place number), **what you saw**,
  **what you expected**, and ideally a screenshot. Then it can be reproduced with `__wl.teleport(x, z)`.
- Numbers beat adjectives: FPS, frame-time p95, draw calls, triangles, metres, seconds.
- Say how you measured: browser, GPU or software rendering, window size, graphics preset.
- Headless Chrome with SwiftShader runs at about 2 fps. That is fine for screenshots and logic checks, but not for
  performance numbers. Measure performance in a real browser window with a GPU (see `tools/README.md`).
