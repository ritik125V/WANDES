# Phase 5: a Himalayan valley about 1970 (2026-12-26)

Prototypes for review: two leads, one old corner of Sankri, recorded sound, three guns to look at. **None of it is AAA quality**, see "What is still wrong".
Local commits only. Machine: Intel Iris Xe laptop, Chrome. Pictures: `team/reports/shots/phase5/` (not in git). Assets: `team/ASSETS.md`. Rules of the period: `team/ART-DIRECTION.md`.

## Look at it
Settings, wardrobe, Prototypes: "The traveller", "His wife". The corner: travel to Sankri, the houses at (-339, 208). Studio, dev server only: `/leads.html`.

## Characters
| | vertices | triangles, levels 0 / 1 / 2 | materials | bones | file | GPU, Medium | GPU, High | clothes and hair, CPU |
|---|---|---|---|---|---|---|---|---|
| Wanderer (before) | 16,772 | 28,334 / - / - (7,112 on Medium) | 4 | 80 | - | 0.39 ms | 0.87 ms | - |
| Protagonist | 25,694 | 42,302 / 13,532 / 4,687 | 4 | 115 | 2.31 MB | 0.43 ms | 0.91 ms | 0.05 ms |
| Wife | 27,866 | 46,826 / 16,075 / 5,604 | 4 | 125 | 2.25 MB | 0.45 ms | 0.97 ms | 0.06 ms |

GPU: taken in and out of the same picture; the spread of one reading is about +-0.3 ms, so the three are **the same within the error**. Level 0 is drawn only from High up.
21 face shapes each (speech, feeling, gaze) are there; no lip sync or acting uses them yet.

## Frame cost, before (a0ec007) and now. Same scene and camera, nobody about
| Preset | Sankri, with the new corner: GPU ms | draws | Meadow: GPU ms |
|---|---|---|---|
| Lowest | 3.4 -> 3.8 | 105 -> 100 | 4.2 -> 3.5 |
| Low | 6.7 -> 7.6 | 229 -> 219 | 7.5 -> 7.6 |
| Medium | 12.7 -> 13.0 | 268 -> 259 | 13.5 -> 13.5 |
| High | 26.7 -> 27.1 | 371 -> 362 | |
| Ultra | 38.7 -> 39.0 | 366 -> 357 | |
| Cinematic | 39.4 -> 38.9 | 394 -> 385 | |

**No gain and no real loss**: the corner costs 0.3 to 0.9 ms where it is seen, on all but Cinematic (within the error there).
As played in Nainital with people and the governor on: Lowest 110-127 fps, Medium 63-78 (canvas scale 0.62 to 0.72), High 46-58 (0.74).
The older hardware of the brief was not available: 30 fps there is **not measured**.

### Nainital's 23 ms
Mostly a fault of the benchmark: in crowd runs it forced every animal of the valley to be drawn, up to 1.3 km off. Counting what the game draws: **18.7 ms before, 18.4 now** (415 and 412 draws).
There the people cost 0.9 ms and the animals 0.6. The rest is the town, the land and the light.
Real, if small: a dog had 40,000 triangles, a horse 39,000, a sheep 20,000, at any distance and again in each shadow. With four levels: 0.5 ms less beside a flock (Medium, 18.3 ms frame).
Townspeople have three levels and are no longer drawn when out of sight; in Nainital that gave nothing measurable.

## Memory and download
| Pictures in the scene | Lowest | Low | Medium | Cinematic |
|---|---|---|---|---|
| before | 641 MB | about 641 | 706 | 764 |
| now | **238** | **406** | **591** | **680** |

Pictures are cut to what the preset can show (`core/texcap.js`), no difference seen side by side. Shadow maps, the ground and drawing buffers come on top (about 0.1 GB on Medium, 0.3-0.45 on Ultra and
Cinematic). Meshes 127-131 MB, unchanged. Script memory 377 MB on Lowest, unchanged. The step that would really help, GPU-compressed pictures (KTX2, a quarter of the size), needs a tool that is not installed.
First load on Medium 79.3 -> 80.0 MB; a lead adds 2.3 when worn; sound 0.32 at the start, 1.93 after visiting everywhere. Whole build 123 -> 131 MB.
Budgets proposed: first load 80 MB, sound 0.5 at the start and 5 in all, a lead 2.5 MB and 50,000 triangles, pictures 250 / 420 / 600 / 700 MB by preset as above.

## Recorded sound
Village, dawn birds, meadow, pines, rain on a roof, stream, two waterfalls, herders; footfalls on gravel, grass, snow and rock; doors; a temple bell. 2.26 MB. Beds are fetched by place, dropped after a minute
of silence, played as random pieces of 9 to 16 s crossfaded over 3 s, duller indoors. Loudness by place measured: village -39 dB, forest -22, river -33, meadow -23. **I cannot hear: the balance, the
character and any audible seam need your ears.** The village bed may be too quiet. The rain-on-roof bed was not reached by a test.

## Animation with the new clothes
Seen in the game with both: standing, walking, running, swimming, on a horse standing and galloping, driving (the skirt went through the jeep's floor: fixed), climbing a 1.9 m wall and a vault. Multiplayer: both leads seen by each other.
Into the wall, deepest of knee, foot, toe and hips (24 climbs and 12 vaults in the lab, both bodies, now part of `npm test` with a limit of 22 cm):
| | before | now |
|---|---|---|
| Climbs, average / worst | 7.0 / 12.0 cm | **3.9 / 6.2** |
| From right against a 1 m wall | 21-25 cm | **1-6** (a clamber instead of a vault) |
| Other vaults, average / worst | about 12 / 21 | the same, for a twentieth of a second |

## What is still wrong
- **Leads.** The faces are Rocketbox heads repainted: good at game distance, plain in a close-up. His hairline is a visible edge at the temple and his beard has saw teeth under the chin; hers has a torn edge at the forehead.
  Skin of head and neck do not quite match on her. Her skirt is a stiff wide cone, her shawl reads as a short jacket, and her boots have thin heels that no one wore there. His satchel hangs off the coat like a briefcase; the long coat's skirt
  is a separate piece and looks it at the belt. Hair is sheets, not strands of light.
- **The corner** is 27 m of one village. Its shopkeeper and passers-by wear modern clothes. Its houses' rooms upstairs are painted windows. Shop prices are today's.
- **Everywhere else** is still 2020: see the list in ART-DIRECTION.md.
- **Guns** are clean, flat-coloured metal and wood; no wear, no engraving. Nothing uses them in the game.
- Vaults over thin walls (above). The horse's nose through the rucksack. Ultra and Cinematic do not reach 30 fps at full size on this laptop; the governor lowers the size.
- Non-commercial voices (ASSETS.md) block any sale of the game.

## Tests
`npm test`: all passed (unit tests, contact and climb labs for both bodies, build). In the browser, no errors: both story endings from start to end through the new corner; save, reload, lost graphics context; Old House in and out ten times
(textures and meshes level); six laps of the world (level from lap 4-6); two players in one room, both with leads, four checks, none lost; people by hour. The rest since the texture change: `npm test`, save, context, soak, governor; story and
multiplayer ran on the build just before it.
First person with both leads (one's own body is not drawn there; nothing stray in view) and a lead still worn after saving and loading: checked.
**Not tested:** multiplayer between two networks, phones, other graphics cards and all presets for long.

## For you to try
1. Wear each lead. Walk, stop, turn, sit, climb, swim, ride, drive. Watch coat, skirt, braid and satchel. 2. First person: look about. 3. Save, close, come back. 4. The corner at noon, at 20:00 and in rain; both shops; the stairs; walk along each wall.
5. Listen: village at dawn and noon, forest, river walking away from it, a waterfall, rain in and out of a house, a door, steps on each ground. Listen for a minute in one place for repeats. 6. Lowest on the oldest laptop you have: F3, frames per second. 7. Space at low and high walls from near and far.

## Files and commits
`git diff --stat a0ec007..HEAD`. New: `src/core/{lodmesh,texcap}.js`, `src/player/{leads,leadData,sway,weapons}.js`, `src/world/heritage.js`, `src/audio/recorded.js`, `src/lab/leads.js`, `leads.html`, `scripts/{leads,people,sound,weapons}/`, `public/assets/{audio/rec,weapons,people/leads}`.
Changed: `main.js`, player, look, wardrobe, hud and perf in the interface, net (remote, multiplayer), and in the world animals, autorig, face, folk, groundBake, houses, humanShade, jeeps, nightlights, people, shopData, shops, town; `climb-lab.mjs`, `gpubench.js`.
9c3879d leads and corner; 8899677 sound; cf5d91e levels of detail, guns; 6543fde climbing; fc07151 memory; 6c63aa7 report, documents and credits; then a correction to this report.
