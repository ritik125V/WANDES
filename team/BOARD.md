# Board

The lead writes tasks here. The tester ticks a task when its report is written: `- [x] T1 ... → reports/<file>.md`.
Work top to bottom unless a task says otherwise.

## Round 1 (opened 2026-12-19)

- [x] **T1 Performance baseline.** Measure FPS and frame time at each of the 10 travel places (keys `1`–`0`,
  or `__wl.travel(i)` for i = 0..9), plus driving a jeep along the Nainital road for 60 s.
  For each: average FPS, p95 frame time (ms), draw calls and triangles (`__wl.renderer.info.render`), and
  `await __wl.budget()` once per place (cost per system). Do it on the **High** and **Low** graphics presets
  (menu → Graphics). Hand back: one table, the 3 worst places, and what dominates the cost there.
  Use a real browser window with a GPU, not headless SwiftShader. → reports/2026-12-19-T1-gpu-baseline.md
- [x] **T2 Map and geometry bugs.** Walk and drive the roads, the towns (Nainital, Sankri), the treks and the
  lake. Look for: road barriers or dividers overlapping the road or each other, objects floating or sunk in the
  ground, houses or walls cutting into the road, trees or rocks standing on the road, z-fighting (flickering
  surfaces), gaps or seams in the ground, steps that do not meet the ground, things you can walk through or get
  stuck in. Hand back: a list, worst first, each with `x, z`, a screenshot and one line on what is wrong.
  Aim for at least 15 findings. → reports/2026-12-19-T2-road-geometry.md
- [x] **T3 Realism review.** Compare what you see with real Uttarakhand hill country (Nainital and its Mall
  Road, the Sankri / Kedarkantha trek, Himalayan hill roads): road width and markings, crash barriers and
  parapets, houses and roofs, shops, vegetation by altitude, light at dawn, noon and dusk, weather, people,
  sounds. Hand back: the 10 changes that would add the most realism, ranked, each with what is wrong now,
  what it looks like in reality (describe it; add public reference links if you have browsing), and how hard
  you think it is (S / M / L). → reports/2026-12-19-T3-uttarakhand-realism.md
- [x] **T4 Movement and vehicles.** Test walking (slopes, stairs, rocks, water, house interiors), running,
  jumping, swimming, riding a horse (calm one first: stand still beside it), and driving both jeeps (E near a
  jeep; W/S, A/D, Shift, Space horn): hills, hairpins, crash barriers, water, getting in and out in tight
  places. Hand back: bugs (with steps to reproduce) and anything that feels unrealistic, with what a real one
  would do. → reports/2026-12-19-T4-movement-vehicles.md

## Round 2

- [x] **T5 Multiplayer.** Menu (Esc) → **Play together**. One window creates a room and gets a 6-letter code;
  others join with it (up to 8). Test with at least two browser windows or two machines (two different Chrome
  profiles, or Chrome + Firefox; two tabs in one profile also work). Check: creating and joining, a wrong code,
  joining a full room, each player seeing the others (their own chosen character, name tag, walking and running
  animation, smoothness), the friends' arrows on the corner map and the full map (M), time of day and weather
  following the host, one player driving a jeep while the other watches (the jeep moves, the driver sits in it, the
  other cannot take its seat), leaving, closing a tab without leaving, the host leaving. Measure: how far behind a
  friend appears (time a jump or a stop), and FPS with 2+ players near each other.
  Test hooks: `__wl.net` (state, code, remotes), `__wl.createRoom()`, `__wl.joinRoom(code)`, `__wl.leaveRoom()`.
  Known limits (no need to report): horses are not shared (a friend on a horse appears to glide), NPC people, the
  dog and shop purchases are each player's own. → reports/2026-12-19-T5-multiplayer.md

## Round 2 (opened 2026-12-20)

Fixes from Round 1 are in (see DECISIONS.md). Re-test them first, then the new tasks.

- [x] **T6 Verify the Round 1 fixes.** Re-run your T2 scan and shots at every logged spot; T4 F1 to F3; T5 F1
  (with the controlled suspension of guest frames for 20 s: both sides should end in the same state, and the
  dropped side should see a message) and F2. Also look at the Nainital skyline at keys 9 and 3 at dawn, noon and
  dusk. Report per finding: fixed / partly / not fixed / new problem, with before and after shots. → reports/2026-12-20-T6-regression.md
- [x] **T7 Confirm the slow places.** On one build, High then Low, a 30 s warm-up at each place before
  sampling, travel order both forwards and backwards, fixed resolution (turn adaptive resolution off if you can;
  say how). Is The Old House / Clover Nook / Sunlit Garden / Deodar Forest really slow, or was it first-visit
  loading? For any place still under 40 FPS on High, isolate the biggest cost with the toggles and repeat 3 times. → reports/2026-12-20-T7-warm-performance.md
- [x] **T8 Road surface edges.** Find where the asphalt edge is wavy or cut against the ground, or where road
  paint leaves the asphalt (both roads, end to end, every 10 m). Same format as T2: coordinates, shot, measure. → reports/2026-12-20-T8-asphalt-edges.md
- [ ] **T9 Multiplayer across networks.** If you can, run host and guest on different networks (for example
  one through a phone hotspot) against the deployed site, and report whether joining works and how long it
  takes. If you cannot, say so and skip.


## Round 3 (opened 2026-12-20)

New: motion-capture fights, vaulting, emotes and holding hands. The lead cannot look at them (headless Chrome
overheats this laptop), so these need your eyes. Use the GPU window (`--gpu`), short sessions, and close Chrome
between tasks. Keep each run under 10 minutes.

- [ ] **T10 Fights look right.** At The Mall, punch someone (right click or R) and let them fight back. Shots of:
  their guard, each of their two punches at the moment the fist lands, a hit reaction (head and body), a dodge,
  the knockdown, lying down, getting up, and someone cowering then running (keep punching women and children
  until one runs). Your own punches (cross, then hook) and your blackout. Flag anything twisted, sliding, sunk into
  the ground, floating or facing the wrong way, and when the fist lands compared with the hit sound. → reports/<date>-T10-fights.md
- [ ] **T11 Vaulting.** Run at low walls, road barriers, benches and fences in Nainital and Sankri and press
  Space. Report where it vaults (shot mid-vault), where it refuses and whether the refusal was right (a drop to the
  valley must be refused), and anywhere you end up inside a wall or under the ground. → reports/<date>-T11-vault.md
- [ ] **T12 Emotes and holding hands (two players).** X opens the panel; try each emote; walk to cancel. In a room,
  stand next to the other player, Hold hands, Y on the other side, walk together, walk apart. Shots from both
  sides. → reports/<date>-T12-emotes.md

## Round 4 (opened 2026-12-20)

New: a loading screen and a title screen, a frame-rate limit, the "Your computer" settings tab, and shared seats
in multiplayer. Same rules as Round 3: GPU window, short runs, close Chrome between tasks.

- [ ] **T13 Loading and title screens.** Cold load (clear site data first), then a second load after playing
  15 minutes (sit on two benches, travel twice: those should leave "postcards" that show up in the slideshow). Shots
  of each loading picture, the title screen and its menu (Play together, Character, Settings and Credits each open
  the right page, Back and Esc return to the title). Flag anything ugly, unreadable, stretched or slow to appear,
  and how long it takes from the title screen to walking. → reports/<date>-T13-title.md
- [ ] **T14 Heat and frame limit.** With the frame counter on (P): FPS and `__wl.gpu()` at The Mall and Sunlit Garden
  with the limit at 30, 60 and no limit, render resolution at 100% and 200%. Check that the menu, the big map and an
  unfocused window drop to a low rate, and that auto resolution still recovers after a dip with the limit on.
  If you can read the CPU temperature, add it. In "Your computer", check the GPU line is right and that each
  ready-made setting applies and reloads. On Windows if you have it: with Chrome left on "Let Windows decide", does the
  fix open by itself, does the button open Windows' Graphics settings, and after following it does the page name the
  card? With graphics acceleration switched off, does it say "Software rendering" and stay playable? Watch the
  governor (P shows "saving: step n"): it should step down in a heavy place and climb back up within about half a
  minute of leaving it, without flickering between steps. → reports/<date>-T14-heat.md
- [ ] **T15 Shared seats (two players, ideally three).** Bench: both sit on one bench (two halves, shots from both
  sides, first and third person); a third player is refused. Jeep: one drives, the others get in (beside, then the
  back), drive 60 s over the hairpins, then stop and get out; the passengers must ride smoothly, not shake or lag
  behind the jeep. Horse: one rides; the other must see the horse under the rider (not someone walking), then E
  "Ride behind", trot and gallop together, the rider gets down (the passenger gets down too). Both press E for the
  same seat at the same moment: one keeps it and the other moves. → reports/<date>-T15-seats.md
- [x] **T16 Movement feel (now with the captures).** Run at: a knee-high wall (running jump over), a waist-high wall or the parapet on a gentle slope (vault: does the hand land on the top?), a head-high wall (climb up, crouch on top, down the other side), a terrace wall (climb on to it). Walk into a thin tree, a parapet, a hill wall: do you stop with the body touching it, no gap? Jump off something above 2.6 m: the hard landing. On a long run: does it set off as a jog, settle, then open into a sprint after a few
  seconds, slow uphill, and keep its rhythm? Space while running: does the body keep running through the air and
  land in stride (no freeze, no stop)? Run at a low wall or rail (Mall, road parapet) and press Space a stride or
  two early: it must vault, not jump; the hand on the top, the legs swung to one side, no hanging on top; and it
  should land running. Chest-high walls: the climb. Video or 3–4 stills per move, first and third person.
  → reports/2026-12-20-T16-movement.md

## Round 5 (opened 2026-12-22, branch `realism`)

- [ ] **T17 Flicker and slowdown check (Part C).** Build: the `realism` branch. Real GPU window, F3 on.
  1. **Night on lit roads:** at 21:00 (`__wl.setTime(21)`), walk then drive the Nainital Mall road and Meghtal's
     streets. Does lamp light on the walls and ground pop, or fade? Repeat with `?nolampfade` to compare. Short clips.
  2. **Shadows:** at 16:00 with time flowing, stand still for 60 s watching a wall's shadow edge, then drive 60 s.
     Any crawl, shimmer or jump? Compare with `?shadowsall`.
  3. **Governor:** on High with the window maximised, note each "steps:" line in F3 and whether you saw the picture
     blur, sharpen or sun rays pop when it changed. Compare with `?norungdefer`.
  4. **Background tab:** play 2 min, switch tabs for 60 s, come back. The F3 step should not drop and nothing
     should jump. In a 2-player room, hide the host's tab for 60 s: the guest must stay in the room.
  5. **10-minute run** on a fixed route (Mall → lake → Sankri road), charger and battery: FPS and 1% low every
     minute, and the CPU temperature if you can read it (`sensors`).
  6. **Bench:** sit and stand 5 times: any hitch or visible quality jump when standing?
  Hand back: per item fixed / still there / new problem, with clips or shots and coordinates. → reports/

### Round 6: realism steps 3–5 (2026-12-22)
- **T18: blue view at the olive jeep.** At night, the even dark-blue view behind the olive jeep spawn (−348, 193). It
  looks the same with the volumetric effect off, so it existed before step 2. Find what draws it.
- **T19: TAA ghosting.** High/Ultra now default to TAA. Look for trails behind walking people, animals, the jeep
  at speed, falling rain and snow, and on the water. Note the place, the time and a screenshot. Compare with SMAA
  (Settings → Anti-aliasing).
- **T20: feet on slopes.** Stand and walk across steep ground, steps, the jetty and house floors. Feet should sit
  on the ground without sinking, and toes should follow the slope. Report any knee pops or legs that snap.
  `window.__wlNoIK = true` turns the IK off, for comparison.
- **T21: wind.** Grass, flowers and trees should lean the same way, with gusts rolling across. Report anything
  that sways against the rest.
- **T22: ground relief.** On High/Ultra, the path and forest floor within about 10 m should show depth (pebbles
  standing up). Look for swimming or stretched texture at grazing angles.

### Round 7: Part B scaling and the ground-plants fix (2026-12-22)
- **T23: ground plants stay put.** In the Valley of Flowers and a meadow, walk slowly for 30 s, then run, then turn
  on the spot. No flower or grass tuft should change kind, colour or size as you approach it. Small scattered
  swaps 10–14 m ahead are expected; a visible ring or sudden colour change is not. Clip any you see.
- **T24: preset test matrix (Part B item 10).** On the Iris Xe and the RTX 3050, run each preset (Lowest, Low,
  Medium, High, Ultra, Cinematic) on four routes:
  - the Nainital Mall at 21:00;
  - Meghtal;
  - the deodar forest;
  - rain at the lake.
  For each, note fps, the 1% low, GPU ms, draw calls (all from F3), and the 10-minute drift (fps at minutes 1 and
  10). Targets:
  - Lowest: 30 steady (on Iris Xe as the nearest stand-in for a UHD 620);
  - Medium: 30+ on Iris Xe;
  - Ultra: 60 on the RTX 3050.
- **T25: town look after the draw-call merge.** By day and night in Nainital, Sankri and Meghtal, check:
  - metal, brass, plastic, cloth and boats still look as before (not shinier or flatter);
  - windows and bulbs light up at dusk;
  - no buildings disappear at middle distances, while you walk or turn.
- **T26: Lowest sharpness.** On Lowest (60% resolution), check that edges look sharpened but not haloed. Compare
  Settings → Render resolution 100%.
- **T27: people up close.** Stand within 7 m of people at the Mall and in Sankri:
  - heads should turn to you smoothly, never snapping or turning past the shoulder;
  - feet should stay on sloping ground and steps, with no floating toes;
  - skin should look warm at shadow edges, not orange or glowing; check at noon, at sunset and at night;
  - hair should have a soft highlight, not a white band;
  - clothes should have a soft rim, not chalky edges.
