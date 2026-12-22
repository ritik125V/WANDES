# Asset research (2026-12-22)

Free assets only (user's choice). Real elevation data everywhere (user's choice).

## Research findings (what to use, and why)

### People: bodies
1. **Microsoft Rocketbox: keep as the base, and take more of it** (MIT,
   https://github.com/microsoft/Microsoft-Rocketbox).
   - 115 rigged, high-definition avatars; we ship 19.
   - The same repo has **417 compatible animations** (we use 42) and **Headbox** facial blendshapes (blinks,
     visemes, expressions).
   - It is the only free library with realistic adults, children and elderly people, one shared skeleton, and a
     licence that allows shipping the files.
   - Fetch through the existing `scripts/fetch-people.mjs` pipeline.
2. **MakeHuman / MPFB exports: CC0.** Realistic bodies with 900+ morphs and photo-based skins.
   - Use them to make **Indian and Pahadi faces and body types** that Rocketbox lacks (the Rocketbox crowd is
     mostly European and American).
   - Export to glTF with a game rig, then retarget onto the Rocketbox (Bip01) skeleton, or keep the MakeHuman
     "game engine" rig and retarget clips onto it.
3. **MetaHuman, as of June 2025:** usable in any engine, free under $1M revenue.
   - Rejected for now: the hair and skin rely on Unreal features (strand grooms, heavy textures), each character
     is 50–100 MB+, and there is no glTF path. Revisit only for a "Cinematic" hero character.
4. **Sketchfab CC-BY Indian characters** as clothing and reference sources, not drop-in bodies:
   - "Indian Man In Dhoti" (rigged, CC-BY);
   - kurta-with-vest scan (CC-BY, garment only);
   - "Kurta and palazzo" (CC-BY, CLO3D).
   Use them as **outfit meshes** fitted onto Rocketbox or MakeHuman bodies for Pahadi dress: kurta, shawl,
   pahadi topi, saree, sweater, waistcoat. Check each page's licence before use.
5. **Rejected:**
   - Ready Player Me: shut down 31 January 2026.
   - Mixamo characters: the raw files cannot be redistributed, and a web game serves raw files.
   - Avatar SDK / MetaPerson: a paid service.

### People: movement (the "lots of realistic motion" part)
1. **Rocketbox's 417 animations (MIT).** Walks and runs in styles, idles, sitting and standing, talking, phone,
   pointing, carrying, stairs, emotions and more, already on our skeleton. **The biggest, safest win.**
2. **100STYLE (CC BY 4.0,** https://ianxmason.github.io/100style). Over 4 million frames of mocap: **100
   locomotion styles** (tired, old, carrying, cautious, proud, and so on) with walks, runs, turns and starts and
   stops for each. This is the source for natural starts, stops, turns and slope-like gaits. Needs BVH → Bip01
   retargeting (we have `scripts/retarget-mixamo.mjs` as a pattern) and a credit line.
3. **CMU Motion Capture Database (free, commercial use allowed).** 2,500 raw BVH clips:
   - climbing, scrambling, jumping, dancing;
   - sitting on the ground, carrying, pushing;
   - playground and rock-climbing motions.
   The source for **climbing and vaulting** (our climb now uses one clip).
4. **Quaternius Universal Animation Library 1 and 2 (CC0).** About 130 clips:
   - parkour and traversal, crawl, swim, push;
   - farming, melee, deaths.
   Fills gaps quickly; mannequin rig, retarget needed.
5. **Mesh2Motion (CC0).** A web tool to rig custom meshes and bake its CC0 animation set. Useful for MakeHuman
   bodies.
6. **Rejected:**
   - Bandai Namco Research datasets and Ubisoft LAFAN1: non-commercial / no-derivatives.
   - Mixamo animations: redistribution of the raw files is prohibited.
   - Rokoko and MoCap Online free packs: terms not confirmed by a primary source. Possible later, after reading
     their licences.

### Terrain and mountains (real data everywhere)
1. **Copernicus DEM GLO-30.** 30 m global elevation, free licence. Credit line required: "produced using
   Copernicus WorldDEM-30 © DLR e.V. …". Download from AWS `s3://copernicus-dem-30m` (no sign-in) or
   OpenTopography.
   - It is a *surface* model: forest canopy and buildings are baked in. That is fine in high mountains; flatten it
     under towns and roads.
   - Areas needed:
     - Nainital lake bowl and Naina Peak (about 29.38°N 79.45°E);
     - Sankri and the Kedarkantha / Har-ki-Dun valley (about 31.07°N 78.18°E);
     - Valley of Flowers / Bhyundar (about 30.72°N 79.60°E);
     - the far ranges: Bandarpunch, Nanda Devi, Trishul, Chaukhamba.
2. **Fitting real places into the game:**
   - **The problem:** the places are 100–200 km apart and the world is 2 km. Real data "everywhere" therefore
     means **real patches per place**, stitched with transition zones:
     - Nainital's real bowl is about 2 km across with about 650 m of relief, against our 300 m summit;
     - so either the world grows to about 4–6 km, streamed with the existing tile LOD, or each patch is scaled.
   - **Recommendation:** grow the world to 4 km and keep real horizontal scale near each town. Use the GLO-30
     ring at true scale for the horizon (`farRingGeo` in `src/world/terrain.js`).
3. **Detail between 30 m posts:** our own erosion pass in `scripts/bake-terrain.mjs`.
   - Droplet hydraulic plus thermal erosion (Sebastian Lague's method, copied widely; three.js forum "Terrain
     Generation Lab").
   - Gaea's free edition is non-commercial and capped at 1K, so it is out under "free only". World Machine Basic
     is similar.
4. **Land cover for the masks:**
   - ESA WorldCover 10 m (CC BY 4.0): forest, grass, snow, water, built-up;
   - OpenStreetMap (ODbL): real roads, trek paths, the lake outline, buildings in Nainital and Sankri.
   These drive the existing MASK channels (grass, flower, snow, forest) instead of hand painting.

### Ground, rock and snow materials
1. **Quixel Megascans, free on Fab since 12 November 2026** (Fab Standard Licence, any engine).
   - Thousands of photoscanned surfaces: Himalayan-like scree, slate, mossy rock, forest floor, alpine meadow,
     snow, mud paths.
   - Megascans 3D rocks, cliffs and boulders, with LODs.
   - **The top source** for rock faces, cliffs and ground.
   - Watch out: assets claimed under the old UE-only plan stay UE-only, so claim them fresh on Fab. Pack into the
     existing KTX2 / texture-array path (`scripts/pack_textures.py`).
2. **Poly Haven (CC0):** textures, HDRIs, rock and ground scans. Already used.
3. **ambientCG (CC0):** about 2,000 PBR materials, good for snow, gravel and path variants.

### Flowers, grass, shrubs and trees
1. **Megascans plants (Fab, free):** scanned grasses, ferns, wildflowers and shrubs, with LODs and billboards.
   Look first for **alpine meadow sets**: primula, poppy, geranium, buttercup, iris and grasses resemble the Valley
   of Flowers.
2. **Poly Haven plant scans (CC0):** already used for 9 plants; more grasses and shrubs are available.
3. **Quaternius Stylized Nature MegaKit (CC0, glTF):** stylised, so **not** for realism; skip.
4. **Species we must make ourselves, as nothing free exists:**
   - Himalayan blue poppy (Meconopsis), Brahma Kamal, rhododendron (burans), deodar, chir pine, banj oak.
   - Free deodar and rhododendron models were not found; the ones found are $19–38 each.
   - Plan: build them from Megascans parts (needle and leaf cards, bark) with our impostor baker
     (`src/world/impostors.js`). Or use photo cards from CC-BY photographs (Wikimedia Commons) for the flowers,
     matching our card-and-3D atlas pipeline (`scripts/bake-plants.mjs`, `scripts/bake-atlas.mjs`).

## Recommended plan (each phase is one round: build, short Chrome check, commit to `realism`, DECISIONS entry)
1. **Rocketbox expansion:**
   - fetch more avatars: elderly, children, workers; aim for 40;
   - fetch the 417-clip set and pick about 80 clips: stairs, carry, sit on the ground, slopes, tired walks,
     phone, photos, chai, porter;
   - add Headbox blinks and lip movement.
   Files: `scripts/fetch-people.mjs`, `src/world/people.js`, `src/world/folk.js`, `public/assets/people/CREDITS.txt`.
2. **Motion library:**
   - retarget 100STYLE (starts, stops, turns, styles) and CMU (climb, scramble, vault) onto Bip01;
   - pack them into `moves.glb` / `clips.glb`;
   - use them for the wanderer's natural starts, stops, turns and slope gaits, and the NPCs'.
   Files: a new `scripts/retarget-bvh.mjs` (modelled on `scripts/retarget-mixamo.mjs`), `src/player/player.js`,
   `src/world/people.js`.
3. **Pahadi faces and dress:**
   - MakeHuman/MPFB Indian faces and bodies;
   - outfits from CC-BY Sketchfab kurtas, dhotis and sarees, plus topi, shawl and sweater;
   - wire them into the wardrobe and the NPC pool.
   Files: `src/player/look.js`, `src/ui/wardrobe.js`.
4. **Real terrain:**
   - download GLO-30, WorldCover and OSM for the four areas;
   - grow the world to 4 km;
   - stitch the real patches, flattened under towns and roads, with erosion detail;
   - re-place towns, roads, treks and lake from OSM;
   - real far-range ring.
   Files: `scripts/bake-terrain.mjs`, `scripts/hills.mjs`, `src/world/layout.js`, `src/world/terrain.js`,
   `src/world/data.js`, `src/world/landscape.js`, `src/world/town.js` (placements).
   This is the biggest phase: split it into sub-rounds, with Nainital first.
5. **Megascans ground and rock:** new terrain layers (scree, slate, moss rock, alpine meadow, snow, mud path) as
   KTX2 arrays; Megascans boulders and cliffs replacing the 4 rocks. Files: `scripts/pack_textures.py`,
   `src/world/terrain.js`, `src/world/flora.js`.
6. **Flowers and trees:**
   - Megascans alpine plants into the card + 3D atlas;
   - home-made blue poppy, Brahma Kamal and rhododendron;
   - deodar, chir pine and banj oak built from scanned parts, with impostors.
   Files: `scripts/bake-plants.mjs`, `scripts/bake-atlas.mjs`, `src/world/plants3d.js`, `src/world/vegetation.js`,
   `src/world/flora.js`.

**Before each fetch:** read the asset's licence page; add credits to the folder's `CREDITS.txt` and the in-game
credits (`src/ui/hud.js`). CC-BY and Copernicus need credit lines.

## Verification
- Each source's licence is confirmed on its own page before download (recorded in CREDITS.txt).
- Each phase:
  - `npx vite build`;
  - a short real-Chrome check (no headless Chrome; laptop heat);
  - fps and draw calls in F3 against the Part B numbers;
  - total download size noted (people under 15 MB, terrain textures under 25 MB on High);
  - commit and push to `realism`.
- The tester gets a round per phase in `team/BOARD.md`.

## Sources (from this research)
- MetaHuman licence change: https://www.cgchannel.com/2025/06/you-can-now-sell-metahumans-or-use-them-in-unity-or-godot/
- Megascans free again: https://www.cgchannel.com/2026/11/epic-has-made-megascans-free-again-for-good-this-time ;
  Fab licence FAQ: https://forums.unrealengine.com/t/quixel-to-fab-transition-faqs/2033839
- Rocketbox and MoveBox: https://github.com/microsoft/Microsoft-Rocketbox ; https://vr.cs.ucl.ac.uk/movebox
- 100STYLE: https://ianxmason.github.io/100style ; Bandai Namco licence: https://80.lv/articles/bandai-namco-published-a-repository-with-motion-datasets/
- Quaternius UAL2: https://quaternius.com/packs/universalanimationlibrary2.html ; Mesh2Motion: https://mesh2motion.org/
- Mixamo redistribution: https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/td-p/13234775
- Ready Player Me shutdown: https://learn.framevr.io/blog/rpm-closure
- MakeHuman CC0 generators: https://www.meshy.ai/blog/makehuman-alternatives ; https://github.com/olatunde85/3d-gen
- Sketchfab Indian characters: https://sketchfab.com/3d-models/indian-man-in-dhoti-54b9e050d0d6424b848a04bec02a85d0 ;
  https://sketchfab.com/3d-models/traditional-indian-kurta-with-vest-3419c01530734ebab1deb2a69e4be0da
- Copernicus DEM: https://registry.opendata.aws/copernicus-dem/ ; https://sentinels.copernicus.eu/-/copernicus-dem-30-metre-dataset-now-freely-available
- Gaea licence: https://quadspinner.com/support/faq
- Erosion in three.js: https://discourse.threejs.org/t/terrain-generation-lab-10-procedural-terrain-generation-erosion-algorithms/95345
- Poly Haven: https://polyhaven.com/faq ; ambientCG: https://ambientcg.com
- Deodar models (paid only): https://www.cgtrader.com/3d-models/plant/conifer/deodar-cedar-trees
