# Phase 6B: the hills about 1970, sound with a place, and guns (2026-12-26)

Machine: i5-12500H, RTX 3050 4 GB, Chrome, tests held to the efficiency cores to keep it cool.

## The world
![before, after](phase6b/before-after.jpg)
Left of each pair before, right after: stone and timber houses, gravel for tar, rails of wood, rowing boats, canvas tents, 1970 clothes. The same world in free roam and in the story,
the family's **Hillside Cottage** included (free roam: it is in the travel list and on the map).

## Sound
| Was | Now |
|---|---|
| A storm sounded the same all over the map | It has a middle that crosses the map with the wind. Storm 1.0 there, 0.66 at 400 m, 0.23 at 700 m, 0.04 at 1 km. Thunder ends at 3 km, and comes late by its distance |
| Dogs, goats and cocks from nowhere | They were in four background recordings: those are gone. Every call now comes from the animal that makes it, and moves with it |
| Everything called at once | A herd takes turns, one animal leading so it can be followed. By day 90% have a voice, at night 1.5% (54 of 60 at noon, 1 at midnight) |
| Left and right hard to tell | 10 dB between the ears (was 5); what is behind is duller |
| Birds, crickets and the owl moved about | Each keeps one tree or tuft, and one song |

Recordings of the game: `team/audio-demos/`.

## Guns
*(Changed since: people stay dead, there is a weapon wheel, and the shots are recorded. See `HOME-AND-GUNS.md`.)*
![revolver, shotgun, and both from behind the sights](phase6b/guns.jpg)
A break-top revolver (6), a hammer shotgun (2), a bolt-action with a telescope (5). `Q` takes one out or puts it away, `Z` the next, right mouse aims, left fires, `R` loads.
Third or first person. Barrels tip, the bolt works, hammers fall; hands are on the grip and fore-end. Shots drop tins (a row of six by the cottage), throw up dust and splash, echo off the hills,
send beasts running within 130 m and strangers within 42 m. **Nobody dies**: a stranger who is hit goes down for 9 s, beasts only bolt. Children and the story's people cannot be shot at: the gun is lowered.
Friends in a room see the gun, the aim and the shot. Spare rounds are not counted.

## Speed: this phase's world against the one before, GPU ms a frame, 1600 x 813
| Preset | Hollowford | Highmere | Woods | Alderwick | Storm |
|---|---|---|---|---|---|
| Lowest | 6.1 -> 6.5 | 6.2 -> 6.9 | 5.0 -> 5.4 | 6.7 -> 7.1 | 6.5 -> 7.3 |
| Low | 10.2 -> 9.0 | 9.4 -> 9.4 | 6.1 -> 6.8 | 10.4 -> 10.0 | 13.8 -> 10.5 |
| Medium | 14.4 -> 14.6 | 14.6 -> 18.3 | 10.8 -> 14.0 | 17.9 -> 22.5 | 18.4 -> 20.1 |
| High | 10.2 -> 18.6 | 10.9 -> 12.9 | 6.6 -> 8.2 | 12.3 -> 15.6 | 12.9 -> 15.0 |

**Medium and High are slower**, by up to a third on Medium. The readings are noisy (the chip's heat varied); High at Hollowford is probably a bad reading. Taken before the sound rework and the guns.
Sound costs 0.06 to 0.18 ms of processor a frame.

## What is still wrong
- **Not measured:** Ultra, Cinematic, the processor's own graphics, and what the guns cost.
- Sound does not bend round corners: walls only dull it. How well one hears *where* was measured, not tried on people.
- In a room, each player's storm has its own middle.
- Guns: not from a horse or a jeep; no draw animation, the hand just goes to it; a gun lies over a coat, not in a holster, so the revolver is not seen when put away.
- Voices: three models to choose from (`team/voice-compare/index.html`). Nothing is recorded again until one is chosen. The most lively (Qwen) drifts in pitch from line to line.
- One builder's body was dropped (a mobile telephone in its pose).
