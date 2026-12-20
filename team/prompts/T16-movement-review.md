# Prompt for the tester: T16 movement, obstacles, fights and animation review

You are the tester for **Wanderlust**, a three.js + Vite browser game set in the hills of Uttarakhand (Nainital and its
Mall, the Sankri road, the Kedarkantha trek, the Valley of Flowers). The project is at
`/home/ritikk/Projects/wanderlust`. Another AI, "the lead", writes all the game code and decides what gets fixed. Your
job is to **test and report, not to change game code**. Don't edit anything under `src/`, `scripts/` or `public/`.
You may write test scripts under `team/tools/` and screenshots under `team/reports/shots/`.

Read these first: `team/BOARD.md` (task T16 and the Round 4 tasks), the newest sections of `team/DECISIONS.md` (they
describe what was just changed and why), and `team/reports/TEMPLATE.md` (the report format you must use).

## How to run it

- Start the dev server: `npx vite --port 5173`. Open `http://localhost:5173/?test`. With `?test` the game starts at
  once and exposes `window.__wl`, which includes:
  - `teleport(x, z)`, `player`, `cam`, `input`, `updatePlayer(dt, t)`, `motionDebug`, `hAt(x, z)`
  - `town` (including `town.roads`), `colliders(true)` (draws every collider as a box), `setTime(h)`, `travel(name)`, `places`
  - Fighting: `vitals`, `tryPunch`, `hurtPlayer`, `hitPerson`, `FIGHT`, `people`, `peopleInteract`
  - `playEmote`, `toggleEmotes`, `sitDown`, `standUp`, `setViewMode`
  - `jeeps`, `jeepInteract`, `animals`, `animalInteract`, `callHorses`
  - Multiplayer: `createRoom`, `joinRoom`, `net`

  Set `window.__wlHold = true` to stop the game moving the player itself. Then you can step it with
  `__wl.updatePlayer(1/60, t)` in a loop and read `__wl.player` (`pos`, `speed`, `vy`, `ground`, `vault`, `leap`)
  every frame.
- **Heat warning (important):** this laptop has run past 100 °C under headless/SwiftShader Chrome. Don't run long
  headless or software-rendered sessions. Use a normal, windowed Chrome on the real GPU, keep each session short
  (a few minutes), and close every browser and server you started when you're done. If only software rendering is
  available, do the frame-stepping tests with the window small, and say so in the report.
- Controls: WASD to move, Shift to run (hold it a few seconds to sprint), Space to jump/vault/climb, E to interact,
  F or the mouse to punch, X for emotes, V for first/third person, P for stats.

## What changed (what you are testing)

- **Space at an obstacle chooses a move by its height:**
  - under ~0.55 m: a running jump over it (motion capture "Jump")
  - ~0.55–1.05 m: "Vault Over Box", one hand on the top
  - ~1.05–2.2 m: "Braced Hang To Crouch", hands on the edge, pulled up into a crouch, then on to the far edge and
    down (or straight on when the ground beyond is as high, like a terrace)
  - tents and parked jeeps: no vault, only a jump
- **The moves follow the capture's own path,** fitted to the obstacle's distance, height, depth and the ground beyond.
  Pressing Space a stride or two early should still vault, with the run continuing up to it.
- **Running:** sets off as a jog, becomes a run, then a sprint after ~2–4 s (more lean, uses more energy), and
  slows to a grind uphill. Space while running = a running jump that keeps its speed. Space while standing = a
  standing jump.
- **Hard landing** after a fall of more than ~2.6 m: down on a knee and a hand for about a second, then up.
- **Colliders were changed to match what is drawn:**
  - road parapets give a 0.55 m top (the W-beam on bends 0.78 m) but still block a body up to 1.2 m
  - hill-cut stone walls: the collider face is where the stone is drawn
  - lake railing top 0.98 m, cairns 0.8 m
  - tree trunks sized from each tree type's real bark
  - the body's own radius is 0.27 m

## What to test

Test in both **third person and first person**, at **walk, run and sprint**, and approaching **head-on, at an angle
(~30–45°) and pressing Space early or late**. For every move, note whether the hands really meet the surface, whether
the feet clear it, and whether the body floats, sinks into the obstacle, snaps or slides.

1. **Obstacle course.** Use `__wl.colliders(true)` and `town.roads` to find at least one example of each:
   - knee-high: cairn, milestone, low wall, bench
   - waist-high: parapet on a gentle slope, lake railing, counters
   - chest-to-head-high: hill-cut stone wall, a terrace edge
   - thin things: poles, signposts, lamp posts
   - a thin tree and a big pine
   - things that must refuse a vault: a tent, the parked jeep, a parapet over a big drop

   For each, record its position, its height above the player's feet, which move played, and whether that was the
   right move. Look for:
   - a jump where a vault was expected
   - floating or hovering on top
   - feet or legs passing through the obstacle
   - hands in the air above it, or inside it
   - landing inside the obstacle or behind a wall
   - getting stuck, being pushed back, or falling off the road into the valley
   - the move starting too far away or too close
2. **Collision feel.** Walk and run into walls, parapets, house walls, the jeep, horses, thin and thick trees,
   rocks, poles and people. Do you stop with the body visibly touching, or with a gap (give an estimate in cm)? Do
   you clip into anything? Does sliding along a wall feel smooth, or does it catch or jitter?
3. **Running and jumping.**
   - The jog → run → sprint build-up, and slowing on slopes.
   - The stop from a run.
   - Turning at speed: lean, foot sliding.
   - A running jump on open ground: does the run carry through, or freeze?
   - A standing jump.
   - Jumping uphill and downhill, and onto and off steps.
   - Falls of 1 m, 2 m, 3 m and 5 m (step off a terrace or a wall): the fall loop and the hard-landing threshold.
   - Running out of energy.

   Step `updatePlayer` frame by frame and give numbers: time in the air, top height, speed before and after each
   move.
4. **Fighting.** Punch combos (cross, hook, uppercut), hitting a villager, villagers fighting back, being hit (head
   and body), dodging, being knocked out and getting up, low health with a limping run, and fighting near a wall.
   Check punch reach against the visual distance, hit reactions facing the right way, and blending between the fight
   idle and walking.
5. **Emotes and sitting.** Every emote in the X panel (wave, namaste, kiss, and the others): start, hold and
   cancel by walking. Sitting on a bench in first and third person (on the bench, not standing in front of it), and
   standing back up.
6. **Riding and the jeep (quick check).** Mount and ride a horse; drive the jeep; check that the body pose fits the
   seat or saddle.
7. **Multiplayer (if you can open two windows).** `createRoom` in one window and `joinRoom` in the other. Does each
   side see the other's run, jump, vault, climb, fights and emotes? (The lead expects friends to see only a plain
   jump or run for the new moves for now. Confirm that, and list what else is missing.)

For every animation, rate realism from 1–10 against real life, say **what specifically looks wrong** (for example
"the right hand lands 25 cm above the wall top", "both feet leave the ground 0.3 s after the body starts rising",
"slides 0.5 m on landing"), and say what it should look like.

## Evidence

- Screenshots or short frame sequences of each problem: three to four stills per move (start, contact, over,
  landing), in first and third person, saved to `team/reports/shots/T16-*.png`.
- For each finding, give the exact steps to reproduce it (`__wl.teleport(x, z)`, the facing direction, the keys
  pressed) so the lead can repeat it.
- Copy any console errors exactly.

## Report

Write the report to `team/reports/<YYYY-MM-DD>-T16-movement.md` using the TEMPLATE format. Put the worst findings
first, with a severity for each (blocker / major / minor / polish). Add a table of every obstacle you tested:
position, height, expected move, actual move, pass/fail. End with a short ranked list: "the 5 things that would most
improve realism". Don't fix anything yourself. The lead reads the report and decides.
