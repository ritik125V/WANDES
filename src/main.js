import * as THREE from 'three';
import { CSM } from 'three/addons/csm/CSM.js';
import { sm } from './core/math.js';
import { loadWorld, world, hAt, fetchWithProgress } from './world/data.js';
import { loadStrip } from './world/textures.js';
import { buildGardens, buildTrails, land, loadHills } from './world/landscape.js';
import { buildFarRanges, updateFarRanges, far } from './world/farRanges.js';
import { buildTown, updateTown, town, townInteract, trekInfo, colliderDebug } from './world/town.js';
import { loadChai, buildChai, updateChai, chaiInteract, chai } from './world/chaiwala.js';
import { buildShops, updateShops, shopInteract, shops } from './world/shops.js';
import { buildPeople, loadPeople, updatePeople, peopleInteract, people, setPlayerBody, setPlayerGender, simPeople } from './world/people.js';
import { buildTerrain, updateTerrain, terrain } from './world/terrain.js';
import { buildSky, setTime, updateSky, sky } from './world/sky.js';
import { buildFlora, updateFlora, windU, treeBoost } from './world/flora.js';
import { buildWater, updateWater } from './world/water.js';
import { buildVegetation, updateVegetation } from './world/vegetation.js';
import { buildFauna, updateFauna } from './world/fauna.js';
import { buildPlants3D, updatePlants3D } from './world/plants3d.js';
import { buildPost, buildViewPost, updatePost, post } from './post.js';
import { player, cam, loadCharacter, setCharacter, setLook, character, playerBodies, updatePlayer, updateCamera, motionDebug, ARMS, teleport, look, sitDown, standUp, toggleView } from './player/player.js';
import { bindInput, input } from './ui/input.js';
import { buildWeather, updateWeather, weather, setWeather, setWeatherMode, setWeatherFreq, setRainDetail, KINDS, showers, spawnShower } from './world/weather.js';
import { buildHouses, updateHouses, houseCamera, houses, interact } from './world/houses.js';
import { buildJeeps, updateJeeps, jeeps, jeepInteract } from './world/jeeps.js';
import { buildAnimals, updateAnimals, animals, animalInteract, callHorses, bringHorses } from './world/animals.js';
import { bindMenu, buildRows, openMenu, closeMenu, toggleMenu, isMenuOpen } from './ui/menu.js';
import { A, initAudio, audioTick, saveAudio, applyAudio, getGust, thunder } from './audio/ambience.js';
import { loadSettings, toQuality, buildSettingsPanel, gpuName } from './ui/settings.js';
import { gpuTier } from './core/gpuTier.js';
import { gpuTimer, measureBudget, formatBudget } from './core/budget.js';
import { openBigMap, closeBigMap, isBigMapOpen, travelToMarker, fmtDist } from './ui/hud.js';
import { nav, updateNav, routeLength, setTarget } from './ui/nav.js';
import { bindWardrobe } from './ui/wardrobe.js';
import { net, initNet, netTick, shareLook, createRoom, joinRoom, leaveRoom } from './net/multiplayer.js';
import { bindPlayTogether } from './ui/playTogether.js';
import { combatTick, tryPunch, vitals, hurtPlayer } from './player/combat.js';
import { toggleEmotes, takeHand, emotesTick, emoteUi, playEmote, emotesOpen } from './player/emotes.js';
import { hitPerson } from './world/people.js';
import { FIGHT } from './world/fight.js';
import { $, toast, status, buildPlaces, bindTravel, zoneInfo, showZone, resetZone, hudTick, buildMap, drawMap, CREDITS } from './ui/hud.js';

const params = new URLSearchParams(location.search);
const TEST = params.has('test');
const IS_TOUCH = matchMedia('(pointer: coarse)').matches;
if (IS_TOUCH) document.body.classList.add('touch');

/* graphics settings (see ui/settings.js) */
// the starting preset comes from a short GPU timing test (core/gpuTier.js), cached per GPU;
// phones and tablets start on Low; if the test cannot run, fall back to guessing from the GPU name
const TIER = IS_TOUCH ? null : gpuTier(gpuName(), params.has('retier'));
const RECOMMENDED = IS_TOUCH ? 'low' : TIER.tier || (/nvidia|geforce|rtx|radeon rx|radeon pro|arc a\d/i.test(gpuName()) ? 'high' : 'medium');
const GFX = loadSettings(params, RECOMMENDED);
GFX.recommended = RECOMMENDED; GFX.tierMs = TIER?.ms;
const Q = toQuality(GFX);

/* renderer, scene, camera */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: true });
renderer.setPixelRatio(Q.pr); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
const gpuT = gpuTimer(renderer);   // GPU time per frame, for the stats readout and the budget check
renderer.shadowMap.enabled = Q.shadowsOn; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.3, 16000);
const clock = new THREE.Clock();
const csm = new CSM({ maxFar: Q.shadowFar, cascades: Q.cascades, mode: 'practical', parent: scene, shadowMapSize: Q.shadow, lightDirection: new THREE.Vector3(-1, -1, -1).normalize(), camera, lightIntensity: 3, lightMargin: 400 });
csm.fade = !!Q.fade;
for (const l of csm.lights) { l.shadow.bias = -0.0002; l.shadow.normalBias = 0.25; l.shadow.autoUpdate = false; }
// near cascade every frame plus exactly one far cascade in rotation: the same cost every frame, so pacing stays even
let shadowFrame = 0, shadowsAll = 2;
function scheduleShadows() {
  shadowFrame++;
  const n = csm.lights.length;
  csm.lights.forEach((l, i) => { l.shadow.needsUpdate = shadowsAll > 0 || i === 0 || i === 1 + shadowFrame % Math.max(1, n - 1); });
  if (shadowsAll > 0) shadowsAll--;
}

let resumed = false, started = false, composer, frameTimes = [], introAng = 0;

async function boot() {
  try {
    status('Loading the world', 0.02);
    await loadWorld(p => status('Loading the world', 0.02 + p * 0.25));
    status('Laying out gardens and trails', 0.27);
    loadHills(); buildGardens(); buildTrails(buildPlaces());
    status('Loading ground textures', 0.28);
    const tb = import.meta.env.BASE_URL + 'assets/';
    const [alb, nrh] = await fetchWithProgress([tb + 'terrain_albedo.jpg', tb + 'terrain_nrh.jpg'], p => status('Loading ground textures', 0.28 + p * 0.2));
    // Low and Medium keep the ground textures at half size: a quarter of the memory and bandwidth
    const tsz = Q.ground >= 2 ? 0 : 1024;
    const tex = { alb: await loadStrip(alb, 6, true, renderer.capabilities.getMaxAnisotropy(), tsz), nrh: await loadStrip(nrh, 6, false, 8, tsz) };
    status('Building the sky', 0.5);
    buildSky(scene, renderer, csm);
    buildFarRanges(scene, Q.trees === 0); const fogBase0 = scene.fog.density; far.fogBase = fogBase0;
    await buildTerrain(scene, csm, tex, renderer, Q.ground);
    status('Growing the forest', 0.55);
    await buildFlora(scene, renderer, csm, p => status('Growing the forest', 0.55 + p * 0.2), Q.trees);
    status('Filling the river', 0.76);
    await buildWater(scene, renderer, camera, Q);
    status('Planting grass and wildflowers', 0.8);
    await buildVegetation(scene, renderer, csm, Q, p => status('Planting grass and wildflowers', 0.8 + p * 0.08));
    await buildPlants3D(scene, csm, Q.plants3d);
    buildFauna(scene);
    buildWeather(scene, Q); weather.onThunder = thunder;
    buildHouses(scene);
    status('Building the hill town', 0.89);
    buildTown(scene, Q.trees === 0); town.onToast = toast; town.onSit = onSit;
    status('Setting up the chai stalls', 0.93); await loadChai(); buildChai(scene); buildShops(scene); shops.onToast = toast; await buildJeeps(scene); jeeps.onToast = toast;
    vitals.onToast = toast; emoteUi.toast = toast;
    // blacking out: you come to at the nearest of the places
    vitals.onBlackout = () => { const P = buildPlaces(); let bi = 0, bd = 1e18; P.forEach((p, i) => { const d = (p.x - player.pos.x) ** 2 + (p.z - player.pos.z) ** 2; if (d < bd) { bd = d; bi = i; } }); travel(bi); toast('You come to at ' + P[bi].name + '. Better keep out of fights for a while.'); }; initNet(scene); net.onToast = toast; buildPeople(scene, Q.trees);
    status('Waking the wanderer', 0.9);
    await loadCharacter(scene, p => status('Waking the wanderer', 0.9 + p * 0.08));
    const places = buildPlaces();
    status('Bringing in the flocks', 0.97);
    try { await buildAnimals(scene, places); animals.onToast = toast; } catch (e) { console.warn('animals', e); }
    bindTravel(i => { travel(i); closeMenu(); });
    bindPlayTogether($('mp'));
    wardrobe = bindWardrobe({ character, setCharacter: pickCharacter, setLook: wearLook });
    buildMap((x, z, name) => { teleport(x, z); bringHorses(player); resetZone(); updateTerrain(0, player.pos, true); updateFlora(0, player.pos, true); toast(name ? 'Travelled to ' + name : 'Travelled'); });
    nav.onArrive = n => toast('You have reached ' + n);
    setTime(+params.get('t') || 18.3); showTime();
    travel(0);
    try {   // after a graphics reload, put the wanderer back where they were
      const r = JSON.parse(sessionStorage.getItem('wl-resume')); sessionStorage.removeItem('wl-resume');
      if (r) { resumed = true; teleport(r.x, r.z); player.yaw = r.yaw; cam.yaw = r.camYaw; setTime(r.tod); showTime(); resetZone(); updateTerrain(0, player.pos, true); updateFlora(0, player.pos, true); }
    } catch (e) { /* no saved place */ }
    bringHorses(player);
    if (params.has('nopost')) { renderer.toneMapping = THREE.AgXToneMapping; composer = { render: () => renderer.render(scene, camera), setSize: () => {} }; buildPost(renderer, scene, camera, Q); }
    else composer = buildPost(renderer, scene, camera, Q);
    updateTerrain(0, camera.position, true); updateFlora(0, camera.position, true); updateSky(0, 0, camera, true);
    status('Preparing shaders', 0.98);
    camera.layers.enable(1);
    try { await renderer.compileAsync(scene, camera); } catch (e) { console.warn(e); }
    status('Ready', 1);
    const go = $('go'); go.disabled = false; go.textContent = 'Enter the valley';
    requestAnimationFrame(frame);
    if (TEST) { start(); window.__wl = { playEmote, toggleEmotes, vitals, tryPunch, hurtPlayer, hitPerson, FIGHT, combatTick, updatePeople, net, createRoom, joinRoom, leaveRoom, motionDebug, ARMS, updatePlayer, jeeps, jeepInteract, setCharacter: pickCharacter, setLook: wearLook, character, people, peopleInteract, simPeople, far, shops, shopInteract, colliders: on => colliderDebug(scene, on), hAt, input, chai, chaiInteract, showers, spawnShower, nav, setTarget, sitDown, standUp, setViewMode: on => setViewMode(on), town, townInteract, animals, animalInteract, callHorses, bringHorses, terrain, weather, setWeather, houses, openBigMap, interact, land, travel, setTime, cam, player, teleport, scene, renderer, camera, world, sky, places, post, csm,
      prof: () => { const o = {}; for (const k in PROF) { const e = PROF[k]; o[k] = [+(e.sum / e.n).toFixed(2), +e.max.toFixed(1)]; delete PROF[k]; } return o; },
      // average and 95th-percentile frame time over n real frames
      budget: runBudget, gpu: () => ({ ok: gpuT.ok, ms: +gpuT.ms.toFixed(2) }),
      bench: (n = 120) => new Promise(res => { const ts = []; let last = performance.now(); const f = () => { const now = performance.now(); ts.push(now - last); last = now; if (ts.length < n) requestAnimationFrame(f); else { ts.sort((a, b) => a - b); res({ avg: +(ts.reduce((a, b) => a + b) / n).toFixed(2), p95: +ts[Math.floor(n * 0.95)].toFixed(2), calls: renderer.info.render.calls, tris: renderer.info.render.triangles }); } }; requestAnimationFrame(f); }) }; }
  } catch (e) {
    console.error(e); const el = $('err'); el.style.display = 'block'; el.textContent = 'Something went wrong building the world: ' + e.message;
  }
}

export function refreshShadows() { shadowsAll = 2; }
function travel(i) { const p = buildPlaces()[i]; if (!p) return; if (sitT) { clearTimeout(sitT); sitT = 0; $('fade').classList.remove('on'); } teleport(p.x, p.z, p.look[0], p.look[1]); bringHorses(player); resetZone(); updateTerrain(0, player.pos, true); updateFlora(0, player.pos, true); }
const fmtTime = t => String(Math.floor(t)).padStart(2, '0') + ':' + String(Math.floor((t % 1) * 60)).padStart(2, '0');

// the wanderer's body changes: nobody about wears the same face or clothes, and the children say didi or bhaiya
let wardrobe = null;
const bodyChanged = () => { setPlayerBody(playerBodies()); setPlayerGender(character.id !== 'soldier' && character.look.g === 'f'); shareLook(); };
async function pickCharacter(id) { await setCharacter(id); bodyChanged(); }
async function wearLook(look) { await setLook(look); bodyChanged(); }
setPlayerGender(character.id !== 'soldier' && character.look.g === 'f');
function start() {
  if (started) return; started = true;
  $('intro').classList.add('gone'); $('hud').classList.add('on');
  cam.tgt.copy(player.pos).y += 1.55; if (!resumed) cam.yaw = player.yaw + Math.PI;
  if (!TEST) { try { initAudio(); A.ctx.resume(); } catch (e) { console.warn(e); } }
  setTimeout(() => $('help').classList.add('hide'), 14000);
  canvas.focus();
  setTimeout(() => loadPeople(playerBodies()), 1500);   // the people come after the start
}

let budgetText = '', budgetBusy = false;
async function runBudget() {
  if (budgetBusy) return null; budgetBusy = true; budgetText = 'measuring each system...';
  try { const r = await measureBudget({ scene, renderer, post, timer: gpuT }); budgetText = formatBudget(r); return r; }
  finally { budgetBusy = false; }
}
let shownPrompt = '', shownWp = '';
// the clock runs unless paused in the menu: a whole day in one real hour (an hour of game time every 2.5 min)
const DAY_SECONDS = 3600;
let timeFlow = (() => { try { return localStorage.getItem('wl-timeflow') !== '0'; } catch (e) { return true; } })(), infoT = 0, info = { trees: 0, flowers: 0, day: 1 };
// test-mode CPU profiler: per-section sum and worst case, read with __wl.prof()
const PROF = {}; let profT = 0;
const mark = TEST ? name => { const n = performance.now(); if (name) { const e = PROF[name] ||= { sum: 0, max: 0, n: 0 }, d = n - profT; e.sum += d; e.n++; if (d > e.max) e.max = d; } profT = n; } : () => {};
function frame() {
  renderer.info.reset();
  mark();
  const rdt = clock.getDelta(), dt = Math.min(rdt, 0.05), t = clock.elapsedTime;
  if (timeFlow && started) { setTime(sky.tod + rdt * 24 / DAY_SECONDS); showTime(); }
  // indoors the camera comes in close and level, so the room is seen and not just the floor
  if (houses.inside > 0.5) { cam.dist = Math.min(cam.dist, 3.4); cam.pitch = Math.min(cam.pitch, 0.22); }
  if (started) { if (!window.__wlHold) updatePlayer(dt, t); if (view.on !== !!player.sit) setViewMode(!!player.sit); updateCamera(dt, camera, t); if (!cam.fpv) houseCamera(camera, cam.tgt); }
  else {
    introAng += dt * 0.035;
    const cx = player.pos.x + Math.cos(introAng) * 8, cz = player.pos.z + Math.sin(introAng) * 8;
    camera.position.set(cx, Math.max(hAt(cx, cz) + 0.8, player.pos.y + 2.2), cz); camera.lookAt(player.pos.x, player.pos.y + 1.3, player.pos.z);
  }
  mark('player');
  updateWeather(dt, t, camera, player);
  // wind: gusts on top of the weather's own strength, stronger on high ground
  const wind = (0.7 + getGust() * 0.8) * (0.55 + 0.9 * weather.l.wind) + sm(60, 250, player.pos.y) * 0.5;
  windU.uWind.value = wind;
  updateTerrain(dt, camera.position); mark('terrain');
  camera.updateMatrixWorld();
  updateFlora(dt, camera.position, false, camera); mark('flora');
  updateVegetation(dt, t, player.pos, camera, wind);
  updatePlants3D(camera);
  updateWater(dt, t, camera);
  updateFauna(dt, t, player.pos, sky.day, camera); mark('vegWaterFauna');
  updateSky(dt, t, camera); updateFarRanges(camera, scene.fog.density, far.fogBase || 0.00062); mark('sky');
  updateHouses(dt, t, player, camera, scene);
  updateTown(dt, t, player, camera);
  updateChai(dt, t, player, camera);
  updateShops(dt, t, player, camera);
  updatePeople(dt, t, player, camera);
  updateNav(dt, t, player, scene);
  // the marker's distance, on screen while one is set
  const wp = nav.target ? `${nav.target.name} \u00b7 ${fmtDist(routeLength())}` : '';
  if (wp !== shownWp) { shownWp = wp; $('wp').hidden = !wp; $('wp').querySelector('span').textContent = wp; }
  updateAnimals(dt, t, player, camera); mark('animals');
  updateJeeps(dt, player, sky.night);
  netTick(rdt);
  if (started) { combatTick(dt); emotesTick(); }
  const pr = player.sit ? 'Stand up' : player.busy ? '' : player.drive ? jeeps.prompt : player.mount ? animals.prompt : houses.prompt || shops.prompt || chai.prompt || people.prompt || town.prompt || jeeps.prompt || animals.prompt;
  if (pr !== shownPrompt) { shownPrompt = pr; $('prompt').hidden = !shownPrompt; $('prompt').querySelector('span').textContent = shownPrompt; }
  csm.update(); scheduleShadows();
  updatePost(camera, sky.sunDir, sky.day);
  // eye adaptation: dusk and night are lifted toward a readable exposure, like a camera or the eye would
  const hl = sky.horizon.r * 0.2126 + sky.horizon.g * 0.7152 + sky.horizon.b * 0.0722;
  // the eye only half adapts to cloud: judge the light as if the sun were only partly hidden,
  // so overcast and storms really do look darker than a clear day
  const key = hl + 0.35 * (sky.sunI / 4.2) * (1 - 0.3 * weather.l.over);          // skylight + direct sun
  // dusk and dawn may open up further than deep night, which should stay night-like
  // under heavy cloud the eye adapts only partly: a storm should still feel dark
  const expCap = (4.5 + 2 * (1 - sky.night)) * (1 - 0.2 * weather.l.storm);
  // stepping into the dark old house, the eye opens up (partly: it should stay dark in there)
  const targetExp = (1 + 0.7 * houses.inside) * Math.min(expCap, Math.max(1, Math.pow(0.85 / Math.max(key, 1e-4), 0.75)));
  renderer.toneMappingExposure += (targetExp - renderer.toneMappingExposure) * Math.min(1, rdt * 1.5);   // real time, not the clamped step
  infoT -= dt;
  if (infoT < 0) {
    infoT = 0.4; const z = zoneInfo(player.pos); info = { ...z, day: sky.day };
    if (started) showZone(z.name, sky.tod, trekInfo(player.pos));
    drawMap(player.pos, player.yaw, cam.yaw);
  }
  hudTick(dt);
  audioTick(dt, info, { player, camera, camYaw: cam.yaw, night: sky.night, rain: weather.l.rain, snow: weather.l.snow, wind: weather.l.wind });
  mark('misc'); gpuT.begin(); (view.on && viewComposer ? viewComposer : composer).render(dt); gpuT.end(); mark('render');
  frameTimes.push(rdt); if (frameTimes.length > 60) frameTimes.shift();
  if (started) view.on ? viewResolution(rdt) : adaptResolution(rdt);
  if ($('stats').classList.contains('on') || TEST) {
    const fps = frameTimes.length / frameTimes.reduce((a, b) => a + b, 0), ri = renderer.info.render;
    window.__scale = renderScale;
    window.__fps = fps;
    const mem = renderer.info.memory;
    $('stats').textContent = `${fps.toFixed(0)} fps  ${Q.label}  ${Math.round(renderScale * 100)}% res` +
      (gpuT.ok ? `\nGPU ${gpuT.ms.toFixed(1)} ms / 16.6` : '') +
      `\n${(ri.triangles / 1e6).toFixed(2)}M tris  ${ri.calls} calls\n${mem.geometries} meshes  ${mem.textures} textures` +
      (budgetText ? `\n\n${budgetText}` : '\n\nB: check each system against its budget');
  }
  requestAnimationFrame(frame);
}
renderer.info.autoReset = false;   // the composer renders several passes: count the whole frame (reset at frame start)

// dynamic resolution: drop render scale when frames run slow, raise it again when there is headroom
let drT = 0, drAcc = 0, drN = 0, drGood = 0, renderScale = Q.pr;
function adaptResolution(rdt) {
  if (params.has('fixedres') || !Q.autoRes) return;
  drAcc += rdt; drN++; drT += rdt;
  if (drT < 0.75) return;
  const avg = drAcc / drN; drT = drAcc = drN = 0;
  let next = renderScale;
  if (avg > 1 / 50) { next = Math.max(Q.minPr, renderScale * (avg > 1 / 30 ? 0.8 : 0.9)); drGood = 0; }
  else if (avg < 1 / 68) { if (++drGood >= 3) { next = Math.min(Q.pr, renderScale * 1.08); drGood = 0; } }
  else drGood = 0;
  if (Math.abs(next - renderScale) > 0.01) setRenderScale(next);
}

/* the bench view: sitting still, the game renders at its best. Supersampled resolution (held
   near 30 fps, which is plenty for a still view), the full set of effects, sharper and longer
   shadows, detailed trees further out. All of it goes back when the wanderer stands up. */
const view = { on: false, saved: null, max: 1.5, min: 1, t: 0, acc: 0, n: 0 };
let viewComposer = null;
function setShadowSize(n) { csm.shadowMapSize = n; for (const l of csm.lights) { l.shadow.mapSize.set(n, n); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } } }
function setViewMode(on) {
  if (on === view.on) return; view.on = on;
  document.body.classList.toggle('viewing', on);
  const dpr = Math.max(1, devicePixelRatio || 1);
  if (on) {
    view.saved = { scale: renderScale, far: csm.maxFar, size: csm.lights[0]?.shadow.mapSize.x || 1024 };
    viewComposer = buildViewPost(renderer, scene, camera);
    view.max = Math.min(2, dpr * 1.5); view.min = Math.max(Q.pr, Math.min(dpr, view.max)); view.t = view.acc = view.n = 0;
    setRenderScale(Math.max(renderScale, Math.min(view.max, dpr * 1.25)));
    if (Q.shadowsOn) { setShadowSize(Math.min(4096, view.saved.size * 2)); csm.maxFar = Math.max(csm.maxFar * 1.5, 420); csm.updateFrustums(); }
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
function onSit(seat) {
  const f = $('fade'); f.classList.add('on');
  clearTimeout(sitT); sitT = setTimeout(() => {
    sitDown(seat); setViewMode(true);
    toast('You sit and take in the view. V: first or third person \u00b7 E or move to stand up');
    setTimeout(() => f.classList.remove('on'), 380);
  }, 280);
}

/* input + toolbar */
bindInput({
  canvas, isActive: () => started && !isMenuOpen() && !isBigMapOpen(),
  onLook: (dx, dy, k) => look(dx, dy, k, clock.elapsedTime),
  onPunch: () => { if (started) tryPunch(); },
  onZoom: s => { cam.dist = Math.min(18, Math.max(2.2, cam.dist * (1 + s * 0.1))); },
  onKey: code => {
    if (code === 'KeyH') $('help').classList.toggle('hide');
    if (code === 'KeyN') toggleSound();
    if (code === 'KeyF') toggleFull();
    if (code === 'KeyU') toggleMusic();
    if (code === 'KeyV') toast(toggleView() ? 'First person' : 'Third person');
    if (code === 'KeyE') { if (player.sit) { standUp(); return; } if (player.busy) return; if (player.drive) { jeepInteract(player); return; } if (!player.mount && !houses.prompt && shopInteract(player)) return; if (!player.mount && !houses.prompt && chaiInteract(player)) return; if (!player.mount && !houses.prompt && peopleInteract(player)) return; if (!player.mount && !houses.prompt && townInteract(player)) return; if (!player.mount && !houses.prompt && jeepInteract(player)) return; if ((player.mount || !houses.prompt) && animalInteract(player)) return; interact(player); }
    if (code === 'KeyC') callHorses(player);
    if (code === 'KeyP') { $('stats').classList.toggle('on'); gfx.refresh(); }
    if (code === 'KeyB' && $('stats').classList.contains('on')) runBudget();
    if (code === 'KeyG') openMenu('graphics');
    if (code === 'KeyR') { tryPunch(); return; }
    if (code === 'KeyX') { toggleEmotes(); return; }
    if (code === 'KeyY') { takeHand(); return; }
    if (code === 'KeyT') { setTime(sky.tod + 1); showTime(); }
    if (code === 'KeyJ') { if (!travelToMarker()) toast('Set a marker on the map first (M)'); }
    if (/^Digit[0-9]$/.test(code) && !shops.open && !player.busy) travel((+code.slice(5) + 9) % 10);
  },
});
function toggleSound() { A.sound = !A.sound; applyAudio(); toast(A.sound ? 'Sound on' : 'Sound off'); saveAudio(); renderSound?.(); }
function toggleMusic() { A.music = !A.music; applyAudio(); toast(A.music ? 'Music on' : 'Music off'); saveAudio(); renderSound?.(); }
function toggleFull() { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => toast('Fullscreen is not available here')); } catch (e) { toast('Fullscreen is not available here'); } }
function setRenderScale(v) { renderScale = v; renderer.setPixelRatio(v); composer?.setSize(innerWidth, innerHeight); viewComposer?.setSize(innerWidth, innerHeight); }
const gfx = buildSettingsPanel({
  current: GFX,
  getFps: () => $('stats').classList.contains('on'),
  onLive: (k, v) => {
    if (k === 'fps') { $('stats').classList.toggle('on', v); renderDisplay?.(); }
    if (k === 'res') { Q.pr = v; Q.minPr = Q.autoRes ? Math.max(0.5, v * 0.6) : v; setRenderScale(v); }
    if (k === 'autoRes') { Q.autoRes = v; Q.minPr = v ? Math.max(0.5, Q.pr * 0.6) : Q.pr; if (!v) setRenderScale(Q.pr); }
    if (k === 'rain') { Q.rain = v; setRainDetail(v); }
  },
  onReload: () => {
    try { sessionStorage.setItem('wl-resume', JSON.stringify({ x: player.pos.x, z: player.pos.z, yaw: player.yaw, camYaw: cam.yaw, tod: sky.tod })); } catch (e) { /* ignore */ }
    toast('Rebuilding the scene…'); setTimeout(() => location.reload(), 300);
  },
});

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
  { key: 'full', label: 'Fullscreen', type: 'seg', opts: [[false, 'Off'], [true, 'On']], hint: 'Also with the F key.' },
  { key: 'help', label: 'Control hints', type: 'seg', opts: [[false, 'Hidden'], [true, 'Shown']], hint: 'The key reminder in the corner. Also with the H key.' },
  { key: 'map', label: 'Map', type: 'seg', opts: [[false, 'Hidden'], [true, 'Shown']] },
  { key: 'fps', label: 'Frame rate counter', type: 'seg', opts: [[false, 'Hidden'], [true, 'Shown']], hint: 'Also with the P key.' },
], k => k === 'full' ? !!document.fullscreenElement : k === 'help' ? !$('help').classList.contains('hide') : k === 'map' ? !$('mapbox').hidden : $('stats').classList.contains('on'),
(k, v) => {
  if (k === 'full' && v !== !!document.fullscreenElement) toggleFull();
  if (k === 'help') $('help').classList.toggle('hide', !v);
  if (k === 'map') $('mapbox').hidden = !v;
  if (k === 'fps') { $('stats').classList.toggle('on', v); gfx.refresh(); }
});
document.addEventListener('fullscreenchange', () => renderDisplay());
$('mControls').innerHTML = `<dl>
  <dt><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dt><dd>Walk (arrow keys work too)</dd>
  <dt><kbd>Shift</kbd></dt><dd>Run</dd>
  <dt><kbd>Space</kbd></dt><dd>Jump; running at a low wall, rail or fence, vault over it (climb over one up to head height)</dd>
  <dt><kbd>X</kbd></dt><dd>Emotes: wave, bow, dance, propose and more. Walk to stop one. In a room, stand next to a friend to hold hands; <kbd>Y</kbd> takes a hand held out to you, and walking apart lets go</dd>
  <dt>Right click or <kbd>R</kbd></dt><dd>Punch. Whoever you hit fights back as long as you stay near where it started: run out of the area to end it. Running, jumping and punching use energy (the yellow bar); stop to get it back. Health (the red bar) comes back slowly when nobody is hurting you.</dd>
  <dt>Mouse</dt><dd>Click the view to look around with the mouse; drag also works. Wheel to zoom.</dd>
  <dt><kbd>E</kbd></dt><dd>Open or close a door; calm a wild horse, get on or off a horse; pet a dog (it follows you)</dd>
  <dt><kbd>C</kbd></dt><dd>Whistle for your horse</dd>
  <dt><kbd>M</kbd></dt><dd>The full map: click a place to set a marker, follow the purple route</dd>
  <dt><kbd>J</kbd></dt><dd>Travel straight to the marker</dd>
  <dt><kbd>V</kbd></dt><dd>First person or third person view</dd>
  <dt><kbd>E</kbd> at a bench</dt><dd>Sit and take in the view (the game draws at its best while you sit)</dd>
  <dt><kbd>1</kbd> – <kbd>8</kbd></dt><dd>Travel to a place</dd>
  <dt><kbd>T</kbd></dt><dd>One hour later (time flows on its own: a whole day in one real hour)</dd>
  <dt><kbd>Esc</kbd></dt><dd>Open or close this menu</dd>
  <dt><kbd>G</kbd></dt><dd>Graphics settings</dd>
  <dt><kbd>N</kbd> / <kbd>U</kbd></dt><dd>Sound / music on or off</dd>
  <dt><kbd>F</kbd></dt><dd>Fullscreen</dd>
  <dt><kbd>H</kbd></dt><dd>Hide the control hints</dd>
  <dt><kbd>P</kbd></dt><dd>Frame rate and performance details</dd>
</dl>`;
// M: the full-screen map (works while it is open too, to close it)
addEventListener('keydown', e => {
  if (e.code === 'KeyF' && isBigMapOpen() && !e.repeat) { e.preventDefault(); e.stopPropagation(); travelToMarker(); return; }
  if (e.code !== 'KeyM' || !started || isMenuOpen() || e.target.tagName === 'INPUT' || e.repeat) return;
  for (const k in input.keys) input.keys[k] = false;
  isBigMapOpen() ? closeBigMap() : openBigMap();
});
bindMenu({
  onEscape: () => { if (isBigMapOpen()) { closeBigMap(); return true; } return false; },
  onOpenChange: open => { if (open) for (const k in input.keys) input.keys[k] = false; wardrobe?.show(open && $('menu').querySelector('[data-tab="who"]').getAttribute('aria-selected') === 'true'); },
  onTabShown: name => { wardrobe?.show(name === 'who' && isMenuOpen()); if (name === 'graphics') gfx.refresh(); if (name === 'world') renderWorld(); if (name === 'sound') renderSound(); if (name === 'display') renderDisplay(); },
});
// releasing the mouse (the browser's own Esc) opens the menu, like a pause screen
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && started && !isMenuOpen() && !isBigMapOpen() && document.hasFocus()) openMenu(); });
$('credits').innerHTML = CREDITS;
$('prompt').onclick = () => { if (player.sit) { standUp(); return; } if (player.busy) return; if (player.drive) { jeepInteract(player); return; } if (!player.mount && !houses.prompt && shopInteract(player)) return; if (!player.mount && !houses.prompt && chaiInteract(player)) return; if (!player.mount && !houses.prompt && peopleInteract(player)) return; if (!player.mount && !houses.prompt && townInteract(player)) return; if (!player.mount && !houses.prompt && jeepInteract(player)) return; if ((player.mount || !houses.prompt) && animalInteract(player)) return; interact(player); };   // (tap it on touch screens)
$('go').addEventListener('click', start);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer?.setSize(innerWidth, innerHeight); viewComposer?.setSize(innerWidth, innerHeight); csm.updateFrustums(); });
boot();
