# Art direction: a Himalayan valley about 1970

A made-up region that looks like Uttarakhand (Garhwal and Kumaon). Not a Western: no saloon, no plank high street, no cowboy hat. What the reference games teach
is restraint, wear and light, not their things. Rule of thumb: **if it was not carried up by mule, bus or an army lorry before 1970, it is not here.**

| | Yes | No |
|---|---|---|
| Building | dry stone with timber bands (koti banal), lime and mud plaster, slate on heavy rafters, carved door frames, balconies, stairs of slabs | bare concrete frames, coloured glass, railings of square pipe, corrugated plastic. Tin sheet: rarely, rusted |
| Street | earth, stone steps and gutters, few wooden poles, one bulb or a lantern | asphalt with paint, crash barriers, reflectors, steel lamp posts |
| Shop | open front with wooden shutters, brass, tins, sacks, scales, jars, clay stove | roller shutters, printed vinyl, plastic crates and chairs, gas bottle, tube light, packet curtains |
| Signs | hand-painted on board, Devanagari first, English second, faded, two or three colours | computer lettering, phone numbers, web addresses |
| Clothing, men | wool coat (local tweed), waistcoat, collarless or striped shirt, pahari cap, dark trousers or churidar, shawl, leather boots or canvas shoes | T-shirt, jeans with fades, fleece, trainers, nylon rucksack |
| Clothing, women | long dress or ghagra with angra, wool shawl, headscarf, silver and brass, nose ring | tight modern cuts, bare fantasy dress |
| Faces | weathered, ordinary, all ages; skin tones of the hills | salon hair, make-up that shows |
| Furniture | charpai, low stool (pidha), chest, shelf in the wall, brass pots, kerosene stove, radio in a wooden case | plastic, chrome, flat-pack |
| Transport | on foot, mule and horse, old jeep, a bus or lorry of the 1960s | anything with plastic bumpers; many cars |
| Weapons | service revolver, bolt-action hunting rifle with a short telescope, side-by-side hammer gun; carried rarely and worn | anything tactical |
| Light | low warm sun, wood smoke, kerosene and small bulbs (about 2000 to 2700 K), dark nights | white LED, neon, blue-orange film look |
| Colour | stone grey, slate, soot, madder red, indigo, mustard, undyed wool; one strong colour at a time | clean primaries, pure white |
| Wear | edges first, then where hands and feet go; soot over stoves, moss on the north side | even dirt over everything |

## What still breaks the period (outside the corner at Sankri)
Seen in the game now: painted asphalt roads and black-and-white kerbs; concrete houses with flat roofs in Nainital; AC boxes, geysers, water tanks and dishes; roller
shutters, vinyl signs, tube lights; plastic chairs, crates and the gas bottle at tea stalls; the green tube railing and lamp posts at the viewpoint; hikers and townspeople
in T-shirts, jeans, trainers and jackets, **including the shopkeeper inside the new corner**; the first wanderer's jacket and rucksack; sailing boats and pedalo colours on the
lake; prices in today's rupees (tea at 1970 cost a fraction of one); the photo mode. The jeep's body (1940s) fits.

## The building set (`src/world/heritage.js`)
`roof, slates, laces` (timber bands)`, win, door, arch, balcony, props, shopFront, oldHouse, oldTapri, trekBoard, painted, timber`. All go into the town's one merged
material, so more houses add triangles but hardly any draws. To move the old corner or make it larger: `OLD = { x, z, r }`.

## Guns: the foundation (`src/player/weapons.js`)
`carry(root, 'revolver' | 'rifle' | 'shotgun', 'holster' | 'back' | 'hand')` hangs a gun on any body with the Bip01 skeleton, in its rest pose. Each file has the points `grip,
support, muzzle, sight, stow`. Only the studio uses it: nothing aims or fires. Animations a later phase needs: draw and holster (one hand), unsling and sling, ready and aim
(upper body over the walk, both hands by IK to grip and support), aim up and down 60 degrees, fire with recoil, reload (break-top; bolt; break-barrel), the same on a horse for the
revolver. While climbing, swimming and riding a long gun stays on the back.
