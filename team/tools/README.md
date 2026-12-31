# Test tools

## Running the game

```
npm install        # once
npm run dev        # serves http://localhost:5173/
```

Open `http://localhost:5173/?test` to skip the intro and get the test hooks on `window.__wl`.

## `window.__wl` (test mode only)

| Call | What it does |
|---|---|
| `__wl.travel(i)` | go to travel place `i` (0..9, same as keys 1..0) |
| `__wl.places` | the travel places, with `name, x, z` |
| `__wl.teleport(x, z)` | go to world position `x, z` |
| `__wl.player.pos` | where you are (`x, y, z`) |
| `__wl.cam` | camera: `yaw`, `pitch`, `dist`, `fpv` (first person) |
| `__wl.setTime(h)` | time of day, 0..24 |
| `__wl.setWeather(kind)` | weather (see `__wl.weather`) |
| `__wl.input.keys.KeyW = true` | hold a key (set back to `false` to release) |
| `__wl.updatePlayer(1/60, t)` | step the player once (to simulate movement fast in headless runs) |
| `__wl.renderer.info.render` | `calls`, `triangles` of the last frame |
| `await __wl.budget()` | measures the cost of each system (returns a breakdown) |
| `__wl.gpu()` | GPU frame time, if the browser supports timer queries |
| `__wl.prof()` | CPU time per update section since the last call (avg, max ms) |
| `__wl.colliders(true)` | draws the collision shapes |
| `__wl.jeeps.list` | the jeeps; `__wl.jeepInteract(__wl.player)` gets in or out of the nearest |
| `__wl.openBigMap()` | opens the full map |

## `drive.mjs`

Drives Chrome from a small steps file. See the top of `drive.mjs` and `perf-example.mjs`.

- Without `--gpu`: headless, software rendering (about 2 fps). Good for screenshots and logic checks.
- With `--gpu`: a real Chrome window on the GPU. Use this for any FPS number.
- With `--gpu-hidden`: the GPU without a window (Vulkan). Several can run at once, for pictures and logic; one at a time for numbers.

Put your own steps files in this folder (for example `t2-roads.mjs`).

## Characters

`characters-record.mjs` makes the demonstration recordings, `characters-perf.mjs` measures the cost, `modes-check.mjs` checks that story and free roam stay apart, `story-play.mjs` plays the chapter to its end, `unit/characters.test.mjs` checks the data. Labs: `ROLE=husband node team/tools/contact-lab.mjs m` runs the movement tests with his manner laid over.

## The world and its sound

- `world-bench.mjs`: villages, woods, the cottage, a crowd and a storm on one preset, with the time spent on sound. Alone on the machine.
- `home-check.mjs`: every room and the garden of the cottage can be walked into with the doors open, none with them shut.
- `guns-check.mjs`: taken out, aimed, fired, loaded, and who runs. `guns-net.mjs`: the same seen by a friend in a room (two browsers at once).
- `houses-check.mjs`: the town's homes: kinds, neighbours, the way from the road to every door, in at the door, who is at home.
- `indoor-check.mjs`: from random spots of the rooms, is whoever is on the crosshair hit (`N0=0..4`).
- `ride-check.mjs`: the horse up ledges and over walls, getting off it, balls into the dead, rain and roofs, how many people.
- `people-check.mjs`: hands up, onlookers, shopkeepers, beasts (`PART=aim|crowd|others|beasts`). `shops-check.mjs`: the shutters at night. `jeep-check.mjs`: speed, pull, bounce and edges.
- `night-check.mjs`: `PART=night` (your sleep, Lana's own hours, her way to bed), `PART=up` (she gets up after you and walks down), `PART=moves` (crouch, cover), `PART=wheel` (the wheel on E); `PICS=1` takes pictures.
- `preview-check.mjs`: `PART=hud` (purse on the screen, bag, emote wheel), `PART=shops` (haircuts, clothes and goods seen before they are paid for; `PICS=1` takes pictures).
- `valley-check.mjs`: `PART=people` (toughness, limping, armed, revenge, the crowd), `PART=trade` (shops, work, hunt, bag, purse), `PART=lana` (along with you, hand in hand, jeep), `PART=seats` (Lana on the bench and the horse), `PART=smart` (over a wall, in at a door), `PART=revenge`, `PART=rob` (robbing, the gang, the red zone), `PART=scar` (whoever you hurt remembers), `PART=signs` (shops on the maps), `PART=map`.
- `front-check.mjs`: posters, advice, title, Esc and the settings page, nothing asked of other sites.
- `audio-check.mjs`: loudness by distance, direction, walls, thunder's delay, measured from what the game plays.
- `audio-demo.mjs`: records the demonstrations in `team/audio-demos/` (`ONLY=rain`, `DEMO=folder`).
- `../voice-compare/index.html`: the voices to choose from, side by side. Made by `scripts/voice/compare.py`.

## Roads, houses, towns

- `traffic-check.mjs`: the townspeople's jeeps and carts. `PART=roads`, `take`, `gang`, `cart` (`PICS=1`).
- `side-check.mjs`: `PART=wheels` (Tab, X and E only while held; a town's name once), `tease`, `people` (stepping out of your way), `give` (jeeps and carts drawing in), `crash` (over on their side, and up again). `PICS=1`.
- `floors-check.mjs`: the stairs and rooms upstairs (`PART=climb`, `KIND=villa,tower`), windows broken (`PART=glass`).
- `towns-check.mjs`: Wrenfield and Blackthorn. `TOWN=` for one of them, `PICS=1`.
- `gang-check.mjs`: the gangs, the jeep bridges and the vision. `PART=` one of look, bridge, blackout, vision, chase, escape, raid, kidnap, over, safe, hall, rooms; `PICS=1`.
- `plane-check.mjs`: the aeroplanes. `PART=` look, fly (`ONE=0..9`), bomb, ruin, great; `PICS=1`. (Two browsers at once at the most: three lose the graphics context.)
- `base-check.mjs`: Fort Ironmoor and the tanks. `PART=` wall, watch, tank, jet (`ONE="jet fighter"`, `bomber`, `black bomber`), flak (`RUNS=4`).
- `train-check.mjs`: the railway: boarding, the tunnel, getting out, the next train's time, run down on the line, a jeep on it, the gates of a crossing.
- `again-check.mjs`: starting from scratch in Settings; needs `&save` in the address.
- `life-net.mjs PART=4`: bombs, seen by a friend in the room.
- `errands-check.mjs`: customers, tea, work before the door, the keepers' way home. `PART=` shop, tea, keeper, dawn; `PICS=1`.
- `auto-check.mjs`: the submachine gun, the wheel of five, how much the wanderer stands. `PICS=1`.
- `climb-check.mjs`: a double Space at terraces before houses, at thin walls and at a ledge half a foot deep (`PART=terrace|thin|toe`, `N=` how many, `PICS=1`).
- `gunsmith-check.mjs`: what you start with, what is sold, the 120 bullets, an empty gun. `PICS=1`.
- `opening-check.mjs`: the first morning, the town names, the telescope. `PART=open`, `skip`, `town`, `scope`.

## Play together

- `rooms-check.mjs`: the rules of the rooms (codes, four players, cut off and back, floods). Starts its own room server.
- `rooms-net.mjs`: two real games in one room: seen, how late, a jeep, the server gone and back. `RELAY=1`: no straight link. Port 8787 must be free.
- `life-net.mjs`: One valley for two games in a room: people, animals, a fight, a death, a door, the chat. `PART=1`, `2`, or `3` (a third player); `RELAY=1`, `ONLINE=1`, `GAME=url`.
- `jeep-net.mjs`: A friend drives, another rides beside them: the jeep in one place for both, and nobody hurt. `PVP=1`, `RELAY=1`.
- `two.mjs`: Opens two games (or three) in one room, for the checks above.
- The older two-window checks (`t5`, `t6-net`, `guns-net`, `t16-net`) need `npm run rooms` running.
