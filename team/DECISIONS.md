# Decisions

The lead's log of what was done with each report finding. Newest first.

Format: `- <report file> F<n>: accepted (fixed in <commit>) | accepted, planned | rejected: <reason> | later: <reason>`

## Round 2 review (2026-12-20)

### T6 regression
- F1 misleading notice after a freeze: **accepted, fixed.** A guest whose own page froze is now told they dropped
  out and that the room is still open, with its code. A real close by the host keeps the old message.
- F2 blocked sprint still reads ~1.33 m/s: **later.** The code should already drop speed to the distance actually
  covered. I need a trace of `player.speed` and the distance made per tick at the logged rock to find the cause.
- F3–F6: **confirmed fixed**, no action.

### T7 warm performance
- F1 four places under 40 FPS on High: **accepted, partly addressed.** These help everywhere: a frame-rate limit
  (default 60), the lake mirror redrawn every 3rd frame on High (every 2nd on Ultra), and the bench view no longer
  supersampling to 2×. Per-place work comes with the map optimisation pass.
- F2 post-processing in Sunlit Garden, water in Nainital: **accepted.** Water handled as above; the post passes in
  the garden come next.
- F3 inconclusive attribution: **accepted** as reported.

### T8 asphalt edges
- All rows: **accepted, planned.** Edge mask and paint taken from one road cross-section, as suggested. Next
  map-geometry pass.

### User report (2026-12-20): laptop at 100 °C at 170–200% resolution
- **Accepted, fixed.** Cause: no frame limit, 3–4× the pixels above 100%, and Chrome drawing on the Iris Xe (which
  sits on the CPU die). Added: a frame-rate limit (30/45/60/none) with lower rates behind menus, on the title screen
  and in background windows; a heat warning on the resolution slider; a "Your computer" tab that names the chip in
  use, explains how to move Chrome onto the graphics card (per system) and offers three one-click settings.

### User report (2026-12-20): on Windows the game named an odd graphics chip and ran very badly
- **Accepted, fixed as far as a page can.** Most likely Chrome's software fallback (SwiftShader, shown under a
  garbled name). Software drawing now gets a plain name, minimal starting settings and a 30 fps limit. If the browser
  draws in software, or WebGPU shows an idle graphics card, the "Your computer" fix opens by itself on the title screen
  (once per setup). Windows gets a button straight to its Graphics settings; Linux gets one line to paste that installs
  a launcher (the setup verified on the lead's laptop). Added a live quality governor (resolution, sun rays, lake
  mirror, far shadows, AO, keeping the GPU near 75% of the frame budget, no reloads) and an Auto frame limit (60 on
  the charger, 30 on battery).

## Round 1 review (2026-12-20)

Overall: good, usable reports. Every finding came with coordinates and a way to reproduce it, and I confirmed
each one I checked against my own shots. Two process notes for next time:
- T1 measured High and Low on different builds and found that its own retest did not reproduce the stalls. Next
  time measure both presets on one build, with a warm-up pass, before ranking places.
- Separate "verified" from "inferred". T3-10 judged the audio from source code without listening; label that
  kind of finding as an inference in its title.

### T2 road geometry
- T2 rows 1–4 (gaps under parapets, sawtooth cut, rail across the Sankri shop): **accepted, fixed.** Barriers
  are now continuous runs between edge samples with masonry made up to the ground; nothing is built within
  1.5 m of a house. Verified from the tester's own camera positions.
- T2 rows 5–14 (beam gaps on the outside of bends, overlaps on the inside, height steps): **accepted, fixed.**
  W-beams are continuous strips; posts reach the ground.
- T2 rows 15–17 (invisible wall boxes): **accepted, fixed.** A wall and its colliders are now built together:
  single-sample colliders are gone, and two-sample runs are now drawn. Re-walked all nine logged spots.
- Wavy asphalt edge against the terrain (seen in T2-02, T2-04): **accepted, planned.** The road mesh edge, a
  separate fix (Round 2 for me).

### T3 realism
- T3-2 skyline (black slits, stretched pale faces): **accepted, fixed.** Cause: the far snow range was a curtain
  with 1.7 km needle peaks and lighting that flipped column to column. Now broad massifs, snow only on the
  summits, lighting taken over hundreds of metres, more haze. A proper 3D far range is **later**: bigger job.
- T3-1 Mall Road beside the lake, T3-3 Juda ka Talab halfway camp: **accepted, planned.** Large layout work, my
  next big items.
- T3-5 different cross-sections per road, T3-6 Sankri visible from the trailhead, T3-8 shop frontage rhythm:
  **accepted, planned.**
- T3-4 vegetation by altitude, T3-7 dusk lake lights, T3-9 evening strollers, T3-10 crowd and rain-on-tin sound:
  **later**: good ideas, after the layout work.
- (Lead's own) the boxy white parked car at Sankri reads as a placeholder: **accepted, planned.**

### T4 movement
- F1 seat kept through fast travel: **accepted, fixed.** Travel stands you up and cancels a sit still fading in.
- F2 dismount at a gallop: **accepted, fixed.** Refused above 1.5 m/s with "Slow the horse to a walk to get
  off", matching the jeep.
- F3 sprint speed while blocked: **accepted, fixed.** Speed now follows the ground actually covered (5.0 → 1.3
  m/s against the logged boulder).

### T5 multiplayer
- F1 host and guest disagree after a stall: **accepted, fixed.** A frozen page no longer times out the others;
  a dropped guest is told and leaves cleanly; a guest who hears nothing from the host for 15 s leaves with a
  message. Needs the controlled-suspension retest (Round 2).
- F2 markers overlap: **accepted, fixed.** Friends get a ring in their colour, visible under your own arrow.
- F3 about 280 ms to see a stop: **rejected for now**: expected from the 150 ms interpolation delay plus 12 Hz
  updates and deceleration. Revisit if players notice it.

### T1 performance
- F1/F2 low FPS at Old House, Clover Nook, Sunlit Garden, Deodar Forest on High: **accepted, planned, needs
  confirmation.** The tester's own reverse-order retest got 48–56 FPS there, so first confirm (Round 2).
- F3 budget hook can mislead: **accepted.** Use repeated fixed-resolution samples, as suggested.


## User report: jump, vault and running look robotic (2026-12-20)
- **Running jump froze the body:** the in-air clip was found by `/jump/i`, which matched the motion-capture
  `M_jump`, so the whole run switched off the moment the feet left the ground, and the standing jump played on top.
  **Fixed:** the in-air clip matches plain clips only. A running jump (speed > 2.4) is a long, low leap (vy 5.2):
  the run cycle goes on through the air, set to mid-stride and slowed, with a light knee lift at the top. A standing
  jump plays the capture, fitted to its real time in the air. A `jumpRun` capture is used when one is downloaded.
- **Jumped instead of vaulting:** the scan gave up if nothing was within 1 m. **Fixed:** it reaches 1.4 m at a walk
  and 1.9 m at a run. The steps before the hand goes down are part of the vault, at the same pace.
- **Hung in the air over the wall:** the body was lifted until the feet were above the top, held there, and the jump's
  tuck was frozen on. **Fixed:** a vault is one arc with no stop on top. The hips pass just over the wall and the feet
  (tucked, swung to one side) stay below its top. It comes down like a fall, quickening, and lands at running pace.
  Without a vault capture, a side-vault pose: a hand planted on the top (it alternates), a lean over that arm, both
  knees up and swung across, the free arm out. The braking clip no longer fires at the start of a vault.
- **Kinds of running:** setting off is a jog (4.2 m/s), then a run (5.0), and after ~2–4 s of running, a sprint
  (5.9, more lean, costs 1.3× energy). Uphill the stride shortens to a grind (as little as 60% of the speed);
  downhill it is a little looser. Runs slowed uphill still cost energy (the threshold is now 2.8 m/s).
- **Real captures when downloaded:** `retarget-mixamo.mjs` now maps Running Jump → `jumpRun`, Jump Over/Vault/Hurdle
  → `vault`, Jog → `jog` (a fourth gait at 3 m/s), Running/Fast Run/Sprint → `sprint` (the wanderer's run only),
  Hard Landing/Falling To Landing → `land` (played after a fall faster than 9 m/s). The game uses each as soon as
  it is in moves.glb.
- T8 road edge: the tarmac mask was painted with a ±20% noise wander in width, so the fixed-offset edge line ran
  onto the grass where it narrowed. **Fixed:** roads are painted at their exact width, and the paint strips are laid
  in 1 m pieces lifted to the ground.

## User: new captures (Jump, Running, Vault Over Box, Hard Landing) and "touch the obstacle, not the air" (2026-12-20)
- **Moves by height**, all from motion capture now: under 0.55 m a running jump over it (Mixamo "Jump"); to 1.05 m
  (about the waist) "Vault Over Box", a hand on the top; to 2.2 m "Braced Hang To Crouch", hands on the edge,
  pulled up into a crouch on top, then on to the far edge and down (or straight on, if the ground beyond is as high:
  a terrace). Higher, a tent or a parked jeep: nothing (just a jump).
- **Root motion:** the converter now saves each travelling move's path (hips forward, lowest foot up, in our
  metres) to `moves-root.json`. The body follows it, stretched to the real obstacle. The clip's box was read off the
  hands and feet, not the hips (a vault's feet lead its hips by up to 0.9 m): vault box 1.3–2.1 m along, top 0.82;
  jump feet highest at 1.4 m; climb toes at the wall 0.42 m ahead. Near face, far face, height and the ground
  beyond are each matched; Space a stride or two early runs the gap first, at the same pace.
- **Running jump on open ground** uses the same capture, its time in the air matched to the body's.
  **Hard landing** (a fall over ~2.6 m): down on a knee and a hand, held about a second, then up.
  **Running.fbx** is the wanderer's run (the villagers keep theirs).
- **Colliders as drawn:** parapets now give 0.55 m (W-beam 0.78) as the top for a hand, but still block a body to
  1.2 m, so a jump cannot clear one into the valley. Lake railing top 0.98, cairns 0.8. Hill-cut walls: the face
  is where the stone is drawn (it was 0.05 m inside the road, 0.45 behind). Tents and parked jeeps can't be vaulted.
  Tree trunks are measured from each tree type's own bark (e.g. a small pine 0.20 m, was 0.49). The body's own
  radius is 0.27 (was 0.35 for trees, 0.30 for town). Together, you used to stop up to ~0.5 m short of a thin trunk.
- Checked in node only: the paths over sample obstacles (feet clear a jump's top by ~6 cm; a climb ends exactly
  on top; no jumps in speed). Not yet seen in a browser.
- Known gap: friends in multiplayer don't see these moves yet (they see a jump/run).

## User: roads, junction, walls "2D", invisible wall ends (2026-12-20)
Measured in node from the baked height map (`scratchpad/roadcheck.mjs`), before → after:
- **Junction:** the village road was routed on its own and ran 7–11 m beside the town road for ~140 m, climbing
  away to 4–5 m above it; each road's carving tilted the other ("road bending into the mountain", up to 2.8 m off
  flat under the asphalt). **Now a real fork:** it follows the town road (shared cells cost 0.25) and leaves it
  326 m from the junction, level with it for 12 m, then eases to its own line. A broken double give-way line is
  painted at the mouth, and neither road's markings cross the other's asphalt.
- **Hairpins** are built nearly level (grade × 0.3 on turns > 50°, × 0.6 on > 30°). **House yards** are no longer
  levelled onto the road. **The Sankri road's end** no longer hooks back beside itself.
- **Verges:** roads are carved flat 0.8 m past the asphalt before the cut or fill begins (earth banks right at the
  asphalt edge: 156 → 0). Parapets stand on the verge's outer edge; retaining walls at the foot of the cut.
- Asphalt off flat, mean / worst: Nainital 0.13/2.63 → 0.02/0.28 m; Sankri 0.32/2.84 → 0.02/0.36 m.
- **Trails:** benches up cliffs beside a trek heaped earth onto the path (a 25 m mound). Benches must now sit
  within 1.5 m of the path's height, and 2 m each side of a trek is held. Worst sideways tilt 4.45 → 1.20 (left:
  two tight switchback corners and the end of the Snow View Trail). Benches 33 → 24 (fewer on the treks).
- **Retaining walls are 3D:** a battered stone face, a coping, a back and closed ends (it was one sheet drawn on
  both sides). Every face is checked to point outwards (front faces only).
- **Colliders end where the stone ends:** walls and parapets get one collider per drawn piece (it was a 2.1 m block
  at every sample point: ~1 m of invisible wall past each end of a run, and a whole one where a run had a single
  point and nothing was drawn).
- The terrain was re-baked (`node scripts/bake-terrain.mjs`, 9 s). House, bench and stall positions near the
  roads may have moved, so coordinates in older reports may be stale. Not yet seen in a browser.

## User: yellow dots all over the screen at night (2026-12-20)
- They were fireflies: ~300 points round the camera at night, everywhere on the map, at 3× brightness (bloom made
  each a large yellow dot). **Fixed:** fireflies only in three glades, each 21 m across, in the first three flower
  gardens below 120 m (0.1% of the map). They're dimmer (1.5×) and half the size. Daytime pollen is unchanged.

## User: jeep speed and speedometer, E only in front, GTA controls, smaller prompt (2026-12-20)
- **Jeep:** it could only reach 31 km/h (38 with Shift): the air drag was four times too strong for the engine.
  Now ~64 km/h, 83 with Shift, 0–40 km/h in ~2 s; still about 60% of that in fields and on rough ground. Gears
  re-spaced. **Speedometer:** a dial from 0 to 120 km/h with a needle, the speed in figures and the gear
  (R/N/1–4), bottom right above the map, only while driving (`src/ui/speedo.js`).
- **E (and F) only on what is in front:** a 180° half-plane ahead of the camera (`src/core/facing.js`; anything
  within 0.5 m counts either way). Applied to people, shops, chai stalls, jeeps, horses, dogs, doors, temple bells,
  benches and riding behind a friend.
- **Controls, GTA-like:**
  - Left click: punch (once the mouse is captured; the first click only captures it). Right click no longer punches.
  - F: in or out of vehicles (jeep, seat beside a friend, horse, behind a friend); E still works for these on foot.
  - In the jeep: Space handbrake, E horn, F get out.
  - P: pause menu. Esc only frees the mouse (and closes an open menu, map, talk or shop). Stats moved to F3,
    fullscreen to F11. A one-time toast explains the freed mouse. Help, controls list and title hints updated.
- **Prompt:** smaller pill; its words fade after 3.5 s, the key (E or F, matching what to press) stays as long as
  there is something to do. Hovering brings the words back.

## User: gentler jeep, headlights, dark nights, a third town (Meghtal) (2026-12-20)
- **Jeep:** top ~42 km/h (W), ~48 with Shift; 25 km/h in ~2 s, then the last of the speed comes slowly (the
  engine's pull falls as (1 − v/vmax)^2.2). Fields and rough ground still ~60%. Speedometer dial now 0–80.
- **Headlights:** H at the wheel (H still hides the hints on foot). One spot light, ~65 m; they come on by themselves
  the first night you drive. The jeep's lamp glass glows only when they are on.
- **Nights dark:** moon light 0.5 → 0.12, sky fill 0.25 → 0.04, night fog and sky darker, and the eye adapts only
  1.3x at night (was 4.5x). What you see by: town street lamps, lit windows, headlights, a faint moon.
  **Street lamps** only in the towns (none on the mountain roads): a warm pool of light on the ground under every
  lamp (cheap, additive) and real lights on the 3 nearest (none on Low).
- **Meghtal:** a Nainital-like lake town high in the north-east (lake at 125 m, Nainital's at 1.5 m).
  - A pear-shaped lake (Megh Tal) in a bowl; houses terraced in 4 rows up its west slope (51 houses).
  - The Mall runs level along the shore to the Flats, a square with a railing over the lake, a temple and a tapri.
  - 10 shops with keepers, 5 of them new kinds: momos, café, curio, candles, fruit. Lamps every 12 m along the
    Mall's lake side, a gateway arch, ~20 people on the Mall and the Flats with their own lines, and a maroon jeep.
  - **The road:** 2.8 km, 5 m wide (one lane and a half). It forks off the Nainital road east of Naini Lake and
    climbs 123 m in long traverses with hairpins. About 1.2 km of it runs above a drop of 8 m or more.
  - Checked in node: asphalt within 23 cm of flat, legs never closer than 8 m, grade at most 11%, tightest bend
    5.1 m (the jeep turns in 2.3 m at a crawl).
  - In the travel list and on the map, with no number key (keys 1–0 are taken).
- **Bake fixes found on the way:**
  - The droplet erosion is chaotic: any ground change before it, however far off, reshapes the whole map (it moved
    the Nainital road). Meghtal's bowl is therefore laid on after the erosion; Nainital and Sankri are byte-for-byte
    as before.
  - Router hairpins could be "needles" (legs 4 m apart at different heights). The Meghtal road's legs are pushed
    11 m apart.
- Not yet seen in a browser: the user/tester should drive up at dusk (the khai, the hairpins, the lamps).

## User: Meghtal water, lit towns, quieter people, view distance, settings icon, lamps, stars (2026-12-20)
- **Megh Tal overflowing:** its water plane showed wherever the ground in its rectangle dipped below the lake level
  (the lip where the road climbs in). Now water only inside the lake.
- **Towns lit at night:** lit windows and lamp glass were drawn only within 300 m (counted as "detail"); they are now
  drawn as far as the town (1.1 km+). 62% of windows lit (was 45%), brighter (emissive 2.4 → 4.5, bulbs 6 → 8).
  Not done: distant haze still dims them.
- **People:** greet only when you stop within 3.2 m, look at them and stay ~1.3 s; the bubble stays 3 s. Walking
  past, they say nothing.
- **View distance** (Graphics): Near / Normal / Far / Maximum (presets Low→Ultra pick 0→3). It scales how far trees,
  town detail, people and shops stay fully drawn (×0.7 to ×2.2), the ground detail and shadow range (×1.5 max),
  and thins the haze (×1.15 to ×0.55).
- **Settings button:** a small gear (36 px) at the top left, replacing the hamburger at the top right.
- **Street lamps:** the glowing ground discs are gone (on slopes they floated and cut people in half). The ground
  under the 16 nearest lamps is lit in the terrain shader (inverse-square, facing the lamp, out to ~25 m). The 3
  nearest still have real lights for walls and people.
- **Stars:** 3000 → 300.

## T16 (movement review) outcomes
- **F1, F2 (rail and parapet over a drop):** done.
  - Hops and vaults check the ground 1.2–2.8 m past the far face and refuse if it drops more than 1.2 m.
  - Nothing thinner than 35 cm is climbed; thin rails are vaulted up to 1.2 m.
- **F3 (terrace slide-back):** a climb onto a terrace now declines if anything stands within the body's width at the
  landing (`townBlocked`, height-aware). Needs a re-test at 181.9, 538.2.
- **F4 (late snap):** a captured move eases from the feet into the clip's height over 0.18 s. The palms-first
  re-timing is not done.
- **F5:** done.
  - Punch reach 1.45 → 1.1 m.
  - People (r 0.26, children 0.2) and horses and yaks (two 0.38 m circles) push the wanderer out in its own
    collision step, every frame.
- **F6:** done. The move kind (hop, vault or climb), jump and hard landing are sent; the receiver plays the matching
  clip segment.
- **F7:** done for the lamps and knockback; the W-beam stall is not.
  - The square's lamp posts got colliders.
  - Knockback resolves wall collision at once.
- **F8 (turn before the body, stair jump):** deferred.

## User: headlights, steering, engine and step sounds, running, turning (2026-12-20)
- **Headlights:** beam 0.42 → 0.78 rad half-angle (about 90° across), softer edge, a little brighter (190).
- **Steering:** the wheel follows A/D slowly (rate 6 → 1.9; a tap barely turns it, about 1 s to full lock) and
  comes back a little faster (3.2).
- **Engine:** rounder and quieter. A sine an octave below the firing rate gives the body; the sawtooth and square
  are much lower (0.5/0.16 → 0.32/0.05); a second low-pass; filter opening cut by about half; overall 0.13 → 0.10.
- **Footsteps:** 30% quieter, and the grit and crunch layers are lower in pitch and quieter (the clicky part).
- **Running:** the wanderer's run is the Rocketbox run again; the motion-capture sprint is used only once you are
  actually sprinting (it was being played slowed down for ordinary running). Reverses the Phase 17 choice;
  watch T16's run and sprint ratings.
- **Turning:** a turning speed that builds up and eases off (fastest 7 rad/s standing, 6 walking, 3 at full run),
  instead of an exponential snap. The feet lead the hips a little (more when walking). A sharp reversal at speed
  slows you first. Simulated: 90° walking 0.5 s, 90° running 0.7 s, 180° standing 0.7 s.

## Realism branch, Part C batch 1: flicker and slowdown fixes (2026-12-22)
Plan: `team/REALISM-PLAN.md`. Checked with `vite build` and node simulations only (no browser run yet).
- **F4 lamp light jumping:** the 3 real lamp lights and 16 ground lamps are now slots that fade out (0.4 s) before
  moving to a new lamp, with a keep band (nearest 5 / 19 instead of 3 / 16). Selection re-sorted 6× a second.
- **F3 shadow edges crawling:** the sun's shadow direction moves in 0.15° steps (about every 1.5 s of flowing
  time) instead of every frame. CSM already snaps to texels; the turning light frame defeated it.
- **F1 governor popping:** sun rays and AO fade over 0.5 s when cut or restored. Resolution steps wait until the
  camera moves or turns (at most 1 s down, 4 s up).
- **F9 lake mirror stutter:** rung `refl: 2` now keeps the mirror every frame at 60% size.
- **F6 LOD popping:** 8% hysteresis on tree detail bands and town cell / detail visibility.
- **F5 road paint:** polygon offset −2 → −4.
- **T2:** the screen's refresh rate is measured again every minute, on return to the tab and on charger changes.
- **T4 background tab:** audio suspends while hidden; on return the gap is not one frame (no physics jump, and
  the governor no longer drops quality because of it). Multiplayer sends a 1 Hz heartbeat while hidden.
- **T8 context loss:** handled; if the context does not come back in 6 s, the page reloads at the same spot.
- **Debug:** F3 shows the 1% low, the screen Hz, battery or charger and the last governor steps. URL switches:
  `?nolampfade`, `?shadowsall`, `?norung`, `?norungdefer`.
- Not done yet: F2 (far cascades still rotate), F7 bench easing, F8 foliage shimmer (needs TAA, Part A step 5),
  F10 exposure (already smoothed), T6 shader precompile for later materials, T7 allocations.

## Part C batch 2 (2026-12-22)
- **F2:** at the wheel above 6 m/s, the second shadow cascade updates every frame (the far ones keep rotating).
  Note: a cascade that skips a frame stays consistent for static shadows (its lookup matrix is from its own last
  render), so only moving things lag there.
- **F7:** standing up from a bench fades like sitting down, hiding the switch back from the bench view.
- **T6:** once the people load, their shaders compile in the background (`compileAsync`).
- **Left for later, with reasons:** F8 foliage shimmer → TAA (Part A step 5). T1 heat trend and the 30 fps
  integrated-graphics default → Part B item 5. T7 allocations → needs a profiler run (give the tester a task).
  T9 pixel ratio is the player's own resolution setting. T10 asset streaming → Part A step 3 (KTX2, Meshopt).
  F10 exposure is already smoothed in real time. Tester task T17 checks all of Part C.

## Multiplayer across networks (2026-12-22)
- **Cause:** with no `config`, PeerJS used its defaults: one Google STUN server plus `eu-0/us-0.turn.peerjs.com`.
  Those relay hosts no longer resolve in DNS. So players behind carrier-grade NAT, symmetric NAT or mobile data
  had no fallback when a direct link failed. A friend with the right code saw "No room with that code" at 15 s.
- **Fix:** `functions/api/turn.js` (Cloudflare Pages Function) mints 6-hour Cloudflare TURN logins from
  `TURN_KEY_ID` / `TURN_KEY_API_TOKEN`; it refuses other origins. The client fetches `/api/turn` (4 s timeout),
  falls back to three STUN servers, and also accepts a fixed relay at build time (`VITE_TURN_URLS/USER/PASS`, for
  Metered or another provider).
- An ICE `failed` state, or a 20 s timeout after the room was found, now says the networks could not connect
  (with or without a relay) instead of "no room". Play together shows "connected directly" or "through the relay".
- Hidden tabs send a 1 Hz heartbeat (Part C, T4). Re-test: T9.

## Realism step 1: physical sky and colour grading (2026-12-22)
- **Atmosphere (`src/world/atmosphere.js`):** our own Nishita/Hillaire-style single scattering on the CPU, not
  `@takram/three-atmosphere`. That package needs its own precomputed textures, a world-to-ECEF frame and a deferred
  normal buffer, which is too much plumbing for the gain. It covers Rayleigh, haze (Mie, 2.2× standard, for a
  valley) and ozone, with the viewer 2 km up. A transmittance table is built once (≈35 ms at boot). A 48×40 sky-view
  table (by bearing from the sun, and elevation) is rebuilt as the sun moves, 6 rows a frame (≤1.5 ms), and swapped
  in when complete.
- **Sky dome:** samples the table, plus a limb-darkened sun disc in the colour the air lets through. Same uniform
  names and final line as before, so the weather's overcast greying still works. The disc is left out of the sky
  lighting capture and the horizon probe (it is the directional light's job).
- **Sun colour and strength:** from the atmosphere's transmittance, not a hand-tuned gradient.
- **Haze:** the fog colour is the horizon away from the sun, and it glows toward the sun (`fogGlowCol/Dir`,
  narrow: 0.18·s⁵ + 0.82·s²⁴). The uniforms reach every material through an `onBeforeCompile` accessor on
  `Material.prototype`; the program cache key stays the material's own hook.
- **Grade (`GradeEffect` in `src/post.js`):** five looks (day, golden, blue hour, night, storm), blended by the
  sun's height and the weather. Lift, gain, contrast, saturation and shadow tint replace the fixed hue/saturation
  and contrast effects. Parametric instead of a LUT texture: same result, nothing to load.
- **Checked** in real Chrome at noon, golden hour, sunset toward and away from the sun, and blue hour: no shader
  errors, 65–72 fps on this machine's window.
- **Fixed on the way:** the T7 people change had crashed every frame (`want` was used after the selection block).
  Found by this check and pushed at once.

## Realism step 2: light in the air (2026-12-22)
- **`src/world/volumetric.js`, a postprocessing Effect with depth,** first in the final effect pass (before bloom
  and tone mapping).
  - **Lamps:** closed-form in-scattering from the 16 nearest lamps, held within a 10 m sphere and fading to zero
    at its edge (∫ 1/d² − 1/R² along the chord). A first version without the sphere put a grey veil over the whole
    view. No raymarch; the cost was not measurable (20.3 vs 20.4 ms frame at the Mall on Ultra).
  - **Headlights:** a 12-step dithered march of the spot cone over 60 m, on the "High" setting of the new option
    (Ultra preset).
  - **Mist:** a closed-form exponential layer (28 m scale height) above the valley floor, which is the lowest
    ground within ~500 m, looked up once a second. Thickest at 06:36, gone by about 09:15, back with rain and
    overcast, faint at night. Its floor is never above the ground under the camera, and the optical depth is
    capped (a floor left over from before a teleport made the view solid).
- **Setting:** "Light in the air", Off / On / High (Low 0, Medium and High 1, Ultra 2).
- **Not done, and why:** the plan's half-resolution temporal raymarch with CSM sun shafts. The closed forms give
  the halos and mist at a fraction of the cost; sun shafts stay with the god-rays pass. `@takram/three-clouds`
  needs its atmosphere package (see step 1), so clouds stay the existing layer.
- **Test hooks:** `__wl.vol` (`on`, `lampK`, `headK`, `mistK`), `__wl.headBeam`, `__wl.grade`.
- **Seen while testing (existing, not from this step):** with the camera behind the olive jeep at its spawn
  (−348, 193), the view was an even dark blue at night, with or without the effect. Worth a tester look (T18).

## Realism step 3: ground relief and asset compression (2026-12-22)
- **Already in place before this step:** Poly Haven photoscans for the town (plaster, stone, slate, brick, tin,
  wood, shutters, lime) and for the six terrain layers, and Meshopt-compressed rocks.
- **Parallax occlusion on the near ground (High: 8 steps, Ultra: 12),** in `detail()` for level ground (the top
  projection). It marches through each layer's height (`terrain_height.jpg`, now loaded as a third array on
  High/Ultra only, 512 px tiles), 5 cm deep, with `textureGrad` in the loop and interpolation at the hit. It fades
  out between 7 and 14 m and at grazing angles. Checked: pebbles on the Deodar Forest path stand up, no errors.
- **Compression:** Soldier.glb 2.1 → 0.67 MB (WebP + Meshopt; `player.js` now sets the Meshopt decoder). Goat,
  sheep ×2 and yak Meshopt-compressed (about ⅓ of their size). Rock textures to WebP. Assets 62 → 58 MB. All 60
  animals and the soldier load (checked).
- **Deferred to Part B item 6:** KTX2 for the terrain arrays (the biggest graphics-memory user, about 170 MB on
  High). There is no `toktx`/`basisu` here, and the npm WASM encoder (`ktx2-encoder`) does 2D and cube only, so
  each layer must be encoded alone and the compressed array rebuilt at load.

## Realism step 4: one wind, feet on the ground (2026-12-22)
- **Shared wind (`src/world/wind.js`):** one direction for the valley, wandering about ±35° over minutes, and gust
  bands that roll downwind at about 6 m/s (`windGust(xz, t)` in GLSL). Grass cards, 3D plants and trees all read
  it, so a gust crosses a meadow and then goes into the trees, all leaning the same way. Before this, each plant
  type swayed on its own, along a fixed direction.
- **Foot IK (`footIK` in `player.js`):** after the clips and the overlays. The body drops for the lower foot's
  ground; a two-bone solve (thigh, knee) moves each planted foot to its own ground (terrain, house floor, jetty
  deck); the foot tilts to the ground slope (at most 0.45 rad). Everything is weighted by how planted the foot is
  (a lifted foot is left to the clip). Off while swimming, riding, driving, sitting, vaulting or doing a move.
  `window.__wlNoIK` turns it off; `__wl.ik` shows its state.
  Measured on a 0.8 slope: ankles 0.07 / 0.163 m above their ground without it, 0.132 / 0.132 with it; toes 1.3 /
  15.7 cm without, −3.1 / +2.2 cm with.
- **Not done:** IK for NPCs within 20 m (their animation is shared and runs at lower rates: needs per-person bone
  copies, which is Part B work), and look-at IK (the head already turns toward the camera).

## Realism step 5: TAA with a CAS sharpen (2026-12-22)
- **`src/taa.js`:** the camera is jittered by an 8-frame Halton(2,3) sequence, only around the main composer
  render (the projection is restored exactly afterwards; reflections, shadows and the bench view are unaffected).
  The resolve reprojects by depth (nearest depth on a cross, this frame's jittered inverse, last frame's unjittered
  view-projection), clips the history to the 3×3 neighbourhood in YCoCg (variance clipping, 1.25σ), and keeps 0.9
  of the history (down to 0.75 for fast motion). The history is dropped on a camera jump of more than 20 m.
- **The copy out is CAS-sharpened,** more when the governor's render scale is below the screen's (the "upscale"
  half of the plan's step 5: the governor's lower resolutions now come back sharper).
- **Settings:** anti-aliasing gains "TAA"; it is the new default on High and Ultra (Ultra was MSAA 4×, High SMAA).
  Also fixed: `msaa` was set to the raw `aa` value, so FXAA (aa=1) gave multisampling 1 and no FXAA pass. Now
  msaa is 4 only for MSAA.
- **Cost:** 2–5 ms a frame on the Iris Xe at Ultra (noisy: the governor was moving the resolution). No smearing
  was visible while turning the camera in the Deodar Forest. Testers: watch for ghosting behind people, animals
  and the jeep, and on the rain (T19).

## Realism step 6: the WebGPU port begins, behind ?webgpu (2026-12-22)
- **`src/entry.js`** is now the page's script. It loads `main.js` (the WebGL game) or, with `?webgpu`,
  `src/webgpu/boot.js`. They are separate chunks, so the game does not load any of the WebGPU renderer.
- **The preview (`boot.js`):** `WebGPURenderer` with the same height map (one 4 m grid), the same atmosphere tables
  (`skyView` read by a TSL node with the dome's mapping), sun colour and strength from the air, fog from the
  horizon colour, shadows, AgX, bloom, MSAA 4×. A panel has a time slider and the frame time.
- **Fallback:** with no WebGPU adapter, three runs the preview on its WebGL 2 backend and the panel says so. This
  is the case for Chrome on this Ubuntu laptop (WebGPU on Linux is still behind a flag): it ran there at about
  12–17 ms a frame.
- **Why the game is not switched:** everything that gives it its look is GLSL patched into three's materials
  (onBeforeCompile: terrain, flora, grass, water, fog, town paint) or pmndrs postprocessing and N8AO, and the
  WebGPU renderer runs none of it. Each piece needs a TSL version. Order: ground detail and bake → water → trees →
  grass → town → characters → GTAO/TRAA nodes. Then the preview becomes the game on machines with WebGPU.

## The Soldier removed; Space jumps, double Space climbs (2026-12-22)
- **User decision:** only the human (Rocketbox) wanderer, never the three.js Soldier. Removed `Soldier.glb`, the
  wardrobe's "The Soldier (classic)" choice and the code paths. A saved 'soldier' choice loads as the wanderer;
  if a saved look won't build, the default wanderer is built instead.
- **User decision:** one press of Space is only ever a jump (it no longer vaults on its own). A second press
  within 0.4 s, on the ground or in the first 0.6 s of that jump, looks ahead for something to climb:
  - up to 1.7 × body height (≈3.0 m) is climbed;
  - low, short things are gone over as before (hop, vault, climb over);
  - a wide top is climbed onto, and you stand up there (walls, benches, the trek stalls' tin roofs);
  - otherwise a short note (1.1 s): "Too high to climb", "Too long to climb over", "No room up there" or
    "Can't climb this" (tents, jeeps).
  High walls (above the clip's own 1.2 m) get a longer spring up to the edge.
- **Town:** the tops of solid objects can now be stood on (`stand` flag; not rails, posts, parapets over drops or
  building boxes). The stall roof is a collider at roof height only. `townClimbScan` does the look ahead.
- **Checked in Chrome:**
  - one press jumps 0.47 m with no vault;
  - a double press at a stall climbs onto its roof (2.3 m) and you stand there;
  - walking off the roof drops you to the ground;
  - a Nainital building gives "Too high to climb", gone within 1.5 s;
  - no errors.

## The body stops going into rock; the roadside divider can be climbed (2026-12-22)
- **Steep faces:** `groundBody` let the ground rise a flat 0.55 m within 25 cm of the body's middle (about a 65°
  face) before pushing back, so on the treks the legs stood inside rock steps. Now the allowed rise grows with
  distance at `FACE = 1.35` per metre (about 53°). Checked: at a Naina Peak rock step he stops with the ground
  30 cm ahead 4 cm over his feet (it was 38 cm, the leg inside the rock). 31° and 42° slopes still walk up
  (1.55 m and 1.91 m in 2 s).
- **Rocks:** only rocks wider than 1 m had colliders, as circles. Every rock is now a dome (`rockFloor`,
  `rockCollide` in flora.js): stepped onto where it is under a step high, stopped by where it is higher, and big
  ones can be climbed with double Space (`rockClimbScan`). The feet (IK) plant on rocks too. Checked: he steps up
  the edge of a boulder (0.43 m) and stops at its body.
- **The divider:** the roadside parapet blocks to 1.2 m on purpose, and a climb over it was refused wherever the
  ground beyond drops (nearly everywhere). A deliberate double Space now goes over: you come down on the far side
  at about road height and fall from there. A single Space still only jumps, so you can't go over by accident.
  Checked: a double press vaults the parapet; a single press stays on the road.

## Climbing: stuck on steep ground, and a double press made a moment early (2026-12-22)
- **Stuck in place:** after the steep-face change, a spot on an even slope steeper than 53° froze the wanderer
  in every direction. The step rollback undid any step that didn't reduce the overlap, and on an even slope none
  does. So Space could only jump in place, which is common round the trek stalls (slopes of 1.4–2.8 just in
  front of them). Now only a step that goes further into the face (+1 cm) is undone. Checked at the stuck spot:
  downhill and sideways 0.7–1.2 m in 0.8 s; straight up the face 0.1 m (still stopped).
- **Early double press:** it looked 1.6 m ahead at that instant only, so a double press 2–4 m before a shack while
  running was just a jump. It now stays ready for 1 s (through the first jump and the run up to it) and climbs
  when in reach; the reach is 1.4 m + 0.15 × speed. Checked: running at a tapri, double press 4 m out → climbs onto
  its roof (+2.4 m).
- From the downhill side of a stall on a steep hill the roof can be more than 1.7 × body height over your feet:
  "Too high to climb" is right there.

## Flowers no longer change kind as you walk (2026-12-22)
- **Cause:** two systems drew the ground plants. The far flat cards used a random wrap-around pattern (random
  offsets and random numbers made at load); the 3D plants near you used a per-cell hash on a world grid. Where
  the 3D ring took over from the cards, which moves with you, each spot's plant changed: another flower,
  another place. Also, the 3D plants were only placed in a ±78° cone ahead and rebuilt every 14° of turning, so
  plants could appear at the edges of the screen.
- **Fix:**
  - The cards now use the 3D plants' grid: 0.6 m cells, wrapped round the camera, each cell's numbers from the
    same integer hash (`vegRnd` in GLSL = `hash` in plants3d.js), the same number for the same choice.
  - The 3D placement reads the masks and the land map the way the GPU does (`lin()`, bilinear on the M grid)
    and the same noise texture (`vnoiseCPU`), so both decide alike.
  - Grass amount thins the same cells for both (`vegDens`).
  - The 3D cone is now ±110°.
- Checked in the Valley of Flowers: before and after 2.6 m of walking, the drifts and single flowers keep their
  places and kinds. No shader errors.

## Part B, batch 1: Lowest and Cinematic presets, sharpening, 30 fps lock, animation LOD (2026-12-22)
- **Lowest** (below Low):
  - no shadow map, shortest view (Near), 60% resolution, FXAA;
  - 25% grass, no 3D plants, glow, mist or reflections;
  - ground textures loaded at 512 px (a quarter of the memory).
  - Picked by itself when the GPU test is more than 2 × Low's limit (over 7.2 ms), and the start for software
    rendering (`SOFTWARE_START`).
  - Checked at Nainital's Mall: 59 fps on the Iris Xe (Ultra about 20 there).
- **Cinematic** (above Ultra): 4096 shadows to 1100 m, a new view step (k 2.8, haze 0.45), grass 150%. Never
  picked by itself. Checked: runs without errors; 26 fps on the Iris Xe, so it is for graphics cards.
- **Sharpening (CAS):** for every frame not using TAA, a CAS pass after FXAA/SMAA/MSAA. Its strength follows how
  far below the screen's resolution the frame is drawn (0 at full resolution, so the picture is unchanged).
  TAA's copy out already did this.
- **30 fps lock:** with the frame limit on Auto and the governor at its last step, the limit is 30, not an
  unsteady 40–50.
- **Animation LOD for people:**
  - every frame within 25 m and in fights;
  - every 2nd frame to 50 m, 4th to 100 m, 8th beyond;
  - out of view beyond 25 m, every 8th.
  Animals already had this.
- F3 already shows triangles, draw calls, the frame limit and the governor's step.

## Ground plants, second fix: the card-to-3D handover itself (2026-12-22)
The user still saw flowers and grass change while walking. Placement and kind already matched (a2efda2); the
handover still changed how each plant looked:
- **Colour:** cards tint each plant (random green per plant, darker in forest, drier on slopes, flowers × 1.12);
  3D plants had one fixed tint. Now each 3D plant gets its card's exact tint (`aTint` attribute, same formula).
- **Size:** the card pictures' frames are about 25% bigger than the models, so a plant shrank as it became 3D.
  3D plants are now scaled to their picture's span (`vegSpans` → `fit`).
- **Crossfade:** cards shrank and 3D plants grew over the same band, so for a few metres every plant was half of
  each. Now each plant swaps once at full size at its own distance (cell number 16/17, between 75% and 100% of
  the 3D radius), so swaps are scattered instead of a visible ring. The far edge of the cards (26–36 m) still
  grows in softly.
- Checked at the Valley of Flowers: 2 m of walking, flowers and patches stay as they were.

## Part B, batch 2: draw calls (2026-12-22)
Measured at Nainital's Mall (High) by hooking `renderBufferDirect`: town houses about 236 draws in the view and 269
in the shadow cascades; terrain tiles 141 + 250.
- **Town buildings merged over 2 × 2 areas (440 m):** small details stay per 220 m area, so they still hide beyond
  300 m.
- **Untextured town materials share draws:**
  - metal, brass, plastic, leaf and wire become `plain`;
  - boat and cloth become `plainD`;
  - glass, lit glass and bulbs become `glow`.
  Roughness, metalness and emissive move into vertex attributes (`rm`, `em`). `town.glow` drives the night glow.
- **Shadows from small town details:** cast only within 150 m.
- **Far terrain:** 4 × 4 tiles draw as one mesh while all of them are at the lowest detail. This helps mostly away
  from the middle of the map.
- **Result at the Mall:** main-view calls 735 → 672; peak calls with cascades updating 1643 → 1452. Night lights
  and day materials checked by eye.
- **Left:** other house groups outside `town.group` (about 96 draws), and terrain near-tile count.

## Human realism 1: people look at you and stand on the slope (2026-12-22)
- **New `src/world/humanIK.js`:** shared two-bone leg solver, `plantFeet` and `lookToward`. Moved bones are saved
  and put back before the next mixer update, so a bone no clip keys cannot drift.
- **Feet (people within 22 m):**
  - each person drops for the lower foot and the higher foot is lifted to its ground;
  - planted feet tilt with the slope;
  - ground is terrain or town floors;
  - off while sitting, running, in a move or in a fight.
- **Look (within 7 m, not in a fight or move):**
  - head 60% and neck 40% turn toward the wanderer's eyes, up to 70° either side and 29° up or down;
  - eases in over about half a second, and less while walking;
  - never turns for someone behind them (over 115°).
  - Checked: Geeta's head turned −41.5° for a wanderer at −42.5°.
- The wanderer still uses its own copy in player.js (tuned in step 4); moving it onto humanIK.js is a later
  cleanup.

## Human realism 2: skin, hair and cloth shading (2026-12-22)
New `src/world/humanShade.js`, applied to every person (folk.js `loadBody`) and to the wanderer's own materials
(look.js, after the wear patches). The Rocketbox bodies have only a colour texture, so this is done in shading:
- **Skin:**
  - the sun's light wraps about 25° past the shadow line, tinted warm red (1, 0.42, 0.28) × 0.5, as through skin;
  - skin pixels are chosen from the texture colour (`humanSkin`: r ≥ g ≥ b, moderate saturation).
- **Hair (the `_opacity` cards):** a Kajiya-Kay highlight, with the strands taken as running down the head. A
  sharp white one plus a broader one in the hair's own colour.
- **Cloth (body pixels that are not skin):** a soft sheen at grazing angles.
- The "done" mark is a WeakSet, not userData: `clone()` copies userData but not `onBeforeCompile`.
- Checked at 16:48 at the Mall: no shader errors; hair highlight and warm hands seen up close.

## Asset research done: free sources, real terrain (2026-12-22)
Full findings: team/ASSET-RESEARCH.md. The user chose **free only** and **real elevation data everywhere**.
- **People:** Rocketbox stays the base (115 avatars and 417 clips, MIT; we use 19 and 42), plus MakeHuman (CC0)
  for Indian and Pahadi faces and CC-BY Sketchfab dress as outfits.
- **Motion:** 100STYLE (CC BY 4.0) for starts, stops and styles; CMU mocap for climbing; Quaternius UAL (CC0).
- **Terrain:** Copernicus GLO-30 per place, with the world grown to 4 km. Details come from our own erosion pass
  (Gaea Community is non-commercial, so it is out). ESA WorldCover and OSM drive the masks and roads.
- **Ground, rock and plants:** Megascans (free on Fab again since 12 Nov 2026, any engine), Poly Haven, ambientCG.
  Deodar, rhododendron, blue poppy and Brahma Kamal must be made ourselves: no free models exist.
- **Rejected:**
  - Mixamo: the raw files cannot be redistributed;
  - Ready Player Me: shut down;
  - Bandai Namco and LAFAN1: non-commercial;
  - MetaHuman: too heavy for the web.
- **Order:** Rocketbox expansion → motion library → Pahadi faces and dress → real terrain (Nainital first) →
  Megascans ground and rock → flowers and trees.

## Human realism 3: setting off, stopping, turning, hills, and everyone's own walk (2026-12-24)
The user said to go ahead with everything on the list, starting with movement.
- **New `public/assets/people/gaits.glb` + `gaits.json`** (`scripts/bake-gaits.mjs`): Rocketbox walk_start and
  walk_stop with their way forward kept as a curve, and seven 100STYLE walks (CC BY 4.0, credited) cut to one
  clean cycle each: hill, tired, hands in pockets, hands behind the back, arms folded, heavy, limping.
- **Wanderer (third person):**
  - setting off and stopping from a walk use the real clips, and the body moves by the clip's own curve; the stop
    starts at the moment that best matches where the feet are;
  - facing the wrong way, the feet step round first (turn clips), then the walk starts;
  - walking slows with the slope, steps get shorter, the body bends to a climb, knees stay soft going down;
  - badly hurt, the walk limps (and is slower); the head follows the camera up and down and glances at people near.
- **Bug found:** the Rocketbox turn clips carry the turn in the root bone, and the game turned the body as well, so
  townspeople stepping round went twice as far as they should. `unturn()` in folk.js takes it out for everyone.
- **People:** porters bend under the load, hikers bend to steep climbs, townspeople and villagers each have a walk of
  their own; groups gather pace instead of starting at full speed.
- **`team/tools/walk-lab.mjs [m|f]`:** runs the real player.js in node on a plain slope and prints speeds, clip weights
  and how far planted feet slide. Before -> after (male, m/s): setting off 0.52 -> 0.33, turning round 0.67 -> 0.54,
  reversing 0.74 -> 0.58, up a 0.6 slope 0.83 -> 0.64. Gentle slopes and stopping are about the same as before.
- **Not yet seen in the browser** (the Chrome extension was not connected): needs a look by eye.

## Human realism 4: faces that move, relief on skin and cloth, ten more people (2026-12-24)
- **All avatars rebuilt** from the facial versions (`scripts/fetch-people.mjs`): 29 people (19 before), 1024 px colour and
  relief (normal) maps, about 0.5 MB each. The 175 expression shapes are mixed down to eight (`FACE` in
  peopleData.js), on the head and hair only.
- **`src/world/face.js`:** blinks, speech, smile, frown, squint in rain or snow, breath after a climb. People within 14 m
  and in view; the wanderer always in third person. Friends chatting take turns to speak.
- **Left out on purpose:** swimwear, chef, burqas, Gulf dress (they do not belong in these hills).
- **Relief maps:** green is checked per map (Male_Adult_06's head was the wrong way up). Off on Low and Lowest.
- **Hair painted on heads** is no longer shiny.
- **Wardrobe:** six more outfits and faces.
- **Cost at the Mall, High, Iris Xe:** 35.4 ms with relief, 35.6 ms without (the same, within noise).
- Movement round 3 was also looked at in the real game: turn, first step, walk in profile and folded-arms walk are fine.

## Ground, rocks and plants round (2026-12-24)
- **Bug fixed, rocks were boxes:** compressed models store positions as whole numbers for -1..1; flora.js moved and
  scaled them in that form, so anything outside was flattened onto the sides of a box. `src/core/geo.js` `plainGeo`
  turns them into plain numbers first. Use it before `applyMatrix4`, `translate` or `scale` on any loaded .glb geometry.
- **New scans** (Poly Haven, CC0; `scripts/bake-rocks.mjs`, one process per scan, about 4 s in all): 300 crags on
  slopes of 0.55 to 1.1, 90 fallen trunks, 150 stumps, two more boulder sets. They keep off paths, fields, gardens,
  water, benches and the benches' views.
- **Every rock has a far version** of about 500 triangles.
- **Ground:** cliffs use rock_face_03, greyed (it was lichen_rock, almost black); the black cracks in the snow texture are
  lifted; the edge between hard layers is ragged, not in 1 m squares.
- **Plants:** ferns are 0.55 of their old size (some were 2.6 m wide). The square's flower bed is real flowers
  (`src/world/beds.js`), not cubes.
- **Not used:** fir saplings (420,000 to 685,000 triangles each), nettles, shrubs (need a new plant atlas).
- **Cost, High, Iris Xe, all rocks on against off:** the Mall 37.8 / 37.0 ms, the forest 39.2 / 38.6 ms.

## Speed round 1: ground textures stay compressed on the graphics chip (2026-12-24)
- Ground colour and relief are KTX2 arrays (`scripts/bake-ktx2.sh`; `loadKtx2Array` in textures.js): colour as ETC1S,
  relief as UASTC. The old JPGs are only the fallback. Download 13.4 MB (was 12.7).
- **Graphics memory of the two (worked out from their sizes):** High and Ultra 160 -> 40 MB, Medium 64 -> 40 MB with the
  colour at full 2048 px (was 1024), Low 64 -> 16 MB, Lowest 16 -> 4 MB.
- Seen in the real game on High, Medium, Low and Lowest: ground right, no errors. Also seen: the six new outfits, the
  frown and the squint in rain.
- `__wl.loadLog`: each loading stage and when it began. High: 10.6 s, of which shaders 5.0 s, forest 1.1 s. So growing the
  forest in a worker is dropped: it would save a second at most.

## Speed round 2: shaders were made two or three times over (2026-12-24)
- **Wrong target:** `compileAsync` ran with the screen as target, but the game draws into the post-processing buffer, and
  three keeps a separate version for each. `compileScene()` in main.js sets the buffer as target. Always use it.
- **Retired shadow type:** `PCFSoftShadowMap` is swapped for `PCFShadowMap` by three at the first frame, which remade every
  shader. main.js now asks for `PCFShadowMap`, which is what was drawn all along.
- **High, Iris Xe, one load each, before / after:** shaders 288 / 129; shader wait 4.6 / 0.7 s; loading 10.2 / 6.2 s;
  freezes in the first seconds of play 7.4 s (longest 5.1 s) / 1.4 s (longest 1.1 s). Nightfall makes no new shaders.
- **House impostors dropped:** the whole town costs about 1.4 ms (19.8 against 18.4 ms, facing it).
- **Testing:** load the game in a fresh tab and close the old one. Six reloads in one tab ran the laptop out of memory
  and the system killed Chrome. One loaded game on High takes about 3.5 GB.

## Human realism 5: how people take the light (2026-12-24)

Asked for: people like GTA V / Red Dead 2. This round is what the avatars we have can give; no new downloads.
- **All heads share one texture layout,** so `humanShade.js` finds eyes, lips, nose, forehead and ears by place.
- **Skin:** pores (a tiled relief), light carried past the shadow line with red furthest, oilier nose/forehead/lips, ears
  that glow against the sun. **Eyes:** wet cornea, iris set back, ring round it, lid shade, brown for everyone.
- **Hair:** strands told from the scan itself (sharp against blurred), so any dye keeps them; much darker than before;
  dithered soft edges where TAA is on (`FOLK.softHair`). Hair cards no longer cast shadows (they threw blocks on the face).
- **Old bug:** the hair dye also coloured a strip of forehead (`hairLike` in look.js stops it).
- **Rest:** a trace of smile and raised brow, so nobody scowls.
- **The wanderer** wears the 2048 px scans on High and up (`scripts/bake-hero.py`, `public/assets/people/hd`, 32 MB in all, only
  the two chosen are loaded).
- **Cost, Iris Xe, the Mall:** High 22-27 ms (20-26 in earlier runs), Low 13.5 ms. High was being drawn at 0.74 of 1.19 pixel ratio by
  the speed governor: that is why the picture is soft.
- **What is left needs new models:** about 3,000 triangles a head, hair in a few cards, clothes as one skin with painted folds.

### Human realism 5, second part (2026-12-24)
- **Working copy moved** to the shared volume. The old one is deleted; `assets_src` (6.9 GB, not in git) is only there.
- **Rounder wanderer** (`src/core/smooth.js`, High and up): every triangle of head and body becomes four on the curve of the
  normals (body 19,040, head 12,944 triangles). Tested on a sphere: 0.1% off round, 2% for a flat split.
- **Hair strips** take the light as the round of the head (`roundHair` in folk.js), for everyone. Their own flat sides
  showed as pale bars. Faint lines remain at the back of the short curly hair.
- **Glasses:** clear dark lenses and thin rims in place of black discs.
- **Cost:** High 23-24 ms at the Mall. Worst frames varied, 27 to 72 ms (p95), just after loading.
- **New bodies looked at and turned down:** Grab3D (CC0, but AI-made drafts, hair sculpted on, no face shapes), MakeHuman (CC0,
  faces no better than ours, plainer clothes). MetaHuman: Epic's licence page allows any engine, free under $1M a year; it
  needs Unreal on Windows.

### Movement and contact, and the animation lab (2026-12-25)
- **Asked for:** keep the character, make every movement and touch look real; a page where each move is played and improved one by one.
- **`animations.html` (`src/lab/lab.js`):** every object on it is built by the game's own code (`buildYard` in town.js, a cabin, chai stall,
  boulder, trunk, horse, dog, jeep); only the plain floor, slope and pool are the page's. 49 moves, slow motion, one frame at a time,
  "Solid edges" (the colliders), notes. `lab.check('Over a park bench')` in the console plays a move fast and gives: fastest one-frame
  jump (m/s), foot slip, hand miss (cm), and how far the body is inside a drawn object (`sink`, cm; `lab.sink.box` says which).
- **`src/player/contact.js`:** hands on wheel, reins, wall tops, doors, dogs; feet that stay put; every change of pose eased.
- **Standing jump and stepping off an edge** are shaped (`airPose`). Mixamo's "Jump" was a dancer's leap, a leg kicked out.
- **Getting on a horse:** hands to the saddle, foot in the stirrup, up, the far leg over the rump; the reverse getting down.
- **Old bug:** clips were scaled by their own first frame (climb 2.6x too much, so it floated 0.9 m high). Scaled by the standing hip now (folk.js).
- **Solid as drawn:** benches (seat and back apart), stall counter, roof, posts and furniture, temple plinth and pillars, rails, signs, flower
  bed, cabin furniture. New solids: `seatSolid`, `postL`, `propSolid`. The temple got a step: its bell could not be reached.
- **Feet:** toes kept above the ground, no foot into a solid ahead, a vault lands short of what stands behind the obstacle.
- **`player.walkTo` / `walkToSeat`:** he walks up to a door, a bell or a bench, round its end if need be, and stops before he acts.
- **Still weak:** 5-10 cm of a foot or thigh in the obstacle at take-off of a vault; the woman's feet slip after a vault (about 1 m/s), both slip
  punching; a hard landing and taking a blow are abrupt (16-18 m/s). Haunted house furniture not checked.

### Smooth switches, sitting, the jeep, the glare (2026-12-25)
- **Any switch of pose** starts at once at full weight, and the gap to the pose before fades over about 0.3 s, keeping the speed the limbs had
  (`closeGap` in contact.js). A net catches any jump nobody asked for (`layer.caught` counts them).
- **Double Space on the run:** the second press used to put him back on the ground in one frame. The first press's jump is now carried on into the vault.
- **Sitting:** backs up to the bench (`SEAT_GAP`), feet planted, hips down and back. **Jeep:** one leg in, a hand on the wheel, across, the
  other leg; out the same way (`layer.path`, `along`). All feet on its floor (`jeepFoot`), passengers' and friends' too.
- **Walk that seemed held back:** (1) the clips cover less ground than the body moves: the stride is now stretched to match; (2) the walk's last
  frame was not its first, a 10 cm hop every stride (`closeLoop` in folk.js); (3) on slopes a fifth of the standing pose was mixed in, and the
  rear foot was held as if planted: height is now measured from the ground under each foot.
- **Driver's body** leans by the felt acceleration on a damped spring (`swayWith`): back at most 7 degrees, forward 15, sideways 10.
- **Glare at the wheel:** TAA took the jeep for still ground and smeared it. `taaMover` gives it its own motion. Flicker on it, measured
  frame to frame: 13.5 before, 6.9 now, 6.3 with TAA off.
- **`lab.strip(name, from, step, view)`** draws ten moments of a move side by side.

### The real horse, stopping from a run, the running jump (2026-12-25)
- **Horse:** "Title Midnight" by Hoodbooger420 (Sketchfab, CC BY 4.0, credited in the game's credits), baked by `scripts/bake-horse.mjs` to
  `Horse_Real.glb` (2 MB; 28k triangles, saddle 11k). It is sold in black only: five coats are coloured by vertex in animals.js (`COATS`). Its own
  saddle and stirrups; seat, stirrups and bit are measured from it at loading. Walk, trot, gallop, idle, graze. Five close by cost 0.8 ms a frame.
  `Horse.glb` and `Horse_White.glb` are no longer used.
- **Stopping from a run:** braked at 4-6 m/s2 (about 1.4 s) through a jog and a walk to the walk's own last step. It took a third of a second, then
  a captured skid; that one is now only for being stopped short.
- **Running jump:** after landing, the run came back at any moment of its stride, so the leg about to land kicked up to 67 cm. It now comes back at
  the moment whose feet are where his are, going the same way (`matchStride`).
- **Steps:** the body rises over a few frames after the foot (`stepLag`); it hopped a whole step in one frame.
- **Knees bend one way:** `solveLeg` takes the side; on an almost straight leg it could fold the knee backwards.

### Our own layer over bought models: the horse first (2026-12-25)
- **The way:** the bought clips stay the base; `src/world/horseLayer.js` works on the bones after the mixer (`restore` -> mixer -> `apply`). To do the
  same for another animal: name its bones, keep the order, add to the clip and never replace it, except in a move of our own.
- **Added to every clip:** hooves on the ground each on its own, lean into turns, neck and tail bending, head up in braking, eyes and ears on whoever is
  near, ear flicks, tail flicks, breath after a gallop. **Moves of our own, without a clip:** jump, head shake, pawing. `Rear` is the author's clip.
- **Jump (Space, riding):** the arc is measured first against what stands under it (`hopNow`); it takes off where it clears, up to 1.6 m of rise, else
  it refuses and rears. Standing still, Space rears. Friends' horses read the jump from their height; no new network message.
- **Skin (`horseSkin`):** blaze, star, socks, dapples, dust, sweat, hair grain in the shader from the rest position (`aRest`), different per horse. A wild
  horse surprised within 6 m may rear before it bolts. Nine horses close by: 1.7 ms a frame on High.
- The rider turns with the saddle (`a.tilt`) and his back with part of it (`a.rp`); no riding off before he is seated.

### Obstacles by their measures, not by their names (2026-12-25)
- **Jumping (as it was):** height and depth of whatever is ahead choose the move: under 30 cm walked at, to 55 cm a hop, to 1.05 m a vault (thin rails to
  1.2), above that a climb, to 3 m; up to 1.4 m deep he goes over, deeper and standable he ends on top.
- **Going round (`src/core/steer.js`):** a point is walked ahead through the game's own colliders (trees, rocks, houses, town, jeeps, people, animals), so
  anything new that collides is gone round without a line written for it. The smallest turn that gets past the front of it wins, up to 54 degrees (80
  when touching); he keeps to the side he chose; no way past, he goes on and is stopped. Not in first person, nor when walked to a seat.
- **Running at something low he keeps straight**, to jump it with Space; walking he goes round it. Space while going round looks where he was sent.
- Ridden horses use the same (wider, looking further). Horses now collide with rocks; they walked through them.

### "They look broken": what numbers did not show (2026-12-25)
- **Look at the strips, not only at `lab.check`.** Two plain faults passed every number. The check now also gives `under` (legs under the ground) and
  `away` (hips turned from the way he goes).
- **Vault and running jump are our own now** (`scripts/own-moves.mjs`: keys of directions, put on the bodies by `retarget-mixamo.mjs`). Mixamo's "Vault
  Over Box" is a parkour spin, 340 degrees; its "Jump" bends him double. To change one, edit its keys and run the retarget script.
- **Fight moves stood knee-deep:** Mixamo's files come from characters of two sizes and all were measured by the first. Each by its own rest now.
- A standing jump bends the knees first (0.11 s). A boulder is climbed along its side.

### Phases 0 to 4: a base to build on, a living village, a first chapter (2026-12-25)
- **`npm test`** is the one command: unit tests, contact and climb labs (man, woman), build; three at a time, about 6 s. In the browser: `team/tools/bench.js`
  (six places), `team/tools/soak.js` (long session). F3 shows the performance overlay.
- **The town is drawn as one material** from a texture array, and far things as one mesh each (`core/hlod.js`): Nainital on Medium from 1,060 to about
  430 calls. Processor time a frame fell; the graphics chip's did not: its cost is lit pixels, so the next gain is there, not in fewer draws.
- **The governor has two hands**, one for the graphics chip and one for the processor, and pulls only the one that is late.
- **No Web Workers:** the main thread's time is mostly the renderer handing over draws (8 of 11 ms), which a worker cannot do without moving the whole
  renderer into it.
- **Saves (`core/save.js`):** a part registers `get` and `set`; two copies in turn in IndexedDB with a checksum, a third in localStorage as the page
  goes. Raise `VERSION` and add to `MIGRATE` when a part's shape changes. Free game and story are separate slots.
- **Player modes (`player/modes.js`):** the order in which mount, drive, sit... win, in one table. The animation itself is still in player.js.
- **Sounds have a place:** pass `{ x, y, z }` where `pan` was a number. Loudness by distance stays with the caller; walls dull it.
- **The day (`world/routine.js`):** each group has a number and is out while the share for its kind and hour is above it. Nobody appears or goes in view.
- **Children are never hit** (they run); the story's people cannot be hit either.
- **Story (`src/story`):** `run.js` knows nothing of the game, `chapter1.js` is only words and places, `index.js` joins them. A test walks every line and both
  endings. Assumed, the user has not said: separate mode, made-up village name (Devgaon, standing where Sankri does), the player is the husband, one player.
- **A lost graphics context:** the page is saved and built again. Restoring in place left the ground black (its colours were drawn on the card).

### Long sessions: what to run before a release
1. `npm test`. 2. `/?test&q=medium&norung`, `wlSoak(12)`: geometries, textures, programs, objects and page elements level off by about lap 7 (2026-12-25:
685, 430, 123, 5445, 977), script memory falls back now and then. 3. In and out of the Old House ten times; the same numbers. 4. Save, close, return: same place,
hour, purse, horse. 5. Hide the tab for ten minutes and return: no jump, no lowered quality. 6. `WEBGL_lose_context`: the page comes back where you stood. 7. Two
browsers in one room for twenty minutes, one leaving and joining. 8. The story from start to end, closing the page once in each step.
Run on 2026-12-26: all but 8's closing the page in each step; 7 for ten minutes, on one computer.

### Phase 4.5: graphics cost and stability (2026-12-26, `team/reports/PHASE-4.5.md`)
- **Measure the chip alone:** `team/tools/gpubench.js`, no other tab drawing. A forgotten window made Medium look like 43 ms instead of 23, twice.
- **n8ao: `transparencyAware` stays off.** By itself it turns on when anything in the scene is see-through, and draws the scene twice more each frame.
- **Lamps that are out leave the shader** (`core/lights.js`); meshes are welded (`core/weld.js`); near things are drawn first.
- **Auto picks 60, 45 or 30** (`makeTarget`); steps come back by forecast. No limit uses the same with higher rates and never holds frames back.
- **Leaving a page frees it by hand** (`core/letgo.js`): the browser does it too late for the next page. Anything big and new should hang on the scene, to be found.
- **Legs are kept out of what is vaulted** by a slow correction that is not carried over into the next frame (it fed on itself and snapped).
- Profiles of test browsers go in `/tmp`, which is memory on this laptop: delete them after each run.

### Phase 5: about 1970 (2026-12-26, `team/reports/PHASE-5.md`)
- **The period and its rules:** `team/ART-DIRECTION.md`. Only the corner `OLD` in `world/heritage.js` follows them so far; the rest waits for approval.
- **Levels of detail are index ranges in one mesh** (`core/lodmesh.js`, made by `scripts/people/lods.mjs`; run it again after replacing a person or an animal). Never put index lists in `userData`: cloning writes them out as text.
- **Crowd runs of `gpubench.js` before 2026-12-26 are too high**: they drew every animal in the valley.
- **Pictures are cut to the preset after loading** (`core/texcap.js`; `&fulltex` turns it off to compare). Code that reads a picture later finds the small one.
- **A look with `lead`** is a finished body (`player/leads.js`); clothes and hair swing by `player/sway.js`. Rebuild with `node scripts/leads/hero.mjs` or `wife.mjs`.
- **Sound beds** go in by `scripts/sound/make.mjs` and are named by place in `ambience.js`.

### Characters (2026-12-26, `team/CHARACTERS.md`, `team/reports/CHARACTERS.md`)
- **A character is data** (`src/characters`): profile, feelings, gestures, laid over the clips before feet and hands are solved. One controller, one skeleton.
- **The story's man is fixed**; his look is worn with `setLook(look, false)` and never stored. The purse and the jeeps are kept only in free roam's own storage.
- **`untouchable()`** (profiles.js) is the one place that says who cannot be fought. Children are no longer aimed at either.
- **English only**, voices with a commercial licence. A line's file is named after its words, so an old recording cannot play under new ones.
- **`drive.mjs --gpu-hidden`** draws on the graphics chip without a window. A window that another covers stops drawing on this desktop: runs side by side in windows froze.

### Phase 6B: the whole world about 1970, and sound with a place (2026-12-26, `team/reports/PHASE-6B.md`)
- **One world for both modes**, and the rules for it in `team/ART-DIRECTION.md`. The Himalayan names are only ids now (`world/names.js`): never rename an id, it is in saves.
- **Houses are parts and dice** (`world/frontier.js`), seeded by where they stand, so everyone in a room sees the same village.
- **Clothes are drawn by where a point lies on the resting body** (`world/clothes.js`), plus one skinned mesh for what hangs: at most one more draw a person, and about 5 ms once when somebody is dressed.
- **The ears** are 70% of the way from the camera to the one you play, and turn with the camera. The browser's own listener never moves: directions are worked out in the ears' axes, and each
  chain fades between two head models. Moving one of Chrome's while it sounds clicks, however it is moved.
- **A sound is given a place and a kind**, never a volume by hand (`audio/acoustics.js` has the kinds). What is always there uses `place`, a sound made now `out`, a recording `hold`.
- **A chain rests 0.3 s before it is used again**; without that 4 in 60 were silent.
- **Thunder** is late by distance over 343 m/s, from the storm's own middle, which drifts with the wind.
- **Voices: a comparison only.** No line of the game is to be made again before the user has chosen.
- **Two browsers at once on this laptop can lose the graphics context** (both at the same moment). Speech models and browsers one after the other: memory ran out twice on 2026-12-26 and took the session down. Run a
  speech model with `systemd-run --user --scope -p MemoryMax=10G -p MemorySwapMax=0`, so that only it is stopped.

### Sound that can be followed, and guns (2026-12-26)
- **No background recording may have a creature in it**: it would be heard from everywhere. Creatures call through `world/calls.js` (who has a voice at what hour, and whose turn it is).
- **A storm has a middle** (`weather.heart`): ask `localWeather(x, z)` what it is like somewhere, never `weather.g`.
- **While aiming** `player.aimYaw` holds the body, `player.legYaw` turns the legs under it, and `player.backward` runs the walk in reverse.
- **`gunsAfter` has the last word on the camera and its lens** while a gun is up; it gives both back.
- Checks: `guns-check.mjs`, `guns-net.mjs` (two browsers), `audio-check.mjs`.

### The home, the horse, and what a gun does (2026-12-26, `team/reports/HOME-AND-GUNS.md`)
- **`'dawn'` (`player/rest.js`) is the only thing that says a day has passed**: 5:00, once a day, slept through or not. The dead go then, and the blood; somebody new stands in their place a dawn later.
- **A dead person leaves their group** for one of their own (`kind: 'dead'`), so that their friends are not held up by them. They are in the save.
- **The horse is loose within 34 m** and comes only when called (`C`). Beyond 230 m on foot, 130 m in a jeep, it goes home. Tied, it stays.
- **Getting on a horse is a blink** (`blink` in `rest.js`), never the climbing clip.
- **An engine loop is held at one pitch when it is cut** (`scripts/sound/arms.mjs`); the game runs it at the revs' speed (`audio/motor.js`). A raw recording that rises and falls cannot be used so.
- **The last thing before the loudspeaker rounds off peaks** (`ambience.js`): a recorded shot is over the top before the limiter closes.
- **`drive.mjs` closes its browser when it is stopped from outside.** It did not, and browsers left behind kept the laptop at 90 °C.
- Checks: `life-check.mjs` (horse, sleep, sofa, wife), `death-check.mjs` (wheel, death, blood), `arms-sound-check.mjs`, `home-check.mjs`.

## Homes, people and jeeps (2026-12-26)
- **A home of the town is one of eight kinds** (`KINDS`, `world/homes.js`), shared out by the leaning of its town and never like its neighbours. The shell is hollow at the ground floor and never changes; the room (`world/homesIn.js`) is made within 26 m and taken down beyond 48. None of it is shared with the family's cottage but the unseen working of doors, floors and camera. About 1970, worn and plain: no modern thing, no bright white, no clean paint.
- **Who is at home** (`world/residents.js`) is settled by dice from the house, the day and the three hours: about 45% by day, 82% at night. Behind a shut door they are away (`g.away`), so that they take no body from the street.
- **A front that stands back needs its forecourt**, and a terrace its flags as a floor: without them no doorstep could be reached. `houses-check.mjs` walks from the road to every door.
- **Rooms keep the sun out** (`roomDay` in `homesIn.js`) and take the light of the day as one even light. The sun came in along the foot of the walls.
- **No drop of rain is drawn under a roof** (`world/cover.js`). A new roof must be added there (`buildCover` in `main.js`).
- **Hands go up only when a gun is pointed at them**; one in the hand does nothing. About 8% carry one. Children, the wife and the story's people cannot be shot.
- **Anybody hit by a ball is thrown by it** (`world/jolt.js`), alive or dead: a pose laid over whatever the body is doing, taken off again before the mixer runs (three.js does not write a bone whose clip stands still). One who is down is hit by the bones of the body as it lies.
- **A tamed horse steps up on 0.75 m** (`CLIMB`) and jumps up on or over what is no higher than about 1.7. Wild ones keep to the ground.
- **Jeeps lose pull with speed** (`pullAt`): 17 km/h in 2 s, 31 in 5, 45 in 9, 58 in 14. The top speeds are not changed by it.
- **More people on a strong computer** (`strong` in `people.js`): graphics Medium or better, 8 threads, 8 GB as the browser tells it, and room for files; 5 more bodies, or 10 from 12 threads and High. They come last in the list, since the dead are saved by their place in it.
- **Shops** shut between 20:00 and 23:55, each at an hour of its own (`world/shutters.js`).
- Checks: `houses-check.mjs`, `ride-check.mjs`, `people-check.mjs` (PART=aim, crowd, others, beasts), `shops-check.mjs`, `jeep-check.mjs`. `arms-sound-check.mjs` hears whoever walks by: run it again before believing a failed silence.

## Rooms on Cloudflare (2026-12-26)

- **PeerJS is gone.** The one who opened a room carried it: every state went through them, and the room closed with them. Now a room is a Durable Object (`server/rooms.js`), free of charge, and lasts a day after the last player leaves.
- **Four players** (asked for by the owner), one of them the opener. Anybody can open a room.
- **Two ways** (`src/net/multiplayer.js`): what must be quick goes straight from player to player (`mesh.js`, 20 a second, nothing sent twice); what must arrive goes through the room. Where no straight link can be made, states go through the room too, 10 a second and one every 2 s standing still. No TURN: it is charged for beyond its free share.
- **The keeper** (`net.state === 'host'`) is whoever has been in longest: the time and weather are theirs, and pass on when they leave. Only they can sleep until morning.
- **Shown 60 ms in the past on a steady link, not 150** (`Pace` in `code.js`): it follows how evenly the updates come. Two games on one computer: a friend is seen 84 ms late (straight), 149 ms (through the room); 282 ms before.
- **Blows and balls between players** only where whoever opened the room chose it.
- Checks: `rooms-check.mjs`, `rooms-net.mjs`, `unit/net.test.mjs`. Between two networks it is still to be tried (T9).

## One valley for everybody in a room (2026-12-26)

- **Made by the same dice.** Houses (seed 77), people and animals are laid out alike in every game, so each has a number (`nid`) that means the same to all. A new thing that friends should share needs a `nid`, and no `Math.random` or anything of the player's own in how it is laid out. The houses used to be laid out anew for each player: no more.
- **Each group of people and each animal has one owner** (`core/share.js`): the game of the nearest player, which moves it and tells the others (`net/life.js`). Whoever has one in hand (a fight, a talk, a horse of theirs) keeps it. Ask `mine(e)` before moving anything; `claim(e)` before acting on it. Every change of hands counts `claim` up, and the higher count is right.
- **Through the room, surely:** deaths, doors (`ev`), what is written (`chat`). Straight between players: all that moves.
- **The same number of people for everybody**: those a strong computer alone used to have are in every game's list, and stay at home when a weaker one plays alone. How many are *drawn* still goes by the computer, the nearest first.
- **Still each game's own:** the voices, birds and butterflies, the ghosts of the haunted house, the shopkeepers' fright (their deaths are shared).
- **A jeep does not hurt whoever rides in it**, nor anybody where players cannot hurt each other. The keeper says every four seconds where the parked ones stand.
- **The story is locked** (asked for by the owner): the button on the title screen is off. `?test&story` still plays it. To open it again: the button in `index.html`, and `story: playStory` with the way back into it after a reload in `main.js`.
- Checks: `life-net.mjs`, `jeep-net.mjs`, `rooms-check.mjs`, `unit/share.test.mjs`.

## A valley that answers back, and Lana (2026-12-27)

- **What a person stands** (`world/wits.js`) is settled by their seed: a revolver takes two or three rounds, a rifle one. Hit once, they go lame. About one in seven carries a revolver; one or two in the valley are dangerous (`fierce`), in black, and there is always at least one.
- **Whoever sees it** cries out and runs, hides behind something, vaults what is low or goes indoors, and comes out again later.
- **Whoever hunts you gets over a wall or goes round it** (`shootStep`): they used to run against it for ever.
- **A death is avenged** (`world/revenge.js`) by one who belonged to them, for two or three days. When it is done a line says who: "Simon will take revenge for Ellen", or which gang (asked for by the owner). After that not a word, and nobody shouts first: while you are anywhere about the place they are put somewhere you do not see, walk up with the gun hidden (`stalk`) and shoot, and most of it hits. They wait while you are indoors. Saved. It is over when they die.
- **The well-off can be robbed** (`rich`, `pocket` in `world/wits.js`): about nine of the townspeople dress in a pale or coloured suit or a good frock and carry 90 to 200 cr; anybody else has a few coins. E beside the body, once. Taking 60 or more sets a gang on you (`people.onRob` in `revenge.js`): five, for four days, together. One of them alone shoots worse than somebody avenging his own, since there are five.
- **Danger is a red zone round your own arrow**, on both maps, while somebody who is after you is within 260 m; the nearer they are the stronger and quicker it beats (`dangerZone` in `ui/hud.js`). Not who, nor where: the owner wanted neither a dot nor a warning sign on the person.
- **Whoever you hurt does not go back to their day** (`m.scar`, `awayStep`, `shy` in `people.js`): they make for a house, or out of sight in the open country, stay in for some minutes, and for three days are off as soon as they know you again; the dangerous ones stand their ground. A shopkeeper puts up his hands and sells you nothing. Saved. In a room with friends they run, but do not go indoors.
- **Shops are walked into** (`world/shopsIn.js`; asked for by the owner): the ground floor is hollow (`shopShell` in `heritage.js`), every kind has a room and goods of its own, and you buy at the counter inside (`s.reach`; `s.spot` is the place outside the front). A room is made within 30 m and taken down past 52, a few milliseconds a frame (`furnish`, `fill` in `homesIn.js`; homes are made the same way: in one go they cost 130 ms). A new `yield` belongs in any loop that makes thousands of pieces.
- **The barber's chair**: you sit, he cuts, the hair is shorter (`shear` in `player/look.js` takes in the hair modelled on the head and leaves out the loose locks). The tonic lets it grow again.
- **The shops are on both maps**, each with the sign of its trade, and in a key beside the big one: a click marks the nearest (`TRADES` in `ui/hud.js`; a new kind of shop must be put there, `unit/valley.test.mjs`).
- **Seated people and people at a table can be shot**: benches, chairs and tables are solid blocks for whoever walks, higher than they look; a ball goes over them (`overLow`), and over a tea stall's counter (`acrossStall`), not through its boards.
- **Money has to be earned**: you start with 120. Hunt, skin, carry it in the bag (I, 60 at most), sell it over a counter. Who buys what: `WANTS` in `world/shopData.js`; every town has somebody who buys meat (`unit/valley.test.mjs`).
- **Barber, outfitter and butcher**, of about 1970 like all the shops. The candle shop is no longer placed. People at work: `world/jobs.js`.
- **The wife is Lana** (she was Clara). Her frock is a prototype, like her face: the final one comes from the owner.
- **Lana along with you** (`world/together.js`): E asks her, Y takes her hand. She keeps within a few steps of you, in a place of her own and at her own pace (`loose`; asked for by the owner: she was your shadow), step for step only hand in hand, and has the seat beside you in the jeep, on the bench and on the horse. Blood frightens her, and she remembers it. In a room with friends, and in the story, she stays at home.
- **Any person can be placed by other code** through `m.ground`, `m.hold`, `m.pose` and `m.asleep` (`people.js`): use these, not a new branch there.
- **Night**: she is in bed before you, or comes a little after. In the morning the game waits for F. In bed the view is through your own eyes (`cam.fpv`), or your body stands in the picture. Her skirt and legs are drawn in to nothing under the quilt, for they came through it.
- **Voices with feeling** are made by `scripts/voice/act.py`; `acted.json` lists them, and `bake.py` leaves those alone. A line in no list there is still Kokoro's.
- Checks: `valley-check.mjs` (PART=people, revenge, rob, scar, signs, map, trade, lana, seats, smart), `unit/valley.test.mjs`.

## The front of the game (2026-12-27)

- **The game is called Long Way to Alderwick** (it was Wanderlust), a proposal the owner has still to agree to. It stands in `index.html` (title, `alt` texts) and `scripts/ui/logo.py` (`NAME` and the two words drawn); the saves, the rooms server and the address keep the old name, or players would lose their valley.
- **The posters are pictures of the game itself** (`scripts/ui/poster-shots.mjs`), printed by `scripts/ui/posters.py`. When the leads get their final looks, take them and print them again.
- **The first poster stands in `index.html`**, so it is there before the game's own code. Nothing is asked of other sites any more: the fonts are ours (`public/assets/ui`).
- **Everything is warmed up behind the posters** (`lookRound` in `main.js`): the people are loaded, the eye goes once round, the textures are cut to size, and only then is it Ready. Measured on Medium, first 20 s of play: worst frame 126 ms before, 27 after; frames over 50 ms 5 or 6 before, none after. The first picture of all takes 3 s: it used to be a freeze after Ready.
- **The map is flat, in few colours** (`ui/hud.js`; it was a shaded picture from above): areas painted once, roads and houses drawn as lines. The corner map is drawn every frame (it was every 0.4 s: that was the jerking), from a tile of the land that is painted again every hundred metres or so: 0.3 ms. The big map fills the screen and has frames of its own, since the valley behind it is drawn seldom.
- **The menu is a solid page** and the valley behind it is drawn six times a second (20 in a room). The governor does not count those frames.
- **Esc opens the menu**, as P does (asked for by the owner; it used only to free the mouse). While the mouse is held the browser keeps Esc to itself: the mouse let go is the sign (`pointerlockchange` in `main.js`; `panelOpen` lists what has the screen).
- Styles: `src/ui/retro.css`, over those in `index.html`. Check: `front-check.mjs`.

## The bag, the purse, the emote wheel, and trying things on (2026-12-27)

- **B opens the bag** (I still does): tiles with a picture of each thing. The pictures are the models of `world/wares.js`, drawn once each by the game's own renderer (`picture`). A new thing for sale without a model there gets a plain packet: add one to `MADE`.
- **The purse stands at the top right** (`ui/cash.js`). It watches the purse itself, so whatever earns or spends need not tell it.
- **X held is a wheel** (`ui/emoteWheel.js`), like the weapons on Tab; a tap leaves it open to click. Only emotes with a motion are shown. Bow, salute, propose and sit have none yet. The others are Rocketbox captures (MIT): `scripts/bake-emotes.mjs` makes `emotes.glb`.
- **Everything is seen before it is paid for** (`choose`, `unshow` in `shops.js`): hair, clothes, caps and mufflers on you, anything else turning on the counter. What is tried on is worn but not saved, and comes off if the list is left without buying. `cam.show` is the camera on it.
- **Haircuts are shaped from the hair modelled on the head** (`CUTS`, `shear` in `look.js`): how far it stands off, by direction. What is let out rises from the hairline and is evened over the mesh, or the coarse heads show notches. The normals are kept as small whole numbers: never `computeVertexNormals` on them (they turn to nought, and the screen goes black).
- Check: `preview-check.mjs` (PART=hud, shops).

## Your night, Lana's night, crouch, cover, and the wheel on E (2026-12-27)

- **You go straight to sleep.** Nothing waits for Lana. In the morning your head turns to her if she lies there still or is just getting up.
- **She keeps hours of her own** (`world/bedtime.js`, `hoursOn`): to bed between ten and midnight, up between six and eight, other ones every day, from the day's number, so a loaded game has the same ones. In a shared room she stays as she was: the hours are not sent.
- **She walks to bed and down again**, by the stairs. The way is looked for on a grid of the house (`finder`), 1.5 ms a frame: all at once it took 170 ms and the picture stood still. She is only put in bed without walking when you are nowhere near.
- **Lying down is made, not captured** (`lieDown`; the free libraries have none): `k` from 0 (sat on the edge) to 1 (on her back). The hips are held on the mattress throughout; `night-check` measures it. Her frock goes along her legs meanwhile (`Sway.lie`).
- **Closed eyelids take the colour of the cheek** (`lids` in `leads.js`): the dark paint of the crease, stretched over the eye, passed for an eye wide open.
- **C crouches, Q takes cover** (`player/shelter.js`). Cover is found by looking round for what is solid at half a metre up, so it works with trunks, rocks, walls, jeeps and stalls alike; free at 1.55 m it is low cover. In cover, shots and eyes from beyond it are stopped by `guarded`, because `trace` knows nothing of jeeps.
- **E with nothing before you is a wheel** (`openActs` in `main.js`), and Lana's list is the same wheel (`ui/emoteWheel.js`, now for anything). The horse is called from it, no longer with C; a gun is drawn from it or with Tab, no longer with Q.
- Check: `night-check.mjs` (PART=night, up, moves, wheel; `lie` only takes pictures).

## Glass, stairs, carts (December 2026)

- **Every pane is known by its place** (`world/glass.js`): the towns' panes are recorded as `town.box()` draws them, the cottage's and the old house's by `windowIn`, and those of the rooms by `buildHomes`. A new kind of window needs nothing more if it goes through one of these. A broken pane is an overlay (a dark hole and teeth of glass), since the walls are drawn in one mesh; the pane inside goes with the one outside.
- **Houses are hollow all the way up** (`flightOf` in `homes.js`, `storey` in `homesIn.js`): all but the farm and the lodge have a stair along the wall away from the door, the same in every storey. The steps are floors only, not solids: with a box to each tread he walked round the stair as round anything in his way. The outer walls and bands are rings (`band`), or they are seen through the stair's hole.
- **A cart is one of the jeeps** (`cart.js`, `cart: true` in `KINDS`): standing, being taken, being yours and traffic are the same code. Its bench is where a jeep's front seat is. `j.nose` is the horse's nose, `j.wr` its wheel.
- Checks: `floors-check.mjs` (PART=climb with KIND=, glass), `traffic-check.mjs` (PART=roads, take, gang, cart), `opening-check.mjs` (PART=open, skip, town, scope).

## Two small towns (December 2026)

- **Wrenfield** (the eastern meadows, off the Highmere road) and **Blackthorn** (the western slope, past the old house) are `SMALL` in `layout.js`, laid out by the last section of `scripts/hills.mjs`: after the treks and benches, with their own dice, so that no older house, path, bench or road moves by a millimetre. Bake into another folder with `OUT=folder npm run bake` and compare before replacing `public/assets/world`.
- Everything about them goes at the end of the lists: plots, roads, people, places. The number of a person or a house is what is saved, and what friends in a room call them by.
- A road with `town` is a small town's: `street` is where its houses begin, `traffic: true` lets the townspeople's jeeps and carts use it. A new one also needs an entry in `names.js`, `GANG_OF` (`wits.js`), `TOWNS` (`frontier.js`), `LEAN` (`homes.js`) and `SMALL_SHOPS` (`shopData.js`).
- **Cedarfell**, a village of nine houses at the forest's edge under Whitecrown, was laid the same way. The steep flank between the summit and Cedar Forest has no ground flat enough to build on; this is the nearest that has, tried against five others for the gentlest road.
- Check: `towns-check.mjs` (TOWN=, PICS=1).

## Held wheels, and people who give way (December 2026)

- **The wheels are open only while their key is held** (Tab, X, E; asked for by the owner). Let go without leaning to anything, nothing is done. `emoteWheel.key` is the key that holds it; letting go of another does not shut it. Only a finger or a click on the prompt (`tapped`) opens one that waits. There is no wheel inside a wheel any more: nothing would be holding the second.
- **E by somebody: talk or tease** (`world/tease.js`). `TEMPER.odds` 0.35 come at you, the others say they have no time and walk off (`off` in `fightStep`). Children and the story's people are simply spoken to.
- **A town's name is painted once, ever**: `part('towns')` in the save, not a clock.
- **On foot, people step aside** (`makeWay` for those who stand, `yieldTo` for those who walk). It goes by how you really move over the last frames (`pace`), so it is one rule for walking, running, riding and driving slowly. From 2.5 m/s a car or a horse is dodged at a run (`stepClear`). Who has stepped aside stays there while you are near: else they would step back into you, and could not be spoken to.
- **Jeeps and carts draw in for you** (`giveWay` in `traffic.js`), whichever way you come, from further off the faster you are, or if you sound the horn. Very fast and straight at them, `traffic.nerves` (0.35) of the drivers go off the road.
- **Run into, a vehicle is pushed** (`knock`, `slide` in `jeeps.js`); hard enough, it goes over (`topple`): a cart from 4.5 m/s, a jeep from 8.5 in the flank and 12 from behind or before. The driver is thrown and gets up again (`floorThem`), the horse breaks loose and comes back when the cart is upright: by you (F) or by its driver.
- About one in seven is armed again: three in five of a gang carry a gun, not all of them.
- Check: `side-check.mjs` (PART=wheels, tease, people, give, crash; PICS=1).

## The gangs at war, bridges for jeeps, the vision (December 2026)

- **Black out, and nobody is after you any more** (asked for by the owner). `emit('blackout')` in `combat.js` calls `peace()` in `revenge.js`: every feud, hunt, chase and raid ends. Lana, if she is held, stays held: she has to be fetched.
- **A bridge for jeeps beside each footbridge** (`world/bridges.js`, sites from `besideFord` in `landscape.js`). The footbridges are too narrow. Whatever stands or drives on the ground there asks `gAt`, not the bare terrain.
- **Gangs are men only, and look it** (`roughOf`, `manly` in `people.js`): black, the gang's colour at the neck and hat, a heavy walk. All of them carry a revolver; the one in seven of the rest is counted without them.
- **Each town's gang has a house or two** (`world/gangs.js`), with its board by the door, men inside, and a black square on the maps.
- **Hurt one and the whole gang comes**: on foot, or in their own jeeps when you drive, along the tracks you left. Stop, and they get down and shoot. At home they stand round the house and fire at it.
- **They take Lana** only once they know the house and you are well away from it. You are told who has her and where; E beside her sets her free. It is in the save.
- **Y is the vision** (`ui/vision.js`): 3 seconds, then 2 minutes of real time (5 at first; too long, said the owner) (`SECS`, `REST`). Y still takes a hand that a friend holds out; Lana's hand is on her own wheel.
- Check: `gang-check.mjs` (PART=look, bridge, blackout, vision, chase, raid, kidnap, over; PICS=1).

## Tougher, a chase you can get away from, a submachine gun, safe indoors (December 2026, asked for by the owner)

- **The wanderer stands 2.2 times as much** (`vitals.TOUGH` in `combat.js`; the bar stays in hundredths, what hurts is divided), mends after 5 s at 5 a second, and runs nearly twice as long on one breath.
- **A chase has limits** (`CHASE` in `gangs.js`): two jeeps in all, the second later; 48 km/h on a road and 32 off it, where yours does 60 and 40 with Shift. 90 m ahead for a few seconds, or 110 s of it, and they give up; then `lull()` keeps the whole gang off you for four minutes, unless you hurt one of them again. Whoever rides in their jeep keeps their body however far off (else the chase ended by itself, unannounced).
- **The submachine gun** (`smg`; model by `scripts/weapons/make.mjs smg`): 32 rounds, ten a second while the button is held. `climb` keeps its kick from throwing the view up. It sounds with the revolver's recording, lighter. The wheel has five places, worked out from `ITEMS`; the shotgun is still to the left.
- **Indoors you are safe from whoever is outside** (`indoors` in `houses.js`, `safe` in `people.js`): nobody hunting you comes in, and nobody outside can hit you. They wait at the door some 25 s and go. Men in a room of their own (a gang's house) still shoot.
- Checks: `auto-check.mjs`; `gang-check.mjs` PART=escape, safe.

## Climbing onto a narrow ledge; guns and bullets are bought (December 2026, asked for by the owner)

- **Half a foot of width is enough to climb** (`TOE`, 10 cm, in `player.js`). He used to be set down 0.7 m in from the edge, which on a terrace 0.6 m deep was inside the house: "No room up there" at six terraces of seven. `footing()` now looks for the spot where a body fits; a body may stand 20 cm over an edge (`TOES` in `town.js`), since a wall behind the ledge holds it 27 cm off.
- **Thin walls can be climbed too, but only when asked for** (a double Space): running at one still only vaults what is low.
- **Bullets run out** (`player/arsenal.js`). Every gun was his from the first and loaded itself for ever; the submachine gun was too strong for that. It carries 120 at most, what is in it counted; the revolver 60, the rifle 30, the shotgun 24.
- **You start with the revolver and 30 bullets.** The rest is bought at Thorne & Son, Gunsmiths, in Alderwick, Highmere and Blackthorn (there in place of the gift shop). A save from before this has the revolver only.
- With `?test` every gun is there and full, so that the other checks need no shopping; `newArms()` gives the true beginning.
- Checks: `climb-check.mjs` (PART=terrace, thin, toe), `gunsmith-check.mjs`, unit `arsenal.test.mjs`.
- **A road is what gets you away** (asked for by the owner): your jeep does 60 km/h on a road, 75 with Shift; a gang's 52. Off the road theirs is as fast as yours, up hills too (`pace` in `gangs.js`, `upHill` in `jeeps.js`): 35, and 40 when you hold Shift. This replaces the speeds given further up. Checks: `jeep-check.mjs` (PART=road for the roads alone), `gang-check.mjs` PART=escape.

## A day of their own (2026-12-28)

- **Everybody of the six towns lives somewhere** (`world/households.js`): a group of `people.js` is a household with a house in `houses.homes`. A gang's houses are nobody else's home (`gangHomes`). Hikers, the walkers on the roads between the towns, the story's people and Lana are left out.
- **What they do is worked out, not remembered** (`world/agenda.js`): their number, the day and the hour give the place, the same in every game of a room and after any jump in time. About half of those without a trade keep house. Hard rain sends them home.
- **`world/daily.js` moves them**, out at their own door, along the road (`ways.js`), in at another. Rows behind the first are reached by a lane between the houses, looked for once for each house while loading (0.12 s for all). `g.day.at` is where they are (`way`: walking), `m.inside` that they are behind a door.
- **Whoever is in a room is somebody of the street** (`asThey` in `residents.js`, `m.owner`): killed there, they are gone from the street too (`goneWith`). Asleep means upstairs: nobody is seen. In some houses one person always minds the house by day; they are never seen outside.
- **Within 60 cm of a wall** (`townSolid`) nobody could take a step in a fight or in fright; now they can, away from it (`tryMove`).
- **Whoever flees or fights within 60 m keeps their body** before those who stand nearer (`alarmed`).
- The order of `people.list` is as it was: the saved dead are found by it.
- Checks: `day-check.mjs` (PART=day, follow, home), `unit/daily.test.mjs`. No more than three browsers at once on a 4 GB card: with five the shaders fail.

## Nothing unseen between the gun and somebody (2026-12-28, asked for by the owner)

- One aim in three at somebody in the same room was stopped by something that could not be seen. Three causes, all gone:
- **Furniture stopped a ball up to the ceiling.** It still keeps people off, but a ball only as high as it stands (`standsTo` in `homesIn.js`; the last number of a wall or a post in `houses.js`).
- **The camera looks over the shoulder**: a door post or a corner stood before it and not before the gun. Whoever is on the crosshair with nothing between them and the gun is hit (`pastThePost` in `guns.js`).
- **With no room at the shoulder the aiming camera leapt from side to side** by 45 cm. Now it goes behind the head and stays there a while.
- Two people of a house on their way to the door no longer walk through each other. Three doors of Wrenfield could not be got up to, and two gateways stood on somebody's stair.
- Check: `indoor-check.mjs` (N0=0..4).

## Pike Hall (2026-12-28, asked for by the owner)

- One big house for all the gangs' business, past Wrenfield (`hallSite.js`: the place, the level ground, the posts; `manor.js`: what stands in the yard; kind `manor` in `homes.js`, `homesIn.js`). Lana is always held there, tied to a chair in the store, whichever gang took her; not taken again before the day after next.
- **Watched like nowhere else** (`yardStep` in `gangs.js`): fifteen outside and six in the rooms. A gun in the hand on their ground, a hand on an aeroplane or a jeep of theirs: they all shoot, for 100 s after. With empty hands you are told to go twice first. In a shared room they only stand there.
- **Silas Pike**, in white, before his door: hard to kill; dead, the Pikes send nobody after you for an hour and a half of play. Near the Hall six more people may have bodies than the settings allow (`people.guards`).
- Whoever is in the room you are in has a body before anybody outside.

## Aeroplanes (2026-12-28, asked for by the owner)

- Three, drawn in code (`planes.js`), no model from outside: a red biplane and a yellow high-wing by Pike Hall, a silver monoplane, the fastest, at (-320, -580), 750 m off. Two strips are made level as the map loads (`STRIPS` in `hallSite.js`).
- **Easy on purpose** (`flight.js`, pure, tested): Shift and Space set the engine and it stays; S up, W down (the owner's wish), A and D lean and turn; hands off, it flies level. It does not fall out of the sky when slow, only sinks. Near the ground it cannot be pushed down steeply.
- Into a hill, a tree, a house or water: a wreck, and you are hurt, by how fast it was. The wreck is back on its strip after about a minute, when you do not see it. Left standing anywhere, it stays there and is saved.
- At the controls `player.drive` is the aeroplane, with `.plane` set. One seat: Lana waits where she is. Friends in a room see it fly (`fl` in the state).

## Shops, tea and keepers (2026-12-28, phase 2 of the daily life)

- Customers go in at the door, three to a shop at most: one at the counter, one behind, one at the shelves (`errands.js`). The places are fitted to the furniture, and the middle of the counter is always left for you. Not in the barber's nor the gunsmith's.
- A glass at the tea stall, a basket or a loaf home, pails of water, washing and beds before the doors (`errands.js`, `jobs.js`). Friends in a room do not see these things in the hands of people another game moves.
- Keepers walk home at night and come back (`keepers.js`: `home`, not `away`, which means dead). Seen only within 75 m; otherwise they are where the hour has them.

## Everybody's own face, build and cloth (2026-12-28, asked for by the owner)

- There are 28 scanned heads and 180 people. `lookOf.js` (pure, tested) gives each, by number and always the same: nose, jaw, chin, cheeks, ears, skin, hair colour or grey, a beard of one of four kinds, lines, freckles, spectacles, height and girth. `looks.js` puts it on: the points of the head are moved once when a body is taken into use, the rest is in the shader. No new files to load.
- All the scans share one layout of the picture, so a place on a face is a place on the picture (the same as `humanShade.js`). A head with another layout must not be given to `applyLook`.
- Cloth has stripes, checks, panes, sprigs, herringbone and knitted bands (`patAt` in `clothes.js`, `F.pat`); bowlers and berets beside the hats there were.
- The shopkeepers are ten different men with the one keeper's gestures (`keeperOf` in `chaiwala.js`).
- Those of the story, Lana and the wanderer are left as they are made (`looksOf` in `people.js`).

## Lana and the traveller, better made (2026-12-28, asked for by the owner)

- Still the prototypes, and still the same two people: only better made and livelier. Both are built again by `scripts/leads/wife.mjs` and `hero.mjs`; change them there, not the .glb.
- His coat falls open below the belt, the hair is in more and narrower locks, the beard ends unevenly. Her yoke no longer lets the frock through, the skirt is narrower with deeper folds.
- Hair of the leads has a shader of its own (`strand` in `humanShade.js`): the shine follows the strands. Before, it lay on them like wax and turned them grey in the sun.
- Fingers are never flat: a little bent and moving when the hand is free, half shut in a run (`relax` in `behaviour.js`). New things to do when standing about: shading the eyes, folded arms, a hand on the hip, playing with her braid.
- The wanderer of free roam has the living part too (`neutral` in `profiles.js`), at the speeds he always had.

## Pike Hall a fortress, bombs, the bomber (2026-12-28, asked for by the owner)

- The Hall stands in a hollow of its own at (180, -335), house and strip inside one wall with one gate, wire only at the ends of the strip (`FORT` in `hallSite.js`). 38 men, 15 of them with bodies at once; those last in the list were added last, so that everybody keeps their number.
- The Pikes' aeroplanes start cold: 5 s, the bomber 9, while everybody shoots. Friends in a room are not shot at.
- Bombs fall where the ring is (`fallStep`, pure). A small one does harm within 12 m, the bomber's two within 100 m each; under its parachute, so that you get away. It cannot be let go below 45 m, nor over your own home. Children and the people of the story are never hurt.
- **What is broken** (`ruins.js`) is one list of places, looked at by the shaders of the ground, grass, trees and houses: nothing is built anew. Houses fall in by moving their corners; what you walk into stays where it was. Day 0 and 1 as it was left, the second morning half mended, the third whole. The dead are replaced by the valley's own rule, the second morning.
- **Whatever moves must not wear a material of the houses**, or it is pressed down with them as it goes over a ruin (the bomber lost its hull so). `markBurning` leaves out all under a root named planes, jeeps or character: name the root of anything new that moves.
- With nothing burnt it costs nothing that can be measured.

## Starting from scratch (2026-12-28, asked for by the owner)

- Settings, Your game. It asks first, with "Keep my game" chosen. It throws away both saves (valley and story), the purse and the jeeps, and shuts the saving until the page has loaded again, or the page going away would write the old game back. Settings, name, looks and postcards stay.

## Fort Ironmoor in place of Pike Hall (2026-12-31, asked for by the owner)

- Pike Hall, its wall, airstrip and people are gone and its hillside is as it was; what is written above about the Hall is history. The gangs have their houses in the towns, and Lana, if taken, is held in the house of the gang that took her. The Pike of old saves is read as Garrick.
- An army base stands alone at (-520, -2520), 1250 m from the nearest village, at the end of a road of its own. `baseSite.js` is the place in numbers, `baseYard.js` what is built, `fort.js` how it is watched, `tank.js` and `tankModel.js` the tanks. The ground is made level at load (`levelBase`), nothing is baked again.
- To be had there: the bomber, a jet fighter and a black jet bomber, three tanks, three jeeps. The two little aeroplanes of the Hall stand on the High airstrip with the silver one.
- Hard, not impossible. Ways that help: night, crouching, the hole cut in the wire at (-104, -200), an army jeep driven slowly, high flight. Sentries need some seconds to be sure of you; a gun, a shot, a hand on a machine, or flying low raises the alarm at once.
- The flak's aim is `flakAim`, tested in `unit/flak.test.mjs`: flying straight the bomber is shot down about six times in ten, weaving two in ten, a jet seldom. Bullets do six tenths of their harm through the metal of the army's aeroplanes.
- No alarm in a room with friends, as with the guards before.
- At night the lamps throw pools on the ground (one merged mesh, added to the picture), as cheap as nothing; real lamps would have cost frames.

## After an independent play-test (2026-12-31, asked for by the owner)

- The snow range is a land with relief (`massif` in `farRanges.js`), no longer a painted band. Cliffs from 18 m off carry great blocks of stone, seen from the side; flowers from afar are drifts, not a coat of paint (`terrain.js`). The far grass keeps a sharper picture: shrunk, the thick tuft filled up into a box (`vegetation.js`).
- Trees in the open country stand in groves (`flora.js`); the lake shore is gravel only in places; the River Lorne ends where Silvermere begins.
- Over water an aeroplane's height is above the water; crashed there it splashes and sinks.
- Jeeps lose their hold above about 32 degrees and slide down; past 48 there is none. A hard landing hurts.
- Soldiers wear one plain uniform and carry submachine guns, rifles on the towers. An eye on the screen shows how sure they are of you. Three posts and one more round cover the yard by the offices.

## A phone, or a real controller, in the hand (2026-12-31)

- Settings, Controls: a QR code opens `/pad.html` on the phone, linked straight to the game by PeerJS (its public server only introduces them). One code, one phone, five minutes. Buttons and their deeds: `src/pad/layout.js`; the game's side: `src/ui/pad.js`. PlayStation and Xbox controllers use the same table.
- The phone gone in mid-game: the game stops and waits (not in a room with friends).
- What the hands feel: `feel('name')` from `src/pad/feel.js`, called where the thing happens. Off, Light or Full. iPhones cannot vibrate: the screen flashes.

## The bombsight (2026-12-31, asked for by the owner)

- B in an aeroplane that carries bombs opens a green tube: the land from under the belly, map, radar, the ring of what will be hit. A click sets the target, the next arms it, and the bomb goes by itself when the aeroplane is where it must be. `src/ui/bombsight.js`, sums tested in `unit/sight.test.mjs`.
- At night it strengthens the light from above (`sky.sight`, added in `weather.js`, which sets that light anew every frame: added anywhere earlier it is lost).

## The railway (2026-12-31, asked for by the owner)

- One line round the whole country with tunnels, viaducts, level crossings and stations; a green steam engine with four coaches and a green diesel. Planned once by `scripts/plan-rail.mjs` into `railLine.js`; sums in `rail.js`, stations in `railYard.js`, all that moves in `railway.js`.
- The trains run by the wall clock, so that all friends in a room see the same train with nothing sent. F boards a standing train, F again gets out at a station, not while it runs. It runs down whoever stands on the line, and jeeps.

## After three more testers (2026-12-31, asked for by the owner)

- Crashes count (`crash.js`): from about 30 km/h it hurts, a jeep steams and pulls less until dawn, an aeroplane burns. A petrol pump in a far village mends a jeep.
- Soldiers who notice you walk over to look; out of their sight, four search where you were last seen, in widening rings. The bomber's slow turns spoil the flak's aim more than a jet's do, or weaving would gain it nothing.
- The far villages' things can be used (`villageUse.js`); sheep and yaks graze by them. Silvermere has reeds, ducks and small waves (`shore.js`).
- For speed: a middle form of the jeeps from 14 m, a door in one or two pieces instead of seven, shadows of people near only, soft discs beyond.
- Left as it is: moonlight. Brighter nights are the owner's choice.

## What was left over (2026-12-31, asked for by the owner)

- From ten to six the townspeople lie in their beds (`residents.js`, `coverlet` in `homesIn.js`), one in each bed; whoever has none sits up, and a gang's house keeps watch. Talking to them, or a gun, wakes them. Hat, apron and skirt are off for the night.
- Your own hands on a jeep's wheel in first person: the body is drawn without its head. An aeroplane has five working dials (`cockpit.js`), there only while you sit behind them; still nobody drawn at its controls.
- A tank presses an empty jeep flat; it is whole again at dawn.
- Low walls of stone on the outside of bends with a drop (`alongRoad` in `village70.js`). Cloud edges are torn (`torn` in `sky.js`). The map has shaded hills, and the old valley's snow fades at its edge.
- A coat's tails go with the thigh from just below the hip, a skirt as before. The crouched player has a soft shade underneath.
- `packs` counted 14 of 200 as one in seven; it is 25 now, which is.

## Vehicles, surfaces and jumping out (2026-12-31, asked for by the owner)

- Tyres that let go (`tyres.js`, tested in `unit/tyres.test.mjs`), marks on the road (`skidMarks.js`), and one very good old car, the Aldermoor Eight (`roadCar.js`), at Larkrise.
- Aeroplanes, trains and tanks share one skin (`planeSkin.js`: metal, paint, rivets, dirt, a mirror of sky and land); houses and jeeps weather and get wet by `weathered.js`. The jet's flame is `burner.js`; the blur of speed `motionBlur.js` (Settings, Motion blur).
- The sound of the big machines is recorded (`audio/wings.js`, cut by `scripts/sound/wings.mjs`).
- F on the move throws you out (`player/bailout.js`). On the road you roll, and it costs by speed: 3 of 100 at 18 km/h, 35 at 75. In the air you fall; F or Space opens a round parachute. Whatever you left goes on alone until it stops or crashes.
- Any material made after the start must go through `csm.setupMaterial`, or every cascade of the sun lights it at once: it comes out white.
- A burnt thing has all its materials swapped for coal: code that sets a uniform of its own material each frame has to look at `charred` first.
- `team/tools/bail-check.mjs` tries all this (PART=road, PART=sky).

## Speed (2026-12-31, asked for by the owner: about 50 frames on Cinematic at 120% on an RTX 3050 laptop, and a game for weaker machines too)

- Measured at those settings, no frame limit, before and after: town 24 → 48, meadow 34 → 70, lake shore 46 → 104.
- `up` (Settings, Smart upscaling): with TAA the picture is drawn at 75% of each side and put together at full size over several frames (`taa.js`). The canvas keeps its size; only the drawing under it shrinks, for the governor too (`sizeAll` in `main.js`). Low and Medium use TAA for this now.
- Far trees: only those ahead of you, the nearest first (`farAhead` in `flora.js`). Small plants past 5.5 m have a third to a half of their triangles (`plants3d.js`).
- The sun's shadows: four maps with sizes of their own, one wide one every other frame. The lake's mirror is drawn before the view, with plainer things in it, and only when it has become wrong (`water.js`).
- The processor: draws are ordered by shader (`shadowGate.js`), and three.js gets a flat list of what can be drawn instead of the whole tree (`flatRender` in `walk.js`). A Group with a renderOrder is kept whole there.
- `VIEW.small`: people, vehicles, houses' parts and small things stop at 1.5 times the normal distance; hills, trees and shadows still go by `VIEW.k`.
- Measuring without a frame limit shows a slow frame every ninth or so: the processor waiting for the graphics chip, not a hitch. Look for hitches with `cap=48`, and with `document.hasFocus` true (a window in the background is held at 20).
- `people-check` PART=crowd fails when an armed bystander shoots back. It did so before this work too.

## Lowkey '74, the coal train, a shorter wait at the start (31 December)
- The game is called Lowkey '74 ("something Gen Z and an old school vibe", the owner). `scripts/ui/logo74.py` draws the name and the mark as outlines; the old ones came from `logo.py`. The saves (`wanderlust` in the browser's own store) and the rooms' server keep their names, or everybody's game would be lost.
- The second train is a coal train in place of the diesel: an old black engine, tender, one coach (so it can still be ridden), three trucks of coal, three vans, a guard's van. Both trains use recordings cut beat by beat (`scripts/sound/train.mjs`); what was made in code stays until they have come.
- Loading, Cinematic, dev server: about 21 s before, 16.7 s after. Far copies of the jeeps: each shape is thinned once and only the paint worked out for the others (`core/hlod.js`, `weld.js` says which corner came from where). The driver is no longer asked for a report on every shader (only in tests, or with `?glcheck`). The blood's pictures are worked out after the title has come.

## Before the launch: no fast travel, five times the money (31 December)
- No fast travel for the player (the owner): the Travel page of the menu, keys 1 to 0, J, F on the big map, Travel on the phone pad and "Go to" a friend are all gone. The marker and its purple route stay. `travel()` and `teleport()` stay inside for the start of a game, waking after a blackout, and the checks.
- On `test.lowkey74.r8r.in`, and only there, all of it is back, for testing (`core/testSite.js`; it goes by the name of the site, so nothing typed after the address turns it on in the real game). On localhost: `?fasttravel`.
- What is in the pockets of people (`pocket` in `wits.js`) is five times what it was: about 10 to 55 for most, 450 to 1000 for the well-off. A gang takes offence from 300 on (it was 60), so the same people as before are worth a gang.
- The rooms' server lets in `lowkey74.r8r.in` too (`server/wrangler.jsonc`; it counts only once deployed). The saves belong to an address: whoever played at the old one begins again at the new one.
- A gang's jeep that followed your tracks stopped the game with an error when you took another car more than 25 m from them (`follow` in `gangs.js`).
- Bombs, shells and the nuclear bomb use real blasts and close thunder (`scripts/sound/boom.mjs`; `realBlast`, `realGreat` in `nature.js`): near and far ones mixed by how far you are, late by the speed of sound, the hills answering. What was made in code stays until they have come.

## The fort, blasts, banks, the telescope, and how people die (1 January 2027, asked for by the owner: "realistic, not cartoonish")
- Blasts: `smoke.js` draws all smoke and fire from pictures of real simulations (Unity Labs, CC0). `burst()` puts one together; the nuclear cloud uses the same smoke.
- Fort Ironmoor: a scanned M47, two lorries, a 40 mm gun and small things (`armyKit.js`, loaded only near the fort; made by `scripts/army/`), photographed surfaces in `baseYard.js` and `fort.js`. The old box tank stands in until the scan has come.
- Banks: five (`bankSite.js`; the ground under them is levelled in the height map). `bankHall.js` builds, `banks.js` runs them: five armed guards each, a warning, then the bell. Fourteen seconds at the lock, five piles, 5,000 to 9,000 cr. It counts only when you are clear of them; knocked out, the bank has it back. Full again after three days. Shut in a room with friends, as the fort is quiet there.
- Guards and soldiers no longer run from gunshots (`m.army` in `scarePeople` and `alarm`). At the fort they ran from one another's.
- The telescope (`scope.js`): 3 to 16 times on the wheel, sway from breath, heart and tired arms, the breath held with Shift. The rifle's ball flies and falls (zero at 200 m); the marks in the glass are worked out from the same flight. A ball of the rifle in an arm or a leg wounds; the other guns are as they were. No hit mark through the glass: you see it.
- Whoever is killed falls as fifteen weights on bones (`fall.js`), by where and how they were struck. Friends in a room, and bodies from a saved game, still use the old fall.
- People far off get a body while the telescope is on them (`people.lens`).
- On localhost, from the development server and on addresses with the word `test` in their name: fast travel, all guns, ten times the bullets and more (`core/testSite.js`). Not by `?test` after the real address, or every player could do it. The checks add `?real` by themselves (`drive.mjs`), so they see what players see.
- Checks: `bank-check.mjs`, `scope-check.mjs`, `unit/scope-bank.test.mjs`.
- How good they are at shooting goes by who they are (`rank`, `AIM` in `wits.js`; the owner's four steps): most people have only their fists; one in seven a revolver and a poor aim; the gangs and the few dangerous ones better; the guards of a bank good, with revolvers; the soldiers do not miss, with submachine guns. Standing still at the lock with all five guards alive you are down in about three seconds; one soldier alone needs four or five. Running, driving, crouching and cover help. In the army's jets and bombers the metal stops most of a bullet, so that one can still be stolen; in the middle of the fort's yard you last about two seconds. (`aim-check.mjs` measures it.)
- The brass grille over a bank's counter stops people, not bullets (`grille` on a solid, `town.js`).
- A bank's floor is just as high as the greatest step (0.45 m), so by a rounding error one could stand 45 cm down in it with the knees folded. Its floors now take you up from 0.9 m (`step` of `floorBox`, `town.js`). `bank-check.mjs` looks at all five.

## Less like a cartoon: movement, clothes, the ground at the walls (1 January 2027, asked for by the owner)
- **The body has weight** (`animate` in `player.js`): the lean and the roll are on springs, so they go a little past and settle; into a turn the shoulders go first, the head before them and level. At a run the camera falls back 0.7 m.
- **`world/garments.js` makes what is seen closest**: a belted coat whose folds open downward, a canvas rucksack with straps laid on the body itself (`reach`), a flat cap, a gathered skirt. Everybody wears them; `fine: true` (the wanderer, `look.js`) gives more points and hangs the coat on eight chains of bones moved by `sway.js`, which only the two leads had.
- A sleeve is cut square to the arm (`uArm`), not at a distance from the middle of the body: that left a white wedge at every cuff.
- **The wanderer's first look is the Town coat in olive** (the scan before had a modern hood). Who never changed the old look gets the new one; any other is kept.
- `Male_Adult_18` was scanned with a hood up: only the story's Suraj has him now.
- **Ground at the houses** (`easeBanks.js`, at load): it stood against the walls in teeth a metre apart. In a strip along each wall its height goes only by how far along the wall it is. What is left is at front corners, where there is a step to the terrace.
- Nothing grows through a bank's floor any more (`landscape.js`), its plants have leaves, and dust from a step is torn, not a ball.

## Jets after you, a steel vest, cars with their bodies, people who fall rightly (1 January 2027, asked for by the owner)
- **Cars that were only wheels**: what is asleep is skipped by `walk.js`, so when a car went from its far copy to its near one the near one's parts kept the place they had before. A change of copy now wakes it (`jeeps.js`; the same in `ruins.js`). `bodies-check.mjs`: 16 of 36 looks were wrong, now none.
- **The dead** (`fall.js`): pushes that hold the legs together, and the ground itself, no longer turn into speed; upward speed is capped unless it was a blast or a car; a part never takes a floor far above it for its own. A body given back is stood up straight first (`unpose`). `falls-check.mjs`: 18 of 31 were wrong, now 2, both on a slope or a ledge.
- **The dogfight** (`dogfight.js`; how they fly is `dogAI.js`, without three.js, so the tests use it): two jets, then two more, when you fly off in an aeroplane of the army's with the alarm on; one that comes over low when you drive off in a jeep or a tank. Yours turns quicker than theirs, and turning spoils their aim. It goes on past the kilometre at which the flak stops. Not in shared games, nor in the story.
- **Machine guns** in the four armed aeroplanes (`guns` in `KINDS`): the left button held. So there the bomb is on the right button, or R; in the others a click still drops it.
- **The steel vest** (900 cr at the gunsmith's): three quarters of every hit but a fall is stopped, until it has stopped three bodies' worth, so you stand four times as much. Its shape is a smooth shell, not a copy of the coat: the scan's lapels showed through.

## The start of a new game (1 January 2027, asked for by the owner)
- No film of the hills and the cottage any more, and Lana does not wake, turn or speak. Black, your eyes open, you sit up and are on your feet by yourself, in about seven seconds; any key is quicker. She sleeps on till nine, or until you wake her (`lies` in `together.js`). The mornings after a night's sleep are as they were.
