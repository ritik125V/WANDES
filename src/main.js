import { bailout, thrownKey, thrownPrompt, updateCanopies } from './player/bailout.js';
import { barred, guns, buildGuns, gunsBefore, gunsAfter, gunSlow, toggleGun, nextGun, fireGun, reloadGun, setAim, putAway, armsNow, turnGun, chooseGun, ringTurned, lensNow } from './player/guns.js';
import { shelter, guarded, toggleCover, toggleCrouch } from './player/shelter.js';
import { openEmoteWheel, pickEmote, emoteWheel, leanEmotes, stepEmotes, letGoEmotes, closeEmoteWheel } from './ui/emoteWheel.js';
import { updateCash } from './ui/cash.js';
import { buildWares, picture } from './world/wares.js';
import { wheel, openWheel, closeWheel, leanWheel, stepWheel } from './ui/wheel.js';
import { buildShutters, updateShutters, hoursOf, shutNow } from './world/shutters.js';
import { buildBlood, bloodSeen, bloodStep } from './world/blood.js';
import { scarePeople } from './world/people.js';
import { bag, hunt, bagInteract, toggleBag } from './player/bag.js';
import { jobsTick } from './world/jobs.js';
import { keepersTick } from './world/keepers.js';
import { errandsTick } from './world/errands.js';
import * as tg from './world/together.js';
import { feuds, updateFeuds, hunters, peace } from './world/revenge.js';
import { CHASE, keepOf, gangs, buildGangs, updateGangs, takeLana, startRaid, freeHer, foesNear } from './world/gangs.js';
import { vision, useVision, visionTick, visionLeft } from './ui/vision.js';
import { carBridges, gAt } from './world/bridges.js';
import { trace } from './world/ballistics.js';
import { capTextures, texLimit } from './core/texcap.js';
import * as THREE from 'three';
import './core/lights.js';   // (before CSM is made)
import { depthOnly, byShader } from './core/shadowGate.js';
import { CSM } from 'three/addons/csm/CSM.js';
import { sm } from './core/math.js';
import { loadWorld, world, hAt, waterAt, fetchWithProgress } from './world/data.js';
import { loadStrip, loadKtx2Array, doneKtx2 } from './world/textures.js';
import { buildGardens, buildTrails, land, loadHills, HOUSE_SIZE } from './world/landscape.js';
import { buildFarRanges, updateFarRanges, far } from './world/farRanges.js';
import { buildTown, updateTown, town, townInteract, trekInfo, colliderDebug, townInside, townSolid, townNear, solidsAll, solidFor } from './world/town.js';
import { loadChai, buildChai, updateChai, chaiInteract, chai } from './world/chaiwala.js';
import { arms, newArms, allArms } from './player/arsenal.js';
import { dish, buildShops, updateShops, shopInteract, shops, newPurse, getPurse } from './world/shops.js';
import { buildPeople, loadPeople, updatePeople, peopleInteract, people, setPlayerBody, setPlayerGender, simPeople } from './world/people.js';
import { buildTerrain, updateTerrain, terrain } from './world/terrain.js';
import { buildSky, setTime, updateSky, setStarsClear, sky } from './world/sky.js';
import { buildFlora, updateFlora, windU, treeBoost, floraInfo, perch } from './world/flora.js';
import { plantBeds } from './world/beds.js';
import { mirror, buildWater, updateWater, setReflMul } from './world/water.js';
import { buildVegetation, updateVegetation, vegSpans } from './world/vegetation.js';
import { buildFauna, updateFauna } from './world/fauna.js';
import { shareOut } from './world/routine.js';
import { buildGround, updateGround, puff as groundPuff } from './world/ground.js';
import { buildBirds, updateBirds, birds } from './world/birds.js';
import { buildPlants3D, updatePlants3D } from './world/plants3d.js';
import { updateCas, buildPost, buildViewPost, updatePost, post, grade } from './post.js';
import { FOLK } from './world/folk.js';
import { HERO } from './player/look.js';
import { LEAD } from './player/leads.js';
import { SWAY } from './player/sway.js';
import * as ambience from './audio/ambience.js';
import { rec } from './audio/recorded.js';
import { space, spaceStats, hold } from './audio/space.js';
import { hillBetween } from './audio/acoustics.js';
import { fireAt, eavesAt, motorAt } from './audio/nature.js';
import { storyLook } from './characters/cast.js';
import { STATS as BESTATS } from './characters/behaviour.js';
import { player, behaviour, playerContext, bodyLayer, cam, loadCharacter, setCharacter, setLook, dressVest, character, playerBodies, updatePlayer, updateCamera, motionDebug, ik, hooks, ARMS, teleport, look, sitDown, sitView, standUp, touch, toggleView } from './player/player.js';
import { bindInput, input } from './ui/input.js';
import { pad, buildPad, padTick } from './ui/pad.js';
import { feel } from './pad/feel.js';
import { quickWalk, flatRender } from './core/walk.js';
import { cover, roofed } from './world/cover.js';
import { buildHomes, updateHomes } from './world/homesIn.js';
import { buildShopRooms, updateShopRooms } from './world/shopsIn.js';
import { buildWeather, updateWeather, localWeather, weather, setWeather, setWeatherMode, setWeatherFreq, setRainDetail, KINDS, showers, spawnShower } from './world/weather.js';
import { buildHouses, loadHousePics, updateHouses, houseCamera, houses, interact, shellBetween, toWorld, indoors } from './world/houses.js';
import { buildJeeps, updateJeeps, jeeps, jeepInteract, jeepBy, markMine, driveStep, placeJeep } from './world/jeeps.js';
import { initTitles } from './ui/titles.js';
import { playOpening, opening } from './player/opening.js';
import { buildGlass, updateGlass, breakPane, panes, glassStats } from './world/glass.js';
import { buildTraffic, updateTraffic, traffic } from './world/traffic.js';
import { openStable, updateStable, stable, stableInteract } from './world/stable.js';
import { blink, rest, restPrompt, sleep, wakeUp, restTick, restView, daysTick, days } from './player/rest.js';
import { wife, updateWife, wifeSlept } from './world/wife.js';
import { buildAnimals, updateAnimals, animals, animalInteract, callHorses, bringHorses, sendHorseAway, hurtAnimal } from './world/animals.js';
import { bindMenu, hideTabs, buildRows, openMenu, closeMenu, toggleMenu, isMenuOpen } from './ui/menu.js';
import { A, initAudio, audioTick, saveAudio, applyAudio, getGust, thunder, templeBell } from './audio/ambience.js';
import { loadSettings, toQuality, buildSettingsPanel, gpuName, gpuRaw, saveSettings, PRESETS, SOFTWARE_START } from './ui/settings.js';
import { startLoading, showTitle, hideTitle } from './ui/title.js';
import { buildAdvisor, kindOf } from './ui/advisor.js';
import { wantPostcard, catchPostcard } from './ui/postcards.js';
import { gpuTier } from './core/gpuTier.js';
import { gpuTimer, measureBudget, formatBudget } from './core/budget.js';
import { FAST } from './core/testSite.js';
import { openBigMap, closeBigMap, isBigMapOpen, travelToMarker, fmtDist } from './ui/hud.js';
import { nav, updateNav, routeLength, setTarget } from './ui/nav.js';
import { bindWardrobe } from './ui/wardrobe.js';
import { bindChat, openChat, chat } from './ui/chat.js';
import { lifeSeen } from './net/life.js';
import { net, initNet, netTick, shareLook, createRoom, joinRoom, leaveRoom } from './net/multiplayer.js';
import { bindPlayTogether, invited } from './ui/playTogether.js';
import { seats, seatsTick, seatsInteract, leaveCarry, carryPrompt, benchSeat } from './net/seats.js';
import { combatTick, tryPunch, vitals, hurtPlayer } from './player/combat.js';
import { openEmotes, takeHand, emotesTick, emoteUi, playEmote, emotesOpen } from './player/emotes.js';
import { hitPerson, summon, setOn, heedHorn } from './world/people.js';
import { happened } from './world/words.js';
import { buildShore, updateShore } from './world/shore.js';
import { villageUse } from './player/villageUse.js';
import { crashes, planeCrash, updateCrashes } from './world/crash.js';
import { buildRailway, updateRailway, railway, railInteract, atTrain, railView, trainMarks } from './world/railway.js';
import { FIGHT } from './world/fight.js';
import { loadLog, $, toast, status, buildPlaces, bindTravel, zoneInfo, showZone, resetZone, hudTick, buildMap, drawMap, marks, CREDITS, rename } from './ui/hud.js';
import { setView as setFacing } from './core/facing.js';
import { updateSpeedo } from './ui/speedo.js';
import { GEARS } from './world/jeeps.js';
import { planes, buildPlanes, updatePlanes, planeInteract } from './world/planes.js';
import { bombs, buildBombs, updateBombs, dropBomb, steam } from './world/bombs.js';
import { markBurning } from './world/ruins.js';
import { splash } from './world/bombs.js';
import { sight, toggleSight, closeSight, sightClick, sightClear, sightLook, sightZoom, sightTick } from './ui/bombsight.js';
import { buildFort, updateFort, fort } from './world/fort.js';
import { dogfight, buildDogfight, updateDogfight } from './world/dogfight.js';
import { banks, buildBanks, updateBanks, bankInteract } from './world/banks.js';
import { buildTanks, updateTanks, tanks, fireShell } from './world/tank.js';
import { tease, TEMPER } from './world/tease.js';
import { buildNightLights, updateNightLights, toggleHeadlights, volLamps, headBeam } from './world/nightlights.js';
import { updateVolumetric, vol } from './world/volumetric.js';
import { VIEW, VIEW_STEPS, LOAD } from './core/viewdist.js';
import { letGoOnLeave, gone, sweep } from './core/letgo.js';
import { makeGovernor, makeTarget, even } from './core/governor.js';
import { part, save, saveNow, load, apply, autosave, forget, slot, startAgain, isOver } from './core/save.js';
import { emit, on } from './core/events.js';
import { can } from './player/modes.js';
import { story, startStory, storyTick, storyCamera, storyPrompt, storyInteract } from './story/index.js';
import { perf, drawPerf, frameStats, resourceMemory } from './ui/perf.js';
import { updateWind } from './world/wind.js';
import { blur, setBlur } from './motionBlur.js';
import { taa, taaMover, taaJitter, taaUnjitter, taaReset } from './taa.js';
const taaLast = new THREE.Vector3();   // (a jump of the camera, a teleport: the TAA history is dropped)
const _look = new THREE.Vector3();

const params = new URLSearchParams(location.search);
const TEST = params.has('test');
// Part C switches, to find which suspect makes a flicker: ?nolampfade (lamps switch hard, as before), ?shadowsall
// (every shadow cascade every frame), ?norung (no quality steps at all, like ?fixedres), ?norungdefer (sharpness
// changes at once, not waiting for the camera to move)
if (params.has('nolampfade')) window.__wlNoLampFade = true;
if (params.has('norungdefer')) window.__wlNoRungDefer = true;
const IS_TOUCH = matchMedia('(pointer: coarse)').matches;
if (IS_TOUCH) document.body.classList.add('touch');

/* graphics settings (see ui/settings.js) */
// the starting preset comes from a short GPU timing test (core/gpuTier.js), cached per GPU;
// phones and tablets start on Low; if the test cannot run, fall back to guessing from the GPU name
const TIER = IS_TOUCH ? null : gpuTier(gpuName(), params.has('retier'));
const RECOMMENDED = IS_TOUCH ? 'low' : TIER.tier || (/nvidia|geforce|rtx|radeon rx|radeon pro|arc a\d/i.test(gpuName()) ? 'high' : 'medium');
// drawn in software (no graphics chip: acceleration off, or the driver failed): start from the least, unless the
// player has chosen their own settings
const SOFTWARE = kindOf(gpuName()) === 'software';
let hadSaved = false; try { hadSaved = !!localStorage.getItem('wl-gfx'); } catch (e) { }
const GFX = SOFTWARE && !hadSaved && !params.get('q') ? { ...SOFTWARE_START } : loadSettings(params, RECOMMENDED);
GFX.recommended = RECOMMENDED; GFX.tierMs = TIER?.ms;
const Q = toQuality(GFX);
Object.assign(VIEW, VIEW_STEPS[Q.view ?? 1]);   // (view distance: read where things are built and culled)

/* renderer, scene, camera */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: true });
renderer.setPixelRatio(Q.pr); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
const gpuT = gpuTimer(renderer);   // GPU time per frame, for the stats readout and the budget check
renderer.shadowMap.enabled = Q.shadowsOn; renderer.shadowMap.type = THREE.PCFShadowMap;   // (not PCFSoft: three swaps that for this at the first frame, and every shader made while loading is made again)
depthOnly(renderer); byShader(renderer);
// (asking the driver for each shader's report makes the page wait for it, two hundred times: only while testing, or with ?glcheck)
renderer.debug.checkShaderErrors = (TEST && !params.has('noglcheck')) || params.has('glcheck');
const scene = new THREE.Scene(); quickWalk(scene); flatRender(renderer, scene);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.3, 16000);
const clock = new THREE.Clock();
const csm = new CSM({ maxFar: Q.shadowFar * Math.min(VIEW.k, 1.5), cascades: Q.cascades, mode: 'custom', customSplitsCallback: (n, near, far, out) => { for (const m of n > 3 ? [45, 160, 520] : n > 2 ? [Math.min(48, far * 0.1), far * 0.3] : n > 1 ? [32] : []) out.push(m / far); out.push(1); }, parent: scene, shadowMapSize: Q.shadow, lightDirection: new THREE.Vector3(-1, -1, -1).normalize(), camera, lightIntensity: 3, lightMargin: 400 });
csm.fade = !!Q.fade; if (Q.cascades > 3) { csm.lights.forEach((l, i) => l.shadow.mapSize.setScalar([2048, 3072, 4096, 4096][i])); csm.shadowMapSize = 1024; }   // (each as sharp as its stretch asks; 1024: the step they all move by, whole dots in every one)
for (const l of csm.lights) { l.shadow.bias = -0.0002; l.shadow.normalBias = 0.25; l.shadow.autoUpdate = false; }
// near cascade every frame plus exactly one far cascade in rotation: the same cost every frame, so pacing stays even.
// (The near one ends at 45 m. three.js's own division took it to 208 on Cinematic: every tree within 200 m drawn again each frame, for blurrier shadows.
// With four, the second takes every other turn: 1 2 1 3)
let shadowFrame = 0, shadowsAll = 2;
let shadowSlow = 1;   // (the governor: far cascades only every n-th frame)
function scheduleShadows() {
  shadowFrame++;
  const n = csm.lights.length;
  // (Part C, F2: at the wheel the ground ahead moves fast, so the second cascade is drawn every frame too: a jeep's
  // and a person's shadow there no longer lag and jump)
  const fast = !!player.drive && Math.abs(player.drive.speed || 0) > 6 && n > 2;
  // (four maps, on foot: a wide one every other frame, the nearest of them twice as often as the rest)
  const calm = n > 3 && !fast, every = shadowSlow * (calm ? 2 : 1), far = shadowFrame % every === 0, turn = shadowFrame / every | 0;
  const next = calm ? [1, 2, 1, 3][turn % 4] : fast ? 2 + turn % Math.max(1, n - 2) : 1 + turn % Math.max(1, n - 1);
  csm.lights.forEach((l, i) => { l.shadow.needsUpdate = shadowsAll > 0 || i === 0 || (fast && i === 1) || (far && i === next); });
  if (shadowsAll > 0 && !SHADOWS_ALL) shadowsAll--;
}
const SHADOWS_ALL = params.has('shadowsall'); if (SHADOWS_ALL) shadowsAll = 1;

let resumed = false, backTo = null, started = false, composer, introAng = 0, loadMs = 0;

startLoading();
async function boot() {
  try {
    await sweep();   // (the page before this one, if it is still in memory)
    status('Loading the world', 0.02);
    await loadWorld(p => status('Loading the world', 0.02 + p * 0.25));
    status('Laying out gardens and trails', 0.27);
    loadHills(); buildGardens(); buildTrails(buildPlaces());
    status('Loading ground textures', 0.28);
    const tb = import.meta.env.BASE_URL + 'assets/';
    // Medium and up have the full 2048 px colour, Low half, Lowest a quarter (compressed: Medium's full size takes less
    // memory than its half size did unpacked)
    const tsz = Q.ground >= 1 ? 0 : Q.lowest ? 512 : 1024, an = renderer.capabilities.getMaxAnisotropy(), bar = p => status('Loading ground textures', 0.28 + p * 0.2);
    let tex;
    try {
      const [a, n] = await fetchWithProgress([tb + 'terrain_albedo.ktx2', tb + 'terrain_nrh.ktx2'], bar);
      const [alb, nrh] = await Promise.all([loadKtx2Array(a, renderer, an, tsz), loadKtx2Array(n, renderer, 8, tsz)]); tex = { alb, nrh };
    } catch (e) {   // (a browser that cannot unpack them: the plain pictures)
      console.warn('no compressed ground textures', e); const z = Q.ground >= 2 ? 0 : tsz || 1024;
      const [alb, nrh] = await fetchWithProgress([tb + 'terrain_albedo.jpg', tb + 'terrain_nrh.jpg'], bar);
      tex = { alb: await loadStrip(alb, 6, true, an, z), nrh: await loadStrip(nrh, 6, false, 8, z) };
    }
    doneKtx2();
    // High and Ultra: the height of each ground texture too, for parallax up close (realism step 3; 512 px tiles)
    if (Q.ground >= 2) { try { const [hg] = await fetchWithProgress([tb + 'terrain_height.jpg'], () => { }); tex.hgt = await loadStrip(hg, 6, false, 4); } catch (e) { console.warn('no ground height', e); } }
    status('Building the sky', 0.5);
    buildSky(scene, renderer, csm); scene.fog.density *= VIEW.fog;   // (before the weather reads it as its clear-air base)
    buildFarRanges(scene, Q.trees === 0); const fogBase0 = scene.fog.density; far.fogBase = fogBase0;
    await buildTerrain(scene, csm, tex, renderer, Q.ground);
    status('Growing the forest', 0.55);
    await buildFlora(scene, renderer, csm, p => status('Growing the forest', 0.55 + p * 0.2), Q.trees);
    status('Filling the river', 0.76);
    await buildWater(scene, renderer, camera, Q);
    status('Planting grass and wildflowers', 0.8);
    await buildVegetation(scene, renderer, csm, Q, p => status('Planting grass and wildflowers', 0.8 + p * 0.08));
    await buildPlants3D(scene, csm, Q.plants3d, vegSpans);
    buildFauna(scene); buildGround(scene); buildBirds(scene);
    space.wall = soundWall; A.low = Q.trees === 0; space.heads = [4, 8, 14, 20][Q.trees] ?? 20; space.max = Q.trees === 0 ? 24 : 36;
    // (the bells, morning and evening: over the whole valley, late by how far off you are)
    on('hour', ({ h }) => { if (h === 7 || h === 12 || h === 19) for (const b of town.bells) { const d = Math.hypot(b.x - player.pos.x, b.z - player.pos.z); if (d < 850) for (let i = 0; i < 5; i++) setTimeout(() => templeBell(0.5, { x: b.x, y: b.y, z: b.z }), i * 1900 + d / 0.343); } });
    buildWeather(scene, Q); weather.onThunder = (at, k) => { if (A.ctx) thunder(at, k); };
    await loadHousePics(); buildHouses(scene);
    status('Building the hill town', 0.89);
    buildTown(scene, Q.trees === 0, renderer); await town.ready; await plantBeds(scene, csm); town.onToast = toast; town.onSit = onSit; buildNightLights(scene, town.lamps, Q.trees === 0);
    status('Lighting the fires at the tea huts', 0.93); await loadChai(); buildChai(scene); buildShops(scene); buildShutters(); buildHomes(scene); buildShopRooms(scene); buildBanks(scene); banks.onToast = toast; buildCover(); buildGlass(scene); jeeps.onCall = j => (Math.random() < 0.6 ? ambience.snort : ambience.whinny)(0.14); shops.onToast = feuds.onToast = bag.onToast = tg.together.onToast = shelter.onToast = toast; rest.her = tg; shops.look = () => character.look; shops.wear = wearLook; shops.tryOn = look => { if (!story.on) return setLook(look, false).then(bodyChanged); }; buildWares(renderer, dish); await buildJeeps(scene); buildPlanes(scene); buildRailway(scene, { hAt }); buildShore(scene, Q.trees === 0); town.onUse = n => villageUse(n, player, toast); buildBombs(scene, Q.trees < 1); buildFort(scene); buildDogfight(scene); buildTanks(scene); fort.onToast = tanks.onToast = dogfight.onToast = toast; dogfight.onHurt = (d, from) => hurtPlayer(d, from, 'gun'); dogfight.shake = k => { cam.shake = Math.max(cam.shake || 0, k); }; vitals.onVest = dressVest; tanks.onHurt = (dmg, from) => hurtPlayer(dmg, from, 'car'); fort.shake = tanks.shake = k => { cam.shake = Math.max(cam.shake || 0, k); feel('bump', k); }; sight.onToast = toast; planes.onSplash = (x, y, z, k) => splash(x, y, z, 1 + k); jeeps.onHorn = heedHorn; railway.onToast = toast; marks.trains = trainMarks; railView(() => cam.fpv || !!player.carry?.dark);
    railway.onRide = (yaw, side) => { player.carry.fpv = cam.fpv; cam.fpv = true; cam.yaw = yaw + side * 0.95 + Math.PI; cam.pitch = 0.05; }; railway.onHit = (v, from) => { hurtPlayer(Math.min(96, 18 + v * 6), from, 'car'); cam.shake = 2.4; };
    // (a jeep on the line is thrown off it)
    railway.onJeep = (c, v, rel) => { for (const j of jeeps.list) { if (Math.abs(j.pos.x - c.x) > 14 || Math.abs(j.pos.z - c.z) > 14 || Math.abs(j.pos.y - c.y) > 2.5) continue; const [u, w] = rel(j.pos.x, j.pos.z), r = 2.45; if (Math.abs(u) > r || Math.abs(w) > c.len / 2 + 1.6) continue; const e = Math.sign(u) || 1, k = r - Math.abs(u) + 0.05, X = Math.cos(c.yaw) * e, Z = -Math.sin(c.yaw) * e; j.pos.x += X * k; j.pos.z += Z * k; if (v < 1.5) { j.speed *= 0.5; continue; } j.speed = 0; if (j.npc) jeeps.onKnock?.(j, v, X, Z); if (player.drive === j) { hurtPlayer(Math.min(90, 10 + v * 4), c, 'car'); cam.shake = 2.4; } else j.push = { x: X * v * 0.7, z: Z * v * 0.7, spin: e * 1.6 }; } };
     jeeps.onSkid = (x, y, z, k, loose) => loose ? groundPuff('dust', x, y, z, 2, 1.2 + k) : steam(x, y + 0.12, z, (Math.random() - 0.5) * 0.7, 0.35 + Math.random() * 0.4, (Math.random() - 0.5) * 0.7, 0.8, 0.16 * k, 0.75 + Math.random() * 0.5, 1.5); jeeps.onLand = dmg => hurtPlayer(dmg, null, 'fall'); Object.assign(bailout, { scene, csm, onHurt: d => hurtPlayer(d * vitals.TOUGH, null, 'fall'), onToast: toast, onLand: (v, wet, p) => { feel('land', v / 8); if (wet) splash(p.x, waterAt(p.x, p.z), p.z, 1 + Math.min(1, v / 18)); else if (v > 3) groundPuff('dust', p.x, p.y, p.z, 5, 1.6); }, puff: (x, y, z, v) => groundPuff('dust', x, y, z, 1, 0.8 + v * 0.05) }); jeeps.onTank = () => { if (guns.out) chooseGun(null); }; planes.onToast = toast; planes.onCrash = (j, dmg, v, wet, lone) => { const far = lone ? player.pos.distanceTo(j.pos) : 0; if (far < 16) hurtPlayer(dmg * (1 - far / 16), null, 'car'); planeCrash(j, v, wet); }; crashes.onToast = toast; crashes.onHurt = d => { hurtPlayer(d, null, 'car'); cam.shake = Math.max(cam.shake || 0, 0.5 + d / 40); }; bombs.onToast = toast; bombs.onHurt = (dmg, from) => hurtPlayer(dmg, from, 'car'); bombs.shake = k => { feel('blast', k / 1.2); happened('bomb', '', performance.now() / 1000); cam.shake = Math.max(cam.shake || 0, k); }; jeeps.onToast = toast; buildTraffic(toast);
      buildBlood(scene, csm); buildGuns(scene, houses.home); guns.onToast = toast; guns.talking = () => !!(story.talking || shops.open || bag.open || people.talking); people.onRun = j => { if (vitals.hitCool > 0 || story.on) return; vitals.hitCool = 1; hurtPlayer(Math.min(45, Math.abs(j.speed) * 3.5), j.pos, 'car'); }; people.onToast = toast; initTitles(() => !started || opening.on || rest.on || story.on || isBigMapOpen()); vitals.onToast = toast; emoteUi.toast = toast; seats.onToast = toast;
    // blacking out: you come to at the nearest of the places
    vitals.onBlackout = () => { if (story.on) { const th = land.hills.pads.find(p => p.kind === 'trailhead'); teleport(th.x, th.z); toast('You come to by the trail'); return; } const P = buildPlaces(); let bi = 0, bd = 1e18; P.forEach((p, i) => { const d = (p.x - player.pos.x) ** 2 + (p.z - player.pos.z) ** 2; if (d < bd) { bd = d; bi = i; } }); travel(bi); toast('You come to at ' + P[bi].name + '. Better keep out of fights for a while.'); }; initNet(scene); net.onToast = toast; people.room = await navigator.storage?.estimate?.().then(e => e.quota, () => undefined); buildPeople(scene, Q.trees); buildGangs(scene, toast); vision.onToast = toast; marks.gangs = () => gangs.list.map((g, i) => ({ ...g, held: gangs.held && keepOf(gangs.held.gang) === gangs.list[i] }));
    // what is always sounding, where it is: the cottage's hearth, the camp fires, water off the eaves, other people's jeeps
    { const h = houses.home, at = (h, [u, y, v]) => { const [x, z] = toWorld(h, u, v); return { x, y: h.floor + y, z }; }; if (h?.hearth) fireAt(at(h, h.hearth.local), 1.1); for (const f of town.fires) fireAt(f, 1.2); for (const h of houses.list) eavesAt(at(h, [2, 2.6, HOUSE_SIZE[h.kind]?.[1] ?? 5])); for (const s of town.shops) eavesAt({ x: s.x, y: s.y + 2.6, z: s.z }); for (const j of jeeps.list) motorAt(j); }
    { const b = houses.home?.spots?.bench; if (b) town.seats.push({ x: b.x, z: b.z, y: b.y + 0.49, yaw: b.yaw, name: 'the porch', home: true }); for (const s of houses.home?.sofas || []) town.seats.push({ ...s, home: true }); openStable(scene, houses.home); animals.blink = blink; rest.onToast = toast; }   // (the bench at the cottage door)
    status('Waking the wanderer', 0.9);
    FOLK.relief = Q.ground >= 1; FOLK.softHair = !!Q.taa; HERO.hd = Q.ground >= 2; BESTATS.near = Q.ground >= 1 ? 1 : 0.6; LEAD.fine = animals.fine = Q.ground >= 2; SWAY.full = Q.ground >= 1;
    await loadCharacter(scene, p => status('Waking the wanderer', 0.9 + p * 0.08)); const folk = loadPeople(playerBodies()).catch(e => console.warn(e));   // (they come while the rest is made ready)
    const places = buildPlaces();
    status('Bringing in the flocks', 0.97);
    try { await buildAnimals(scene, places); animals.onToast = toast; } catch (e) { console.warn('animals', e); }
    bindTravel(i => { travel(i); closeMenu(); });
    bindPlayTogether($('mp'));
    if (FAST) net.onGoTo = r => { if (noTravel()) return; closeMenu(); teleport(r.pos.x + 2, r.pos.z + 1.5); bringHorses(player); resetZone(); updateTerrain(0, player.pos, true); updateFlora(0, player.pos, true); toast('You are with ' + r.name); };
    wardrobe = bindWardrobe({ character, setCharacter: pickCharacter, setLook: wearLook });
    marks.hunters = () => hunters(player.pos); marks.shops = [...shops.list, ...banks.list]; buildMap((x, z, name) => { if (noTravel()) return; teleport(x, z); bringHorses(player); resetZone(); updateTerrain(0, player.pos, true); updateFlora(0, player.pos, true); toast(name ? 'Travelled to ' + name : 'Travelled'); });
    nav.onArrive = n => toast('You have reached ' + n);
    setTime(+params.get('t') || 18.3); showTime();
    travel(0);
    bringHorses(player);
    // back to where you left it: after a graphics reload straight into the game, else behind the title screen
    try {
      const back = sessionStorage.getItem('wl-resume'); sessionStorage.removeItem('wl-resume');
      if (back) backTo = JSON.parse(back);
      saved = TEST && !params.has('save') ? null : await load();
      if (saved) { apply(saved); resumed = true; }
      else if (back) { const q = JSON.parse(back); setWhere(q); resumed = true; }
    } catch (e) { console.warn('no saved place', e); }
    if (params.has('nopost')) { renderer.toneMapping = THREE.AgXToneMapping; composer = { render: () => renderer.render(scene, camera), setSize: () => {} }; buildPost(renderer, scene, camera, Q); }
    else { composer = buildPost(renderer, scene, camera, Q); sizeAll(); } blur.want = !!Q.blur;
    updateTerrain(0, camera.position, true); updateFlora(0, camera.position, true); updateSky(0, 0, camera, true);
    status('Preparing shaders', 0.98);
    camera.layers.enable(1);
    // the people too are brought in now, not when play has begun: each body and its shaders cost the frame it came in
    status('Waking the townsfolk', 0.985); await Promise.race([folk, pause(15000)]);
    markBurning(scene); try { await compileScene(); } catch (e) { console.warn(e); }
    await sweep(true);
    capTextures(scene, renderer, params.has('fulltex') ? null : texLimit(Q));
    status('Looking round the valley', 0.995); requestAnimationFrame(frame); await Promise.race([lookRound(), pause(9000)]);
    status('Ready', 1); loadMs = performance.now(); { const more = () => { if (!bloodStep()) setTimeout(more, 30); }; more(); }
    $('go').disabled = false;
    if (!TEST) {   // (the story is locked for now: the tests still play it, ?story)
      if (saved) { const z = zoneInfo(player.pos).name; $('go').textContent = 'Continue'; $('goSub').textContent = `${z ? z + ' \u00b7 ' : ''}${fmtTime(sky.tod)}`; $('goSub').hidden = false; $('fresh').hidden = false; }
      showTitle({ play: () => { const first = !saved; start(); if (first) firstMorning(); }, fresh: () => { saved = null; resumed = false; travel(0); setTime(7.5); start(); firstMorning(); }, together: () => openMenu('mp'), character: () => openMenu('who'), settings: () => openMenu('pc'), credits: () => openMenu('credits') }, gpuNote());
      // like a game's first-run check: drawn in software, or a graphics card found idle, opens the fix by itself
      // (once for this graphics setup; it stays under Settings, Your computer)
      if (invited()) openMenu('mp');   // (came by a friend's link)
      Promise.resolve(advisor.ready).then(() => {
        const n = gpuNote(); if (n && !started) { $('tgpu').innerHTML = n.html; $('tgpu').hidden = false; $('tgpu').querySelector('button')?.addEventListener('click', () => openMenu('pc')); }
        let seen = ''; try { seen = localStorage.getItem('wl-gfxhelp') || ''; } catch (e) { }
        if (!started && !invited() && (SOFTWARE || advisor.other) && seen !== gpuRaw()) { try { localStorage.setItem('wl-gfxhelp', gpuRaw()); } catch (e) { } openMenu('pc'); }
      });
    }
    mirror.hooks.push(on => { for (const c of town.cells) if (c.detail) { if (on) { c.seen = c.detail.visible; c.detail.visible = false; } else c.detail.visible = c.seen; } for (const h of houses.list) h.far?.mirror(on); });   // (water.js)
    if (TEST) { if (params.has('story') || backTo?.story) playStory(); else start(); allArms(); window.__rail = railway; window.__wl = { dogfight, arms, newArms, allArms, solidsAll, solidFor, townNear2: (x, z, r) => { let n = 0; townNear(x, z, r, o => { const dx = x - o.x, dz = z - o.z; if (Math.abs(dx * o.cs - dz * o.sn) < o.hw + r && Math.abs(dx * o.sn + dz * o.cs) < o.hd + r) n++; }); return n; }, gangAt: { summon, setOn }, houses2: { indoors }, CHASE, driveStep, placeJeep, gangs, takeLana, startRaid, freeHer, foesNear, peace, vision, useVision, visionLeft, carBridges, gAt, townSolid, tease, TEMPER, glass: { panes, breakPane, stats: glassStats }, opening, firstMorning, traffic, markMine, guarded, shelter, callHorses, toggleCover, toggleCrouch, emoteWheel, pickEmote, chain: () => composer, tg, feuds, bag, toggleBag, bagInteract, hunt, shopInteract, chat, lifeSeen, hurtAnimal, useE, hoursOf, shutNow, wheel, openWheel, closeWheel, leanWheel, chooseGun, turnGun, bloodSeen, stable, wife, rest, days, blink, guns, gun: { barred, scare: scarePeople, hit: (m, d) => hitPerson(m, d, player.pos, 'gun'), toggleGun, nextGun, chooseGun, fire: () => fireGun(camera), reloadGun, setAim, putAway, armsNow }, trace, weather, localWeather, space: Object.assign(space, { hold }), spaceStats, rec, houses, ambience, showers, spawnShower, family: () => import('./characters/family.js'), houseKit: () => import('./world/houses.js'), clothes: () => Promise.all([import('./world/clothes.js'), import('./world/folk.js'), import('./world/peopleData.js'), import('./player/look.js')]), THREE, Mixer: THREE.AnimationMixer, behaviour, BESTATS, getPurse, slot, voice: () => import('./audio/voice.js'), sound: { ...ambience, rec }, aim, free, story, playStory, storyInteract, birds, shareOut, save, load, apply, emit, on, gov, LOAD, perf, frameStats, applyGov, csm, mem: () => resourceMemory(scene, [composer?.inputBuffer, composer?.outputBuffer]), loadMs: () => loadMs, taa, floraInfo, loadLog, ik, vol, headBeam, grade, playEmote, openEmotes, vitals, tryPunch, hurtPlayer, hitPerson, FIGHT, combatTick, updatePeople, net, createRoom, joinRoom, leaveRoom, motionDebug, ARMS, updatePlayer, jeeps, jeepInteract, setCharacter: pickCharacter, setLook: wearLook, character, people, peopleInteract, simPeople, far, shops, shopInteract, colliders: on => colliderDebug(scene, on), hAt, input, chai, chaiInteract, showers, spawnShower, nav, setTarget, sitDown, standUp, setViewMode: on => setViewMode(on), town, townInteract, animals, animalInteract, callHorses, bringHorses, terrain, weather, setWeather, houses, openBigMap, interact, land, travel, setTime, cam, player, teleport, scene, renderer, camera, world, sky, places, post, csm,
      prof: () => { const o = {}; for (const k in PROF) { const e = PROF[k]; o[k] = [+(e.sum / e.n).toFixed(2), +e.max.toFixed(1)]; delete PROF[k]; } return o; },
      // average and 95th-percentile frame time over n real frames
      budget: runBudget, gpu: () => ({ ok: gpuT.ok, ms: +gpuT.ms.toFixed(2) }),
      bench: (n = 120) => new Promise(res => { const ts = []; let last = performance.now(); const f = () => { const now = performance.now(); ts.push(now - last); last = now; if (ts.length < n) requestAnimationFrame(f); else { ts.sort((a, b) => a - b); res({ avg: +(ts.reduce((a, b) => a + b) / n).toFixed(2), p95: +ts[Math.floor(n * 0.95)].toFixed(2), calls: renderer.info.render.calls, tris: renderer.info.render.triangles }); } }; requestAnimationFrame(f); }) }; }
  } catch (e) {
    console.error(e); const el = $('err'); el.style.display = 'block'; el.textContent = 'Something went wrong building the world: ' + e.message;
  }
}

export function refreshShadows() { shadowsAll = 2; }
const noTravel = () => story.on && (toast('In the story you go on foot'), true);
function travel(i) { if (noTravel()) return; const p = buildPlaces()[i]; if (!p) return; if (started) wantPostcard(clock.elapsedTime, 9, p.name); if (sitT) { clearTimeout(sitT); sitT = 0; $('fade').classList.remove('on'); } teleport(p.x, p.z, p.look[0], p.look[1]); bringHorses(player); resetZone(); updateTerrain(0, player.pos, true); updateFlora(0, player.pos, true); }
const fmtTime = t => String(Math.floor(t)).padStart(2, '0') + ':' + String(Math.floor((t % 1) * 60)).padStart(2, '0');

// the wanderer's body changes: nobody about wears the same face or clothes, and the children say sister or brother
let wardrobe = null;
const bodyChanged = () => { setPlayerBody(playerBodies()); setPlayerGender(character.look.g === 'f'); shareLook(); };
async function pickCharacter(id) { if (locked()) return; await setCharacter(id); bodyChanged(); }
// Shaders are made for where they draw: the game draws into the post-processing chain's buffer, not straight to the
// screen, so that buffer must be the target while they are prepared, or every one of them is made again on first sight.
// (Which version is decided at the call; only the waiting is later, so the target can go back at once.)
function compileScene() {
  const prev = renderer.getRenderTarget(); renderer.setRenderTarget(composer?.inputBuffer || null);
  try { return renderer.compileAsync(scene, camera); } finally { renderer.setRenderTarget(prev); }
}
async function wearLook(look) { if (locked()) return; await setLook(look); bodyChanged(); }
// the story has one man in it, and he is who he is: no wardrobe, no other bodies (characters/cast.js says which)
const locked = () => story.on && (toast('In the story you are ' + story.chapter.people[Object.keys(story.chapter.people).find(k => story.chapter.people[k].player)].name), true);
setPlayerGender(character.look.g === 'f');
hooks.say = t => toast(t, 1100);   // (a climb refused: a short note, gone in a moment)
// the story: its own save, the same valley, and its own man: whatever the wardrobe holds is left as it is (nothing here is kept)
let entering = false;
async function playStory() {
  if (started || entering) return; entering = true; slot.name = 'story'; const q = await load('story'); story.saved = null; newPurse(); newArms(); vitals.hp = vitals.en = 100; if (q) apply(q, ['story', 'purse', 'health', 'guns']); const st = story.saved;
  try { await setLook(storyLook(), false); } catch (e) { console.warn('the protagonist', e); } bodyChanged(); hideTabs(['who']);
  weather.mode = 'fair';   // (held for the story, not kept: no shower drifting through a scene)
  sendHorseAway(); rename.map = story.chapter.rename; start();
  startStory({ player, cam, camera, scene, sky, setTime: h => { setTime(h); showTime(); }, setWeather, cut: () => taaReset(), menuOpen: isMenuOpen, keep: () => { if (mayKeep()) save(); },
    teleport: (x, z, lx, lz) => { teleport(x, z, lx, lz); cam.yaw = player.yaw + Math.PI; cam.pitch = 0.2; resetZone(); updateTerrain(0, player.pos, true); updateFlora(0, player.pos, true); },
    behaviour, finished: () => forget('story'), leave: () => { started = false; location.reload(); } }, st);
}
// Behind the posters the game is already running: the eye goes once round where you will stand, so that every picture and shader it
// needs goes to the graphics card now, and then waits until the frames come evenly. (Before: five or six stalls of a tenth of a
// second just as the player took hold of the controls.) Bounded by the caller: a hidden tab gets no frames.
const pause = ms => new Promise(r => setTimeout(r, ms)), nextFrame = () => new Promise(r => requestAnimationFrame(r));
let looking = null;
async function lookRound() {
  if (TEST) { const L = window.__wlLook = []; let l = performance.now(); (function f() { requestAnimationFrame(() => { const n = performance.now(); L.push(Math.round(n - l)); l = n; if (looking != null) f(); }); })(); }
  for (let i = 0; i < 8; i++) { looking = i * Math.PI / 4; for (let k = 0; k < 2; k++) await nextFrame(); }
  capTextures(scene, renderer, params.has('fulltex') ? null : texLimit(Q));   // (those the look round has brought in)
  drawMap(player.pos, player.yaw, cam.yaw);   // (the corner map's first piece of land)
  looking = 0; const t0 = performance.now(); let good = 0, last = t0;
  while (good < 12 && performance.now() - t0 < 2500) { const n = await nextFrame(); good = n - last < 45 ? good + 1 : 0; last = n; }
  looking = null; gov.rest();
}
function start() {
  if (started) return; started = net.playing = true;
  closeMenu(); hideTitle();
  $('intro').classList.add('gone'); $('hud').classList.add('on');
  cam.tgt.copy(player.pos).y += 1.55; if (!resumed) cam.yaw = player.yaw + Math.PI;
  if (!TEST) { try { initAudio(); A.ctx.resume(); } catch (e) { console.warn(e); } }
  setTimeout(() => $('help').classList.add('hide'), 14000);
  canvas.focus();
}

let budgetText = '', budgetBusy = false;
async function runBudget() {
  if (budgetBusy) return null; budgetBusy = true; budgetText = 'measuring each system...';
  try { const r = await measureBudget({ scene, renderer, post, timer: gpuT }); budgetText = formatBudget(r); return r; }
  finally { budgetBusy = false; }
}
// what stands between the ears and a sound, 0..1 (audio/space.js): the walls of the towns, the shell of a house one of the
// two is in (less through an open door), the ground itself
function soundWall(p) {
  const c = space.ears, dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z, l = Math.hypot(dx, dy, dz), n = Math.min(24, Math.floor(l / 0.6)); let hit = 0;
  for (let i = 1; i < n; i++) { const k = i / n; if (townInside(c.x + dx * k, c.y + dy * k, c.z + dz * k, 0)) hit++; }
  return Math.min(1, hit * 0.3 + shellBetween(c, p) + (l > 25 ? hillBetween(c, p, hAt) : 0));
}
let shownPrompt = '', shownWp = '', hourWas = -1, placeWas = '';
// the clock runs unless paused in the menu: a whole day in one real hour (an hour of game time every 2.5 min)
const DAY_SECONDS = 3600;
let timeFlow = (() => { try { return localStorage.getItem('wl-timeflow') !== '0'; } catch (e) { return true; } })(), infoT = 0, info = { trees: 0, flowers: 0, day: 1 };
// test-mode CPU profiler: per-section sum and worst case, read with __wl.prof()
const PROF = {}; let profT = 0;
const mark = TEST ? name => { const n = performance.now(); if (name) { const e = PROF[name] ||= { sum: 0, max: 0, n: 0 }, d = n - profT; e.sum += d; e.n++; if (d > e.max) e.max = d; } profT = n; } : () => {};
/* the frame-rate limit. Every frame drawn is heat: an uncapped game on a 144 Hz screen draws more than
   twice the frames of a 60 Hz one for no visible gain, and on a laptop's integrated graphics (which share
   the CPU's chip and its cooling) that is what pushes the processor to 100 °C. So frames are drawn at most
   `capUser` times a second (Graphics, Frame rate limit), and far fewer when nothing needs them: behind the
   menu or the map, on the title screen, while the window is in the background, and on a bench (a still view). */
// capUser: -1 Auto (60 on the charger, 30 on battery, never above the screen's own rate), 0 no limit, else fps
let capUser = (() => { if (new URLSearchParams(location.search).get('cap') > 0) return +new URLSearchParams(location.search).get('cap'); try { const v = localStorage.getItem('wl-cap'); return v == null ? -1 : +v; } catch (e) { return -1; } })(), lastDraw = 0;
let onBattery = false, screenHz = 60;
navigator.getBattery?.().then(b => { const f = () => { onBattery = !b.charging; }; f(); b.addEventListener('chargingchange', f); }).catch(() => { });
// the screen's own rate, measured again every minute, on coming back to the tab and when the charger comes or goes
// (Part C, T2: Chrome's Energy Saver halves it on battery, and it was measured only once, at the start)
let hzBusy = false;
function measureHz() {
  if (hzBusy || document.hidden) return; hzBusy = true;
  const ts = []; const f = t => { ts.push(t); if (ts.length < 30) requestAnimationFrame(f); else { hzBusy = false; const d = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b); screenHz = Math.round(1000 / d[d.length >> 1]) || 60; } }; requestAnimationFrame(f);
}
measureHz(); setInterval(measureHz, 60000);
setInterval(() => { if (started) capTextures(scene, renderer, params.has('fulltex') ? null : texLimit(Q)); }, 1500);   // (pictures no larger than the preset can show; new ones come with new people)
navigator.getBattery?.().then(b => b.addEventListener('chargingchange', () => setTimeout(measureHz, 1500))).catch(() => { });
// Part C, T4: a hidden tab gets no frames. Going away: the sound pauses. Coming back: the time away is not one huge
// frame (no jump in the walk or the jeep, and the governor does not take it for a slow frame and drop the quality)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (mayKeep()) saveNow(); try { A.ctx?.suspend(); } catch (e) { } return; }
  clock.getDelta(); win.acc = win.n = win.t = win.cpu = 0; gov.rest(); lastDraw = 0;
  try { if (started && A.ctx) A.ctx.resume(); } catch (e) { }
  setTimeout(measureHz, 500);
});
// Part C, T8: the graphics context lost (a driver reset, the GPU process crashing, a sleeping laptop): ask the browser
// to give it back and carry on; if it does not come back within a few seconds, rebuild the page where we stood
let ctxLostT = 0;
canvas.addEventListener('webglcontextlost', e => {
  if (gone) return;   // (given up by us, on the way out)
  e.preventDefault(); toast('The graphics stopped. Recovering…');
  clearTimeout(ctxLostT); ctxLostT = setTimeout(() => { saveResume(); location.reload(); }, 6000);
}, false);
// (given back: but what had been drawn on the card, the ground's own colours among it, is gone and the ground is black.
// The page is built again where you stood, from the save)
canvas.addEventListener('webglcontextrestored', () => { clearTimeout(ctxLostT); saveResume(); location.reload(); }, false);
/* what is remembered between visits (core/save.js); the purse and the animals see to themselves */
let saved = null;
function getWhere() { const p = player.sit ? player.sit : player.pos; return { x: +p.x.toFixed(2), y: +player.pos.y.toFixed(2), z: +p.z.toFixed(2), yaw: +player.yaw.toFixed(3), camYaw: +cam.yaw.toFixed(3), pitch: +cam.pitch.toFixed(2), dist: +cam.dist.toFixed(1), fpv: player.sit ? false : cam.fpv, tod: +sky.tod.toFixed(3) }; }
function setWhere(q) {
  if (![q.x, q.z].every(Number.isFinite)) return;
  teleport(q.x, q.z); if (q.y > player.pos.y && q.y < player.pos.y + 12) player.pos.y = q.y;   // (upstairs, on a wall: as high as you were)
  player.yaw = q.yaw || 0; cam.yaw = q.camYaw || 0; if (q.pitch != null) { cam.pitch = q.pitch; cam.dist = q.dist; cam.fpv = !!q.fpv; }
  if (Number.isFinite(q.tod)) { setTime(q.tod); showTime(); }
  resetZone(); updateTerrain(0, player.pos, true); updateFlora(0, player.pos, true);
}
part('where', { get: getWhere, set: setWhere });
part('weather', { get: () => ({ to: weather.to, natural: weather.mode === 'natural' }), set: v => { if (v.natural && weather.mode === 'natural' && KINDS[v.to]) setWeather(v.to, 0); } });
part('health', { get: () => ({ hp: Math.round(vitals.hp), en: Math.round(vitals.en) }), set: v => { vitals.hp = Math.max(20, v.hp); vitals.en = v.en; } });
const mayKeep = () => started && !isOver() && !story.ended && !player.knockedOut && (!TEST || params.has('save'));   // (not from the middle of a fall, nor over a player's own save in tests)
addEventListener('pagehide', () => { if (mayKeep()) saveNow(); });
letGoOnLeave(renderer, [scene]);   // (after the save: core/letgo.js)
function saveResume() { try { if (started && !isOver()) { sessionStorage.setItem('wl-resume', JSON.stringify({ ...getWhere(), story: story.on && !story.ended })); if (mayKeep()) saveNow(); } } catch (e) { } }
const userCap = () => capUser < 0 ? Math.min(onBattery || SOFTWARE ? 30 : 60, Math.max(30, screenHz)) : capUser;
function frameCap() {
  if (TEST && !params.has('cap')) return 0;
  if (!document.hasFocus()) return 20;
  if (isMenuOpen()) return net.state === 'host' || net.state === 'guest' ? 20 : 6;   // (the menu is a solid page: nothing of the valley shows, and the computer cools)
  if (!started) return 30;
  if (isBigMapOpen()) return 24;
  const u = userCap();
  if (view.on) return u ? Math.min(u, 30) : 30;
  // (on Auto, a rate that holds rather than an unsteady one: core/governor.js, makeTarget)
  return even(capUser < 0 && Q.autoRes ? Math.min(u, aim.fps) : u, screenHz);
}
export function setFrameCap(v) { capUser = v; try { localStorage.setItem('wl-cap', String(v)); } catch (e) { } }
// morning mist (realism step 2): lies in the valleys at dawn, thins by late morning, comes back with rain
const _mistCol = new THREE.Color(); let mistD = 0, floorY = 0, floorT = 0;
function mistNow(rdt) {
  const tod = sky.tod, dawn = Math.max(0, 1 - Math.abs(tod - 6.6) / 2.6) ** 1.5;
  const target = 0.010 * dawn + 0.004 * weather.l.rain + 0.0015 * weather.l.over + 0.0012 * sky.night;
  mistD += (target - mistD) * Math.min(1, rdt * 0.5); return mistD;
}
// the valley floor near you: the lowest ground within ~500 m (the mist settles there), looked up once a second
function valleyFloor(rdt) {
  // (never above the ground under you: below the layer's floor its formula has no limit, and the view goes solid)
  const here = hAt(camera.position.x, camera.position.z);
  floorT -= rdt;
  if (floorT <= 0) {
    floorT = 1;
    let lo = here; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) lo = Math.min(lo, hAt(player.pos.x + i * 120, player.pos.z + j * 120));
    floorY = !floorY || Math.abs(lo - floorY) > 25 ? lo : floorY + (lo - floorY) * 0.3;   // (travelled: at once)
  }
  return Math.min(floorY, here);
}
// a friend's jeep near you with its lights on (there is one pair of lamps: yours, or the nearest of theirs)
function litJeep() { let b = null, bd = 120; for (const j of jeeps.list) if (j.remote && j.lit) { const d = Math.hypot(j.pos.x - player.pos.x, j.pos.z - player.pos.z); if (d < bd) { bd = d; b = j; } } return b; }
function frame(now) {
  if (gone) return;
  requestAnimationFrame(frame);
  if (pad.frozen) { clock.getDelta(); return; }   // (the phone in your hand is gone: the game waits)
  const cap = frameCap();
  if (cap) {
    const iv = 1000 / cap;
    if (now - lastDraw < iv - 1.5) return;          // (a little early is fine: screens do not tick exactly)
    lastDraw = now - lastDraw < iv * 2 ? lastDraw + iv : now;
  }
  renderer.info.reset(); const cpu0 = performance.now();
  mark();
  const rdt = clock.getDelta(), dt = Math.min(rdt, 0.05) * ((wheel.open || emoteWheel.open) && net.state !== 'host' && net.state !== 'guest' ? 0.22 : 1), t = clock.elapsedTime;
  if ((timeFlow || story.on) && started && !rest.on) { setTime(sky.tod + rdt * 24 / DAY_SECONDS * (story.on ? 0.25 : 1)); showTime(); }
  // indoors the camera comes in close and level, so the room is seen and not just the floor
  if (houses.inside > 0.5) { cam.dist = Math.min(cam.dist, 3.4); cam.pitch = Math.min(cam.pitch, 0.22); }
  // friends first: a jeep a friend drives, the horse a friend rides, then the seats in them
  camera.getWorldDirection(_look); setFacing(player.pos.x, player.pos.z, _look.x, _look.z);   // (E works on what is in front of the camera: last frame's view)
  padTick(rdt); netTick(rdt); if (started) seatsTick();
  playerContext.rain = houses.inside ? 0 : Math.max(weather.l.rain, weather.l.snow * 0.7); playerContext.cold = houses.inside ? 0 : weather.l.snow;
  if (started) { gunsBefore(dt); if (!window.__wlHold) updatePlayer(dt, t); if (view.on !== !!player.sitView && !standT) { if (player.sitView) setViewMode(true); else standUpView(); } updateCamera(dt, camera, t); gunsAfter(dt, camera); sightTick(dt, camera, player); restTick(dt); if (rest.eye) restView(camera); if (TEST && window.__wlEye) { const E = window.__wlEye; camera.position.set(E[0], E[1], E[2]); camera.lookAt(E[3], E[4], E[5]); camera.updateMatrixWorld(); } if (!cam.fpv && !rest.eye && guns.aim < 0.5 && !(TEST && window.__wlEye)) houseCamera(camera, cam.tgt); storyTick(dt); storyCamera(dt, camera); }
  else if (looking != null) { const a = player.yaw + looking; camera.position.set(player.pos.x - Math.sin(a) * 4, player.pos.y + 2.2, player.pos.z - Math.cos(a) * 4); camera.lookAt(player.pos.x + Math.sin(a) * 8, player.pos.y + 1.4, player.pos.z + Math.cos(a) * 8); }
  else {
    introAng += dt * 0.035;
    const cx = player.pos.x + Math.cos(introAng) * 8, cz = player.pos.z + Math.sin(introAng) * 8;
    camera.position.set(cx, Math.max(hAt(cx, cz) + 0.8, player.pos.y + 2.2), cz); camera.lookAt(player.pos.x, player.pos.y + 1.3, player.pos.z);
  }
  mark('player');
  updateWeather(dt, t, camera, player);
  // wind: gusts on top of the weather's own strength, stronger on high ground
  const wind = (0.7 + getGust() * 0.8) * (0.55 + 0.9 * weather.l.wind) + sm(60, 250, player.pos.y) * 0.5;
  windU.uWind.value = wind; updateWind(t);
  { const g = wind * (0.6 + 0.4 * Math.sin(t * 1.7) * Math.sin(t * 0.63 + 1)); SWAY.wind.set(1.9 * g, 0, 1.1 * g); }   // (coat tails and shawls)
  updateTerrain(dt, camera.position); mark('terrain');
  camera.updateMatrixWorld();
  updateFlora(dt, camera.position, false, camera); mark('flora');
  updateVegetation(dt, t, player.pos, camera, wind);
  updatePlants3D(camera);
  updateWater(dt, t, camera); updateShore(dt, t, camera.position, player);
  updateFauna(dt, t, player.pos, sky.day, camera); updateGround(dt, t, camera, player.drive?.plane ? null : player.drive); updateBirds(dt, t, player); mark('vegWaterFauna');
  setStarsClear(Math.max(0, 1 - 1.4 * weather.l.over)); updateSky(dt, t, camera); updateFarRanges(camera, scene.fog.density, far.fogBase || 0.00062); mark('sky');
  updateHouses(dt, t, player, camera, scene);
  updateTown(dt, t, player, camera);
  updateChai(dt, t, player, camera);
  updateShops(dt, t, player, camera); updateShutters(dt, player);  updateHomes(dt, player, camera); updateShopRooms(player, camera); updateCash(rdt);
  updateTraffic(dt, player, story.on || !started); { const L = lensNow(); if (L) { const s = -Math.sin(cam.yaw), c = -Math.cos(cam.yaw); people.lens = { x: player.pos.x, z: player.pos.z, dx: s, dz: c, k: L.zoom, cos: Math.cos(0.9 / L.zoom + 0.06) }; } else people.lens = null; } updatePeople(dt, t, player, camera); cam.talk = people.talking && !story.on ? people.talking : null; if (started) { updateFeuds(dt, player); updateGangs(dt, player, story.on); } keepersTick(dt, player); errandsTick(); jobsTick(player, (p, k) => ambience.knock(1, k === 'chop' ? 0.5 : 0.28, { f: { x: p.x, y: p.y, z: p.z }, dy: 0.7 }));
  updateRailway(dt, player, camera, t, cam);
  updateNav(dt, t, player, scene);
  // the marker's distance, on screen while one is set
  const wp = nav.target ? `${nav.target.name} \u00b7 ${fmtDist(routeLength())}` : '';
  if (wp !== shownWp) { shownWp = wp; $('wp').hidden = !wp; $('wp').querySelector('span').textContent = wp; }
  updateAnimals(dt, t, player, camera); updateStable(player); hunt(dt, player); restPrompt(player); if (started) { updateWife(dt, player, story.on); tg.comeAgain(); } mark('animals');
  updateCanopies(dt); updatePlanes(dt, player, weather.l?.rain || 0.2, t); updateBombs(dt, player, sky.day); updateCrashes(dt, camera.position); updateTanks(dt, player, camera); updateFort(dt, t, player, sky.night, story.on || !started); updateDogfight(dt, player, camera, story.on || !started); updateBanks(dt, player, camera, story.on || !started); updateGlass(dt); updateJeeps(dt, player, sky.night, camera.position);
  updateSpeedo(player.drive?.cart ? null : player.drive, GEARS);
  updateNightLights(sky.night, player.drive?.cart || player.drive?.plane || player.drive?.tank ? null : player.drive || litJeep(), player.pos, toast, rdt);
  if (started) { daysTick(sky.tod); combatTick(dt); emotesTick(); autosave(rdt, mayKeep()); const h = Math.floor(sky.tod); if (h !== hourWas) { hourWas = h; emit('hour', { h }); } }
  const pr = player.thrown ? thrownPrompt(player) : rest.wait ? rest.prompt : player.sit ? 'Stand up' : player.carry ? carryPrompt() : player.busy ? '' : player.drive ? planes.prompt || jeeps.prompt : player.mount ? animals.prompt : rest.prompt || houses.prompt || banks.prompt || stable.prompt || shops.prompt || chai.prompt || (besideHer() ? bag.prompt || town.prompt || people.prompt : people.prompt || bag.prompt || town.prompt) || railway.prompt || planes.prompt || jeeps.prompt || seats.prompt || animals.prompt;
  // vehicles (the jeep, a horse, a seat behind a friend) are F, as in GTA; everything else is E
  const keyF = !!(player.thrown || rest.wait || player.carry || player.drive || player.mount || (pr && !rest.prompt && !stable.prompt && !houses.prompt && !shops.prompt && !chai.prompt && !people.prompt && !bag.prompt && !town.prompt && (railway.prompt ? atTrain() : planes.prompt || jeeps.prompt || seats.prompt || /horse/i.test(animals.prompt))));
  const sp = storyPrompt(); showPrompt(sp || (pr && pr === people.prompt && !IS_TOUCH && (teasable(people.near) || besideHer()) ? 'Hold: ' + pr[0].toLowerCase() + pr.slice(1) : pr), keyF && !sp ? 'F' : 'E');
  csm.update(); scheduleShadows();
  grade.storm = Math.min(1, 0.5 * weather.l.over + 0.7 * weather.l.storm);   // (the grade greys under heavy cloud)
  if (started) visionTick(rdt, player, camera); updatePost(camera, sky.sunDir, sky.day, rdt);
  updateCas(renderer);
  if (vol.effect) updateVolumetric(camera, { lamps: volLamps, night: sky.night, head: vol.head && headBeam.k ? headBeam : null, mistDensity: mistNow(rdt), mistY: valleyFloor(rdt), mistCol: _mistCol.copy(scene.fog.color).multiplyScalar(1.15), frame: shadowFrame });
  // eye adaptation: dusk and night are lifted toward a readable exposure, like a camera or the eye would
  const hl = sky.horizon.r * 0.2126 + sky.horizon.g * 0.7152 + sky.horizon.b * 0.0722;
  // the eye only half adapts to cloud: judge the light as if the sun were only partly hidden,
  // so overcast and storms really do look darker than a clear day
  const key = hl + 0.35 * (sky.sunI / 4.2) * (1 - 0.3 * weather.l.over);          // skylight + direct sun
  // dusk and dawn may open up further than deep night, which should stay night-like
  // under heavy cloud the eye adapts only partly: a storm should still feel dark
  // (deep night stays dark, as the hills really are: the eye opens only a little, 1.3x; the towns' lamps, the
  // windows and your headlights are what you see by)
  const expCap = (1.3 + 5.2 * (1 - sky.night)) * (1 - 0.2 * weather.l.storm);
  // stepping into the dark old house, the eye opens up (partly: it should stay dark in there)
  const targetExp = (1 + 0.7 * houses.inside) * Math.min(expCap, Math.max(1, Math.pow(0.85 / Math.max(key, 1e-4), 0.75)));
  renderer.toneMappingExposure += (targetExp - renderer.toneMappingExposure) * Math.min(1, rdt * 1.5);   // real time, not the clamped step
  infoT -= dt;
  if (infoT < 0) {
    infoT = 0.4; const z = zoneInfo(player.pos); info = { ...z, day: sky.day, tod: sky.tod };
    if (started) showZone(z.name, sky.tod, trekInfo(player.pos)); if (z.name !== placeWas) { placeWas = z.name; emit('place', { name: z.name }); }
  }
  if (started) drawMap(player.pos, player.yaw, cam.yaw); hudTick(dt); mark('hud');
  audioTick(dt, info, { player, camera, camYaw: cam.yaw, night: sky.night, rain: weather.l.rain, snow: weather.l.snow, wind: weather.l.wind, inside: houses.inside, village: villageNear(player.pos), soaked: weather.wet, rainAt, hall: houses.hall, perch, loose: !!(TEST && window.__wlEye) }); mark('audio');
  { const j = player.drive, a = player.mount, m = j ? j.body : a ? a.root : bodyLayer()?.root;
    if ((taa.on || blur.pass) && m) { m.updateWorldMatrix(true, false); if (j) { const K = j.plane && j.K; if (K) taaMover(j, m.matrixWorld, [-K.half - 0.3, j.S.air ? -0.4 : 0.22, K.tail - 0.6], [K.half + 0.3, K.high + 0.5, K.nose + 0.6]); else taaMover(j, m.matrixWorld, [-(j.wide ?? 0.95) - 0.12, 0.1, (j.tail ?? -1.9) - 0.12], [(j.wide ?? 0.95) + 0.12, j.tank ? 3 : 2.1, (j.nose ?? 1.8) + 0.12]); } else if (a) taaMover(a, m.matrixWorld, [-0.8 / m.scale.x, 0.06 / m.scale.x, -1.5 / m.scale.x], [0.8 / m.scale.x, 2.8 / m.scale.x, 1.7 / m.scale.x]); else taaMover(m, m.matrixWorld, [-0.6 / m.scale.x, 0.05 / m.scale.x, -0.6 / m.scale.x], [0.6 / m.scale.x, 2 / m.scale.x, 0.6 / m.scale.x]); } else taaMover(null); }
  setBlur(player.drive ? Math.abs(player.drive.speed || 0) : player.carry ? Math.abs(player.carry.speed || 0) : 0, dt);
  mark('misc'); gpuT.begin(); { const useView = view.on && viewComposer; if (taa.on && camera.position.distanceToSquared(taaLast) > 400) taaReset(); taaLast.copy(camera.position); mirror.draw(camera); if (!useView) taaJitter(camera, composer.inputBuffer?.width || renderer.domElement.width, composer.inputBuffer?.height || renderer.domElement.height); (useView ? viewComposer : composer).render(dt); taaUnjitter(camera); } gpuT.end(); mark('render');
  catchPostcard(canvas, t, started && !isMenuOpen() && !isBigMapOpen() && !$('fade').classList.contains('on') && houses.inside < 0.1 && sky.day > 0.12 && !player.knockedOut);
  const cpuMs = performance.now() - cpu0; perf.add(rdt, cpuMs, gpuT.ok ? gpuT.ms : 0);
  if (started) view.on ? viewResolution(rdt) : (adaptQuality(rdt, cpuMs), applyPendingScale(rdt));
  if (perf.on) drawPerf(rdt, { goal: frameGoal() * 1000, info: perfInfo, scene, targets: [composer?.inputBuffer, composer?.outputBuffer] });
  if (TEST) window.__scale = renderScale;
}
// how far into a town or the village you are, for the ear: 1 among its houses, 0 beyond earshot
const rainO = {}; const rainAt = (x, z) => { localWeather(x, z, rainO); return rainO.rain * (1 - (rainO.snow || 0)); };
function villageNear(p) { let d = 1e9; for (const c of [town.chowk, town.trailhead, town.flats]) if (c) d = Math.min(d, Math.hypot(c.x - p.x, c.z - p.z)); return 1 - Math.min(1, Math.max(0, (d - 35) / 110)); }
// F3's own lines: the preset and what the governor is doing, the load of the scene, who and what is about
function perfInfo() {
  const ri = renderer.info.render, m = renderer.info.memory, shown = town.cells.filter(c => (c.detail || c.group)?.visible).length;
  return `${Q.label}  ${Math.round(renderScale * 100)}% res  limit ${frameCap() || 'none'}  screen ${screenHz} Hz  ${onBattery ? 'on battery' : 'charger'}
saving: GPU step ${gov.gpu.k}/${LADDER.length - 1}  CPU step ${gov.cpu.k}/${CPU_LADDER.length - 1}${gov.bound ? '  held by: ' + gov.bound : ''}
${ri.calls} draw calls  ${(ri.triangles / 1e6).toFixed(2)}M triangles  ${m.geometries} meshes  ${m.textures} textures
people ${people.live}/${people.list.length}  animals ${animals.list.filter(a => a.root.visible).length}/${animals.list.length}  town blocks ${shown}/${town.cells.length}
loaded in ${(loadMs / 1000).toFixed(1)} s${budgetText ? `\n\n${budgetText}\n` : '   (B: cost of each system)'}`;
}
renderer.info.autoReset = false;   // the composer renders several passes: count the whole frame (reset at frame start)

/* The quality governor: keeps each frame within its budget with as little work as it can. The budget is the
   frame limit; the graphics chip should be busy only about three quarters of it, which leaves room for a busy
   moment and keeps the chip (and the laptop) cooler than running flat out. When frames run over, it steps down a
   ladder, sharpness first and then the costliest effects; when there is room for a while, it climbs back up.
   No reloads: every step applies at once. Graphics, Auto-adjust off: nothing moves. */
const LADDER = [
  { s: 1 }, { s: 0.92 },
  { s: 0.9, god: 1 },                       // sun rays: a whole extra pass
  { s: 0.88, god: 1, refl: 2 },             // the lake mirror half as often
  { s: 0.85, god: 1, refl: 2, shadow: 3 },  // far shadows every third frame
  { s: 0.8, god: 1, refl: 2, shadow: 3, ao: 1 },
  { s: 0.72, god: 1, refl: 0, shadow: 3, ao: 1 },
  { s: 0.62, god: 1, refl: 0, shadow: 4, ao: 1 },
];
// every roof there is, for the rain (cover.js): the old houses and their porches, the town's houses, the tea stalls, the horses' shed, the covered jeeps
function buildCover() {
  for (const h of houses.list) {
    const at = (u0, u1, v0, v1, lo, top) => { const [x, z] = toWorld(h, (u0 + u1) / 2, (v0 + v1) / 2); roofed(x, z, h.yaw, (u1 - u0) / 2, (v1 - v0) / 2, h.floor + lo, h.floor + top); }, all = i => h.rooms.map(r => r[i]);
    at(Math.min(...all(0)) - 0.25, Math.max(...all(1)) + 0.25, Math.min(...all(2)) - 0.25, Math.max(...all(3)) + 0.25, -0.6, Math.max(...all(5)) + 0.3); const f = h.floors[0]; at(f[0], f[1], f[2], f[3], -0.5, 2.3);
  }
  for (const p of land.hills?.plots || []) roofed(p.x, p.z, p.yaw, p.hw - 0.2, p.hd - 0.2, p.y - 1, p.y + 3.2);
  for (const s of town.stalls) if (s.W) roofed(s.ox, s.oz, s.yaw, s.W / 2, s.D / 2, s.y - 1, s.y + 2.3);
  const st = houses.home?.stable; if (st) { const [x, z] = toWorld(houses.home, 12, -7.85), y = hAt(x, z); roofed(x, z, houses.home.yaw, 2.6, 1.85, y - 1, y + 2.2); }   // (stable.js: from X0 to X1, Z0 to Z1)
  for (const j of jeeps.list) if (j.covered) { const o = {}; cover.live.push(p => { if (Math.abs(j.pos.x - p.x) > 25 || Math.abs(j.pos.z - p.z) > 25) return null; o.x = j.pos.x; o.z = j.pos.z; o.cs = Math.cos(j.yaw); o.sn = Math.sin(j.yaw); o.hw = 0.8; o.hd = 1.75; o.lo = j.pos.y - 0.5; o.top = j.pos.y + 1.95; return o; }); }
}

// (the graphics built into a processor, asked for a picture meant for a card: one step further down)
if (kindOf(gpuName()) !== 'dedicated') LADDER.push({ ...LADDER[LADDER.length - 1], s: 0.45 });
// and for the processor, whose time goes into preparing draws: the far shadows less often (each is a pass over the whole
// scene), then small details, full models and moving bodies kept nearer. Nobody is taken out of the world: those beyond
// go on with their day unseen (people.js), and whoever matters to the story is always drawn.
const CPU_LADDER = [{}, { shadow: 2 }, { shadow: 3, far: 0.8 }, { shadow: 4, far: 0.65, crowd: 0.75 }, { shadow: 5, far: 0.5, crowd: 0.5 }];
const gov = makeGovernor({ gpuSteps: LADDER.length, cpuSteps: CPU_LADDER.length }), aim = makeTarget(gov),
  // no limit: as many frames as there are, but the picture is only cut for a rate this computer reaches (it was cut to the
  // bone for the 143 of the screen, which it never got to)
  free = makeTarget(gov, [240, 165, 120, 90, 60, 45, 30]), pend = { s: 0, t: 0 }, win = { t: 0, acc: 0, n: 0, cpu: 0 };
let renderScale = Q.pr;
function applyGov() {
  const L = LADDER[gov.gpu.k], C = CPU_LADDER[gov.cpu.k];
  post.cut.god = !!L.god; post.cut.ao = !!L.ao; setReflMul(L.refl ?? 1); shadowSlow = Math.max(L.shadow || 1, C.shadow || 1);
  LOAD.far = C.far || 1; LOAD.crowd = C.crowd || 1;
  const sc = Math.max(L.s < 0.5 ? Math.min(0.5, Q.minPr) : Q.minPr, Q.pr * L.s); pend.s = Math.abs(sc - renderScale) > 0.01 ? sc : 0; pend.t = 0;
}
// Part C, F1: a change of sharpness on a still view is seen (the picture blurs, then sharpens), so it waits for the
// camera to move or turn, when the eye cannot tell; a step down waits at most 1 s (the frames are late), a step up 4 s
const _pq = new THREE.Quaternion(), _pp = new THREE.Vector3();
function applyPendingScale(rdt) {
  const turned = 1 - Math.abs(_pq.dot(camera.quaternion)) > 2e-6, moved = _pp.distanceToSquared(camera.position) > 0.0004;
  _pq.copy(camera.quaternion); _pp.copy(camera.position);
  if (!pend.s) return;
  pend.t += rdt;
  if (turned || moved || pend.t > (pend.s < renderScale ? 1 : 4) || window.__wlNoRungDefer) { setRenderScale(pend.s); pend.s = 0; }
}
const frameGoal = () => 1 / Math.max(frameCap() || Math.min(screenHz || 60, free.fps), 30);   // (seconds a frame may take: 30 fps 33.3 ms, 60 16.7, 90 11.1, 120 8.3)
// slow for ten seconds on the wrong chip: said once, where it is felt (the title screen's word about it is easily missed)
const wrong = { t: 0, said: false };
function wrongChip(rdt) {
  if (wrong.said || isMenuOpen() || rdt > 1) return; wrong.t = Math.max(0, wrong.t + (rdt > 1 / 28 ? rdt : -2 * rdt)); if (wrong.t < 10) return; wrong.said = true;
  const k = kindOf(gpuName()); if (k !== 'dedicated') toast(k === 'software' ? 'Slow: the browser draws without a graphics chip. Esc, Your computer, says how to mend it' : `Slow: the game is drawn on the processor\u2019s own graphics${advisor.other ? ', and your graphics card is idle' : ''}. Esc, Your computer, says how to change it`, 14000);
}
function adaptQuality(rdt, cpuMs) {
  wrongChip(rdt);
  if (params.has('fixedres') || params.has('norung') || !Q.autoRes) return;
  if (isMenuOpen()) { win.acc = win.n = win.t = win.cpu = 0; return; }   // (six frames a second there, on purpose)
  win.acc += rdt; win.n++; win.t += rdt; win.cpu += cpuMs;
  if (win.t < 0.75) return;
  const m = { avg: win.acc / win.n, goal: frameGoal(), cpu: win.cpu / win.n / 1000, gpu: gpuT.ok ? gpuT.ms / 1000 : 0 }, was = [gov.gpu.k, gov.cpu.k]; win.t = win.acc = win.n = win.cpu = 0;
  const T = !frameCap() ? free : capUser < 0 ? aim : null, rate = T?.fps;
  if (T?.step(clock.elapsedTime, m, T === free ? screenHz || 60 : userCap(), screenHz)) { perf.note(`${fmtTime(sky.tod)} aim ${rate}→${T.fps} fps`); return; }
  if (gov.step(clock.elapsedTime, m)) { applyGov(); perf.note(`${fmtTime(sky.tod)} GPU ${was[0]}→${gov.gpu.k} CPU ${was[1]}→${gov.cpu.k} (${gov.why})`); }
}

/* the bench view: sitting still, the game renders at its best. Supersampled resolution (held
   near 30 fps, which is plenty for a still view), the full set of effects, sharper and longer
   shadows, detailed trees further out. All of it goes back when the wanderer stands up. */
const view = { on: false, saved: null, max: 1.5, min: 1, t: 0, acc: 0, n: 0 };
let viewComposer = null;
function setShadowSize(n) { const own = Array.isArray(n); csm.shadowMapSize = own ? 1024 : n; for (const [i, l] of csm.lights.entries()) { l.shadow.mapSize.setScalar(own ? n[i] : n); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } } }
function setViewMode(on) {
  if (on === view.on) return; view.on = on;
  document.body.classList.toggle('viewing', on);
  const dpr = Math.max(1, devicePixelRatio || 1);
  if (on) {
    view.saved = { scale: renderScale, far: csm.maxFar, size: Q.cascades > 3 ? csm.lights.map(l => l.shadow.mapSize.x) : csm.lights[0]?.shadow.mapSize.x || 1024 };
    viewComposer = buildViewPost(renderer, scene, camera);
    // (sharper than walking, held at 30 fps, but never the 2x supersampling it once used: on a laptop that
    // ran the processor at 100 °C for a view of a still valley)
    view.max = Math.max(Q.pr, Math.min(1.5, dpr * 1.25)); view.min = Math.max(Q.pr, Math.min(dpr, view.max)); view.t = view.acc = view.n = 0;
    setRenderScale(Math.max(renderScale, Math.min(view.max, dpr)));
    if (Q.shadowsOn) { setShadowSize(Array.isArray(view.saved.size) ? 4096 : Math.min(4096, view.saved.size * 2)); csm.maxFar = Math.max(csm.maxFar * 1.5, 420); csm.updateFrustums(); }
    treeBoost(true);
  } else {
    setRenderScale(view.saved.scale);
    if (Q.shadowsOn) { setShadowSize(view.saved.size); csm.maxFar = view.saved.far; csm.updateFrustums(); }
    treeBoost(false);
  }
  shadowsAll = 3; updateFlora(0, camera.position, true, camera);
}
function viewResolution(rdt) {
  if (params.has('fixedres')) return;
  view.acc += rdt; view.n++; view.t += rdt; if (view.t < 1) return;
  const avg = view.acc / view.n; view.t = view.acc = view.n = 0;
  if (avg > 1 / 24 && renderScale > view.min * 0.75) setRenderScale(Math.max(view.min * 0.75, renderScale * 0.88));
  else if (avg < 1 / 40 && renderScale < view.max) setRenderScale(Math.min(view.max, renderScale * 1.06));
}
// sitting down: a short fade to black hides the switch (the first time, its shaders compile)
let sitT = 0;
function onSit(bench) {
  const seat = benchSeat(bench); if (!seat) { toast('Both places on this bench are taken'); return; }
  const f = $('fade');
  // walk to the front of the bench, turn, sit down; then the view from it, behind a short fade
  player.walkToSeat(seat, () => {
    if (seat.sofa) { sitDown(seat); toast('E or move to stand up'); return; }   // (indoors: you stay in the picture)
    sitDown(seat); const mine = player.sit; clearTimeout(sitT);
    sitT = setTimeout(() => {
      if (player.sit !== mine) return; f.classList.add('on');
      sitT = setTimeout(() => {
        if (player.sit === mine) { sitView(); setViewMode(true); wantPostcard(clock.elapsedTime, 7, zoneInfo(player.pos).name || seat.name); toast('You sit and take in the view. V: first or third person \u00b7 E or move to stand up'); }
        setTimeout(() => f.classList.remove('on'), 380);
      }, 280);
    }, 1500);
  });
}

// standing up: the same short fade hides the step back from the bench view's sharpness and shadows (Part C, F7)
let standT = 0;
function standUpView() {
  const f = $('fade'); f.classList.add('on');
  standT = setTimeout(() => { setViewMode(false); setTimeout(() => { f.classList.remove('on'); standT = 0; }, 200); }, 220);
}
houses.onTouch = town.onTouch = animals.onTouch = touch;   // (a hand on the door, the bell, the dog)
/* input + toolbar */
bindChat(canvas);
bindInput({
  canvas, isActive: () => started && !isMenuOpen() && !isBigMapOpen(),
  onLook: (dx, dy, k) => emoteWheel.open ? leanEmotes(dx, dy) : wheel.open && !wheel.touch ? leanWheel(dx, dy) : sight.on ? sightLook(dx, dy, k) : look(dx, dy, k * gunSlow(), clock.elapsedTime),
  onPunch: () => { if (emoteWheel.open) { closeEmoteWheel(); return; } if (started) if (wheel.open) return; if (sight.on) { sightClick(); return; } if (player.drive?.plane) { if (!player.drive.K.guns) dropBomb(player); return; } if (player.drive?.tank) { fireShell(player.drive); return; } guns.out ? fireGun(camera) : tryPunch(); }, onAim: on => { if (sight.on) { if (on) sightClear(); return; } if (player.drive?.plane) { if (on && started) dropBomb(player); return; } setAim(on); }, onFire: on => { dogfight.trigger = !!on && !!player.drive?.plane && !!player.drive.K.guns && !sight.on; guns.trigger = !!on && guns.out && !player.drive?.plane && !wheel.open && !emoteWheel.open; },
  onEmotes: (on, code) => { if (on === 'away') { if (!emoteWheel.stay) closeEmoteWheel(false); return; } if (!on) { letGoEmotes(code); return; } if (emoteWheel.open) { if (on === 'tap') closeEmoteWheel(false); return; } if (started && !wheel.open && !story.talking && !shops.open && !bag.open && !player.busy) { emoteWheel.key = 'KeyX'; openEmotes(on === 'tap'); } },
  onWheel: on => { if (emoteWheel.open) { if (on) closeEmoteWheel(false); return; } if (on === 'tap') { wheel.open ? closeWheel(false) : openWheel(true); return; } if (!on) { if (!wheel.touch) closeWheel(); return; } if (started && !story.talking && !shops.open && !player.busy) openWheel(); },
  onZoom: s => { if (sight.on) { sightZoom(-s); return; } if (cam.show) { cam.show.dist = Math.min(cam.show.dist0 * 1.6, Math.max(cam.show.dist0 * 0.55, cam.show.dist * (1 + s * 0.1))); return; } if (emoteWheel.open) { stepEmotes(s); return; } if (wheel.open) { stepWheel(s); return; } if (ringTurned(s)) return; if (guns.out) { turnGun(s); return; } cam.dist = Math.min(18, Math.max(2.2, cam.dist * (1 + s * 0.1))); },
  onKey: code => {
    if (emoteWheel.open && /^Digit[1-9]$/.test(code)) { pickEmote(+code.slice(5) - 1); return; }   // (the wheel open: the numbers are its)
    if (emoteWheel.open && /^Key[BIQCF]$/.test(code)) { closeEmoteWheel(false); return; }
    if ((code === 'KeyY' || code === 'KeyB') && ringTurned(code === 'KeyY' ? -1 : 1)) return;   // (a controller's up and down: the power of the glass)
    if (code === 'KeyH') { if (player.drive?.cart || player.drive?.plane || player.drive?.tank) return; if (player.drive) toast(toggleHeadlights() ? 'Headlights on' : 'Headlights off'); else $('help').classList.toggle('hide'); }   // (H: headlights at the wheel, as in GTA)
    if (code === 'KeyN') toggleSound();
    if (code === 'KeyF') useF();   // (fullscreen: F11, or the Display settings)
    if (code === 'KeyU') toggleMusic();
    if (code === 'KeyV') toast(toggleView() ? 'First person' : 'Third person');
    if ((code === 'KeyE' || code === 'KeyQ') && player.drive?.plane) return;   // (the pedals: player.js)
    if (code === 'KeyE') useE();
    if (code === 'KeyC') { toggleCrouch(player); return; }
    if (code === 'KeyP') { openMenu(); return; }   // (the pause menu, as in GTA; Esc opens it too)
    if (code === 'F3') { perf.toggle(); gfx.refresh(); }
    if (code === 'F4' && perf.on) runBudget();
    if (code === 'KeyG') openMenu('graphics');
    if (code === 'KeyR') { if (player.drive?.plane) { if (!sight.on) dropBomb(player); return; } if (player.drive?.tank) return; guns.out ? reloadGun() : tryPunch(); return; }
    if (code === 'KeyQ') { if (player.hand?.lana) player.hand = null; toggleCover(player, cam.yaw); return; }
    if (code === 'KeyZ') { nextGun(); return; }
    if (code === 'KeyB' && player.drive?.plane) { toggleSight(player); return; }
    if (code === 'KeyB' || code === 'KeyI') { toggleBag(player); return; }
    if (code === 'KeyY') { if (!takeHand() && !story.on && !player.knockedOut && !rest.on) useVision(); return; }
    if (code === 'Enter' || code === 'NumpadEnter') { openChat(); return; }
    if (code === 'KeyT') { setTime(sky.tod + 1); showTime(); }
    if (FAST && code === 'KeyJ') { if (!travelToMarker()) toast('Set a marker on the map first (M)'); }
    if (FAST && /^Digit[0-9]$/.test(code) && !shops.open && !player.busy) travel((+code.slice(5) + 9) % 10);
  },
});
function toggleSound() { A.sound = !A.sound; applyAudio(); toast(A.sound ? 'Sound on' : 'Sound off'); saveAudio(); renderSound?.(); }
function toggleMusic() { A.music = !A.music; applyAudio(); toast(A.music ? 'Music on' : 'Music off'); saveAudio(); renderSound?.(); }
function toggleFull() { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => toast('Fullscreen is not available here')); } catch (e) { toast('Fullscreen is not available here'); } }
// With TAA the canvas keeps its size and only the drawing under it shrinks (Q.up, and the governor's steps): taa.js puts the full size together again.
function sizeAll() {
  const small = taa.on && !view.on, canvas = small ? Q.pr : renderScale; if (renderer.getPixelRatio() !== canvas) renderer.setPixelRatio(canvas); renderer.setSize(innerWidth, innerHeight);
  const own = renderer.getDrawingBufferSize, k = small ? Math.max(0.4, renderScale * Q.up / canvas) : 1; if (k < 0.995) renderer.getDrawingBufferSize = function (v) { own.call(this, v); v.set(Math.round(v.x * k), Math.round(v.y * k)); return v; };
  try { composer?.setSize(innerWidth, innerHeight); } finally { renderer.getDrawingBufferSize = own; } if (view.on) viewComposer?.setSize(innerWidth, innerHeight);
}
function setRenderScale(v) { renderScale = v; sizeAll(); }
const gfx = buildSettingsPanel({
  current: GFX, getCap: () => capUser,
  getFps: () => perf.on,
  onLive: (k, v) => {
    if (k === 'fps') { perf.toggle(v); renderDisplay?.(); }
    if (k === 'res') { Q.pr = v; Q.minPr = Q.autoRes ? Math.max(0.5, v * 0.6) : v; gov.reset(); applyGov(); pend.s = 0; setRenderScale(v); }
    if (k === 'up') { Q.up = v; sizeAll(); }
    if (k === 'blur') blur.want = v;
    if (k === 'autoRes') { Q.autoRes = v; Q.minPr = v ? Math.max(0.5, Q.pr * 0.6) : Q.pr; if (!v) { gov.reset(); applyGov(); pend.s = 0; setRenderScale(Q.pr); } }
    if (k === 'rain') { Q.rain = v; setRainDetail(v); }
    if (k === 'cap') setFrameCap(v);
  },
  onReload: () => {
    saveResume();
    toast('Rebuilding the scene…'); setTimeout(() => location.reload(), 300);
  },
});

/* your computer: the graphics chip in use, the card that may be idle, ready-made settings */
const advisor = buildAdvisor($('adv'), { gpu: gpuName(), tierMs: TIER?.ms, recommended: RECOMMENDED, current: GFX, label: () => Q.label, cap: () => capUser, capNow: () => userCap(), raw: gpuRaw() }, ({ preset, cap, res }) => {
  const st = { ...PRESETS[preset] }; if (res) st.res = res;
  saveSettings(st); setFrameCap(cap);
  saveResume();
  toast('Rebuilding the scene\u2026'); setTimeout(() => location.reload(), 300);
});
// on the title screen, a word when the game is drawn on the processor's own graphics
function gpuNote() {
  const k = kindOf(gpuName()); if (k === 'dedicated') return null;
  const other = advisor.other;
  return { html: k === 'software' ? 'The browser is drawing without graphics acceleration, so the game will be slow. <button>Fix it</button>'
    : `Drawing on <b>${gpuName().replace(/[<>&]/g, '')}</b>, the graphics built into the processor: slower, and it heats the processor.` + (other ? ` Your <b>${other.replace(/[<>&]/g, '')}</b> is sitting idle.` : '') + ' <button>Use the graphics card</button>' };
}

/* your game: from the beginning again, if you mean it */
{
  const box = $('again'), yes = box.querySelector('.yes'), no = box.querySelector('.no');
  $('mAgain').onclick = () => { $('againDay').textContent = started || saved ? `You are on day ${days.n}.` : ''; box.showModal(); no.focus(); };
  no.onclick = () => box.close(); box.onclick = e => { if (e.target === box) box.close(); };   // (a click beside it: no)
  for (const n of ['keydown', 'keyup']) box.addEventListener(n, e => e.stopPropagation());   // (Esc closes this, not the menu behind it)
  box.addEventListener('close', () => $('mAgain').focus()); box.addEventListener('cancel', e => { if (isOver()) e.preventDefault(); });
  yes.onclick = async () => { yes.disabled = no.disabled = true; yes.textContent = 'Starting again\u2026'; await startAgain(); location.reload(); };
}
/* the menu: time and weather, sound, display, controls (graphics and travel fill their own panes) */
const WEATHER_OPTS = [['natural', 'Natural'], ...Object.entries(KINDS).map(([k, v]) => [k, v.label === 'Thunderstorm' ? 'Storm' : v.label])];
const renderWorld = buildRows($('mWorld'), [
  { key: 'tod', label: 'Time of day', type: 'range', min: 0, max: 23.75, step: 0.25, fmt: fmtTime },
  { key: 'flow', label: 'Time', type: 'seg', opts: [[false, 'Paused'], [true, 'Flowing']], hint: 'When flowing, a whole day passes in one hour: an hour of game time every 2½ minutes. T jumps an hour ahead.' },
  { key: 'weather', label: 'Weather', type: 'seg', opts: WEATHER_OPTS, hint: 'Natural: the weather changes by itself, slowly, like the real thing. Mountains gather cloud, so the heights see more rain, snow and thunderstorms than the valley.' },
  { key: 'freq', label: 'Weather changes', type: 'seg', opts: [['rare', 'Rarely'], ['some', 'Sometimes'], ['often', 'Often']], show: () => weather.mode === 'natural' },
], k => k === 'tod' ? Math.round(sky.tod * 4) / 4 : k === 'flow' ? timeFlow : k === 'weather' ? weather.mode : weather.freq,
(k, v) => {
  if (k === 'tod') { shadowsAll = 2; setTime(v); }
  if (k === 'flow') { timeFlow = v; try { localStorage.setItem('wl-timeflow', v ? '1' : '0'); } catch (e) { } }
  if (k === 'weather') setWeatherMode(v);
  if (k === 'freq') setWeatherFreq(v);
});
function showTime() { if (isMenuOpen()) renderWorld(); }
const renderSound = buildRows($('mSound'), [
  { key: 'sound', label: 'Sound', type: 'seg', opts: [[false, 'Off'], [true, 'On']], hint: 'Wind, water, birds, rain and footsteps. Also with the N key.' },
  { key: 'vol', label: 'Volume', type: 'range', min: 0, max: 100, step: 5, fmt: v => v + '%' },
  { key: 'music', label: 'Music', type: 'seg', opts: [[false, 'Off'], [true, 'On']], hint: 'Also with the M key.' },
  { key: 'musicVol', label: 'Music volume', type: 'range', min: 0, max: 100, step: 5, fmt: v => v + '%' },
], k => (k === 'vol' || k === 'musicVol') ? Math.round(A[k] * 100) : A[k],
(k, v) => { A[k] = (k === 'vol' || k === 'musicVol') ? v / 100 : v; applyAudio(); saveAudio(); });
const renderDisplay = buildRows($('mDisplay'), [
  { key: 'full', label: 'Fullscreen', type: 'seg', opts: [[false, 'Off'], [true, 'On']], hint: 'Also with F11.' },
  { key: 'help', label: 'Control hints', type: 'seg', opts: [[false, 'Hidden'], [true, 'Shown']], hint: 'The key reminder in the corner. Also with the H key.' },
  { key: 'map', label: 'Map', type: 'seg', opts: [[false, 'Hidden'], [true, 'Shown']] },
  { key: 'fps', label: 'Frame rate counter', type: 'seg', opts: [[false, 'Hidden'], [true, 'Shown']], hint: 'Also with F3.' },
], k => k === 'full' ? !!document.fullscreenElement : k === 'help' ? !$('help').classList.contains('hide') : k === 'map' ? !$('mapbox').hidden : perf.on,
(k, v) => {
  if (k === 'full' && v !== !!document.fullscreenElement) toggleFull();
  if (k === 'help') $('help').classList.toggle('hide', !v);
  if (k === 'map') $('mapbox').hidden = !v;
  if (k === 'fps') { perf.toggle(v); gfx.refresh(); }
});
document.addEventListener('fullscreenchange', () => renderDisplay());
$('mControls').innerHTML = `<div id="padbox"></div><dl>
  <dt><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dt><dd>Walk (arrow keys work too)</dd>
  <dt><kbd>Shift</kbd></dt><dd>Run</dd>
  <dt><kbd>Space</kbd></dt><dd>Jump; running at a low wall, rail or fence, vault over it (climb over one up to head height)</dd>
  <dt><kbd>X</kbd> held</dt><dd>The emote wheel: lean the mouse towards a wave, a bow, a dance and more, and let go. A short press leaves it open to click one. Walk to stop one. In a room, stand next to a friend to hold hands; <kbd>Y</kbd> takes a hand held out to you, and walking apart lets go</dd>
  <dt><kbd>Y</kbd></dt><dd>The vision: for three seconds you see whoever means you harm, through walls and trees, with how far off they are and whether they are armed. Then it needs two minutes (of real time) before the next</dd>
  <dt>Aeroplanes</dt><dd>Ten of them. Two little ones and a silver one stand on a strip high in the mountains. The others are out in the country beyond the hills: the stunt biplane and the racer on Heron Isle, in the middle of Silvermere, the scarlet triplane at Valeford, the gull-wing fighter at Larkrise (<kbd>M</kbd>, and zoom out); and the bomber, a jet fighter and a black jet bomber in the hangars of Fort Ironmoor. <kbd>F</kbd> in and out. <kbd>Shift</kbd> faster, <kbd>Space</kbd> slower and the brakes; <kbd>S</kbd> nose up, <kbd>W</kbd> nose down; <kbd>A</kbd> and <kbd>D</kbd> lean it over, and it turns; <kbd>Q</kbd> and <kbd>E</kbd> are the rudder. Get up speed along the strip, then <kbd>S</kbd>. Stunts: hold <kbd>S</kbd> at full speed for a loop, hold <kbd>A</kbd> or <kbd>D</kbd> to roll right round, stop half way to fly on your back. Straight up, it runs out of speed and the nose falls. A click lets a bomb go (in the four with machine guns, the scarlet triplane, the gull-wing and the two jets, the left button held fires those, and the right button or <kbd>R</kbd> drops the bomb): it falls where the ring is on the ground, red when there is somebody in it. <kbd>B</kbd> opens the bombsight: click to set the target (or mark it on the map first), it flies you there; click again to arm, and the bomb drops by itself. The rack is filled again while you stand on a strip. The bomber has two nuclear bombs and the black jet three: let one go from high up and get away, for nothing within a hundred metres is left standing. What bombs break is put right in two or three days. Let go of the keys and, leaning less than about sixty degrees, it flies on level. To land: <kbd>Space</kbd>, a little <kbd>W</kbd>, and somewhere flat</dd>
  <dt>Fort Ironmoor</dt><dd>The army\u2019s base, alone on the moors of the far north, red on the map: a high wall, one gate, men on eight towers, searchlights by night, flak. In its hangars stand the nuclear bomber, a jet fighter and a black jet bomber, and there are three tanks and some jeeps. Outside you are told to turn back; inside, a sentry who sees you needs a moment to be sure, less the nearer he is, and more if you keep low (<kbd>C</kbd>) or come by night. Then all of them shoot, the siren goes, the tank by the gate fires at you and the flak at whatever flies. A gun in your hand, a shot, a hand on an aeroplane or a tank, or flying in low, and it goes at once. The wire at the far end of the runway has been cut in one place. In the air turn, roll and keep low: the flak hits what flies straight. A kilometre away the flak lets you be; but take an aeroplane of theirs and two jets come up after you, and two more after those. Turn hard so that they miss, get behind one, put the white ring on the small yellow one and hold the left button. Take a jeep or a tank and one jet comes over you, until you have got away</dd>
  <dt>The railway</dt><dd>Two trains go round the whole country, the green express and the old black coal train, and stop at six stations: Valeford, Silvermere, Skyreach Road, Frostwick Road, Ravenshaw Road and Eaglesmoor Road (red on the map, on the black and white line). <kbd>F</kbd> gets you in while one stands there, by a window, or beside either driver; <kbd>F</kbd> again gets you out at a later station. <kbd>E</kbd> on a platform tells you when the next one comes. <kbd>V</kbd> looks from outside. Mind the crossings</dd>
  <dt>Tanks</dt><dd><kbd>F</kbd> in and out. <kbd>W</kbd> <kbd>S</kbd> <kbd>A</kbd> <kbd>D</kbd> drive it, and it turns where it stands. The gun follows where you look; a left click fires. Bullets do nothing to it, shells and bombs do. Shells are filled up again inside the fort</dd>
  <dt>The banks</dt><dd>Five of them: in Alderwick, Highmere, Wrenfield, Blackthorn and Valeford (the gold sign on the map). Armed guards stand outside and in. Walk in as you like, but a gun in your hand or a step behind the counter, and the bell rings and they shoot. <kbd>E</kbd> at the round door breaks its lock while you stay beside it, and inside <kbd>E</kbd> takes the money, pile by pile. It is yours when you have got clear of them; if they put you down first, the bank has it back. After three days the vault is full again</dd>
  <dt>The gangs</dt><dd>Each town has one: men in black with the gang's colour round the neck, and a house or two with their board by the door (black squares on the map). Hurt one and all of them come, in their jeeps if you drive: two at the most, and slower than yours. Hold <kbd>Shift</kbd> and stay on the road to lose them, and they leave you be for some minutes. They may find out where you live, and if Lana is there alone, take her to their own house in their town (gold on the map): go there, and <kbd>E</kbd> beside her sets her free. If you black out, it is over</dd>
  <dt>Left click or <kbd>R</kbd></dt><dd>Punch. Whoever you hit fights back as long as you stay near where it started: run out of the area to end it. Running, jumping and punching use energy (the yellow bar); stop to get it back. Health (the red bar) comes back slowly when nobody is hurting you.</dd>
  <dt><kbd>Tab</kbd> held</dt><dd>The weapon wheel: lean the mouse towards bare hands, the revolver, the rifle, the submachine gun or the shotgun and let go. You start with the revolver; the other guns, and bullets for all of them, are sold at the gunsmith\u2019s in Alderwick, Highmere and Blackthorn. So is a steel vest (900 cr): with it on you stand four times as much, until it is shot through (the grey bar). It is no help in a fall. With a gun out the mouse wheel (or <kbd>Z</kbd>) goes to the next</dd>
  <dt><kbd>C</kbd></dt><dd>Crouch, and up again: slower, lower, harder to hit. Running stands you up</dd>
  <dt><kbd>Q</kbd></dt><dd>Take cover behind the nearest thing that will hide you: a tree, a rock, a wall, a jeep. The movement keys take you along it, aiming brings you over it or out at its end; <kbd>Q</kbd> again, or walking away from it, leaves it</dd>
  <dt>With a gun out</dt><dd>Right mouse button aims (the rifle through its telescope), left click fires (hold it to go on firing: the submachine gun is automatic, ten shots a second), <kbd>R</kbd> loads; an empty gun is loaded by itself. The crosshair turns red on somebody. Whoever is killed stays dead, and is gone the morning after. A shot is heard a long way off: animals bolt and people run. There are old tins to shoot at by the Hillside Cottage</dd>
  <dt>The telescope</dt><dd>With the rifle, the right mouse button puts your eye to the glass. The wheel (or <kbd>Y</kbd> and <kbd>B</kbd>; up and down on a controller) turns its power from 3 to 16. What you see sways as you breathe: crouch, or lean in cover, and it sways less; after a run much more. Hold <kbd>Shift</kbd> (RUN on a phone, the left stick pressed in) to hold your breath for some seconds. The ball takes time and falls: it strikes the middle at 200 m, and the marks 3 to 7 below are for so many hundred metres. Aim ahead of whoever walks</dd>
  <dt>Mouse</dt><dd>Click the view to look around with the mouse (the first click only captures it); drag also works. Wheel to zoom.</dd>
  <dt><kbd>E</kbd> with nothing before you</dt><dd>A wheel of other things to do: call your horse, your bag, Lana, a gun, crouch, cover, emotes, the map. By Lana, <kbd>E</kbd> opens hers</dd>
  <dt><kbd>E</kbd></dt><dd>Talk to someone, buy, order tea, sit on a bench, open or close a door, pet a dog (it follows you). Only what is in front of you</dd>
  <dt><kbd>F</kbd></dt><dd>Get in or out of the jeep (or a free seat beside a friend), get on or off a horse, ride behind a friend. <kbd>E</kbd> works for these on foot too</dd>
  <dt><kbd>E</kbd> by a jeep</dt><dd>Drive it, or make it yours: a jeep of yours is on your map. A few of the townspeople drive too; stand in the road, or point a gun at the driver, to stop one, and <kbd>F</kbd> pulls them out of it. Some of them shoot</dd>
  <dt>Carts</dt><dd>The few horse carts go like the jeeps: <kbd>F</kbd> up on to the bench, <kbd>Shift</kbd> to trot, <kbd>E</kbd> to call to the horse</dd>
  <dt>In the jeep</dt><dd><kbd>W</kbd>/<kbd>S</kbd> drive and brake, <kbd>A</kbd>/<kbd>D</kbd> steer, <kbd>Shift</kbd> for more, <kbd>Space</kbd> handbrake, <kbd>E</kbd> horn, <kbd>H</kbd> headlights, <kbd>F</kbd> get out. Pressed while it is moving, <kbd>F</kbd> throws you out on the road: it hurts, the faster the more, and the jeep rolls on without you</dd>
  <dt>Jumping out of an aeroplane</dt><dd><kbd>F</kbd> in the air. You fall: <kbd>W</kbd> dives, <kbd>S</kbd> slows you, <kbd>A</kbd> <kbd>D</kbd> turn. <kbd>F</kbd> or <kbd>Space</kbd> opens the parachute; then <kbd>A</kbd> <kbd>D</kbd> steer it, <kbd>W</kbd> goes faster, and <kbd>S</kbd> just above the ground sets you down softly. The aeroplane flies on alone, and crashes</dd>
  <dt>On a horse</dt><dd><kbd>Space</kbd> jump (walls and fences too, at a trot or faster); standing still, it rears</dd>
  <dt>Your horse</dt><dd>Call it from the wheel on <kbd>E</kbd>: it gallops up from wherever it is. Left far behind, it goes home to the stable by the cottage; at the rail there <kbd>E</kbd> ties it with a rope, and then it stays</dd>
  <dt>At the cottage</dt><dd><kbd>E</kbd> at the big bed upstairs: sleep until morning. <kbd>E</kbd> at a sofa: sit down</dd>
  <dt><kbd>M</kbd></dt><dd>The full map: click a place to set a marker, follow the purple route</dd>
  <dt><kbd>V</kbd></dt><dd>First person or third person view</dd>
  <dt><kbd>E</kbd> at a bench</dt><dd>Sit and take in the view (the game draws at its best while you sit)</dd>
  <dt><kbd>T</kbd></dt><dd>One hour later (time flows on its own: a whole day in one real hour)</dd>
  <dt><kbd>Esc</kbd> or <kbd>P</kbd></dt><dd>Open or close this menu, and free the mouse; click the view to take it back</dd>
  <dt><kbd>G</kbd></dt><dd>Graphics settings</dd>
  <dt><kbd>N</kbd> / <kbd>U</kbd></dt><dd>Sound / music on or off</dd>
  <dt><kbd>Enter</kbd></dt><dd>Write to the room (when you play together)</dd>
  <dt><kbd>F11</kbd></dt><dd>Fullscreen (also in Display)</dd>
  <dt><kbd>H</kbd></dt><dd>Hide the control hints</dd>
  <dt><kbd>F3</kbd></dt><dd>Frame rate and performance details</dd>
</dl>`;
// a phone or a controller in the hand (ui/pad.js): what you are doing, for its buttons, and what it shows
const padMode = () => { const d = player.drive; return !started ? 'title' : isMenuOpen() ? 'menu' : isBigMapOpen() ? 'map' : shops.open ? 'shop' : bag.open ? 'bag' : people.talking || story.on && story.talking ? 'talk' : d ? d.plane ? sight.on ? 'sight' : 'plane' : d.tank ? 'tank' : d.cart ? 'cart' : 'jeep' : player.mount ? 'horse' : 'foot'; };
buildPad({
  mode: () => (isMenuOpen() ? 'menu' : padMode()), at: () => player.pos, playing: () => started && !isMenuOpen(), alone: () => net.state !== 'host' && net.state !== 'guest', toast,
  menu: () => (isMenuOpen() ? closeMenu() : openMenu()), back: () => closeMenu(),
  state: () => { const d = player.drive, sp = d ? Math.round(Math.abs(d.speed) * 3.6) + ' km/h' : '', g = guns.out && !d ? guns.id : null; return {
    hp: Math.round(vitals.hp), v: d ? Math.abs(d.speed) : player.speed || 0, load: d?.S?.thr || 0, air: !!d?.S?.air, gun: g ? 1 : 0, say: d ? sp + (d.plane ? `, ${Math.round(d.alt || 0)} m` : d.tank ? `, ${d.shells ?? 24} shells` : '') : g ? `${guns.loaded[g] ?? 0} loaded` : '', ask: $('prompt').hidden ? '' : $('prompt').textContent.trim().replace(/^[EF]\s*(?=[A-Z])/, ''), key: promptKey }; },
}, $('padbox'));
// M: the full-screen map (works while it is open too, to close it)
addEventListener('keydown', e => {
  if (e.code === 'KeyF' && isBigMapOpen() && !e.repeat) { e.preventDefault(); e.stopPropagation(); travelToMarker(); return; }
  if (e.code !== 'KeyM' || !started || isMenuOpen() || e.target.tagName === 'INPUT' || e.repeat) return;
  for (const k in input.keys) input.keys[k] = false;
  isBigMapOpen() ? closeBigMap() : openBigMap();
});
bindMenu({
  onEscape: () => { if (sight.on) { closeSight(); return true; } if (isBigMapOpen()) { closeBigMap(); return true; } if (emoteWheel.open) { closeEmoteWheel(false); return true; } return shops.open || bag.open || tg.together.open; },
  onOpenChange: open => { if (open) { const z = zoneInfo(player.pos).name; $('mStat').innerHTML = started ? `<b>${z || 'The valley'}</b>Day ${days.n}, ${fmtTime(sky.tod)} \u00b7 ${getPurse().money} cr` : ''; } if (open) for (const k in input.keys) input.keys[k] = false; $('menu').querySelector('.resume').textContent = started ? 'Resume' : 'Back'; wardrobe?.show(open && $('menu').querySelector('[data-tab="who"]').getAttribute('aria-selected') === 'true'); },
  onTabShown: name => { wardrobe?.show(name === 'who' && isMenuOpen()); if (name === 'graphics') gfx.refresh(); if (name === 'pc') advisor.render(); if (name === 'world') renderWorld(); if (name === 'sound') renderSound(); if (name === 'display') renderDisplay(); },
});
// Esc while the mouse is held: the browser lets it go and tells nobody of the key, so the mouse let go is the sign to open the menu
// (not when something of ours took the mouse, or has the screen: a shop, the bag, the map, a talk, an emote)
const panelOpen = () => isBigMapOpen() || shops.open || bag.open || tg.together.open || people.talking || story.on || wheel.open || rest.on || emotesOpen() || document.activeElement?.tagName === 'INPUT';
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && started && !gone) setTimeout(() => { if (!document.pointerLockElement && !isMenuOpen() && !panelOpen()) openMenu(); }, 60); });
$('credits').innerHTML = CREDITS;
// E (or a tap on the prompt): whatever is at hand, nearest kind first
// F: into or out of a vehicle (the jeep, a seat in a friend's jeep, a horse, behind a friend on a horse)
function useF() {
  if (rest.wait) { wakeUp(); return; }
  if (player.thrown) { thrownKey(player); return; }
  if (player.goto || !can(player, 'ride')) return;   // (already on the way to it)
  if (player.carry) { leaveCarry(); return; } if (player.drive?.plane) { planeInteract(player); return; } if (player.drive) { jeepInteract(player); return; } if (player.mount) { animalInteract(player); return; }
  if (player.sit || player.busy) return;
  if (atTrain() && railInteract(player)) return; if (planes.prompt && planeInteract(player) || jeepInteract(player) || seatsInteract()) return;
  if (/horse/i.test(animals.prompt)) animalInteract(player);
}
// E: everything else (and on foot, the vehicles too). At the wheel, E is the horn (held: see the jeep's driving)
// (Lana walks at your side: what else there is to do comes before talking to her)
function besideHer() { return tg.together.with() && people.near === tg.together.m; }
function useE() {
  if (emoteWheel.open) { closeEmoteWheel(); return; } emoteWheel.key = 'KeyE';   // (whatever wheel comes of it is open while E is held)
  if (rest.wait) { wakeUp(); return; }
  if (player.goto && !shelter.going) return; if (storyInteract(player)) return;
  if (player.sit) { standUp(); return; } if (player.carry) { leaveCarry(); return; } if (player.busy) return; if (player.drive) return;
  if (rest.prompt) { sleep({ player, cam, sky, setTime: h => { setTime(h); showTime(); }, guest: net.state === 'guest', done: () => { vitals.hp = vitals.en = 100; wifeSlept(); toast('Good morning. Day ' + days.n, 4200); if (mayKeep()) save(); } }); return; }
  if (!houses.prompt && stableInteract(player)) return;
  const foot = !player.mount && !houses.prompt;
  if (foot && (bankInteract(player) || shopInteract(player) || chaiInteract(player) || (besideHer() ? bagInteract() || townInteract(player) || meet() : meet() || bagInteract() || townInteract(player)) || jeepWheel() || seatsInteract())) return;
  if ((player.mount || !houses.prompt) && animalInteract(player)) return;
  if (railway.prompt && railInteract(player)) return; if (!interact(player)) openActs();
}
// E by somebody: a word with them, or a joke at their expense (tease.js). A child, and the people of the story, are simply spoken to
const teasable = m => m && !m.cast && m.role !== 'child' && !story.on;
function meet() {
  const m = people.near; if (!m || people.talking || player.mount || player.sit || player.busy) return false; if (!teasable(m)) return peopleInteract(player);
  m.g.hold = Math.max(m.g.hold || 0, 12); m.turnTo = { x: player.pos.x, z: player.pos.z, t: 6 };
  openEmoteWheel([{ icon: '\ud83d\udcac', label: 'Talk', hint: 'pass the time of day', go: () => peopleInteract(player, m) }, { icon: '\ud83d\ude1c', label: 'Tease', hint: 'they may not laugh', go: () => tease(m, player) }], { title: m.name, onClose: () => { m.g.hold = Math.min(m.g.hold, 0.6); } }); return true;
}
// E by a jeep: get in, or make it yours (then it is on your map, and stays)
function jeepWheel() {
  const j = jeepBy(player); if (!j) return false; if (j.npc || j.crewed || j.remote || j.fall || story.on) return jeepInteract(player);
  openEmoteWheel([
    { icon: j.cart ? '\ud83d\udc34' : j.tank ? '\ud83d\udea9' : '\ud83d\ude99', label: 'Drive', hint: 'F', go: () => jeepInteract(player) },
    j.mine ? { icon: '\u2716\ufe0f', label: 'Give it up', hint: 'off your map', go: () => { markMine(j, false); toast('It is not yours any more'); } } : { icon: '\u2691', label: 'Make it yours', hint: 'keeps it on your map', go: () => { markMine(j, true); toast('Yours now: it is on your map, wherever you leave it'); } },
  ], { title: j.mine ? j.cart ? 'Your cart' : j.tank ? 'Your tank' : 'Your jeep' : j.name[0].toUpperCase() + j.name.slice(1) }); return true;
}
// E with nothing before you: a wheel of what else there is to do
function openActs() {
  if (story.on || story.talking || shops.open || bag.open || rest.on) return; const T = tg.together, L = T.m, foot = !player.mount && !player.swimming, far = L ? Math.hypot(L.pos.x - player.pos.x, L.pos.z - player.pos.z) : 1e9;
  openEmoteWheel([
    { icon: '\ud83d\udc0e', label: 'Call your horse', hint: 'it comes from wherever it is', go: () => callHorses(player) },
    { icon: '\ud83c\udf92', label: 'Open your bag', hint: 'B', go: () => toggleBag(player) },
    ...(L && net.state === 'off' && T.mode !== 'bed' && T.mode !== 'seat' && T.mode !== 'held' && far < 40 ? [T.mode === 'with' ? { icon: '\u270b', label: 'Ask Lana to wait here', go: () => tg.tell('wait') } : { icon: '\ud83d\udeb6', label: 'Call Lana to come along', go: () => tg.tell('follow') }] : []),
    { icon: '\ud83d\udd2b', label: guns.out ? 'Put the gun away' : 'Take out your last gun', hint: 'Tab: choose one', go: toggleGun },
    ...(foot ? [{ icon: '\ud83e\uddce', label: shelter.crouch ? 'Stand up' : 'Crouch', hint: 'C', go: () => toggleCrouch(player) }, { icon: '\ud83d\udee1\ufe0f', label: shelter.at ? 'Leave cover' : 'Take cover', hint: 'Q', go: () => toggleCover(player, cam.yaw) }] : []),
    { icon: '\ud83d\uddfa\ufe0f', label: 'Map', hint: 'M', go: openBigMap },
  ], { title: 'What now?' });
}
emoteWheel.onHint = k => toast(`Hold ${k}, lean the mouse to one, and let go`);
$('prompt').onclick = () => { emoteWheel.tapped = true; try { (promptKey === 'F' ? useF : useE)(); } finally { emoteWheel.tapped = false; } };   // (tap it on touch screens)
// The prompt: small; its words fade after a few seconds, its key stays (as long as there is something to do)
let promptKey = 'E', promptT = 0;
function showPrompt(text, key) {
  if (text === shownPrompt && key === promptKey) return;
  const el = $('prompt'), changed = text !== shownPrompt; shownPrompt = text; promptKey = key; el.hidden = !text;
  el.querySelector('kbd').textContent = key; el.querySelector('span').textContent = text; el.setAttribute('aria-label', `${key}: ${text}`);
  if (changed) { el.classList.remove('quiet'); clearTimeout(promptT); promptT = setTimeout(() => el.classList.add('quiet'), 3500); }
}
// a new game begins in bed, beside Lana (not in a room with friends)
function firstMorning() { if (net.state !== 'off' || story.on || !houses.home?.bed) return; playOpening({ player, cam, sky, setTime: h => { setTime(h); showTime(); }, done: () => { toast('Good morning. Lana is on her way down to the kitchen', 4600); if (mayKeep()) save(); } }); }
// joining or opening a room from the title screen goes straight into the valley
{ const prev = net.onChange; net.onChange = () => { prev?.(); if (!started && $('go') && !$('go').disabled && (net.state === 'host' || net.state === 'guest')) start(); }; }
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); sizeAll(); csm.updateFrustums(); });
boot();
