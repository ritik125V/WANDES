# Decisions

The lead's log of what was done with each report finding. Newest first.

Format: `- <report file> F<n>: accepted (fixed in <commit>) | accepted, planned | rejected: <reason> | later: <reason>`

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

