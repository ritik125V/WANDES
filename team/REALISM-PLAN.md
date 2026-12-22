# Wanderlust realism and scaling roadmap
Part A: six steps toward realism, based on what advanced browser games do. Part B: scaling from low-end laptops to high-end PCs. Part C: flicker and throttle edge cases, to be researched and fixed first.
Work starts about 2026-12-23/24 on a separate branch. Order: Part C research and fixes, then Part B items 1–4 with Part A steps 1–2, then the rest.

**Status (2026-12-20):** parked. Do this later on a separate branch (e.g. `realism`), not on `main`.

## Context
The user wants Wanderlust to look as close to RDR2 or GTA 5 as a browser allows. They asked for research into how the most advanced, realistic browser games do it. This plan records those findings and turns the six steps from my earlier answer into a staged roadmap. It stays on the current WebGL renderer for steps 1–5 (quick, visible wins) and moves to WebGPU in step 6.

Current stack, from the code:
- three.js 0.185 with postprocessing 6.39 and n8ao 2.1.
- `src/post.js` already has N8AO, AgX tone mapping, bloom, god rays, hue/contrast, vignette, and SMAA/FXAA/MSAA.
- Custom shaders: terrain (`src/world/terrain.js`), water (`src/world/water.js`), grass and vegetation (`src/world/flora.js`, vegetation module).
- Sky and fog: `src/world/sky.js`. CSM shadows are set up in `src/main.js`.
- Quality presets: `src/ui/settings.js`. View distance: `src/core/viewdist.js`.

## Research: how the most realistic browser games do it
- **LAAS** (three.js WebGPU, 4×4 km procedural world; github.com/Vodkadav/minecraft3d):
  - Hillaire LUT atmosphere and raymarched volumetric clouds that cast shadows.
  - Froxel volumetrics for light shafts under the trees and fog in the valleys.
  - TSL materials and WGSL compute. This is the closest match to our goal.
- **Cinevva "open world in the browser"** series (29 parts, 2026):
  - "Streaming before fancy": height chunks decoded in workers, refined progressively (17 → 33 → 65 grids).
  - Vegetation: batching instances into fewer meshes mattered more than cutting polygons per blade.
  - Grass to the horizon with occlusion culling.
  - Physical atmosphere and clouds drawn at half resolution: about 4× cheaper with no visible loss.
  - Measured budgets: terrain takes about 3.5 ms on WebGPU against 6.5 ms on WebGL2.
- **Slow Roads** (web.dev case study, WebGL):
  - Heavy generation spread across frames.
  - Simple procedural geometry, with custom shaders blending several textures for detail.
  - Object pooling, so no garbage-collection stalls.
  - Geometry quality adapts to the device's speed.
- **Gaussian-splat browser shooter** (PlayCanvas, Notebookcheck, April 2026):
  - Photoreal scanned scenes, but they stutter when streamed and are hard to light dynamically.
  - Use only for distant backdrops, if at all.
- **Shopify WebGPU skateboarding game:** KTX2 textures, so there are no load hitches and less GPU memory.
- **Asset pipeline consensus:**
  - KTX2 (Basis) textures and Meshopt geometry.
  - Progressive LODs, in the style of Needle's gltf-progressive.
  - Virtual geometry in the browser (Nanite-style, e.g. nanite-webgpu) is still experimental.
- **Drop-in libraries for our stack:**
  - `@takram/three-atmosphere`: Bruneton precomputed scattering. The 0.19.1 fix makes it compatible with three r183+.
  - `@takram/three-clouds`: volumetric clouds with shadows, temporal upscaling and light shafts. It needs postprocessing's EffectComposer, which is what we already use.
  - `realism-effects`: SSGI, TRAA and motion blur, also on postprocessing. Last published in 2023, so check it works with three 0.185 before relying on it.
  - three's own TAA pass and, for WebGPU, GTAONode.
- **Engines:**
  - Babylon.js 7 has basic GI.
  - PlayCanvas powers the splat demos.
  - Neither is worth switching to now: we would lose the existing code for little gain.

## Roadmap (one game round per step)

### Step 1: physical sky, tone mapping and colour grading
- Replace the gradient sky in `src/world/sky.js` with `@takram/three-atmosphere`, in post-process mode.
  - Its sun and sky light drive the existing directional and hemisphere lights.
  - The fog colour is taken from the atmosphere so that hills fade into the right haze.
- Add a colour-grading lookup table (LUT) per time of day: dawn, day, golden hour, dusk, night.
  - Use postprocessing's `LUT3DEffect`, blended by the sun's height.
  - It replaces the fixed hue and contrast effects in `src/post.js`.
- Keep AgX and adjust exposure to the new sky brightness.
- Scale with presets: Low keeps the current sky, High and above use the atmosphere.

### Step 2: volumetric fog and light beams
- Add a raymarched height-fog pass, built as a custom postprocessing `Effect`.
  - Inputs: depth buffer, sun direction, CSM shadow map (for sun shafts), the 16 lamps in `terrainU.uLamps`, and the headlight.
  - Draw it at half resolution with temporal blending, as Cinevva does.
  - Lamps and headlights get visible light cones. Valleys get morning mist that thins by midday. The existing `weather` module raises the density in rain.
- `@takram/three-clouds` for real cloud cover with shadows, at Ultra only.
- God rays become a fallback for Low and Medium.

### Step 3: photoscanned textures, parallax and asset compression
- Get CC0 PBR sets from Poly Haven and ambientCG for plaster, stone, slate roofs, deodar bark, tarmac and rock.
  - Apply them to the town materials (`src/world/town.js`, `houses.js`) and to rocks.
- Terrain: parallax occlusion on the near detail layers in the existing `GROUND_MAIN` shader, using the height channel of `terrain_nrh` that is already loaded. Detail scales with `uDetailFar`.
- Asset pipeline, per Shopify and Needle:
  - Convert textures to KTX2 with `toktx` / gltf-transform. Load them with `KTX2Loader` in `src/world/textures.js` (`loadStrip`).
  - Compress meshes with Meshopt (`gltf-transform meshopt`). That loads faster with no load hitches, and uses less GPU memory, which matters on the Iris Xe.

### Step 4: shared wind and foot IK
- One wind field (direction, gust noise and strength from `weather`) as shared uniforms.
  - Trees (`flora.js`), grass (vegetation), flags, the shop awnings and jeep canvas all read it, so the whole world sways together.
- Foot IK in `src/player/player.js`: after the clip, a two-bone IK puts each foot on `hAt` and on stair heights, and lowers the pelvis on slopes.
  - Reuse `legs` (thigh/calf bones) and `body.feet`, which are already found in `loadCharacter`.
  - Also apply it to NPCs within 20 m (`src/world/people.js`).
- Look-at IK: the head turns to the camera direction and toward nearby talkers. `bend()` from `src/world/folk.js` already exists.

### Step 5: TAA and upscaling
- Add temporal anti-aliasing with a jittered camera, history reprojection and velocity from camera motion. Try `realism-effects` TRAA first; otherwise port three's TAA pass to a postprocessing Effect.
- Add a render-scale option (e.g. 70%) and a sharpen pass. The existing "Render resolution" setting (`g-res`) becomes the upscale input.
- Result: grass and wires no longer shimmer, and the time saved pays for steps 1–2 (and keeps the laptop cooler).

### Step 6: move to WebGPU (later, when 1–5 are in)
- Switch to `WebGPURenderer` with TSL. Port the custom shaders in order of risk: terrain, then water, then vegetation, then sky and fog.
- Do it the way LAAS does:
  - Froxel volumetrics replace the step 2 raymarch.
  - Grass and trees are culled and LOD-selected by compute shaders, drawn with indirect draws.
  - Clouds go to compute.
- Optional screen-space GI (SSGI) or irradiance probes for bounced light.
- Keep a WebGL fallback for browsers without WebGPU, chosen at boot.

### Cross-cutting, from the research
- Spread heavy generation across frames and pool objects (Slow Roads): check `updateFlora`, `updateTown` and the people spawning for per-frame allocations.
- Each new effect has a settings toggle and is assigned to a preset; the advisor in `src/ui/advisor.js` recommends presets per GPU.
- Log each step in `team/DECISIONS.md`, and give the tester AI a review task per step on `team/BOARD.md`.

## Part B: scaling from low-end laptops to high-end PCs
Goal: no lag on any machine. Low-end looks good and holds a steady frame rate; high-end gets every realism step above, also without lag.

### What the game already has (keep and build on it)
- **GPU benchmark at first boot** (`src/core/gpuTier.js`): it times a fixed shader workload, picks Low/Medium/High/Ultra and caches the result. This beats name-guessing.
  - Measured: RTX 3050 about 1.1 ms; Iris Xe about 2 ms; UHD 620 about 3× slower than the Iris Xe.
  - The research alternative, `@pmndrs/detect-gpu` (gfxbench-based tiers), is only worth adding as a cross-check.
- **Presets** in `src/ui/settings.js`: `PRESETS` low → ultra cover resolution, shadows, AO, god rays, anti-aliasing, grass, 3D plants, reflections, ground, trees, bloom, rain and view.
- **Adaptive governor** in `src/main.js` (`adaptResolution`, `applyRung`, `LADDER`): it lowers resolution and cuts god rays, AO and reflections when frames are late; it climbs back carefully, with a one-minute block after a failed climb. It uses the GPU timer when available.
  - This is our version of drei's `PerformanceMonitor` and Unity's dynamic resolution.
- **Frame cap** (`frameCap`): Auto is 60 fps on the charger and 30 on battery.
- **Bench view**: supersampled rendering while the player sits still.
- **Advisor** (`src/ui/advisor.js`): warns when Chrome is drawing on the integrated GPU, with a "Use the graphics card" button.

### Gaps to fill (recommended, in order)
1. **A "Lowest" preset for UHD 620-class and older laptops, below Low:**
   - No shadow map, only baked contact darkening (terrain AO is already in `tBake`).
   - Use the terrain shader's `uCheap` path everywhere.
   - Grass as cards only; trees at card LOD beyond 40 m.
   - No bloom, AO or god rays; denser fog with a shorter view (`VIEW_STEPS[0]` or lower) to hide the cut-off.
   - Render scale about 0.6 with upscaling (item 2).
   - Choose it automatically when the gpuTier time is more than about 2× Low's threshold, or on software rendering (`SOFTWARE_START`).
2. **Upscaling that looks sharp, not blurry:**
   - Today a lower render scale is upscaled with plain bilinear filtering.
   - Add a contrast-adaptive sharpening (CAS) pass, cheap and in the spirit of FSR 1. Use an EASU-style edge-aware upscale at scales below 0.75.
   - Later, step 5's TAA turns this into temporal upscaling.
   - The governor's resolution steps then hurt the look far less.
3. **Draw-call and geometry audit:**
   - Log `renderer.info.render.calls` and triangles per area in F3 stats. Over about 200 calls means work to do.
   - Use instancing for repeated props (lamp posts, railings, benches, rocks) and `BatchedMesh` with LODs and BVH culling (three.ez batched-mesh-extensions) for houses and shops.
   - Keep merged groups per town block so frustum culling still works.
   - Distant trees and houses become impostors (octahedral billboards baked once).
   - Cinevva's lesson: fewer, bigger instanced batches matter more than cutting polygons.
4. **CPU budget, since low-end laptops are often CPU-limited too:**
   - Animation LOD: NPCs and animals beyond 25 m update their mixer every 2nd–4th frame, beyond 60 m only every second or so; far crowds are just posed. Applies to `src/world/people.js` and `animals.js`.
   - Throttle the colliders and `bodySources` checks by distance.
   - Spread heavy generation across frames and pool objects (Slow Roads): audit `updateFlora`, `updateTown` and people spawning for per-frame allocations, to avoid garbage-collection stalls.
   - Move terrain and flora chunk building to a Web Worker where it isn't already.
5. **Thermals and long sessions:**
   - Profile 10-minute sessions, not short runs (Qualcomm guidance): laptops throttle after a few minutes.
   - The governor gets a slow "thermal" trend: if the average GPU time drifts up over minutes at the same rung, step down pre-emptively and climb back only after a cooler period.
   - Expensive steps scale first: fewer volumetric steps, fewer shadow cascades, fewer cloud raymarch steps.
   - Ties in with the user's own heat issue (the laptop reached 100 °C).
6. **Memory and loading:**
   - KTX2 textures and Meshopt (Part A step 3); `loadStrip` `maxSize` per preset (1024 on Low, 2048 on High, full on Ultra).
   - Stream detail textures and avatars on demand.
   - Lower GPU memory protects integrated GPUs, which share system RAM.
7. **Shadow scaling table**, set in presets (cascades / map size / distance):

   | Preset | Cascades | Map size | Distance |
   |---|---|---|---|
   | Lowest | 0 | – | – |
   | Low | 1 | 1024 | 60 m |
   | Medium | 2 | 1024 | 120 m |
   | High | 3 | 2048 | 250 m |
   | Ultra | 4 | 2048 | 400 m+ |

   The farther cascades update every 2nd frame on Medium and below (`shadowSlow` already exists).
8. **High end: a "Cinematic" preset above Ultra:**
   - Everything from Part A: atmosphere, clouds, volumetrics, SSGI, POM, TAA.
   - Render scale up to the screen's DPR, maximum view distance (`VIEW.k` 2.2+), and 4096 shadow maps.
   - Offered only when the gpuTier time is under the Ultra threshold or the user picks it.
   - The governor still guards it, so a strong PC never stutters either.
9. **Frame pacing:**
   - Prefer a locked 30 fps over an unsteady 40–50 on low-end machines. Auto cap: 30 when the governor sits at the bottom rung.
   - Use `requestAnimationFrame` timing with the existing cap logic, and show the cap in F3.
10. **Test matrix:** the tester AI runs fixed routes (Nainital Mall at night, Meghtal, forest, rain) on each preset. It records fps, 1% lows, GPU ms, draw calls, memory and 10-minute drift; `stats-gl` or the existing `measureBudget` provide the numbers. Targets:
    - Lowest: 30 fps steady on UHD 620.
    - Medium: 30+ on Iris Xe.
    - Ultra: 60 on RTX 3050.
    - Cinematic: 60 on an RTX 3060+.

### Part B status (2026-12-22, branch `realism`)
- **Done:**
  - item 1: Lowest preset, picked by itself when the GPU test is over 7.2 ms, and for software rendering;
  - item 2: CAS sharpening on every path; TAA has its own;
  - item 3, in part: town buildings merged over 2 × 2 areas; untextured town materials share draws; near-only
    shadows for small details; far terrain tiles merged. Draws at the Mall 735 → 672 (view) and 1643 → 1452 (peak);
  - item 4, in part: animation LOD for people (animals already had it); terrain tiles were already built one per
    tick;
  - item 5: the heat trend in the governor already existed (Part C);
  - item 6, in part: ground textures at 512 px on Lowest;
  - item 8: Cinematic preset, never picked by itself;
  - item 9: 30 fps lock at the governor's last step on Auto;
  - item 10: handed to the tester (T24).
- **Deferred, each needing its own round:**
  - KTX2 conversion of the terrain arrays (needs a texture-encoding step in the asset pipeline);
  - octahedral impostors for houses;
  - moving flora building to a worker;
  - the other house groups outside `town.group`;
  - the shadow table in item 7 (the current per-preset shadows were tuned in Part C; changing them needs the
    T24 numbers first).

### Order relative to Part A
Do Part B items 1–4 before or alongside Part A steps 1–2, so every new effect lands with its low-end fallback and its own place on the governor's ladder. Items 5–10 follow alongside steps 3–6.

### Part B sources
- R3F scaling performance (PerformanceMonitor): https://r3f.docs.pmnd.rs/advanced/scaling-performance
- three.js forum, changing pixelRatio by fps: https://discourse.threejs.org/t/changing-pixelratio-based-on-fps-good-or-bad-idea/34563
- HiDPI and fractional scaling pitfalls: https://discourse.threejs.org/t/hidpi-fractional-scaling-performance-pitfalls-and-best-practices/87114
- Unity dynamic resolution: https://docs.unity3d.com/Manual/DynamicResolution.html
- stats-gl: https://github.com/RenaudRohlinger/stats-gl
- detect-gpu: https://www.npmjs.com/package/detect-gpu
- three.js BatchedMesh with LOD and BVH example: https://threejs.org/examples/webgl_batch_lod_bvh.html
- batched-mesh-extensions: https://github.com/agargaro/batched-mesh-extensions/
- When LOD helps in three.js: https://discourse.threejs.org/t/when-is-it-actually-beneficial-to-use-lod-in-three-js-for-performance/87697
- Qualcomm, low-power gaming and thermals: https://www.qualcomm.com/developer/blog/2025/08/optimize-performance-and-graphics-for-adreno-gpu-low-power-gaming
- Intel Xe-LP optimization guide: https://www.intel.com/content/www/us/en/developer/articles/guide/lp-api-developer-optimization-guide.html
- Intel, Anno 1800 from 10 to 30 fps on laptops: https://www.intel.com/content/www/us/en/developer/articles/technical/bringing-anno-1800-to-laptop-gamers-around-the-world-the-long-road-from-10-to-30-fps.html
- Adaptive rendering across hardware tiers: https://tombee.github.io/vibesmith-docs/reference/adaptive-rendering/
- Slow Roads (scheduling, pooling, adaptive geometry): https://web.dev/case-studies/slow-roads

## Part C: edge cases to research and fix first (flickering, throttling, stutter)
The user reports occasional flickering and occasional throttling. These are fixed before Parts A and B, because every new effect would make them worse. Each suspect is found in the code and gets a test to confirm or rule it out.

### C1. Flickering: suspects found in our code
| # | Suspect | Where | Why it flickers | Fix to try |
|---|---|---|---|---|
| F1 | **Governor flip-flopping** | `adaptResolution`, `applyRung`, `LADDER` in `src/main.js` | At the edge of the budget it steps the resolution between 1.0 and 0.62, and switches god rays, AO and reflections off and on. The image visibly blurs and sharpens; sun rays and AO pop. | Hysteresis is partly there (`upBlock`). Add blending: fade effects over 0.5 s instead of on/off, change resolution in tiny steps or only during camera motion. Log rung changes in F3 to confirm. |
| F2 | **Far shadow cascades updated every 3rd–4th frame** | `shadowSlow` (rungs 4–7), the shadow loop around `src/main.js:89` | While moving, distant shadows lag and then jump. | Update the cascades in turn with a texel-snapped origin; never skip the cascade that holds the player; drop the cascade count instead of skipping frames. |
| F3 | **CSM without texel snapping** | CSM setup in `src/main.js` (three/addons CSM) | Shadow edges shimmer and crawl as the camera moves or turns, the classic CSM swimming. | Snap each cascade's centre to whole shadow-map texels (Valient's "stable CSM"). Check whether three 0.185's WebGL CSM addon does this; the WebGPU `CSMShadowNode` reportedly does. |
| F4 | **Lamp lights swapping** | `updateNightLights` in `src/world/nightlights.js` (sorts the nearest lamps each frame) | The 3 real point lights and the 16 terrain lamps jump to new lamps as you walk, so walls and ground light pop at night. | Fade a light out over about 0.4 s before it moves and fade it in at the new lamp; add a distance hysteresis band; update the selection only every few frames. |
| F5 | **Depth precision (z-fighting)** | Camera `near 0.3`, `far 16000` (`src/main.js:79`); `polygonOffset` is used only once in the code | Road paint, windows, signs and decals on walls and terrain flicker at a distance. | Use three's reversed-depth or logarithmic depth buffer, or split far ranges into their own pass; add `polygonOffset` to flat overlays (road paint, signs, windows). |
| F6 | **LOD popping** | `updateFlora` LOD0/LOD1, `updateTown` detail groups, people at 110·k m, shops | Trees, house detail and people appear and disappear at the boundaries. | Cross-fade (dithered alpha) over a distance band; hysteresis so a boundary doesn't toggle while standing on it. |
| F7 | **Bench view switching** | `setViewMode` | Sitting turns supersampling, shadows and effects up; standing turns them down. A visible jump, and costs flip. | Ease in over 1 s; skip it on low tiers. |
| F8 | **Alpha-tested foliage shimmer** | Grass and trees (`flora.js`, vegetation) | Without TAA, thin blades and needles sparkle as the camera moves. | Alpha-to-coverage with MSAA, or TAA (Part A step 5); fade grass out by distance. |
| F9 | **Lake reflection every 2nd frame** | `refl: 2` rung, `setReflMul` | The reflection lags and stutters against the moving water. | Lower the reflection resolution instead of skipping frames. |
| F10 | **Exposure and night transitions** | Exposure cap tied to `night` in `src/main.js` | Brightness steps at dusk and dawn. | Smooth it over time. |
| F11 | **Browser, GPU or driver** | Chrome on Wayland, Intel iGPU, ANGLE | Some flicker comes from compositing or driver issues only. | Test with hardware acceleration toggled, X11 vs Wayland, and on the RTX 3050 vs the iGPU (`chrome://gpu`). |

### C2. Throttling and slowdowns: suspects
| # | Suspect | Evidence or source | Fix to try |
|---|---|---|---|
| T1 | **Thermal throttling on the laptop** (it reached 100 °C) | The iGPU shares heat with the CPU; clocks drop after minutes. Qualcomm and Intel guidance: profile 10+ minute sessions. | A slow thermal trend in the governor (Part B item 5); 30 fps Auto cap on the iGPU; render less when nothing changes (already partly done). |
| T2 | **Chrome Energy Saver** halves the refresh rate | Chrome's Memory and Energy Saver docs say animations assuming 16.7 ms run slow. | Our `screenHz` is measured once at boot (`src/main.js:218`). Re-measure periodically and when the battery state changes. All motion must use real `dt` (check the jeep, animals and the time of day). |
| T3 | **On battery** | `onBattery` → 30 fps cap | Show it in F3 and the advisor so a lower frame rate isn't mistaken for lag. |
| T4 | **Background tab** | Chrome stops calling `requestAnimationFrame`; timers are throttled. | No `visibilitychange` handling found. Pause audio and simulation on hide, clamp `dt` on return (no physics jump), and keep the multiplayer heartbeat on a worker or tolerate the gap. |
| T5 | **Wrong GPU** (integrated instead of the RTX) | Advisor; the user's own setup | Keep the advisor warning. Document the Linux `prime-run` / `__NV_PRIME_RENDER_OFFLOAD` launch. |
| T6 | **Shader compile hitches** | Only one `renderer.compileAsync` at boot; new materials compile later (Meghtal, jeep lights, weather) | Precompile all variants at boot or in the background with `compileAsync`; avoid changing light counts (it forces recompiles). |
| T7 | **Garbage-collection stalls** | Slow Roads guidance | Profile allocations per frame; pool vectors and arrays in the hot loops (people, animals, colliders, `bodySources` callbacks). |
| T8 | **WebGL context loss** (GPU reset, driver crash, Memory Saver discarding the tab) | No `webglcontextlost` handler in the code | Handle lost and restored contexts: show "Recovering graphics…" and rebuild GPU resources, or offer a reload that keeps the position. |
| T9 | **Fractional display scaling** inflating the buffer | three.js forum, HiDPI pitfalls | Clamp the device pixel ratio by tier; read the real buffer size into the F3 stats. |
| T10 | **Asset streaming hitches** | Avatars and models loaded mid-play | KTX2 and Meshopt; decode in workers; spread uploads over frames. |

### User's report (2026-12-20)
- **Flicker:** "mostly at night and on roads". So first suspects:
  - **F4:** lamp lights swapping as you walk or drive along lit roads.
  - **F5:** road paint and tarmac against the terrain at a distance (depth precision).
  - **F2/F3:** shadows on the road while moving.
  - The headlight beam moving over the road paint.
- **Throttling:** "after playing a while" and "in certain places". So:
  - **T1:** heat over long sessions.
  - Draw-call and density hot spots (Part B item 3), probably the towns, Meghtal and the forest. Measure draw calls and GPU ms per place.

### Part C status (2026-12-22, branch `realism`)
Done: F1 (effect fades, sharpness changes wait for camera motion), F2 (second cascade every frame at the wheel),
F3 (sun direction in 0.15° steps; CSM already snaps to texels), F4 (lamp slots fade, keep band), F5 (paint offset
−4), F6 (8% LOD hysteresis on trees and town cells), F7 (fade on standing up), F9 (mirror shrinks instead of
skipping frames), T1 (one-minute heat trend steps down once and holds 3 min), T2 (screen Hz re-measured), T3 (battery
in F3), T4 (hidden tab: audio paused, no time jump, network heartbeat), T6 (people's shaders precompiled), T7 (people
selection 5×/s, speedometer writes only on change), T8 (context loss recovery). F3 overlay and URL switches from C3
step 1 and 3 are in.
Carried into Parts A and B: F8 foliage shimmer (grass already fades by distance; the rest needs TAA, step 5),
F10 (exposure already eases in real time), F11 and T5 (driver and GPU choice: the advisor and the NVIDIA launcher),
T9 (pixel ratio is the player's resolution setting; Part B "Lowest"), T10 (KTX2 and Meshopt, step 3).
Verification: tester task T17.

### C3. How the research gets done (before coding starts, in 3–4 days)
1. **Instrument first** (a small debug build, no visual changes). The F3 overlay gets:
   - The governor rung and its change log.
   - Shadow update pattern, lamp-swap events, LOD swaps.
   - Draw calls and triangles.
   - Average GPU ms and 1% lows.
   - `screenHz`, battery state, visibility state.
   - A 10-minute frame-time graph.
2. **Reproduce the user's flicker:** ask where and when it happens (moving or still, day or night, which area, which preset). Record short clips; match them to the log events above.
3. **Run the suspects one at a time** with URL flags, the way `?fixedres` and `?nopost` already exist: `?norung`, `?shadowsall`, `?nolampfade`, `?nolod`. The flicker that disappears names its cause.
4. **Throttle runs:** 10-minute fixed route on the iGPU and on the RTX, on the charger and on battery, with Energy Saver on and off. Record frame-time drift and temperatures (`sensors`).
5. **The tester AI** gets a T-task to run the same matrix and report.
6. **Then finalise:** order the fixes by evidence, and merge Part C fixes, Part B scaling and Part A realism into one ordered task list on the `realism` branch.

### Part C sources
- three.js CSM docs: https://threejs.org/docs/pages/CSM.html
- Stable CSM, edge swimming: https://community.khronos.org/t/how-can-i-fix-shadow-edge-swimming-in-csm/64997
- Stable CSM snapping discussion: https://discourse.panda3d.org/t/stable-csm-snapping-camera-mvp-computation/14649
- Stable cascaded shadow maps (gamedev.net): https://code3d.gamedev.net/forums/topic/707159-stable-cascaded-shadow-maps
- CSM flicker when FOV changes (Unreal): https://forums.unrealengine.com/t/fov-change-cause-csm-shadow-flickering-shadow-edge-shimmering/1286439
- Near plane and z-fighting regression (WebKit): https://www2.webkit.org/show_bug.cgi?id=230216
- Chrome-only WebGL flicker reports: https://groups.google.com/a/chromium.org/g/chromium-discuss/c/YNBUvsZk_10
- Hardware-related WebGL issues (Verge3D): https://www.soft8soft.com/docs/manual/en/introduction/Hardware-Related-Issues.html
- Chrome Memory and Energy Saver for developers: https://developer.chrome.com/blog/memory-and-energy-saver-mode
- Chrome background tab throttling: https://developer.chrome.com/blog/background_tabs
- HiDPI and fractional scaling pitfalls: https://discourse.threejs.org/t/hidpi-fractional-scaling-performance-pitfalls-and-best-practices/87114

## Verification (per step)
- `npx vite build` must pass, and `scripts/ssrcheck.mjs`-style module loading in node.
- Open `localhost:5173` in the user's Chrome through the Claude in Chrome extension (not headless). Check the console for errors; take screenshots at dawn, noon, golden hour, night and in rain, at Low and Ultra.
- Check frame time with the F3 stats and the budget tool (`measureBudget` in `src/main.js`). Budgets:
  - Ultra holds 60 fps on the RTX 3050.
  - Medium holds 30 fps or better on the Iris Xe.
- The tester AI writes a before/after comparison report for each step in `team/reports/`.

## Sources
- LAAS (three.js WebGPU open world): https://github.com/Vodkadav/minecraft3d
- Cinevva open-world series guide: https://app.cinevva.com/blog/2026-02-25-open-world-browser-series-guide
- Cinevva part 22, clouds and meshlets: https://app.cinevva.com/blog/2026-05-07-open-world-browser-part-22-clouds-and-meshlets
- Cinevva part 4, streaming before fancy: https://app.cinevva.com/blog/2026-02-25-open-world-browser-part-04-streaming-before-fancy
- Slow Roads case study: https://web.dev/case-studies/slow-roads
- Gaussian-splat browser shooter: https://www.notebookcheck.net/Free-to-try-Browser-shooter-showcases-next-gen-photorealistic-graphics.1286668.0.html
- Shopify WebGPU skateboarding game: https://thenewstack.io/shopify-webgpu-skateboarding-game/
- Needle gltf-progressive: https://needle.gitbook.io/needle-engine/documentation/gltf-progressive/index
- nanite-webgpu: https://github.com/Scthe/nanite-webgpu
- @takram/three-atmosphere: https://npmjs.com/package/%40takram%2Fthree-atmosphere
- @takram/three-clouds: https://www.npmjs.com/package/@takram/three-clouds
- realism-effects: https://www.npmjs.com/package/realism-effects
- N8AO: https://github.com/N8python/n8ao
- three.js volumetric lighting (WebGPU) discussion: https://discourse.threejs.org/t/volumetric-lighting-in-webgpu/87959
- Babylon.js 7 GI: https://blogs.windows.com/windowsdeveloper/2024/03/28/part-1-announcing-babylon-js-7-0/

## Part A status (2026-12-22)
All six steps are on the `realism` branch:
1. Physically based sky, sun colour from the air, directional haze, colour grade (f00f5a5).
2. Lamp halos, headlight beams, morning valley mist, "Light in the air" setting (a86df47).
3. Parallax occlusion on the near ground; WebP + Meshopt for the soldier, animals and rocks (5a8a9ad). KTX2 for
   the terrain arrays moved to Part B item 6.
4. One shared wind with rolling gusts; foot IK with ground tilt for the wanderer (8623fc5). NPC IK and look-at
   IK moved to Part B (need per-person bone copies).
5. TAA + CAS sharpen scaled to render resolution, the default on High/Ultra (49d9e1f).
6. The WebGPU port started: `?webgpu` preview (ground, sky, sun, shadows, fog, bloom) with a WebGL 2 fallback.
   The remaining pieces are listed in DECISIONS.md.
