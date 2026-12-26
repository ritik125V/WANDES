// The animation lab (animations.html): every move the wanderer can make, on a flat test ground with the real obstacles,
// one at a time, in slow motion if need be. Everything touched is the game's own, put down by the code that builds the world
// (town.js buildYard, houses.js, flora.js); only the plain floor, the slope and the pool's bed are the lab's. It runs the game's own code (player.js, contact.js, town.js's colliders,
// jeeps.js, animals.js), so what is right here is right in the game.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { world, hAt, waterAt } from '../world/data.js';
import { N, M, HALF } from '../world/layout.js';
import { land } from '../world/landscape.js';
import { setView } from '../core/facing.js';
import { input, bindInput } from '../ui/input.js';
import * as P from '../player/player.js';
import { combatTick, tryPunch, hurtPlayer, vitals } from '../player/combat.js';
import { EMOTES, playEmote, endEmote } from '../player/emotes.js';
import { PRESETS } from '../player/look.js';
import { buildYard, updateTown, townInteract, town, colliderDebug } from '../world/town.js';
import { houses, buildHouses, updateHouses, interact as houseInteract } from '../world/houses.js';
import { addScan } from '../world/flora.js';
import { loadChai, buildChai, updateChai } from '../world/chaiwala.js';
import { plantBeds } from '../world/beds.js';
import { addJeep, placeJeep, jeepInteract, leaveJeep, updateJeeps, wheelGrip } from '../world/jeeps.js';
import { buildAnimals, addAnimal, animals, animalInteract, updateAnimals, setReins } from '../world/animals.js';

const { player, cam } = P, $ = id => document.getElementById(id), V3 = THREE.Vector3;
// nothing done here is saved over the game's own (your look, where the jeeps stand); only the lab's notes are
const keep = Storage.prototype.setItem, NOTES = 'wl-lab-notes'; Storage.prototype.setItem = function (k, v) { if (k === NOTES) keep.call(this, k, v); };
let notes = {}; try { notes = JSON.parse(localStorage.getItem(NOTES) || '{}') || {}; } catch (e) { }

/* ---------- the ground: flat, a hill and a pool ---------- */
// where each thing stands: across its own lane, walked at from the south (+z)
const X = { open: -76, trunk: -66, parapet: -56, barrier: -46, wall: -34, boulder: -24, stall: -14, park: -4, plank: 4, slab: 12, dog: 22, cabin: 34 }, Z = 6, WALL = 1.45;
const MALL = { x: 12, z: 48 }, RAIL = MALL.z - 7;   // (the square looks north over its railing)
const POOL = { x: 100, z0: 6, z1: 40, w: 9, level: -0.2 }, HILLX = 80;
world.H = new Float32Array(N * N); world.WL = new Float32Array(M * M).fill(-1000); world.MASK = new Uint8Array(M * M * 8);
land.road = new Uint8Array(M * M).fill(255); land.paved = land.road;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
for (let z = -60; z <= 90; z++) for (let x = -90; x <= 130; x++) {
  let h = 0; const px = Math.abs(x - POOL.x);
  if (px < POOL.w + 1) h = -3.2 * ss(POOL.z0, POOL.z0 + 9, z) * (1 - ss(POOL.z1 - 9, POOL.z1, z)) * (1 - ss(POOL.w - 1, POOL.w + 1, px));
  if (Math.abs(x - HILLX) < 6) h = 0.42 * Math.max(0, Math.min(z - 4, 14, 40 - z)) * (1 - ss(4, 6, Math.abs(x - HILLX)));
  if (Math.abs(x - X.wall) < 7 && z >= Z + 1) h = WALL * (1 - ss(4, 6, Math.abs(x - X.wall))) * (1 - ss(14, 22, z));   // (the bank a retaining wall holds up)
  world.H[(z + HALF) * N + x + HALF] = h;
}
for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const x = i * 2 - HALF, z = j * 2 - HALF; if (Math.abs(x - POOL.x) < POOL.w + 1 && z > POOL.z0 && z < POOL.z1) world.WL[j * M + i] = POOL.level; }

/* ---------- drawing ---------- */
const canvas = $('c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.05, 220);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.25;
scene.background = new THREE.Color('#b9c7c4'); scene.fog = new THREE.Fog('#b9c7c4', 35, 110);
{ const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55; }
scene.add(new THREE.HemisphereLight('#eaf4ff', '#7d7462', 0.9));
const sun = new THREE.DirectionalLight('#fff1da', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 }); sun.shadow.normalBias = 0.02; scene.add(sun, sun.target);
{ // a metre grid, so a sliding foot shows
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#8b9186'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#737a70'; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256); g.lineWidth = 1; for (let i = 64; i < 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const geo = new THREE.PlaneGeometry(220, 150, 220, 150).rotateX(-Math.PI / 2).translate(20, 0, 15), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) { p.setY(i, hAt(p.getX(i), p.getZ(i))); uv.setXY(i, p.getX(i), p.getZ(i)); } geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); m.receiveShadow = true; scene.add(m);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#858b80', roughness: 1 })); far.position.y = -3.4; scene.add(far);
  const w = new THREE.Mesh(new THREE.PlaneGeometry(POOL.w * 2 + 2, POOL.z1 - POOL.z0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2f7f93', transparent: true, opacity: 0.42, roughness: 0.08, depthWrite: false })); w.position.set(POOL.x, POOL.level, (POOL.z0 + POOL.z1) / 2); scene.add(w);
}
/* ---------- the game's own things ---------- */
let drawn = [], trunk = null, rock = null, horse, dog, jeep; const horseX = 62, jeepX = 45, jeepZ = -45, openX = X.open, dogX = X.dog;
const CABIN = { kind: 'cabin', x: X.cabin, z: 16, yaw: Math.PI, floor: 0.55, lo: 0, seed: 3 };
async function buildThings() {
  land.houses = [CABIN]; buildHouses(scene);
  drawn = buildYard(scene, { parapet: { x: X.parapet, z: Z + 0.15 }, barrier: { x: X.barrier, z: Z + 0.15 }, wall: { x: X.wall, z: Z, h: WALL }, stall: { x: X.stall, z: Z + 2.5 }, park: { x: X.park, z: Z }, plank: { x: X.plank, z: Z }, slab: { x: X.slab, z: Z }, mall: MALL }, renderer);
  await Promise.all([loadChai().then(() => buildChai(scene)), plantBeds(scene), addScan(scene, 'dead_tree_trunk_02', 'trunk', X.trunk, Z + 0.4, 4.2).then(o => { trunk = o; }), addScan(scene, 'boulder_01', 'stone', X.boulder, Z + 1, 2.6).then(o => { rock = o; })]);
  for (const d of drawn) { d.i = d.m.clone().invert(); d.c = new V3().setFromMatrixPosition(d.m); d.r = Math.hypot(...d.h); }
}
const seatNear = (x, z) => town.seats.reduce((b, q) => !b || Math.hypot(q.x - x, q.z - z) < Math.hypot(b.x - x, b.z - z) ? q : b, null);
const sit = q => player.walkToSeat(q, () => P.sitDown(q)); town.onSit = sit; houses.onTouch = town.onTouch = P.touch;

/* ---------- a script for each move, in game time ---------- */
animals.onTouch = P.touch;
let sim = 0, waits = [], run = 0;
class Stop extends Error { }
function until(f, max = 8) { const id = run, end = sim + max; return new Promise((res, rej) => waits.push({ id, test: () => sim >= end || f(), res, rej })); }
const wait = s => until(() => false, s);
const hold = (...k) => { for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft']) input.keys[c] = k.includes(c); };
const space = async (n = 1) => { for (let i = 0; i < n; i++) { dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); input.keys.Space = false; await wait(0.03); } };
const place = (x, z, yaw = 0, y = null) => { P.teleport(x, z, x + Math.sin(yaw), z + Math.cos(yaw)); player.yaw = yaw; cam.yaw = yaw + Math.PI; if (y != null) player.pos.y = y; aim(yaw); };
// the view goes with the way the move faces (once, as it begins: after that it is yours to turn)
let fresh = false; const aim = yaw => { if (fresh) { view.base = yaw; view.yaw = VIEWS[view.pre][0] + yaw; fresh = false; } };
// at a thing across the way at `face`, going along dir (+1 south to north in the lanes, -1 out over the Mall's railing)
const over = (x, face, how, run = true, from = 7, dir = 1) => async () => {
  place(x, face - dir * from, dir > 0 ? 0 : Math.PI); await wait(0.4); hold(...(run ? ['KeyW', 'ShiftLeft'] : ['KeyW'])); await until(() => (player.pos.z - face) * dir > -how);
  await space(2); await until(() => player.vault, 1.2); await until(() => !player.vault, 4); await wait(run ? 0.7 : 0.4); hold(); await wait(1.4);
};
const sitOn = (q, dx, dz, yaw) => async () => { const b = seatNear(...q); aim(b.yaw); place(b.x + dx, b.z + dz, yaw); await wait(0.4); sit(b); await until(() => player.sit, 9); await wait(3.4); P.standUp(); await wait(1.4); };
const on = () => { place(horseX + 1.9, 3.4, -Math.PI / 2); }, ahead = () => { cam.yaw = Math.PI; };
const rideAt = (x, z) => { place(x, z); horse.pos.set(x, hAt(x, z), z); horse.yaw = 0; player.mount = horse; animals.ridden = horse; ahead(); };
const MOVES = [
  ['Walking and running', [
    ['Stand', 'Weight, breath and a look round', async () => { place(openX, 0); await wait(8); }],
    ['Walk', 'Sets off, walks, stops', async () => { place(openX, -4); await wait(0.5); hold('KeyW'); await wait(5); hold(); await wait(1.8); }],
    ['Run and pull up', 'Jog, run, sprint, then a real stop', async () => { place(openX, -20); await wait(0.4); hold('KeyW', 'ShiftLeft'); await wait(6); hold(); await wait(2); }],
    ['Turn round', 'Feet step round before setting off', async () => { place(openX, 0); await wait(0.5); hold('KeyS'); await wait(2.6); hold(); await wait(1); hold('KeyW'); await wait(2.6); hold(); await wait(1); }],
    ['Uphill', 'Short steps, body bent to the slope', async () => { place(HILLX, 1); await wait(0.4); hold('KeyW'); await wait(10); hold(); await wait(1.4); }],
    ['Downhill', 'Soft knees, held back', async () => { place(HILLX, 25); await wait(0.4); hold('KeyW'); await wait(9); hold(); await wait(1.4); }],
    ['Limp', 'Badly hurt', async () => { place(openX, -2); player.limp = true; await wait(0.4); hold('KeyW'); await wait(5); hold(); await wait(1.5); }],
  ]],
  ['Round what is in the way', [
    ['Round a boulder', 'Straight at it, off centre', async () => { place(X.boulder + 0.3, Z - 5); await wait(0.3); hold('KeyW'); await wait(7.5); hold(); await wait(1); }],
    ['Round a boulder, running', 'Turns earlier the faster he goes', async () => { place(X.boulder - 0.3, Z - 9); await wait(0.3); hold('KeyW', 'ShiftLeft'); await wait(4); hold(); await wait(1.4); }],
    ['Round the horse', 'Head to tail', async () => { place(horseX + 0.1, -4); await wait(0.3); hold('KeyW'); await wait(7.5); hold(); await wait(1); }],
    ['Round the jeep', 'The long way of it', async () => { place(jeepX + 0.3, jeepZ - 6); await wait(0.3); hold('KeyW'); await wait(9); hold(); await wait(1); }],
    ['Round a park bench', 'Walking: round it. Running: Space jumps it', async () => { place(X.park + 0.3, Z - 5); await wait(0.3); hold('KeyW'); await wait(7); hold(); await wait(1); }],
    ['Stopped by a long wall', 'No way round: he stops', async () => { place(X.wall, Z - 4); await wait(0.3); hold('KeyW'); await wait(4.5); hold(); await wait(1); }],
    ['Horse: round a boulder', 'At a trot', async () => { rideAt(X.boulder + 0.3, -10); await wait(1.6); hold('KeyW'); await wait(7); hold(); await wait(1.5); }],
  ]],
  ['Jumping and climbing', [
    ['Jump on the spot', 'Knees load, spring, land', async () => { place(openX, 0); await wait(0.7); await space(); await wait(2.2); }],
    ['Running jump', 'A long low leap', async () => { place(openX, -8); await wait(0.3); hold('KeyW', 'ShiftLeft'); await wait(2); await space(); await wait(1.6); hold(); await wait(1.4); }],
    ['Over a fallen trunk', 'The forest floor\u2019s', over(X.trunk, Z - 0.1, 1.7)],
    ['Over the road\u2019s parapet', 'Black and white, 55 cm', over(X.parapet, Z, 1.9)],
    ['Over a steel barrier', 'On the bends, 78 cm', over(X.barrier, Z, 1.9)],
    ['Over the Mall\u2019s railing', 'Green iron, 98 cm', over(MALL.x + 3.6, RAIL, 1.9, true, 6, -1)],
    ['Over a park bench', 'From behind, over its back', over(X.park, Z - 0.36, 1.9)],
    ['Over a trek bench', 'Planks on log legs', over(X.plank, Z - 0.33, 1.9)],
    ['Over a stone bench', 'High on the trek', over(X.slab, Z - 0.49, 1.9)],
    ['Over a tapri bench', 'Low, no back', async () => { const b = seatNear(MALL.x - 7.6, MALL.z + 0.6); place(b.x + 3.7, b.z, -Math.PI / 2); await wait(0.4); hold('KeyW', 'ShiftLeft'); await until(() => player.pos.x < b.x + 2); await space(2); await until(() => player.vault, 1.2); hold(); await until(() => !player.vault, 4); await wait(1.4); }],
    ['Up a retaining wall', 'Stone, 1.6 m, the bank behind it', over(X.wall, Z, 0.95, false, 4)],
    ['Up a boulder', 'Hands on the rock', async () => { const r = rock.r; await over(X.boulder, Z + 1 - r, 0.95, false, 4)(); }],
    ['Onto the tea hut\u2019s roof', 'Shingles, sloping, 2.4 m', over(X.stall - 2.1, Z + 0.35, 0.95, false, 4)],
    ['Drop from the stall\u2019s roof', 'Steps off the front edge', async () => { place(X.stall - 2.1, Z + 1.6, Math.PI, 2.6); await wait(0.7); hold('KeyW'); await until(() => !player.ground); hold(); await wait(2.4); }],
    ['Hard landing', 'A long fall', async () => { place(openX, 0); player.pos.y = 6; player.ground = false; player.vy = 0; await until(() => player.ground, 3); await wait(2.4); }],
  ]],
  ['Touching things', [
    ['Sit on a park bench', 'From the front', sitOn([X.park, Z], 1.2, 2.2, Math.PI)],
    ['Sit, coming from behind', 'Round the end of the bench', sitOn([X.park, Z], 0.4, -2.4, 0)],
    ['Sit on a trek bench', 'Planks on log legs', sitOn([X.plank, Z], 1.2, 2.2, Math.PI)],
    ['Sit on a stone bench', 'High on the trek', sitOn([X.slab, Z], 1.2, 2.2, Math.PI)],
    ['Sit on the Mall', 'Facing the lake', sitOn([MALL.x, MALL.z - 5.8], 1.2, -0.7, Math.PI / 2)],
    ['Sit at the tea stall', 'The bench for a glass of tea', sitOn([MALL.x - 7.6, MALL.z + 0.6], -0.7, 1.6, Math.PI)],
    ['Walk at a bench', 'Goes round its end', async () => { place(X.park, Z - 3); await wait(0.4); hold('KeyW'); await wait(3); hold(); await wait(1); }],
    ['Walk up to the stall', 'Between the chairs, past the counter', async () => { place(X.stall + 1, Z - 3); await wait(0.4); hold('KeyW'); await wait(3); hold(); await wait(1); }],
    ['Open the cabin\u2019s door', 'Hand on the door, then in', async () => { const d = houses.list[0].doors[0]; d.open = d.target = 0; place(X.cabin + 1.15, CABIN.z - 3.4, 0, CABIN.floor); await wait(0.7); houseInteract(player); await wait(2.4); hold('KeyW'); await wait(1.4); hold(); await wait(0.8); }],
    ['Ring the temple bell', 'Reaches up', async () => { const b = town.bells[0]; place(b.x + 0.15, b.z - 1.9); await wait(0.7); town.near = b; townInteract(player); await wait(4); }],
    ['Pet the dog', 'Crouches, hand to its head', async () => { place(dogX, 3.1); dog.pos.set(dogX, 0, 4); dog.yaw = Math.PI; dog.tamed = false; dog.hold = 9; await wait(0.6); animalInteract(player); dog.tamed = false; await wait(3); }],
  ]],
  ['Riding and driving', [
    ['Get on the horse', 'Walks to its side, swings up', async () => { on(); await wait(0.5); animalInteract(player); await until(() => player.mount, 6); await wait(2.6); }],
    ['Ride the horse', 'Walk, then gallop', async () => { on(); await wait(0.2); player.mount = horse; animals.ridden = horse; ahead(); await wait(1.2); hold('KeyW'); await wait(2.5); hold('KeyW', 'ShiftLeft'); await wait(3); hold(); await wait(2.5); }],
    ['Horse: turn at a gallop', 'Leans in, neck and tail follow', async () => { on(); await wait(0.2); player.mount = horse; animals.ridden = horse; ahead(); await wait(1.4); hold('KeyW', 'ShiftLeft'); await wait(2.6); hold('KeyA', 'ShiftLeft'); await wait(1.6); hold('KeyW', 'ShiftLeft'); await wait(1.6); hold(); await wait(1.5); }],
    ['Horse: jump', 'Forelegs folded, hind legs after', async () => { on(); await wait(0.2); player.mount = horse; animals.ridden = horse; ahead(); await wait(1.4); hold('KeyW', 'ShiftLeft'); await wait(2.6); await space(); await wait(2.2); hold(); await wait(1.8); }],
    ['Horse: over the barrier', 'Takes off where it clears it', async () => { rideAt(X.barrier, -22); await wait(1.6); hold('KeyW', 'ShiftLeft'); await until(() => horse.pos.z > Z - 8, 6); await space(); await wait(2.6); hold(); await wait(1.6); }],
    ['Horse: refuse a wall', 'Too high: it stops and goes up', async () => { rideAt(X.wall, -22); await wait(1.6); hold('KeyW', 'ShiftLeft'); await until(() => horse.pos.z > Z - 6, 6); await space(); hold(); await wait(3.2); }],
    ['Horse: rear', 'Space, standing still', async () => { on(); await wait(0.1); player.mount = horse; animals.ridden = horse; await wait(1.5); await space(); await wait(3.4); }],
    ['Horse: up the hill', 'Each hoof on the slope', async () => { rideAt(HILLX, 1); await wait(1.6); hold('KeyW'); await wait(7); hold(); await wait(1.5); }],
    ['Horse: looks at you', 'Head and ears follow, then a shake and a paw', async () => { const h = horse; place(horseX + 3, 6, Math.PI); hold('KeyA'); await wait(1.6); hold(); await wait(1.4); h.layer.start('shake'); await wait(1.8); h.layer.start('paw'); await wait(3); }],
    ['Get off the horse', 'Down on its left', async () => { on(); await wait(0.1); player.mount = horse; animals.ridden = horse; await wait(1.6); animalInteract(player); await wait(2); }],
    ['Get into the jeep', 'To the door side and in', async () => { place(jeepX + 2.5, jeepZ + 1.2, -Math.PI / 2); await wait(0.5); jeepInteract(player); await until(() => player.drive, 6); await wait(2.4); }],
    ['Drive and steer', 'Hands stay on the wheel', async () => { place(jeepX + 2, jeepZ, -Math.PI / 2); await wait(0.1); player.drive = jeep; await wait(1.3); hold('KeyW', 'KeyA'); await wait(1.6); hold('KeyW', 'KeyD'); await wait(2.6); hold('KeyW', 'KeyA'); await wait(1.4); hold('KeyS'); await until(() => jeep.speed < 0.3, 4); hold(); await wait(0.8); }],
    ['Get out of the jeep', 'Down on the driver\u2019s side', async () => { place(jeepX + 2, jeepZ, -Math.PI / 2); await wait(0.1); player.drive = jeep; await wait(1.5); leaveJeep(player); await wait(1.8); }],
  ]],
  ['Water', [
    ['Wade in and swim', 'From the shallows to a stroke', async () => { place(POOL.x, 4); await wait(0.3); hold('KeyW'); await wait(14); hold(); await wait(1.5); }],
    ['Tread water', 'Upright, head out', async () => { place(POOL.x, 22); await wait(6); }],
    ['Swim', 'Breaststroke', async () => { place(POOL.x, 16); await wait(1); hold('KeyW'); await wait(8); hold(); await wait(1.6); }],
    ['Swim hard', 'Faster stroke', async () => { place(POOL.x, 15); await wait(0.5); hold('KeyW', 'ShiftLeft'); await wait(6); hold(); await wait(1.6); }],
  ]],
  ['Fighting', [
    ['Punches', 'Right, then left', async () => { place(openX, 0); await wait(0.6); for (let i = 0; i < 4; i++) { vitals.en = 100; tryPunch(); await wait(0.75); } await wait(1); }],
    ['Taking a blow', 'Head or body', async () => { place(openX, 0); await wait(0.6); hurtPlayer(6, { x: openX, z: 1 }); await wait(2); }],
    ['Knocked out', 'Falls and lies', async () => { place(openX, 0); await wait(0.6); player.knockedOut = true; P.playMove('knockedOut', 0.9, 1.25, null, true); await wait(4); }],
  ]],
  ['Emotes', () => EMOTES.filter(e => P.hasMove(e.id)).map(e => [e.label, 'Emote', async () => { place(openX, 0); await wait(0.5); playEmote(e.id); await wait(5); endEmote(); await wait(0.8); }])],
];
const flat = []; let cur = null, playing = true, speed = 1, looping = true, free = false;
function reset() {
  hold(); input.consumeJump(); if (player.mount) setReins(player.mount, null); if (animals.ridden) animals.ridden = null; if (horse) setReins(horse, null);
  Object.assign(player, { mount: null, drive: null, sit: null, carry: null, busy: null, vault: null, goto: null, touch: null, emote: null, knockedOut: false, limp: false, landT: 0, leap: null, vy: 0, speed: 0, ground: true, swimming: false, sitView: false }); P.stopMove(); cam.fpv = false; vitals.hp = vitals.en = 100; if (houses.list[0]) for (const d of houses.list[0].doors) d.open = d.target = 0;
  if (horse) { horse.pos.set(horseX, 0, 3); horse.yaw = 0; horse.speed = 0; horse.hop = horse.vy = 0; horse.plan = horse.once = null; horse.hold = 1e6; horse.state = 'idle'; } if (dog) { dog.pos.set(dogX, 0, 4); dog.speed = 0; dog.hold = 1e6; dog.state = 'sit'; } if (jeep) placeJeep(jeep, jeepX, jeepZ, 0);
}
function stop() { run++; for (const w of waits) w.rej(new Stop()); waits = []; }
async function start(m) {
  stop(); reset(); fresh = m !== cur; cur = m; const id = run; slip.sum = slip.t = 0; best.L = best.R = null; sink.max = 0; sink.at = ''; show();
  try { do { reset(); t0run = sim; await m.go(); } while (looping && id === run); } catch (e) { if (!(e instanceof Stop)) { console.error(e); $('rWhat').textContent = 'This one stopped: ' + e.message; } }
}

/* ---------- the numbers: is it touching what it should? ---------- */
let t0run = 0; const slip = { sum: 0, t: 0, last: {} }, best = { L: null, R: null }, _a = new V3(), _b = new V3();
function measure(dt) {
  const Y = P.bodyLayer(); if (!Y) return;
  for (const s of ['L', 'R']) {
    const f = Y.leg[s][2].getWorldPosition(new V3()), l = slip.last[s], low = player.ground && !player.swimming && !player.mount && !player.drive && !player.sit && !player.vault && f.y - P.footGround(f.x, f.z, player.pos.y + 0.5) < 0.14;
    if (low && l && f.distanceTo(l) < 1) { slip.sum += Math.hypot(f.x - l.x, f.z - l.z); slip.t += dt; } slip.last[s] = low ? f : null;
    best[s] = contactOf(Y, s);
  }
  sinking(Y);
}
// how far the body is inside what is drawn: bones as round limbs, against every box and post of the yard
const sink = { now: 0, max: 0, at: '', cap: null }, LIMBS = [['Head', 'Head', 0.09], ['Pelvis', 'Spine2', 0.1], ['Spine2', 'Neck', 0.09]]; for (const q of ['L', 'R']) LIMBS.push([q + '_UpperArm', q + '_Forearm', 0.045], [q + '_Forearm', q + '_Hand', 0.035], [q + '_Thigh', q + '_Calf', 0.065], [q + '_Calf', q + '_Foot', 0.045], [q + '_Foot', q + '_Toe0', 0.035]);
function sinking(Y) {
  if (sink.root !== Y.root) { sink.root = Y.root; sink.cap = LIMBS.map(([a, b, r]) => [Y.root.getObjectByName('Bip01_' + a), Y.root.getObjectByName('Bip01_' + b), r, a]).filter(c => c[0] && c[1]); }
  sink.now = 0; const near = drawn.filter(d => d.c.distanceTo(player.pos) < d.r + 1.8); if (!near.length) return; const a = new V3(), b = new V3(), p = new V3();
  for (const [A, B, r, name] of sink.cap) { A.getWorldPosition(a); B.getWorldPosition(b); for (let k = 0; k <= 4; k++) { p.lerpVectors(a, b, k / 4); for (const d of near) {
    if (p.distanceTo(d.c) > d.r + r) continue; _a.copy(p).applyMatrix4(d.i); const x = Math.abs(_a.x) - d.h[0], y = Math.abs(_a.y) - d.h[1], z = Math.abs(_a.z) - d.h[2];
    const out = Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)), dep = r - (out > 0 ? out : Math.max(x, y, z)); if (dep > sink.now) sink.now = dep; if (dep > sink.max) { sink.max = dep; sink.at = name + '@' + (sim - t0run).toFixed(2); sink.box = d.h.map(v => +(v * 2).toFixed(2)) + ' p ' + [p.x, p.y, p.z].map(v => v.toFixed(2)) + ' box ' + [d.c.x, d.c.y, d.c.z].map(v => v.toFixed(2)); } } } }
}
// how far the palm is from what it is meant to hold (null: holding nothing)
function contactOf(Y, s) {
  const want = player.drive ? wheelGrip(player.drive, s, _b) : Y.w[s] > 0.5 ? _b.copy(Y.at[s]) : null; if (!want) return null;
  const h = Y.arm[s][2].getWorldPosition(_a), k = Y.fingers[s][0].getWorldPosition(new V3()); return Math.min(h.lerp(k, 0.8).distanceTo(want), 9);
}
const cell = (v, good, unit, d = 0) => v == null ? ['holding nothing', ''] : [v.toFixed(d) + ' ' + unit, v <= good ? 'good' : 'bad'];
function numbers() {
  const mode = player.vault ? player.vault.kind || 'vault' : player.mount ? 'riding' : player.drive ? 'driving' : player.sit ? 'sitting' : player.swimming ? 'swimming' : !player.ground ? 'in the air' : player.speed > 0.2 ? 'moving' : 'standing';
  const rows = [['Doing', [mode, '']], ['Speed', [Math.abs(player.speed).toFixed(1) + ' m/s', '']], ['Left hand off by', cell(best.L && best.L * 100, 8, 'cm')], ['Right hand off by', cell(best.R && best.R * 100, 8, 'cm')], ['Into the object', [(sink.now * 100).toFixed(0) + ' cm, most ' + (sink.max * 100).toFixed(0), sink.max < 0.05 ? 'good' : 'bad']], ['Foot slip', cell(slip.t > 0.2 ? slip.sum / slip.t : 0, 0.2, 'm/s', 2)]];
  $('rNums').innerHTML = rows.map(([k, [v, c]]) => `<dt>${k}</dt><dd class="${c}">${v}</dd>`).join('');
}
const marks = ['L', 'R', 'fL', 'fR'].map((k, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(i < 2 ? 0.035 : 0.045, 14, 10), new THREE.MeshBasicMaterial({ color: i < 2 ? '#ff4f9a' : '#37e07b', depthTest: false, transparent: true, opacity: 0.85 })); m.renderOrder = 9; m.visible = false; scene.add(m); return m; });
let edges = false, bones = null, dots = false, showBones = false;
function overlay() {
  const Y = P.bodyLayer(); if (!Y) return;
  ['L', 'R'].forEach((s, i) => { marks[i].visible = dots && Y.w[s] > 0.3; marks[i].position.copy(Y.at[s]); const f = Y.foot[s]; marks[i + 2].visible = dots && f.on; marks[i + 2].position.copy(f.p); });
  if (showBones && bones?.root !== Y.root) { bones?.removeFromParent(); bones = new THREE.SkeletonHelper(Y.root); bones.material.depthTest = false; scene.add(bones); } if (bones) bones.visible = showBones;
}

/* ---------- the view ---------- */
const view = { yaw: -1.2, pitch: 0.16, dist: 4.2, tgt: new V3(0, 1, 0), pre: 'Side' };
const VIEWS = { Side: [-1.45, 0.12, 4.2], Front: [0.35, 0.12, 3.8], Back: [Math.PI - 0.35, 0.2, 4], Hands: [-0.95, 0.35, 1.7], Feet: [-1.4, 0.06, 1.8] };   // (yaw from the way the body faces)
function look(dt) {
  const Y = P.bodyLayer(); if (!Y) return; const hip = (Y.hip || Y.root).getWorldPosition(new V3()), want = hip.clone();
  if (view.pre === 'Hands') { Y.arm.L[2].getWorldPosition(_a); Y.arm.R[2].getWorldPosition(_b); want.addVectors(_a, _b).multiplyScalar(0.5); } else if (view.pre === 'Feet') { Y.leg.L[2].getWorldPosition(_a); Y.leg.R[2].getWorldPosition(_b); want.addVectors(_a, _b).multiplyScalar(0.5); }
  if (view.tgt.distanceTo(want) > 5) view.tgt.copy(want); else view.tgt.lerp(want, 1 - Math.exp(-10 * dt));
  const big = player.drive || player.mount ? 1.45 : 1, d = view.dist * big, cp = Math.cos(view.pitch);
  camera.position.set(view.tgt.x + Math.sin(view.yaw) * cp * d, Math.max(view.tgt.y + Math.sin(view.pitch) * d, hAt(view.tgt.x, view.tgt.z) + 0.08), view.tgt.z + Math.cos(view.yaw) * cp * d); camera.lookAt(view.tgt);
  sun.position.set(view.tgt.x - 7, view.tgt.y + 13, view.tgt.z - 6); sun.target.position.copy(view.tgt);
}
const setPre = n => { view.pre = n; const [y, p, d] = VIEWS[n]; view.yaw = y + (view.base || 0); view.pitch = p; view.dist = d; for (const b of $('views').querySelectorAll('button')) b.setAttribute('aria-pressed', b.textContent === n); };
let drag = null; canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); }); canvas.addEventListener('pointerup', () => { drag = null; });
canvas.addEventListener('pointermove', e => { if (!drag) return; view.yaw -= (e.clientX - drag[0]) * 0.006; view.pitch = Math.min(1.4, Math.max(-0.2, view.pitch + (e.clientY - drag[1]) * 0.005)); drag = [e.clientX, e.clientY]; });
canvas.addEventListener('wheel', e => { view.dist = Math.min(14, Math.max(0.8, view.dist * (1 + Math.sign(e.deltaY) * 0.1))); e.preventDefault(); }, { passive: false });

/* ---------- time ---------- */
function advance(dt) {
  sim += dt; for (const w of waits.slice()) if (w.id === run && w.test()) { waits.splice(waits.indexOf(w), 1); w.res(); }
  if (free) cam.yaw = view.yaw;
  setView(player.pos.x, player.pos.z, Math.sin(player.yaw), Math.cos(player.yaw));   // (what is in front of the body can be used)
  P.updatePlayer(dt, sim); combatTick(dt); updateAnimals(dt, sim, player, camera); if (jeep) updateJeeps(dt, player, 0);
  updateTown(dt, sim, player, camera); updateHouses(dt, sim, player, camera, scene); updateChai(dt, sim, player, camera); scene.environmentIntensity *= 0.55;
  scene.updateMatrixWorld(true); measure(dt);
}
let last = 0, numT = 0;
function frame(t) {
  requestAnimationFrame(frame); const real = Math.min(0.05, (t - last) / 1000 || 0); last = t;
  if (playing && real) { let left = real * speed; while (left > 1e-5) { const d = Math.min(left, 1 / 50); advance(d); left -= d; } }
  look(real); overlay(); if ((numT -= real) < 0) { numT = 0.12; numbers(); }
  const w = canvas.clientWidth, h = canvas.clientHeight; if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  renderer.render(scene, camera);
}

/* ---------- the panel ---------- */
const press = (b, v) => b.setAttribute('aria-pressed', !!v);
function show() {
  for (const m of flat) { press(m.b, m === cur); m.dot.className = notes[m.name]?.mark || ''; } if (!cur) return;
  $('rName').textContent = free ? 'Playing it yourself' : cur.name; $('rWhat').textContent = free ? 'All the obstacles are here, side by side' : cur.what; const n = notes[cur.name] || {}; press($('ok'), n.mark === 'good'); press($('no'), n.mark === 'bad'); if (document.activeElement !== $('note')) $('note').value = n.note || ''; $('hint').hidden = !free;
}
const saveNote = c => { notes[cur.name] = { ...notes[cur.name], ...c }; localStorage.setItem(NOTES, JSON.stringify(notes)); show(); };
function panel() {
  for (const [title, list] of MOVES) { const items = typeof list === 'function' ? list() : list; if (!items.length) continue; const h = document.createElement('h2'); h.textContent = title; $('list').append(h);
    for (const [name, what, go] of items) { const b = document.createElement('button'), dot = document.createElement('i'), m = { name, what, go, b, dot }; b.append(name, dot); b.onclick = () => { setFree(false); setPlay(true); start(m); history.replaceState(null, '', '#' + encodeURIComponent(name)); b.blur(); }; $('list').append(b); flat.push(m); } }
  $('edges').onclick = () => { edges = !edges; press($('edges'), edges); colliderDebug(scene, edges); $('edges').blur(); };
  for (const v of [0.1, 0.25, 0.5, 1]) { const b = document.createElement('button'); b.textContent = v + 'x'; press(b, v === speed); b.onclick = () => { speed = v; for (const o of $('speeds').querySelectorAll('button')) press(o, o === b); b.blur(); }; $('speeds').append(b); }
  for (const n in VIEWS) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { setPre(n); b.blur(); }; $('views').append(b); } setPre('Side');
  $('play').onclick = () => { setPlay(!playing); $('play').blur(); }; $('again').onclick = () => { setFree(false); start(cur); $('again').blur(); }; $('step').onclick = () => { setPlay(false); advance(1 / 60); $('step').blur(); };
  $('loop').onclick = () => { looping = !looping; press($('loop'), looping); $('loop').blur(); };
  $('fix').onclick = () => { P.contactOpts.on = !P.contactOpts.on; press($('fix'), P.contactOpts.on); $('fix').textContent = P.contactOpts.on ? 'Contact on' : 'Contact off'; slip.sum = slip.t = 0; $('fix').blur(); };
  $('dots').onclick = () => { dots = !dots; press($('dots'), dots); $('dots').blur(); }; $('bones').onclick = () => { showBones = !showBones; press($('bones'), showBones); $('bones').blur(); };
  $('who').onclick = async () => { const g = P.character.look.g === 'f' ? 'm' : 'f', mine = g === own.g ? own : PRESETS.find(p => /^Female/.test(p.outfit) === (g === 'f')); $('who').disabled = true; stop(); reset(); try { await P.setLook({ ...mine, g }); } finally { $('who').disabled = false; $('who').textContent = g === 'f' ? 'Man' : 'Woman'; start(cur); } };
  $('free').onclick = () => { setFree(!free); if (free) { stop(); reset(); place(X.parapet, 0); show(); setPlay(true); } else start(cur); $('free').blur(); };
  $('ok').onclick = () => saveNote({ mark: notes[cur.name]?.mark === 'good' ? '' : 'good' }); $('no').onclick = () => saveNote({ mark: notes[cur.name]?.mark === 'bad' ? '' : 'bad' }); $('note').onchange = e => saveNote({ note: e.target.value.trim() }); $('note').onkeydown = e => e.stopPropagation();
  $('copy').onclick = async () => { const t = flat.filter(m => notes[m.name]?.mark || notes[m.name]?.note).map(m => `${m.name}: ${notes[m.name].mark === 'good' ? 'looks good' : notes[m.name].mark === 'bad' ? 'needs work' : ''} ${notes[m.name].note || ''}`.trim()).join('\n'); let ok = !!t; if (t) try { await navigator.clipboard.writeText(t); } catch (e) { ok = false; } $('copy').textContent = !t ? 'No notes yet' : ok ? 'Copied' : 'Could not copy'; setTimeout(() => { $('copy').textContent = 'Copy notes'; }, 1500); };
}
const setPlay = v => { playing = v; $('play').textContent = v ? 'Pause' : 'Play'; }, setFree = v => { free = v; press($('free'), v); hold(); };
function useE() {   // (playing it yourself: E, the nearest thing)
  if (player.goto) return; if (player.sit) return P.standUp(); if (player.drive) return leaveJeep(player); if (player.mount) return animalInteract(player);
  houseInteract(player) || townInteract(player) || jeepInteract(player) || animalInteract(player);
}
let own = null;
(async () => {
  try {
    bindInput({ canvas: $('dummy'), isActive: () => true, onLook() { }, onZoom() { }, onPunch() { }, onKey: c => { if (free && c === 'KeyE') useE(); } });
    await P.loadCharacter(scene); own = { ...P.character.look }; $('who').textContent = own.g === 'f' ? 'Man' : 'Woman';
    $('wait').textContent = 'Building the Mall, the stall, the cabin and the rest';
    await Promise.all([buildThings(), buildAnimals(scene, [{ x: 0, z: 0 }]).then(() => { horse = addAnimal('horse', 'bay', horseX, 3, 0, true); dog = addAnimal('dog', null, dogX, 4, Math.PI); }), addJeep(scene, jeepX, jeepZ, 0).then(j => { jeep = j; })]);
    panel(); $('wait').hidden = true; const h = decodeURIComponent(location.hash.slice(1)); requestAnimationFrame(frame); start(flat.find(m => m.name === h) || flat.find(m => m.name === 'Over a park bench'));
  } catch (e) { console.error(e); $('wait').textContent = 'The lab could not start: ' + e.message; }
})();
// for tests: play one move to its end as fast as the computer can, and say how it went
// ten frames of a move side by side (for whoever is checking it): lab.strip('Ride the horse', 1.0, 0.1)
async function strip(name, t0, dt, v = 'Side', yaw = null, dist = null) {
  let o = $('strip'); if (!o) { o = document.createElement('canvas'); o.id = 'strip'; o.style.cssText = 'position:fixed;inset:0;z-index:99;width:100vw;height:100vh;background:#000'; o.onclick = () => o.remove(); document.body.append(o); }
  o.width = 1560; o.height = 720; const g = o.getContext('2d'), c = $('c'), raf = () => new Promise(r => requestAnimationFrame(r)), adv = async s => { for (let i = 0; i < Math.round(s * 60); i++) { advance(1 / 60); await null; await null; await null; } };
  setPre(v); [...document.querySelectorAll('#list button')].find(b => b.textContent === name).click(); setPlay(false); if (yaw != null) view.yaw = yaw; if (dist) view.dist = dist; await adv(t0);
  for (let i = 0; i < 10; i++) { for (let k = 0; k < 14; k++) await raf(); const sh = c.height, sw = sh * 312 / 360; g.drawImage(c, (c.width - sw) / 2, 0, sw, sh, (i % 5) * 312, (i / 5 | 0) * 360, 309, 357); g.fillStyle = '#d02'; g.font = 'bold 20px sans-serif'; g.fillText((t0 + i * dt).toFixed(2), (i % 5) * 312 + 8, (i / 5 | 0) * 360 + 24); await adv(dt); }
  return 'ok';
}
window.lab = { sink, strip, P, moves: () => flat.map(m => m.name), get horse() { return horse; }, get jeep() { return jeep; }, pause: v => setPlay(!v), setPre, view, advance,
  async check(name) {
    const m = flat.find(q => q.name === name), was = looping; looping = false; setPlay(false); let done = false, jump = 0, at = '', off = { L: 0, R: 0 }, seen = new Set(), prev = null, prevP = null, n = 0; const J = ['Head', 'L_Hand', 'R_Hand', 'L_Foot', 'R_Foot']; let under = 0, underAt = '', away = 0, awayAt = '';
    start(m).then(() => { done = true; }); const t0 = sim;
    while (!done && sim - t0 < 25) { advance(1 / 60); if (++n % 4 === 0) await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); else await null; const Y = P.bodyLayer(), now = J.map(b => Y.root.getObjectByName('Bip01_' + b).getWorldPosition(new V3())), mv = prevP ? player.pos.clone().sub(prevP) : new V3(); prevP = player.pos.clone(); if (prev && sim - t0 > 0.15) now.forEach((q, i) => { const d = Math.min(q.distanceTo(prev[i]), q.clone().sub(mv).distanceTo(prev[i]));   /* (against the ground or the body, whichever is less) */ if (d > jump) { jump = d; at = J[i] + '@' + (sim - t0).toFixed(2); } }); prev = now;
      if (sim - t0 > 0.15 && !player.drive && !player.mount) {   // (legs under the ground; the hips turned away from where he goes: neither showed in a speed or a hand's distance, and both looked broken)
        const W = b => Y.root.getObjectByName('Bip01_' + b).getWorldPosition(new V3()); if (!player.swimming) for (const b of ['L_Calf', 'R_Calf', 'L_Foot', 'R_Foot']) { const q = W(b), d = hAt(q.x, q.z) - q.y; if (d > under) { under = d; underAt = b + '@' + (sim - t0).toFixed(2); } }
        const l = W('L_Thigh').sub(W('R_Thigh')), t = Math.abs(Math.atan2(Math.sin(Math.atan2(-l.z, l.x) - player.yaw), Math.cos(Math.atan2(-l.z, l.x) - player.yaw))) * 57.3; if (t > away) { away = t; awayAt = '@' + (sim - t0).toFixed(2); }
      }
      seen.add(player.vault?.kind || (player.mount ? 'mount' : player.drive ? 'drive' : player.sit ? 'sit' : player.swimming ? 'swim' : '')); for (const s of ['L', 'R']) if (Y.w[s] > 0.95 && best[s] != null) off[s] = Math.max(off[s], best[s]); }
    looping = was; return { name, under: +(under * 100).toFixed(0) + ' ' + underAt, away: +away.toFixed(0) + ' ' + awayAt, secs: +(sim - t0).toFixed(1), did: [...seen].filter(Boolean).join('+'), jump: +(jump * 60).toFixed(1) + ' ' + at, slip: +(slip.sum / Math.max(slip.t, 0.01)).toFixed(2), sink: +(sink.max * 100).toFixed(0) + ' ' + sink.at, hands: [off.L, off.R].map(v => +(v * 100).toFixed(0)), z: +player.pos.z.toFixed(1), y: +player.pos.y.toFixed(2) };
  } };
