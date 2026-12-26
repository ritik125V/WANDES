# Art direction: a mountain country about 1970

A made-up country with its own towns, money and people (`src/world/names.js`). It is no real region: no real place names, no religion's buildings or signs. Not a Western
either: no saloon, no plank high street, no cowboy hat. What the reference games teach is restraint, wear and light, not their things.
About 1970 is the feeling, not a reconstruction. Rule of thumb: **if it was not carried up by mule, bus or an army lorry before 1970, it is not here.**
Story and free roam stand in the same world: the same land, houses, people and weather. A chapter adds words and things to do, never another version of a place.

| | Yes | No |
|---|---|---|
| Building | stone, lime over stone, timber frame, squared logs; slate or shingles; chimneys, balconies, shutters, slab steps | bare concrete, coloured glass, square-pipe railings, plastic. Tin: rarely, rusted |
| Street | earth, gravel, worn stone, wooden fences, tarred poles with one wire, a lantern | asphalt with paint, crash barriers, reflectors, steel lamp posts |
| Shop | open front with wooden shutters, brass, tins, sacks, scales, jars, a stove | roller shutters, printed vinyl, plastic crates and chairs, gas bottles, tube light |
| Signs | painted by hand on board, in English, faded, two or three colours | computer lettering, phone numbers, web addresses |
| Clothing, men | wool coat, waistcoat, collarless or striped shirt, braces, wool trousers or breeches, flat cap or felt hat, leather boots | T-shirt, jeans, fleece, trainers, nylon |
| Clothing, women | long skirt or country dress, blouse, shawl, apron, headscarf or straw hat, boots | tight modern cuts, fantasy dress |
| Habits | talking, leaning, looking out, carrying | a telephone at the ear, taking pictures of oneself |
| Faces | weathered, ordinary, all ages and complexions | salon hair, make-up that shows |
| Furniture | bench, stool, chest, dresser, iron stove, brass and enamel pots, a radio in a wooden case | plastic, chrome, flat-pack |
| Transport | on foot, horse, an old jeep, rowing boats | anything with plastic bumpers; many cars |
| Light | low warm sun, wood smoke, lamps and small bulbs (2000 to 2700 K), dark nights | white LED, neon, blue-orange film look |
| Colour | stone grey, slate, soot, madder red, indigo, mustard, undyed wool; one strong colour at a time | clean primaries, pure white |
| Wear | edges first, then where hands and feet go; soot over stoves, moss on the shaded side | even dirt over everything |

## The parts
- **Houses, shops, barns, huts, bridges:** `src/world/frontier.js`. A house rolls its own dice from where it stands: walls, roof, storeys, front, colours, age. `TOWNS` says what each town leans to:
  Alderwick tall, limed and timber-framed; Hollowford stone and slate; Highmere logs and shingles. Everything goes into the town's one merged material: parts cost triangles, hardly any draws.
- **The oldest houses** at Hollowford, with slates laid one by one and carved doors: `src/world/heritage.js`.
- **The family's cottage:** `src/world/home.js`, two floors, with the horse's shed beside it (`src/world/stable.js`). In free roam a prototype wife is always at home (`src/world/wife.js`); the story leaves her out. A chapter asks for one of `houses.home.spots` by name.
- **Clothes:** `src/world/clothes.js`. A person's clothes are a plain record made by `outfitFor` (trade, age, sex, weather, place) and put on any body with `wear`. The three leads are left alone.
- **Names:** `src/world/names.js`, ids on the left (never change them: they are in saves), what is shown on the right. A spoken line that changes must be recorded again; `npm test` says which.

## What still breaks the period
See "What is still wrong" in `team/reports/PHASE-6B.md`.

## Guns
- **Models:** `scripts/weapons/make.mjs`. What moves is a node at its own hinge (`<id>_part_barrel`...). Metal, rubbing and grain are drawn by `src/player/weapons.js`: no pictures.
- **Held:** `src/player/armed.js` places the gun, then brings the hands to it; the same for you and for friends. **Used:** `src/player/guns.js`. **What a bullet meets:** `src/world/ballistics.js`.
- Old working guns, few of them, never new ones. Not in the hands while climbing, swimming, riding or talking. Whoever is killed stays dead until the next morning (`die` in `world/people.js`), with the blood of it (`world/blood.js`). Children and the story's people are never aimed at (`barred`).
