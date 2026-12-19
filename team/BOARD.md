# Board

The lead writes tasks here. The tester ticks a task when its report is written: `- [x] T1 ... → reports/<file>.md`.
Work top to bottom unless a task says otherwise.

## Round 1 (opened 2026-12-19)

- [ ] **T1 Performance baseline.** Measure FPS and frame time at each of the 10 travel places (keys `1`–`0`,
  or `__wl.travel(i)` for i = 0..9), plus driving a jeep along the Nainital road for 60 s.
  For each: average FPS, p95 frame time (ms), draw calls and triangles (`__wl.renderer.info.render`), and
  `await __wl.budget()` once per place (cost per system). Do it on the **High** and **Low** graphics presets
  (menu → Graphics). Hand back: one table, the 3 worst places, and what dominates the cost there.
  Use a real browser window with a GPU, not headless SwiftShader.
- [ ] **T2 Map and geometry bugs.** Walk and drive the roads, the towns (Nainital, Sankri), the treks and the
  lake. Look for: road barriers or dividers overlapping the road or each other, objects floating or sunk in the
  ground, houses or walls cutting into the road, trees or rocks standing on the road, z-fighting (flickering
  surfaces), gaps or seams in the ground, steps that do not meet the ground, things you can walk through or get
  stuck in. Hand back: a list, worst first, each with `x, z`, a screenshot and one line on what is wrong.
  Aim for at least 15 findings.
- [ ] **T3 Realism review.** Compare what you see with real Uttarakhand hill country (Nainital and its Mall
  Road, the Sankri / Kedarkantha trek, Himalayan hill roads): road width and markings, crash barriers and
  parapets, houses and roofs, shops, vegetation by altitude, light at dawn, noon and dusk, weather, people,
  sounds. Hand back: the 10 changes that would add the most realism, ranked, each with what is wrong now,
  what it looks like in reality (describe it; add public reference links if you have browsing), and how hard
  you think it is (S / M / L).
- [ ] **T4 Movement and vehicles.** Test walking (slopes, stairs, rocks, water, house interiors), running,
  jumping, swimming, riding a horse (calm one first: stand still beside it), and driving both jeeps (E near a
  jeep; W/S, A/D, Shift, Space horn): hills, hairpins, crash barriers, water, getting in and out in tight
  places. Hand back: bugs (with steps to reproduce) and anything that feels unrealistic, with what a real one
  would do.

## Round 2

- [ ] **T5 Multiplayer.** Menu (Esc) → **Play together**. One window creates a room and gets a 6-letter code;
  others join with it (up to 8). Test with at least two browser windows or two machines (two different Chrome
  profiles, or Chrome + Firefox; two tabs in one profile also work). Check: creating and joining, a wrong code,
  joining a full room, each player seeing the others (their own chosen character, name tag, walking and running
  animation, smoothness), the friends' arrows on the corner map and the full map (M), time of day and weather
  following the host, one player driving a jeep while the other watches (the jeep moves, the driver sits in it, the
  other cannot take its seat), leaving, closing a tab without leaving, the host leaving. Measure: how far behind a
  friend appears (time a jump or a stop), and FPS with 2+ players near each other.
  Test hooks: `__wl.net` (state, code, remotes), `__wl.createRoom()`, `__wl.joinRoom(code)`, `__wl.leaveRoom()`.
  Known limits (no need to report): horses are not shared (a friend on a horse appears to glide), NPC people, the
  dog and shop purchases are each player's own.
