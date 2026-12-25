# Proposal: recorded sound and local people

Nothing here has been downloaded. Licences, lengths and file sizes were read from the source pages on 26 December 2026; anything
not seen there is marked "not checked". "Shipped" sizes are estimates: Opus at 64 kb/s stereo (48 mono), cut to a loop.

CC0 = public domain: use, change and redistribute, no credit needed (we would credit anyway).
CC BY = the same, with credit. MIT = the same, keeping the licence text.

## 1. Sound

All from Freesound unless said. The original WAV/FLAC needs a free Freesound account, which you would have to log in to.

| For | Source | Licence | Length | Original | Shipped | Why it is better |
|---|---|---|---|---|---|---|
| Village, day | [731234](https://freesound.org/s/731234/) rooster, distant people, insects, birds, wind (Kaski, Nepal) | CC0 | 2:41 | 44.5 MB | 0.6 MB | A real hill village; now all made from noise and tones |
| Village, dawn | [818471](https://freesound.org/s/818471/) rooster, crickets, distant dogs (Satungal, Nepal) | CC0 | 2:45 | 22.8 MB | 0.6 MB | Mornings sound like mornings |
| Meadow, forest edge | [818473](https://freesound.org/s/818473/) birds, insects, gentle wind (Sailung, Nepal) | CC0 | 0:34 | 4.8 MB | 0.3 MB | Himalayan birds. A plane passes: that part is cut |
| Herders | [562181](https://freesound.org/s/562181/) whistling, dogs barking | CC0 | 0:31 | 0.8 MB | 0.15 MB | For the shepherds |
| Temple bell | [466652](https://freesound.org/s/466652/) Indian temple bell | CC0 | 0:30 | 8.4 MB | 0.1 MB | The real ring and its tail |
| Wind in pines | [843928](https://freesound.org/s/843928/) dry wind, pine trees | CC0 | 2:20 | 25.7 MB | 0.6 MB | The sound a deodar or chir forest makes |
| Forest with birds | [655501](https://freesound.org/s/655501/) wind in a pine, some birds, slight gusts | CC0 | 4:22 | 144.1 MB | 0.6 MB | Second layer, so the loop is not noticed |
| Rain in forest | [536843](https://freesound.org/s/536843/) | CC0 | 10:03 | 101.4 MB | 0.6 MB | Drops on leaves, not hiss |
| Rain on a tin roof | [771981](https://freesound.org/s/771981/) | CC0 | 2:02 | 22.5 MB | 0.5 MB | Indoors in the rain, the most local sound here |
| Mountain stream | [572463](https://freesound.org/s/572463/) strong mountain stream | CC0 | 1:10 | 19.4 MB | 0.4 MB | Kosi river |
| Waterfall, big / close | [690224](https://freesound.org/s/690224/), [698306](https://freesound.org/s/698306/) (both already loops) | CC0 | 0:25, 0:45 | 13.7 + 24.7 MB | 0.4 MB | Depth, and near and far layers |
| Steps: gravel, earth path | [750797](https://freesound.org/s/750797/), [705516](https://freesound.org/s/705516/) | CC0 | 0:37, 2:24 | 6.8 + 79.6 MB | 0.1 MB | 6–8 single steps cut from each, never the same twice running |
| Steps: grass, snow, stone | [682128](https://freesound.org/s/682128/), [757206](https://freesound.org/s/757206/), [677069](https://freesound.org/s/677069/) | CC0 | 0:05, 1:15, 0:17 | 1.2 + 13.9 + 1.6 MB | 0.15 MB | As above |
| Steps: wood; knocks, cloth | [Kenney Impact Sounds](https://kenney.nl/assets/impact-sounds) (130), [RPG Audio](https://kenney.nl/assets/rpg-audio) (50) | CC0 | short | not checked | 0.1 MB | Wood floors, handling things |
| Doors and latches | [370731](https://freesound.org/s/370731/) shed latch, [850566](https://freesound.org/s/850566/) wooden door | CC0 | 0:39, 0:05 | 0.4 + 0.7 MB | 0.1 MB | Old wood and iron, as in the hill houses |

**Total: about 540 MB to download, about 5 MB shipped** (now 1.2 MB), loaded by place, not at the start.
Without 655501, 536843 and 705516 (325 MB between them) the download is about 215 MB; shorter CC0 recordings exist for each.

**Fits the game:** the audio code already plays samples through the same graph as the made sounds and places them in 3D. New work:
loops with crossfades, streaming by place, occlusion on them. Memory: decoded sound is 23 MB a minute in stereo, so loops are cut to
30–45 s and at most four are held at once (about 60 MB). The made sounds stay as the fallback and for Lowest.

**Looked at and left out:** [Sonniss GDC bundles](https://gdc.sonniss.com/) (7.5 GB for 2026; free in games, but not to be passed on as
files, and a web game serves its files openly); Freesound 540649 (CC BY, 20 min stream: CC0 ones do as well); anything NonCommercial.
I found nothing recorded in Uttarakhand itself under a free licence. The Nepal ones are the nearest: middle hills, same kind of village.
**A phone recording made by you in a Kumaoni or Garhwali village would beat all of these**, with no licence question at all.

## 2. People

What the game has: Microsoft Rocketbox bodies (MIT), with our own colours, hats and faces. The trouble is not quality, it is the wardrobe:
jeans, suits and T-shirts. Everyday wear in the hills is kurta-pyjama, waistcoat, shawl and topi for men; for women sari, salwar-kameez, or
a long skirt with blouse and headscarf, a shawl or cardigan over it (the pichora is for weddings and ceremonies).

**I found no free, redistributable, rigged Himalayan or Indian villager.** What there is:

| Option | Source | Licence / passing on | Original | Shipped | Fits? | Gain |
|---|---|---|---|---|---|---|
| **A. Our own clothes on the bodies we have** (recommended) | Made here in Blender; cloth from [Poly Haven](https://polyhaven.com/textures/fabric) (43 fabrics) | Ours; Poly Haven CC0 | about 100–200 MB at 1–2K | 3–6 MB | **Yes**: same skeleton, every animation, hand and foot contact carries over | High: the right clothes on everyone |
| B. Hair and head cloths | [MakeHuman hair01](https://static.makehumancommunity.org/assets/assetpacks/hair01.html) (has braids) | CC0 | 228 MB | 1–2 MB | Mesh only: fitted to our heads by hand | Medium: plaits and buns are missing now |
| C. Skirts to start from | [MakeHuman skirts01](https://static.makehumancommunity.org/assets/assetpacks/skirts01.html) | CC0 | 30 MB | in A | Mesh only, re-rigged | Saves some work in A |
| D. More faces | [VALID](https://github.com/xrtlab/Validated-Avatar-Library-for-Inclusion-and-Diversity---VALID), 210 rigged people | MIT | 1.56 GB in all; 6–11 MB each | 1–2 MB each | **Partly**: another skeleton, so our animations need refitting. "Asian" is one group; whether any look South Asian I have not seen | Medium |
| E. Bought models | [Fab "Indian Girl" (sari)](https://www.fab.com/listings/5174a337-fc27-42dd-9d2f-84c926820998), CGTrader sets | Paid. In a game yes; as open files on a website **must be asked first** | not checked | — | Another skeleton; FBX/GLB | High but uneven, and the licence risk is real |

The full [Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) set (MIT, 4 GB, 40 adults) is where ours came from; nothing more is needed from it for A.

**Movement.** Mixamo clips are free inside a game; the raw files may not be passed on, which is how they are used now. What long clothes need is not
more clips but cloth that follows: three or four extra bones in the skirt and the sari's end, swung by the spring code already in the game.
Cost: roughly 0.02 ms of processor time per near person (estimate), nothing for the far ones.

**Suggested first set (A + B):** 3 women's outfits (sari, salwar-kameez, skirt with headscarf and shawl), 3 men's (kurta-pyjama, kurta with waistcoat, sweater and
shawl), topi, plait and bun, in 6–8 colourings each. One outfit first, shown in the game, before the rest.

## 3. What I need from you

1. **Sound:** yes or no to the CC0 list (215 MB or 540 MB), and a Freesound login done by you, or the files placed in a folder.
2. **People:** go for A + B (260 MB hair and skirts, 100–200 MB fabrics)? D and E only if you want them.
3. If you or anyone you know can record village sound or photograph everyday clothes there, say so: it changes the plan for the better.
