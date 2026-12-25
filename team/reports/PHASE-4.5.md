# Phase 4.5: graphics cost, stability, movement (2026-12-26)

Machine: Intel Iris Xe, 16 threads, 15 GB, 143 Hz screen, Chrome. "Before" is `eb040f5` (before Phases 0 to 4), "head" is `12a4d83`
(after them), "now" is this phase. Nothing here is a promise for another machine.

## How it was measured
`team/tools/gpubench.js` (in the page, `?test&norung&t=11&q=<preset>`): 1600 x 900 at the preset's own scale, fixed camera, wanderer, hour, weather and
dice, no people or animals drawn, no quality steps; 160 to 240 frames to settle, 30 to warm up, 70 to 150 measured. GPU time is an
`EXT_disjoint_timer_query_webgl2` query around the whole frame (checked: it follows resolution, and disjoint readings are thrown away).

## The regression
There was none. The figure in the Phase 0 to 4 report was a measuring error of mine: another tab was using the chip at the same time, and the frames were not of the
same view. Measured alike, Phases 0 to 4 cost the same or slightly less than before in all eight places. What did make the chip slow was older:

| Cause (Medium) | ms a frame | What was done |
|---|---|---|
| town and jeep lamps computed for every pixel at noon | 2.3 to 3.5 | unlit lamps leave the shader |
| sky and air looked up more often than needed | about 3.0 | fewer lookups |
| near shadow map redrawn with leaves nobody sees, a colour nobody reads | about 2.0 | left out |
| order of drawing, vertices not shared | 0.7 to 3.1 | near to far, meshes welded |
| shadow lookups, sharpening at full size, far ring | 0.3 to 1.4 each | fewer, skipped when it does nothing |

Above Medium, one more: the shading library (n8ao), seeing anything see-through in the scene, drew the scene twice more each frame and walked all
5,400 objects six times. Switched off: 2 to 4 ms of the chip and, at Nainital, 30 -> 12 ms of the processor. It had also redrawn the lake's mirror with the
scene hidden, so its reflections came and went from frame to frame on High and up.

## GPU milliseconds, before and now
| | Nainital, evening | Forest | Meadow | frames a second now, no limit |
|---|---|---|---|---|
| High | 45.6 -> 31.8 | 43.6 -> 32.2 | 41.2 -> 32.8 | 30 |
| Ultra | 73.9 -> 56.7 | 67.6 -> 51.9 | 66.1 -> 52.9 | 18 |
| Cinematic | 76.7 -> 58.7 | 70.2 -> 54.4 | 71.7 -> 57.0 | 17 to 18 |

| | Nainital | Forest | River | frames a second |
|---|---|---|---|---|
| Lowest | 7.1 -> 5.2 | 6.0 -> 4.6 | 7.1 -> 5.1 | 111 to 144 |
| Low | 15.7 -> 9.7 | 12.3 -> 8.8 | 14.0 -> 10.3 | 85 to 100 |

Medium, against the end of Phase 4 (`12a4d83`): Nainital 25.7 -> 17.2, forest 25.4 -> 17.1, meadow 18.8 -> 13.6, river 25.3 -> 17.3, rain 23.9 -> 17.6; 55 to 69
frames a second. With people and animals drawn, against `eb040f5`: Nainital 29.2 -> 23.1, Sankri 18.5 -> 13.8.
Draws at Nainital, evening: Medium 1,074 -> 346 (509 with people, 1,233 before), High 1,374 -> 429, Cinematic 1,767 -> 594.

## With the governor on, as played
| | Limit | Holds | Resolution |
|---|---|---|---|
| Lowest, Nainital | 60 | 60 | 60% (its own) |
| Medium, Nainital | Auto | 58 to 60 | 72 to 85% |
| Medium, Nainital | none | 63 to 78 | 72 to 88% |
| High, Nainital | Auto | 48 (its 45 step on a 143 Hz screen) | 74 to 85% |
| Ultra, forest | 30 | 29 | 74% |
| Cinematic, forest | Auto | 29 to 31 | 74% |

- **Why High sat at 30 under a limit of 60:** the old rule fell from 60 straight to 30 once its steps were used up, and came back only when the chip was almost half idle.
- **No limit** aimed at the screen's 143, which this chip never reaches, so the picture stayed at its worst. It now aims at a rate within reach; the frames stay free.

## The Cinematic crash
The tab stopped itself (signal 5) on 2026-12-25 at 23:15; the system had not killed it, and no crash report named the line, so the cause is **likely, not proven**.
Found: changing quality reloads the page, and the browser clears the old page's memory only later. In a clean browser the tab went up to 3.7 GB over three reloads.
Now the page frees its pictures, meshes and graphics context as it goes, and the next one asks for a clear-up first (`core/letgo.js`): 2.65 GB at most, the same after
every reload. It is not a leak that grows for ever: after a full collection page two is the size of page one (339 MB of arrays). No crash of the game was seen again, in
some dozen Cinematic loads. One page is still about 1.5 GB plus the chip's share: with little memory free, Ultra and Cinematic can still fail.

## Tested
| | How | Result |
|---|---|---|
| `npm test` | automatic | all passed |
| Two players, 10 minutes, five times leaving and joining | automatic, two real windows, one computer | 74 checks, none lost; 0.10 m apart at most, at rest; hour and weather shared |
| Old House, in and out ten times | automatic | same geometries, textures, objects |
| Tab hidden ten minutes, five of them frozen | automatic | same place, no jump, quality not lowered |
| Graphics context lost; save, reload | automatic | back at the same place, 14 s |
| People through the day | automatic | out: 3 of 46 at 3 h, 36 at 11 h, 42 at 17:30, 12 at 21 h, 16 in a storm |
| Story, both endings | played by a script with the real keys, jumping between places; last picture not judged | both reach the end card |
| Vault, standing jump, punches, punch while walking | film strips, looked at | right |
| Spray, dust, pressed plants, far lake mirror | pictures, looked at | right |
| Long session, 12 laps of nine places | automatic | lap 7 to 12: geometries 598 to 598, textures 405 to 410, programs 123 to 123, script memory 477 to 478 MB |

## What was given up
Slightly less sheen on close leaves. Shade in corners now also falls faintly through smoke and cloud. Nothing else could be seen in the comparisons.

## Left
- Ultra and Cinematic are not for this laptop: about 18 frames a second at full sharpness, 30 with the governor.
- Medium at dusk with people is 23 ms, above the 16 to 22 asked, and 509 draws, above 400.
- Climbing: a foot or knee can still go 6 to 25 cm into the face; a vault begun too close at a walk, up to 23 cm for a moment.
- `player.js` still holds most of the movement; moves and gait sums are out (`moves.js`, `motion.js`).
- Two computers on different networks were not tried.
