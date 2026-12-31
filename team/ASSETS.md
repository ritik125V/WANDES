# Assets added in Phase 5

Everything added in this phase is CC0, MIT or made here. CC0 asks for nothing; MIT asks that
its notice is kept. All of it is credited in the game (settings, Credits).
Large originals are in `assets_src/` (not in git, not in the build). Older assets are listed in the game's own Credits.

## Characters
| Item | Source, author | Licence | Original | In the game |
|---|---|---|---|---|
| Protagonist: body Male_Adult_07, head Male_Adult_17 | Microsoft Rocketbox, https://github.com/microsoft/Microsoft-Rocketbox | MIT (keep the notice) | full avatars with TGA pictures | `people/leads/hero.glb` 2.31 MB |
| Wife: body Female_Adult_11, head Female_Adult_07 | the same | MIT | the same | `people/leads/wife.glb` 2.25 MB |
| Coat, waistcoat, dress, shawl, hair, beard, braid, boots' straps, satchel, holster, jewellery, embroidery | made here, `scripts/leads/` | own | - | in the two files |

Heads and bodies are **not sculpted from nothing**: they are Rocketbox bases with other faces, repainted skin and new hair and clothes.

## Cloth pictures (Poly Haven, CC0), 1K
| Picture | Authors | Link |
|---|---|---|
| Caban | colormass, Rico Cilliers | https://polyhaven.com/a/caban |
| Brown Leather | Rob Tuytel | https://polyhaven.com/a/brown_leather |
| Poly Wool Herringbone | colormass, Rico Cilliers | https://polyhaven.com/a/poly_wool_herringbone |
| Rough Linen | colormass, Rico Cilliers | https://polyhaven.com/a/rough_linen |
| Floral Jacquard | colormass, Rico Cilliers | https://polyhaven.com/a/floral_jacquard |

1.8 to 4.4 MB each as downloaded; only repainted into the leads' own pictures, never shipped by themselves. Others in `assets_src/p5/fabric` were tried and not used.

## Recorded sound (Freesound, all CC0)
No longer in the game: 562181, 731234, 818471 and 818473. They had dogs, goats, cocks and a plane in them, heard from everywhere at once.

| Id | Author | Page | Preview used |
|---|---|---|---|
| 370731 | Jadester64 | https://freesound.org/s/370731/ | 0.54 MB |
| 466652 | ganiket | https://freesound.org/s/466652/ | 0.71 MB |
| 562181 | Anzbot | https://freesound.org/s/562181/ | 0.73 MB |
| 572463 | frnk_cnt | https://freesound.org/s/572463/ | 1.59 MB |
| 677069 | xkeril | https://freesound.org/s/677069/ | 0.41 MB |
| 682128 | HenKonen | https://freesound.org/s/682128/ | 0.12 MB |
| 690224 | Nox_Sound | https://freesound.org/s/690224/ | 0.57 MB |
| 698306 | Nox_Sound | https://freesound.org/s/698306/ | 1.04 MB |
| 731234 | soundandmelodies | https://freesound.org/s/731234/ | 3.54 MB |
| 750797 | simonjeffery13 | https://freesound.org/s/750797/ | 1.01 MB |
| 757206 | HenKonen | https://freesound.org/s/757206/ | 1.93 MB |
| 771981 | Sassaby | https://freesound.org/s/771981/ | 2.78 MB |
| 818471 | soundandmelodies | https://freesound.org/s/818471/ | 3.65 MB |
| 818473 | soundandmelodies | https://freesound.org/s/818473/ | 0.79 MB |
| 843928 | nicotep | https://freesound.org/s/843928/ | 3.22 MB |
| 850566 | Mariayolanda511 | https://freesound.org/s/850566/ | 0.12 MB |

Together 22 MB, cut and mixed by `scripts/sound/make.mjs` to twelve AAC files, **2.26 MB** (`public/assets/audio/rec`); 0.32 MB is fetched at the start,
the rest by place.

**For the developer:** these are Freesound's public high-quality previews (MP3). The original WAV or FLAC files need a free account: sign in, open the page
above, press Download, put the file in `assets_src/p5/sound/` with the id as its name, change the extension in `make.mjs` and run it. Nothing was bypassed.
The gain would be small after AAC compression.

## Guns and engine, recorded (all CC0)
- **Shots:** The Free Firearm Sound Library, by Ben Jaszczak, Brian Nelson, Kevin Heras and Matthew Nanney, https://opengameart.org/content/the-free-firearm-sound-library.
  Used: Smith & Wesson 642 (V_27P, V_22P), Model 12 and CD shotguns (K_22P, K_17P, H_21P), Springfield 1917 and Arisaka rifles (B_24P, B_16P, E_25P).
- **Handling and engine:** Freesound previews.

| Id | Author | Page | What |
|---|---|---|---|
| 263459 | rammbostein | https://freesound.org/s/263459/ | a rifle bolt |
| 508747 | AugustSandberg | https://freesound.org/s/508747/ | rounds going into a rifle |
| 881371 | serøutōnin--deprivəd | https://freesound.org/s/881371/ | a revolver loaded round by round |
| 693125 | serøutōnin--deprivəd | https://freesound.org/s/693125/ | cases thrown out |
| 722902 | tkane0512 | https://freesound.org/s/722902/ | a revolver opened |
| 240698 | ajoyce86 | https://freesound.org/s/240698/ | a hammer cocked |
| 52202 | sentryx86 | https://freesound.org/s/52202/ | a single-barrel shotgun loaded |
| 573177 | TRP | https://freesound.org/s/573177/ | an old car: its starter only |
| 234902 | deleted_user_1995570 (has left the site) | https://freesound.org/s/234902/ | a 1965 Jeep CJ5: ticking over, going along, pulling |
| 451044 | kyles | https://freesound.org/s/451044/ | a jeep on a rough track |

Cut by `scripts/sound/arms.mjs` (run after `make.mjs`) to `guns.m4a` 320 KB, `works.m4a` 124 KB and `engine.m4a` 320 KB, all fetched at the start. The sources stay in `assets_src/p5/sound`, outside git.

## Aeroplanes, tank and car, recorded (Freesound, all CC0)

| Id | Author | Page | What |
|---|---|---|---|
| 437835 | craigsmith | https://freesound.org/s/437835/ | two-engined transport: start and idle |
| 437748 | craigsmith | https://freesound.org/s/437748/ | a propeller aeroplane diving |
| 437863 | craigsmith | https://freesound.org/s/437863/ | four engines, steady |
| 437922 | craigsmith | https://freesound.org/s/437922/ | a jet from inside |
| 438120 | craigsmith | https://freesound.org/s/438120/ | an M-4 tank going by |
| 481726 | craigsmith | https://freesound.org/s/481726/ | a car engine, steady |
| 329615 | LOVEBURD | https://freesound.org/s/329615/ | a biplane taxiing |
| 104883 | StoneyJ | https://freesound.org/s/104883/ | an afterburner |
| 322178 | ikbenraar | https://freesound.org/s/322178/ | a jet starting up |
| 76804 | audible-edge | https://freesound.org/s/76804/ | tyres in a handbrake turn |

Cut by `scripts/sound/wings.mjs` to `wings.m4a`. The sources stay in `assets_src/p5/sound`, outside git.

## Steam trains, recorded (Freesound, all CC0)

| Id | Author | Page | What |
|---|---|---|---|
| 125211 | keithpeter | https://freesound.org/s/125211/ | an engine leaving Moor Street station: its beats, one by one |
| 675312 | craigsmith | https://freesound.org/s/675312/ | a steam train going fast |
| 558259 | SamsterBirdies | https://freesound.org/s/558259/ | a steam engine, steady |
| 71778 | Bidone | https://freesound.org/s/71778/ | a steam whistle |
| 407394 | mike_stranks | https://freesound.org/s/407394/ | two short whistles |
| 188240 | gadzooks | https://freesound.org/s/188240/ | a deep whistle |

Cut by `scripts/sound/train.mjs` to `train.m4a` (293 KB, fetched when a train is near).

## Bombs, recorded (Freesound, all CC0)

| Id | Author | Page | What |
|---|---|---|---|
| 737321 | modusmogulus | https://freesound.org/s/737321/ | a small bomb, near |
| 734094 | modusmogulus | https://freesound.org/s/734094/ | a blast 200 m off in a pine wood |
| 840508 | qubodup | https://freesound.org/s/840508/ | a big blast, near |
| 476225 | Fission9 | https://freesound.org/s/476225/ | a huge blast far away |
| 879283 | Qvantor | https://freesound.org/s/879283/ | a blast far away |
| 685417 | Logicogonist | https://freesound.org/s/685417/ | a long one, 21 s |
| 840628 | loganzsound | https://freesound.org/s/840628/ | lightning striking close by |
| 721072 | cognito perceptu | https://freesound.org/s/721072/ | a sharp dry crack of thunder |
| 574412 | TRP | https://freesound.org/s/574412/ | a big close crack of thunder |

Laid over one another by `scripts/sound/boom.mjs` to `boom.m4a` (799 KB, fetched when you sit in an aeroplane or a tank).

## Weapons
Revolver 57 KB, rifle 46 KB, shotgun 60 KB: own models, `scripts/weapons/make.mjs`. No maker's marks, no copied design.

## Downloaded and not used
MakeHuman `hair01_cc0` (228 MB) and `skirts01_cc0` (30 MB): hair and clothes were made here instead. Kenney sound packs: approved,
never downloaded, not needed.

## Older assets worth a decision before any commercial release
The Hindi voices, which could not be used commercially, are gone (below). Mixamo motions may be used in a game but not
passed on as files. The horse, dog and jeep are CC BY: their credit must stay.

## Voices (prototypes)
211 English lines (`public/assets/audio/voice`, `folk`, `chai`), made with Kokoro-82M (weights Apache-2.0) by `scripts/voice/bake.py`: blends of the model's
own voices, nobody imitated. They replace the Piper Hindi voices. To be replaced by the final voices: `team/CHARACTERS.md`.

**Acted lines** (2026-12-27, `scripts/voice/act.py`, listed in `scripts/voice/acted.json`): the shouts of the crowd with Qwen3-TTS VoiceDesign (Apache-2.0), voices described in words;
Lana and her husband with Chatterbox-Turbo (MIT, inaudible watermark), from clips that were themselves made by Qwen from a description. Nobody's recording, nobody imitated.

## Posters, logo and fonts (2026-12-27)
The name Lowkey '74 is set in Shrikhand and Righteous (both SIL Open Font Licence), as outlines.

Posters and logo: made here (`scripts/ui`), from pictures of the game. Fonts in `public/assets/ui`: Caprasimo, Barlow Condensed and Manrope, all under the SIL Open Font Licence, cut down to the letters used.

## Phase 6B
No new pictures, models or recordings: houses, cottage, clothes, bridges and barns are made in code from the pictures the game already had. Taken out: the avatar
`Construction_Male_02` (a hard hat scanned onto its head), an unused outfit picture, and the modern things of the tea stall (plastic, a gas bottle). They are in git's history.

### Voices compared (`team/voice-compare/`, not in the game)
Weights, what they need and what a voice is made from, looked at one by one:

| Model | Weights | The voice comes from | Note |
|---|---|---|---|
| Qwen3-TTS-12Hz-1.7B-VoiceDesign | Apache-2.0 | a description in words | nobody's recording |
| Chatterbox-Turbo | MIT | a reference clip; here a Qwen voice described in words | puts an inaudible watermark in every file |
| Kokoro-82M (in the game) | Apache-2.0 | blends of the model's own voices | |

Tools installed beside them, used only on this computer and never shipped, include `soxr` (LGPL) and `pykakasi` (GPL, Japanese text, comes with Chatterbox). Speech files made with them are not
bound by those licences. Left out for their terms: Fish S2 Pro, Higgs 3, XTTS-v2 (no commercial use), Orpheus (built on Llama, with its own terms).
What the models were trained on is not fully published by their makers: a risk that no licence text removes.
