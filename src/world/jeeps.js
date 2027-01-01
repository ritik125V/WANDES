// The old jeeps: two Willys-type hill jeeps (the model: "Willy Jeep" by Ranger_08, CC-BY-4.0, baked by
// scripts/bake-jeep.mjs), the olive one parked on the Nainital road by the junction, a white one on the road into
// Sankri. F (or E) to get in and drive: W/S throttle and brake (and reverse), A/D steer, Shift to put your foot down,
// Space the handbrake, E the horn, F to get out. They stay where you leave them, and show on the maps. Left-hand drive, as the old Willys were.
import { throwOut } from '../player/bailout.js';
import { feel } from '../pad/feel.js';
import { BASE, TANKS, TRUCKS, baseAt } from './baseSite.js';
import { TANK, TANK_PACE, tankModel } from './tankModel.js';
import { slot, isOver } from '../core/save.js';
import * as THREE from 'three';
import { farCopy } from '../core/hlod.js';
import { thin } from '../core/weld.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { jeepCrash, pullLeft } from './crash.js';
import { on } from '../core/events.js';
import { VIEW } from '../core/viewdist.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clamp, lerp, nz } from '../core/math.js';
import { onFarRoad } from './farRoads.js';
import { hAt, waterAt, beyond } from './data.js';
import { EDGE, kept, FAR_VILLAGES } from './outerLand.js';
import { gAt, deckAt } from './bridges.js';
import { land } from './landscape.js';
import { HALF, M as GRID } from './layout.js';
import { treeColliders, trunksNear, rocksNear } from './flora.js';
import { houseCollide, houseNear } from './houses.js';
import { townCollide, townNear } from './town.js';
import { coveredTop } from './jeeptop.js';
import { engine, engineSet, horn, thud } from '../audio/ambience.js';
import { inView } from '../core/facing.js';
import { planeCollide, leavePlane, stickAt, pedalAt } from './planes.js';
import { JEEP, steerFor, tyreStep } from './tyres.js';
import { mark } from './skidMarks.js';
import { EIGHT_CAR, EIGHT_PACE, EIGHT_GEARS, eightPull, eightDrag, eightRpm, eightModel } from './roadCar.js';
import { wings, wingsSet, wingsReady, wingsNear, skid } from '../audio/wings.js';
import { weather } from './weather.js';
import { rained } from './weathered.js';
import { cartModel, cartHorse, bolt, reinHand, NOSE as CART_NOSE, WHEEL_R, PACE } from './cart.js';

export const jeeps = { list: [], prompt: '', onToast: null, onArmy: null, onTank: null };
// measured from the model when it loads (local: +z forward, +x the left side, y up, origin on the ground midway
// between the axles): wheelbase, track, wheel radius, the body's half width, its nose and tail
let WB = 2.03, TRACK = 1.25, WR = 0.33, HW = 0.79, NOSE = 1.65, TAIL = -1.7, WHEELS = [];
// where the driver sits, and where you step out (the driver's side first)
export const SEAT = new THREE.Vector3(0.33, 0.62, -0.25);
// all four places: the driver, beside the driver, and the two in the back (filled in when the model loads)
export const SEATS = [SEAT];
let OUT = [];
const LENGTH = 3.36;   // a Willys MB, bumper to spare wheel

/* ---------- the model ---------- */
let template = null, whiteMap = null;
async function loadModel() {
  const base = import.meta.env.BASE_URL + 'assets/vehicles/';
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [g, wm] = await Promise.all([loader.loadAsync(base + 'jeep.glb'), new THREE.TextureLoader().loadAsync(base + 'jeep_white.webp').catch(() => null)]);
  const src = g.scene; src.updateMatrixWorld(true);
  // which way it faces: from the middle toward the headlamps
  const box = new THREE.Box3().setFromObject(src), c = box.getCenter(new THREE.Vector3());
  const lamps = new THREE.Box3().setFromObject(src.getObjectByName('HeadLights') || src).getCenter(new THREE.Vector3()).sub(c);
  const fix = new THREE.Group(); fix.add(src);
  fix.rotation.y = Math.abs(lamps.x) > Math.abs(lamps.z) ? (lamps.x > 0 ? -Math.PI / 2 : Math.PI / 2) : (lamps.z > 0 ? 0 : Math.PI);
  fix.updateMatrixWorld(true);
  let b = new THREE.Box3().setFromObject(fix);
  fix.scale.setScalar(LENGTH / (b.max.z - b.min.z)); fix.updateMatrixWorld(true);
  // the wheels, where they are
  const wb = n => new THREE.Box3().setFromObject(fix.getObjectByName(n));
  const W = ['Front_LH', 'Front_RH', 'Rear_LH', 'Rear_RH'].map(n => { const bx = wb(n); return { n, c: bx.getCenter(new THREE.Vector3()), r: (bx.max.y - bx.min.y) / 2 }; });
  b = new THREE.Box3().setFromObject(fix);
  const ground = Math.min(...W.map(w => w.c.y - w.r)), mid = (W[0].c.z + W[2].c.z) / 2, cx = (b.min.x + b.max.x) / 2;
  fix.position.set(-cx, -ground, -mid); fix.updateMatrixWorld(true);
  const wheels = W.map(w => ({ n: w.n, c: w.c.clone().add(fix.position), r: w.r, front: /Front/.test(w.n) }));
  b = new THREE.Box3().setFromObject(fix);
  WR = wheels[0].r; WB = wheels[0].c.z - wheels[2].c.z; TRACK = Math.abs(wheels[0].c.x - wheels[1].c.x);
  HW = (b.max.x - b.min.x) / 2; NOSE = b.max.z; TAIL = b.min.z;
  WHEELS = wheels.map(w => [w.c.x, w.c.z]);
  // the driver: behind the wheel (on whichever side it is), on the cushion
  const seats = new THREE.Box3().setFromObject(fix.getObjectByName('Seats') || fix);
  SEAT.set(0.278, 0.66, -0.45);   // (measured off the mesh: the middle of the cushion, the back against the backrest)
  splitWheel(fix);
  OUT = [[Math.sign(SEAT.x) * (HW + 0.36), SEAT.z + 0.22], [-Math.sign(SEAT.x) * (HW + 0.36), SEAT.z + 0.22], [0, TAIL - 0.8]];
  // the back: behind the front seats, toward the tail (whether or not the model's seat mesh covers it)
  const rearZ = Math.max(TAIL + 0.45, Math.min(SEAT.z - 0.8, seats.min.z + 0.3));
  SEATS.length = 1;
  SEATS.push(new THREE.Vector3(-0.413, SEAT.y, SEAT.z), new THREE.Vector3(0.33, 0.77, rearZ), new THREE.Vector3(-0.33, 0.77, rearZ));
  fix.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material) o.material.envMapIntensity = 0.7; } });
  if (wm) { wm.colorSpace = THREE.SRGBColorSpace; wm.flipY = false; whiteMap = wm; }
  template = { fix, wheels };
  jeeps.dims = { WB, TRACK, WR, HW, NOSE, TAIL, seats: [seats.min.toArray(), seats.max.toArray()] };
}
// The steering wheel: part of the body's mesh, found by its shape (team/tools/find-wheel.mjs), cut out here onto its own
// pivot so it turns. c: its middle, n: the way it faces (up and back at the driver), r: the rim.
export const WHEEL = { c: new THREE.Vector3(0.278, 1.138, -0.11), n: new THREE.Vector3(0, 0.695, -0.719), r: 0.185, turn: 3 };
const WHEEL_U = new THREE.Vector3(0, 0.719, 0.695);   // (up the wheel's face)
function splitWheel(fix) {
  const pivot = new THREE.Group(); pivot.name = 'SteeringWheel'; pivot.position.copy(WHEEL.c); pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), WHEEL.n); pivot.updateMatrixWorld(true);
  const v = new THREE.Vector3(), cut = [], meshes = []; fix.updateMatrixWorld(true); fix.traverse(o => { if (o.isMesh && o.geometry.index) meshes.push(o); });
  for (const m of meshes) {
    if (Array.isArray(m.material)) continue;
    const g = m.geometry, P = g.attributes.position, I = g.index, inW = new Uint8Array(P.count); let any = false;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).sub(WHEEL.c); const h = v.dot(WHEEL.n), r = Math.sqrt(Math.max(0, v.lengthSq() - h * h)); if (Math.abs(h) < 0.075 && r < 0.215) { inW[i] = 1; any = true; } }
    if (!any) continue;
    const a = [], b = []; for (let i = 0; i < I.count; i += 3) { const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; (t.every(k => inW[k]) ? a : b).push(...t); }
    if (!a.length) continue;
    const w = g.clone(), rest = g.clone(); w.setIndex(a); rest.setIndex(b); m.geometry = rest;
    const wm = new THREE.Mesh(w, m.material); wm.name = m.name; m.matrixWorld.decompose(wm.position, wm.quaternion, wm.scale); wm.updateMatrixWorld(true); cut.push(wm);
  }
  for (const w of cut) pivot.attach(w);
  fix.attach(pivot); WHEEL.found = cut.length;
}
// where a hand holds the rim, in the world: it goes round with the wheel as far as an arm does, then slips on it
export function wheelGrip(j, side, out) {
  if (j.plane) return stickAt(j, side, out); if (j.cart) return reinHand(j, side, out);
  const W = j.wheel || WHEEL, a = (side === 'L' ? 0.3 : Math.PI - 0.3) - Math.max(-0.75, Math.min(0.75, j.steer * W.turn));
  out.copy(W.c).addScaledVector(W.u || WHEEL_U, Math.sin(a) * W.r); out.x += Math.cos(a) * W.r;
  return j.body.localToWorld(out);
}
const turnWheel = j => { if (j.sw === undefined) { j.sw = j.body.getObjectByName('SteeringWheel') || null; if (j.sw) j.swQ = j.sw.quaternion.clone(); } if (j.sw) j.sw.quaternion.copy(j.swQ).multiply(_wq.setFromAxisAngle(_wz, j.steer * WHEEL.turn)); };
const _wq = new THREE.Quaternion(), _wz = new THREE.Vector3(0, 0, 1);
// one jeep: the body (which rocks on its springs) and the wheels on their own pivots (which turn and steer)
function buildModel(o) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const fix = template.fix.clone(true); body.add(fix);
  const M = { lamps: [] };
  fix.traverse(m => {
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    m.material = mats.map(mt => {
      if (/^jeep$/i.test(mt.name) && o.white && whiteMap) { const c = mt.clone(); c.map = whiteMap; if (o.tint) c.color = new THREE.Color(o.tint); return c; }
      if (/^jeep$/i.test(mt.name) && o.tint) { const c = mt.clone(); c.color = new THREE.Color(o.tint); return c; }   // (the olive paint tinted: maroon)
      if (/headlight/i.test(mt.name)) { const c = mt.clone(); c.emissive = new THREE.Color(0xfff1c8); c.emissiveIntensity = 0; c.emissiveMap = c.map; M.lamps.push(c); return c; }
      return mt;
    });
    for (const q of m.material) if (!q.transparent) rained(q);
    if (m.material.length === 1) m.material = m.material[0];
  });
  if (o.top) body.add(coveredTop(o.top));
  root.updateMatrixWorld(true);
  const wheels = template.wheels.map(w => {
    const steer = new THREE.Group(), spin = new THREE.Group();
    steer.position.copy(w.c); steer.add(spin); root.add(steer); root.updateMatrixWorld(true);
    const node = fix.getObjectByName(w.n); spin.attach(node);
    return { pivot: steer, w: spin, front: w.front, y: w.c.y };
  });
  return { root, body, wheels, M };
}
/** where the hips of seat n are, in its own space */
export const seatOf = (j, n = 0) => (j.seats || SEATS)[n] || (j.seats || [SEAT])[0];
const outOf = j => j.out || OUT, wideOf = j => j.wide ?? HW, noseOf = j => j.nose ?? NOSE, tailOf = j => j.tail ?? TAIL;
// where a foot rests in the jeep, the ankle, in the world: the floor is at 0.48 (measured off the mesh), the driver's by the pedals
export function jeepFoot(j, seat, side, out) {
  if (j.plane) return pedalAt(j, side, out);
  const S = seatOf(j, seat), sg = side === 'L' ? 1 : -1, front = seat < 2;
  out.set(S.x + sg * (seat === 0 ? 0.115 : 0.1), (j.floor ?? 0.48) + 0.12, S.z + (front ? 0.7 : 0.42)); return j.body.localToWorld(out);
}
// what a long coat or a skirt must stay inside of, in the seat: the floor, the open side and the seat's front edge
const _p0 = new THREE.Vector3(), _n0 = new THREE.Vector3(), PL = [new THREE.Vector4(), new THREE.Vector4()];
export function jeepPlanes(j, seat) {
  const S = seatOf(j, seat), sg = Math.sign(S.x) || 1; j.body.updateMatrixWorld(true);
  _n0.set(0, 1, 0).transformDirection(j.body.matrixWorld); _p0.set(S.x, 0.5, S.z + 0.4).applyMatrix4(j.body.matrixWorld); PL[0].set(_n0.x, _n0.y, _n0.z, _n0.dot(_p0));
  _n0.set(-sg, 0, 0).transformDirection(j.body.matrixWorld); _p0.set(S.x + sg * 0.27, 0.5, S.z).applyMatrix4(j.body.matrixWorld); PL[1].set(_n0.x, _n0.y, _n0.z, _n0.dot(_p0));
  return PL;
}
// which side of the jeep a place is on: + the left
export const jeepSide = (j, p) => Math.sign((p.x - j.pos.x) * Math.cos(j.yaw) - (p.z - j.pos.z) * Math.sin(j.yaw)) || 1;
export async function loadJeeps() { if (!template) await loadModel(); }

/* ---------- where they stand ---------- */
// a place to pull in along a road, about so far from its start (or back from its end): at the road's edge, facing
// along it, with nothing (a barrier, a wall, a tree) where the jeep would stand; nearer and further are tried
function verge(road, dist, fromEnd) {
  const P = road.pts, n = P.length, cum = [0];
  for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = cum[n - 1], at = d => { d = clamp(fromEnd ? L - d : d, 0, L); let i = 1; while (i < n - 1 && cum[i] < d) i++; return i; };
  let first = null;
  for (const dd of [0, 12, -12, 24, -24, 36, 48, 60, 80]) {
    const i = at(dist + dd), a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    for (const sd of [1, -1]) {
      const off = road.w / 2 - 1.45, x = P[i][0] - dz / l * off * sd, z = P[i][1] + dx / l * off * sd;
      const c = { pos: new THREE.Vector3(x, hAt(x, z), z), yaw: Math.atan2(dx, dz) + (fromEnd ? Math.PI : 0), y: hAt(x, z) };
      first ||= c;
      const h = WHEELS.map(([u, v]) => hAt(...local(c, u, v))), level = Math.abs(h[0] + h[1] - h[2] - h[3]) / 2 < 0.35 && Math.abs(h[0] + h[2] - h[1] - h[3]) / 2 < 0.2;
      if (level && pen(c) < 0.01 && waterAt(x, z) < c.y + 0.1) return { x, z, yaw: c.yaw };
    }
  }
  return { x: first.pos.x, z: first.pos.z, yaw: first.yaw };
}
const KINDS = [
  { name: 'the olive jeep', paint: 0x5d6b3c, road: 'Nainital Road', dist: 75, fromEnd: false },
  { name: 'the white jeep', paint: 0xd8d3c2, white: true, road: 'Sankri Road', dist: 70, fromEnd: true },
  { name: 'the maroon jeep', paint: 0x7a2a24, tint: 0xd86a5a, road: 'Meghtal Road', dist: 230, fromEnd: true },   // (up in Meghtal, by its gate)
  // (the covered ones; new kinds go at the end, since where each was left is kept by its place in this list)
  { name: 'the covered jeep', paint: 0xb7a27a, white: true, tint: 0xd9c08c, top: '#8a7650', road: 'Nainital Road', dist: 118, fromEnd: false },
  { name: 'the blue covered jeep', paint: 0x5f7f95, white: true, tint: 0x7fa6c4, top: '#4d4a42', road: 'Sankri Road', dist: 112, fromEnd: true },
  { name: 'the green covered jeep', paint: 0x46583a, top: '#59603f', road: 'Meghtal Road', dist: 285, fromEnd: true },
  // (other people's: somebody is at the wheel, traffic.js)
  { name: 'the grey jeep', paint: 0x7d8285, white: true, tint: 0x8f9598, road: 'Nainital Road', dist: 260, fromEnd: false, other: true },
  { name: 'the rust jeep', paint: 0x8a4a2a, white: true, tint: 0xb06a42, top: '#6b5a44', road: 'Meghtal Road', dist: 420, fromEnd: true, other: true },
  { name: 'the cream jeep', paint: 0xd9caa0, white: true, tint: 0xe8d8a8, road: 'Sankri Road', dist: 240, fromEnd: false, other: true },
  // (and the carts: cart.js)
  { name: 'the hay cart', cart: true, coat: 'chestnut', hex: '#8a3b2c', cloth: '#6e7d84', load: 'hay', seed: 5, paint: 0x8a3b2c, road: 'Meghtal Road', dist: 330, fromEnd: true, other: true },
  { name: 'the milk cart', cart: true, coat: 'grey', hex: '#3f6a62', cloth: '#a8683e', load: 'churns', seed: 9, paint: 0x3f6a62, road: 'Nainital Road', dist: 180, fromEnd: false, other: true },
  { name: 'the carrier\'s cart', cart: true, coat: 'bay', hex: '#b58a3a', cloth: '#5b4a66', load: 'sacks', seed: 13, paint: 0xb58a3a, road: 'Meghtal Road', dist: 180, fromEnd: true, other: true },
  { name: 'the brown jeep', paint: 0x5c4636, white: true, tint: 0x7a5c46, top: '#544a3c', road: 'Cedarfell Road', dist: 90, fromEnd: false, other: true },
  { name: 'the forester\'s cart', cart: true, coat: 'bay', hex: '#4f6a45', cloth: '#7a4a3a', load: 'sacks', seed: 21, paint: 0x4f6a45, road: 'Cedarfell Road', dist: 60, fromEnd: false, other: true },
  // (the gangs': black, one with the top up. Whichever gang is after you comes in them: gangs.js)
  { name: 'the gang\'s black jeep', paint: 0x1c1c1e, white: true, tint: 0x2a2a2c, road: 'Nainital Road', dist: 38, fromEnd: true, gang: true },
  { name: 'the gang\'s covered jeep', paint: 0x2a1614, white: true, tint: 0x3a1c18, top: '#1d1b19', road: 'Meghtal Road', dist: 60, fromEnd: true, gang: true },
  { name: 'the gang\'s old jeep', paint: 0x1f221e, white: true, tint: 0x2c302a, road: 'Wrenfield Road', dist: 20, fromEnd: true, gang: true },
  { name: 'the gang\'s long jeep', paint: 0x17181b, white: true, tint: 0x24262a, top: '#26231f', road: 'Wrenfield Road', dist: 30, fromEnd: true, gang: true },
  { name: 'the gang\'s dark red jeep', paint: 0x3a1512, white: true, tint: 0x4a1d18, road: 'Wrenfield Road', dist: 40, fromEnd: true, gang: true },
  // (left in the streets of the far villages, for whoever got there by air)
  { name: 'the postman\'s red jeep', paint: 0xa52a20, white: true, tint: 0xc8453a, far: 'Valeford' }, { name: 'the green farm jeep', paint: 0x5a7a4a, white: true, tint: 0x7a9a66, far: 'Skyreach' },
  { name: 'the sand jeep', paint: 0xc2a878, white: true, tint: 0xd8c090, top: '#7a6a4c', far: 'Stonecrest' }, { name: 'the grey-blue jeep', paint: 0x6a8090, white: true, tint: 0x8aa0b0, far: 'Frostwick' },
  // (the army's, at Fort Ironmoor: baseSite.js. The first tank has men in it once there is an alarm)
  ...TANKS.map((at, i) => ({ name: ['the gate tank', 'the olive tank', 'the sand tank'][i], tank: true, army: true, at, hex: ['#4c5338', '#525a3a', '#8a7a54'][i], paint: [0x4c5338, 0x525a3a, 0x8a7a54][i] })),
  ...TRUCKS.map((at, i) => ({ name: ['the army jeep', 'the covered army jeep', 'the gate jeep'][i], army: true, at, paint: 0x4a5232, tint: 0x9aa088, top: i === 1 ? '#4d5236' : undefined })),
  // (the only one of its kind in the country, left at the edge of Larkrise by somebody who never came back for it: roadCar.js)
  { name: 'the Aldermoor Eight', eight: true, paint: 0x4a0f18, far: 'Larkrise' },
];
const farStand = id => { const V = FAR_VILLAGES.find(v => v.id === id), c = Math.cos(V.yaw), s = Math.sin(V.yaw), u = 1.2, v = -52; return { x: V.x + u * c + v * s, z: V.z - u * s + v * c, yaw: V.yaw }; };
const baseStand = ([u, v, a]) => { const [x, z] = baseAt(u, v); return { x, z, yaw: BASE.yaw + a }; };
function makeJeep(scene, i, k, s) {
    const m = k.eight ? eightModel() : k.tank ? tankModel(k) : k.cart ? cartModel(k, WHEELS) : buildModel(k); m.root.name = 'jeeps'; scene.add(m.root);
    const j = { id: i, name: k.name, color: '#' + new THREE.Color(k.paint).getHexString(), ...m, pos: new THREE.Vector3(s.x, gAt(s.x, s.z), s.z), yaw: s.yaw, speed: 0, steer: 0, pitch: 0, roll: 0, vy: 0, y: gAt(s.x, s.z), lean: 0, squat: 0, spin: 0, rpm: 800, prevY: 0, gang: !!k.gang, army: !!k.army }; if (k.tank) Object.assign(j, { tank: true, nose: TANK.nose, tail: TANK.tail, wide: TANK.wide, wr: TANK.wr, feet: TANK.feet, WB: TANK.WB, TRACK: TANK.TRACK, noun: 'tank' });
    if (k.eight) Object.assign(j, EIGHT_CAR);
    if (k.cart) { j.cart = true; j.coat = k.coat; j.nose = CART_NOSE; j.wr = WHEEL_R; } settle(j, 0, true); j.covered = !!k.top; j.other = !!k.other; j.mine = !!s.mine; j.stolen = !!s.stolen; jeeps.list.push(j);
    return j;
}
// (one jeep, put down anywhere: the animation lab)
export async function addJeep(scene, x, z, yaw) { await loadJeeps(); return makeJeep(scene, jeeps.list.length, KINDS[0], { x, z, yaw }); }
export const placeJeep = (j, x, z, yaw) => { mend(j); j.pos.set(x, gAt(x, z), z); j.yaw = yaw; j.speed = j.steer = 0; settle(j, 0, true); };
export async function buildJeeps(scene) {
  const hl = land.hills; if (!hl) return;
  try { await loadJeeps(); } catch (e) { console.warn('jeeps: could not load the model', e); return; }
  let saved = null; try { saved = JSON.parse(localStorage.getItem('wl-jeeps') || 'null'); } catch (e) { }
  KINDS.forEach((k, i) => {
    const road = hl.roads.find(r => r.name === k.road) || hl.roads[i % hl.roads.length]; if (!road) return;
    const own = k.at ? baseStand(k.at) : k.far ? farStand(k.far) : verge(road, k.dist, k.fromEnd), s = saved?.[i] && Number.isFinite(saved[i].x) && (!k.other && !k.gang && !k.army || saved[i].stolen || saved[i].mine) ? saved[i] : own;
    const j = makeJeep(scene, i, k, s); if (k.gang || k.army) j.standAt = own; if (k.other) j.homeAt = verge(road, k.dist, k.fromEnd);
  });
}
/** yours, or no longer: the ones that are yours are on your map, and nobody takes them away */
export function markMine(j, on) { j.mine = on; if (on && j.other) j.stolen = true; save(); }
function save() { if (slot.name !== 'free' || isOver()) return; try {   /* (where the story leaves them is not where you did) */ localStorage.setItem('wl-jeeps', JSON.stringify(jeeps.list.map(j => ({ x: +j.pos.x.toFixed(2), z: +j.pos.z.toFixed(2), yaw: +j.yaw.toFixed(3), ...(j.mine && { mine: 1 }), ...(j.stolen && { stolen: 1 }) })))); } catch (e) { } }

/* ---------- on the ground ---------- */
const local = (j, u, v) => { const c = Math.cos(j.yaw), s = Math.sin(j.yaw); return [j.pos.x + u * c + v * s, j.pos.z - u * s + v * c]; };
export function onRoad(x, z) { if (beyond(x, z)) return kept(x, z) || onFarRoad(x, z, 0.6) || deckAt(x, z) !== null; if (deckAt(x, z) !== null) return true; const r = Math.round((z + HALF) / 2) * GRID + Math.round((x + HALF) / 2); return (land.road && land.road[r] > 110) || (land.paved && land.paved[r] > 110); }
// Four wheels on springs. The ground under a tyre is taken over the tyre's own length, so a stone's height is not a kick; the
// body is drawn to the ground by a spring damped just enough that it never swings past; and the wheels reach down a hand's
// breadth, so over a crest it stays on the road. Only where the ground really drops away does it fly, and it lands without a bounce.
const DROOP = 0.17, SQUASH = 0.14, SPRING = 170, DAMP = 17, tankish = j => j.tank || j.cart;
const under = (j, u, v) => { const [x, z] = local(j, u, v), s = Math.sin(j.yaw) * 0.3, c = Math.cos(j.yaw) * 0.3; return gAt(x, z) * 0.5 + (gAt(x + s, z + c) + gAt(x - s, z - c)) * 0.25; };
const plane = (j, u, v) => j.y + Math.tan(j.pitch) * v + Math.tan(j.roll) * u;   // (the height of the jeep's own underside at a place on it)
const feetOf = j => j.feet || WHEELS;
const wheelsDown = j => { for (let i = 0; i < 4; i++) { const [u, v] = feetOf(j)[i]; j.wheels[i].pivot.position.y = j.wheels[i].y + clamp(j.hw[i] - plane(j, u, v), -DROOP, SQUASH); } };
function settle(j, dt, snap) {
  const [SPRING_, DAMP_, SQ] = j.spring || (tankish(j) ? [170, 26, 0.1] : [SPRING, DAMP, SQUASH]);
  const h = j.hw = feetOf(j).map(([u, v]) => under(j, u, v));
  const g = (h[0] + h[1] + h[2] + h[3]) / 4, pitch = Math.atan2((h[0] + h[1]) / 2 - (h[2] + h[3]) / 2, j.WB || WB), roll = Math.atan2((h[0] + h[2]) / 2 - (h[1] + h[3]) / 2, j.TRACK || TRACK);
  let landed = 0;
  if (snap || j.g === undefined || Math.abs(g - j.g) > 3) { j.y = j.g = g; j.vy = j.vg = 0; j.pitch = pitch; j.roll = roll; }
  else if (dt > 0) {
    const g0 = j.g, vg = clamp((g - g0) / dt, -14, 14); j.g = g; j.vg = lerp(j.vg, vg, 1 - Math.exp(-16 * dt));
    const n = Math.max(1, Math.ceil(dt * 120)), t = dt / n; let air = j.y - g0 > DROOP;
    for (let i = 1; i <= n; i++) {
      const gi = g0 + (g - g0) * i / n, off = j.y - gi, flies = off > DROOP;
      if (air && !flies) landed = Math.max(landed, j.vg - j.vy); air = flies;
      j.vy += (flies ? -16 - 30 * Math.max(0, 1 - (off - DROOP) / 0.6) - Math.max(0, j.vy) * 7 : -SPRING_ * off - DAMP_ * (j.vy - j.vg)) * t; j.y += j.vy * t;
      if (j.y < gi - SQ) { j.y = gi - SQ; j.vy = Math.max(j.vy, j.vg); }
    }
    const k = 1 - Math.exp(-(air ? 1.5 : 9) * dt); j.pitch = lerp(j.pitch, pitch, k); j.roll = lerp(j.roll, roll, k); j.air = air;
  }
  j.pos.y = j.y;
  j.root.position.copy(j.pos);
  j.root.rotation.set(-j.pitch, j.yaw, j.roll, 'YXZ'); wheelsDown(j);
  // the body on its springs: a squat as it pulls away, a dive under the brakes, a lean out of a turn, a shake on the rough
  const shake = !snap && Math.abs(j.speed) > 1.5 && !onRoad(j.pos.x, j.pos.z) ? nz(j.pos.x * 1.1, j.pos.z * 1.1) * 0.014 * Math.min(1, Math.abs(j.speed) / 8) : 0;
  j.body.position.y = shake; j.body.rotation.set(j.squat, 0, j.lean + shake * 0.6);
  return landed;
}

/* ---------- bumping into things ---------- */
// The jeep is the box it looks, and is set against what is there as that looks: boxes for walls and houses, rounds for trunks and
// rocks. (It was feelers with a margin round them, and a 3.3 m ring round the other jeeps: it stopped short, against the air.)
const _p = new THREE.Vector3(), HIT = { x: 0, z: 0, d: 0 };
const foot = j => { const c = Math.cos(j.yaw), s = Math.sin(j.yaw), N = j.nose ?? NOSE, T = j.tail ?? TAIL, m = (N + T) / 2; return { x: j.pos.x + s * m, z: j.pos.z + c * m, cs: c, sn: s, hw: (j.wide ?? HW) - 0.02, hd: (N - T) / 2 - 0.02 }; };
// how far, and which way, box a must go to be clear of box b; 0 where they do not meet
function apart(a, b) {
  let best = 1e9; const dx = a.x - b.x, dz = a.z - b.z, c = Math.abs(a.cs * b.cs + a.sn * b.sn), s = Math.abs(a.cs * b.sn - a.sn * b.cs);
  for (const [o, ra, rb, X, Z] of [[a, a.hw, b.hw * c + b.hd * s, a.cs, -a.sn], [a, a.hd, b.hw * s + b.hd * c, a.sn, a.cs], [b, a.hw * c + a.hd * s, b.hw, b.cs, -b.sn], [b, a.hw * s + a.hd * c, b.hd, b.sn, b.cs]]) {
    const q = dx * X + dz * Z, over = ra + rb - Math.abs(q); if (over <= 0) return 0;
    if (over < best) { best = over; const sg = q < 0 ? -1 : 1; HIT.x = X * sg; HIT.z = Z * sg; }
  }
  return HIT.d = best;
}
function apartRound(a, x, z, r) {
  const dx = x - a.x, dz = z - a.z, u = dx * a.cs - dz * a.sn, v = dx * a.sn + dz * a.cs, cu = clamp(u, -a.hw, a.hw), cv = clamp(v, -a.hd, a.hd); let eu = cu - u, ev = cv - v, d = Math.hypot(eu, ev), over = r - d;
  if (d < 1e-4) { const pu = a.hw - Math.abs(u), pv = a.hd - Math.abs(v); if (pu < pv) { eu = -Math.sign(u || 1); ev = 0; over = pu + r; } else { eu = 0; ev = -Math.sign(v || 1); over = pv + r; } d = 1; }
  if (over <= 0) return 0; eu /= d; ev /= d; HIT.x = eu * a.cs + ev * a.sn; HIT.z = -eu * a.sn + ev * a.cs; return HIT.d = over;
}
// everything the jeep is into just now: fn(how far, HIT); a kerb goes under it, a lintel over
function touching(j, fn) {
  const F = foot(j), R = Math.hypot(F.hw, F.hd), low = j.pitch === undefined ? { ...j, pitch: 0, roll: 0 } : j;
  const box = o => { const dx = o.x - j.pos.x, dz = o.z - j.pos.z, c = Math.cos(j.yaw), s = Math.sin(j.yaw), y = plane(low, clamp(dx * c - dz * s, -HW, HW), clamp(dx * s + dz * c, TAIL, NOSE)); if ((o.top ?? o.y1) < y + 0.32 || o.y0 > y + 1.5) return; const d = apart(F, o); if (d) fn(d, F); };
  townNear(F.x, F.z, R, box); houseNear(F.x, F.z, R, box);
  const ball = (x, z, r) => { const d = apartRound(F, x, z, r); if (d) fn(d, F); }; trunksNear(F.x, F.z, R, ball); rocksNear(F.x, F.z, j.y, 0.45, ball);
  for (const o of jeeps.list) if (o !== j && !(o.flat && j.tank) && Math.abs(o.pos.y - j.pos.y) < 1.8 && Math.hypot(o.pos.x - j.pos.x, o.pos.z - j.pos.z) < (j.tank || o.tank ? 8 : 5)) { const d = apart(F, foot(o)); if (d) { struck = o; fn(d, F); } }
}
let struck = null;   // (the last of the others that it was into)
function pen(j) { let t = 0; touching(j, d => { t += d; }); return t; }
// out of whatever it is into, the shortest way; what it was pushed by, together
const OUTBY = { x: 0, z: 0, d: 0 };
function clearOf(j) {
  OUTBY.x = OUTBY.z = OUTBY.d = 0;
  for (let k = 0; k < 4; k++) { let any = false; touching(j, (d, F) => { any = true; const x = HIT.x * d, z = HIT.z * d; j.pos.x += x; j.pos.z += z; F.x += x; F.z += z; OUTBY.x += x; OUTBY.z += z; }); if (!any) break; }
  return OUTBY.d = Math.hypot(OUTBY.x, OUTBY.z);
}
// deep water stops it, and a bank as steep as a wall (on the road never: the inside of a hairpin climbs)
function barred(j) {
  const e = j.speed < 0 ? tailOf(j) : j.cart ? NOSE : noseOf(j), sg = Math.sign(e), [fx, fz] = local(j, 0, e);
  if (waterAt(fx, fz) - gAt(fx, fz) > 0.95) return 'water';
  if (onRoad(fx, fz)) return null; const [ax, az] = local(j, 0, e + sg * 0.5), [bx, bz] = local(j, 0, e - sg * 0.5); return gAt(ax, az) - gAt(bx, bz) > (j.tank ? 1.9 : 1.35) ? 'bank' : null;
}
// keep the wanderer (on foot) out of the jeeps
export function jeepCollide(p, r) {
  planeCollide(p, r);
  for (const j of jeeps.list) {
    if (p.y > j.y + (j.tank ? 2.6 : 1.9)) continue;
    const dx = p.x - j.pos.x, dz = p.z - j.pos.z, c = Math.cos(j.yaw), s = Math.sin(j.yaw);
    const u = dx * c - dz * s, v = dx * s + dz * c, hu = (j.wide ?? HW) + r, v0 = (j.tail ?? TAIL) - r, v1 = (j.nose ?? NOSE) + r;
    if (Math.abs(u) >= hu || v <= v0 || v >= v1) continue;
    const pu = hu - Math.abs(u), pv = Math.min(v - v0, v1 - v);
    let nu = u, nv = v; if (pu < pv) nu = Math.sign(u || 1) * hu; else nv = v - v0 < v1 - v ? v0 : v1;
    p.x = j.pos.x + nu * c + nv * s; p.z = j.pos.z - nu * s + nv * c;
  }
}

// is x, z within `m` metres of the jeep's body? (for a jeep running someone down)
export function jeepTouches(j, x, z, m) {
  const dx = x - j.pos.x, dz = z - j.pos.z, c = Math.cos(j.yaw), s = Math.sin(j.yaw), u = dx * c - dz * s, v = dx * s + dz * c;
  return Math.abs(u) < (j.wide ?? HW) + m && v > (j.tail ?? TAIL) - m && v < (j.nose ?? NOSE) + m;
}

/* ---------- driving (called from the player's update while in the driver's seat) ---------- */
export const GEARS = [0, 4.6, 8.6, 12.6, 99];
// how fast it gains speed on the flat, m/s² at v: a good push in first gear, half of it in second, a third in third, and the last
// of its speed little by little (about 2 s to 17 km/h, 4 s to 31, 8 s to 45)
export const pullAt = (v, top) => (3.1 * Math.exp(-Math.max(0, v) / 5.2) + 0.8) * clamp((top - v) / 1.2, 0, 1);
export const TOP = { road: 16.7, roadRun: 20.8, rough: 9.8, roughRun: 11.2 };   // m/s: 60 and 75 km/h on the road, 35 and 40 off it
/** the most it does up a slope (pitch, rad) where its best on the flat is top: as driveStep has it, for whoever else drives one */
export function upHill(pitch, top) { const x = (5.88 * Math.sin(pitch) - 0.8) / 3.1; return x <= 0 ? top : clamp(-5.2 * Math.log(x), 2.5, top); }
let bumpT = 0, hornOn = false, waterWarned = 0, told = false;
export function driveStep(dt, player, f, s, run, hornDown, handbrake = false) {
  const j = player.drive, v = j.speed, rough = !onRoad(j.pos.x, j.pos.z);
  // It pulls away well in first, and less in each gear after it (pullAt); what holds it back is allowed for, so on the
  // flat it gets there. (rough comes and goes along a verge: eased, so the speed does not jump)
  j.off = lerp(j.off ?? +rough, +rough, 1 - Math.exp(-3 * dt));
  const T = j.cart || j.tank ? null : j.tyres || JEEP; j.run = run; const top = j.car ? EIGHT_PACE : j.cart ? PACE : j.tank ? TANK_PACE : TOP, vmax = lerp(run ? top.roadRun : top.road, run ? top.roughRun : top.rough, j.off), drag = u => j.car ? eightDrag(u) + 0.9 * j.off : 0.3 + 0.7 * j.off + 0.003 * u * u;
  // throttle, brake, reverse
  let acc = 0, load = 0;
  if (f > 0.05) { if (v < -0.3) acc = 9 * f; else { const k = 1 - Math.pow(Math.max(0, v) / vmax, 1.7); acc = f * (k > 0 ? j.car ? Math.min(eightPull(Math.max(0, v), clamp(j.gear || 0, 0, 3)), (vmax - v) * 2 + drag(v)) * (j.shift > 0 ? 0.25 : 1) * pullLeft(j) : (pullAt(v, vmax) + drag(v)) * pullLeft(j) : Math.max(-1.6, k * 5)); load = f * clamp(k * 1.6 + 0.3, 0.3, 1); } }
  else if (f < -0.05) { if (v > 0.3) acc = 9 * f; else { acc = 2.4 * f * clamp(1 + v / (j.cart ? 1.3 : 4.5), -0.5, 1); load = -f * 0.6; } }
  const own = acc;   // (what the pedals ask of the tyres; what follows comes whether they hold or not)
  // the road holds it back: rolling, the rough, the air, and the hill
  const roll = drag(v);
  if (Math.abs(v) > 0.05) acc -= Math.sign(v) * roll;
  // (steeper than a road is ever built the wheels lose their hold, and past fifty degrees there is none: it slides down whichever way is down)
  const steep = Math.acos(clamp(Math.cos(j.pitch) * Math.cos(j.roll), -1, 1)), lose = clamp((steep - (j.tank ? 0.66 : 0.56)) / 0.28, 0, 1); if (acc > 0 && v > -0.3 && j.pitch > 0) acc *= 1 - lose;
  acc -= 9.8 * Math.sin(j.pitch) * (0.6 + 0.4 * lose); if (j.air) { acc = 0; load = 0; }   // (nothing to push against)
  const depth = waterAt(j.pos.x, j.pos.z) - j.y; if (depth > 0.25) acc -= Math.sign(v) * depth * 7;
  if (handbrake && Math.abs(v) > 0.05) { acc = -Math.sign(v) * Math.min(Math.abs(v) / dt, 8); load = 0; }   // (the rear wheels locked: a hard stop)
  let nv = v + acc * dt, sl = 0;
  if (T) {   // (on tyres: tyres.js. On the ground they hold as much as they can; in the air it keeps the way it had)
    const S = j.sv ||= { vx: v, vy: 0, r: 0, axs: 0 }; S.vx = v; const mu = lerp(1 - 0.28 * clamp(weather.wet || 0, 0, 1), 0.6, clamp(j.off, 0, 1)) * (1 - 0.5 * lose); j.grip = mu;
    if (j.air) { S.vx = nv; S.r *= Math.exp(-0.4 * dt); } else { const braking = own * v < 0 && Math.abs(v) > 0.3, hold = handbrake ? -Math.sign(v) * roll * (Math.abs(v) > 0.05 ? 1 : 0) - 9.8 * Math.sin(j.pitch) * (0.6 + 0.4 * lose) : acc - own; const cap = 0.78 * T.mu * mu * 9.81, low = !j.car && !handbrake && Math.abs(j.pitch) > 0.15 ? own - clamp(own, -cap, cap) : 0;   // (a jeep on a steep bank has its low gear and all four wheels: it still gets up what it did)
      sl = tyreStep(T, S, { steer: j.steer, pull: braking || handbrake ? 0 : own - low, brake: braking ? Math.abs(own - low) : 0, hold: hold + low, hb: handbrake && Math.abs(v) > 0.05, mu }, dt); }
    nv = S.vx; if (Math.abs(nv) < 0.4 && handbrake && Math.abs(j.pitch) < 0.4) nv = S.vx = 0;
  }
  if (lose > 0 && !j.air) { const e = 1.5, gx = (hAt(j.pos.x + e, j.pos.z) - hAt(j.pos.x - e, j.pos.z)) / (2 * e), gz = (hAt(j.pos.x, j.pos.z + e) - hAt(j.pos.x, j.pos.z - e)) / (2 * e), l = Math.hypot(gx, gz) || 1; j.slip = Math.min(11, (j.slip || 0) + 7 * lose * dt); const x = j.pos.x, z = j.pos.z; j.pos.x -= gx / l * j.slip * dt; j.pos.z -= gz / l * j.slip * dt; if (barred(j) || pen(j) > 0.05) { j.pos.x = x; j.pos.z = z; j.slip = 0; } } else j.slip = Math.max(0, (j.slip || 0) - 12 * dt);
  if (Math.abs(f) < 0.05 && Math.abs(nv) < 0.25 && Math.abs(j.pitch) < 0.12) nv = 0;
  if (Math.sign(nv) !== Math.sign(v) && v !== 0 && Math.abs(f) < 0.05) nv = 0;   // (drag stops it, never pushes it back)
  j.speed = nv;
  // steering: less lock the faster it goes
  const lock = 0.72 / (1 + Math.abs(nv) * 0.09);   // (full lock at a crawl, for the hairpins; little at speed)
  // (the wheel turns slowly, as a real one does under the hands: a tap of A or D barely moves it, holding turns it
  // fully in about a second; it comes back to centre a little quicker)
  if (T) { const S = j.sv, w = steerFor(T, -s, nv, Math.atan2(S.vy, Math.max(1, Math.abs(nv))), j.grip); j.steer = lerp(j.steer, w, 1 - Math.exp(-(Math.abs(w) < Math.abs(j.steer) ? 5.5 : 4) * dt)); } else {
  const want = -s * lock, back = Math.abs(want) < Math.abs(j.steer) || Math.sign(want) !== Math.sign(j.steer);
  j.steer = lerp(j.steer, want, 1 - Math.exp(-(back ? 3.2 : 1.9) * dt)); }
  const grip = (rough ? 5.5 : 7.5) / Math.max(1, Math.abs(nv)), yawRate = T ? j.sv.r : j.air ? 0 : j.tank ? (j.turnV = lerp(j.turnV || 0, -s * (nv < -0.3 ? -1 : 1) * 0.95 / (1 + Math.abs(nv) * 0.05), 1 - Math.exp(-5 * dt))) : clamp(nv * Math.tan(j.steer) / WB, -grip, grip); if (j.tank) { j.turning = Math.abs(yawRate) > 0.02; j.crawl = (j.crawl || 0) + yawRate * 1.31 * dt / 0.17; load = Math.max(load, Math.abs(s) * 0.6); }   // (the tyres hold so much and no more)
  // move in short steps, so nothing is driven through
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(nv), Math.abs(yawRate) * (j.tank ? 3 : 0)) * dt / 0.25)), h = dt / n;
  for (let i = 0; i < n; i++) {
    const ox = j.pos.x, oz = j.pos.z, oy = j.yaw;
    const vs = T ? j.sv.vy : 0; j.yaw += yawRate * h; j.pos.x += (Math.sin(j.yaw) * j.speed + Math.cos(j.yaw) * vs) * h; j.pos.z += (Math.cos(j.yaw) * j.speed - Math.sin(j.yaw) * vs) * h;
    const b = barred(j);
    if (b) {
      jeeps.lastBlock = { why: b, x: +j.pos.x.toFixed(2), z: +j.pos.z.toFixed(2) };   // (for the tests)
      j.pos.x = ox; j.pos.z = oz; j.yaw = oy; j.speed = 0; if (T) j.sv.vy = j.sv.r = 0; if (b === 'water' && performance.now() - waterWarned > 4000) { waterWarned = performance.now(); jeeps.onToast?.(j.cart ? 'The horse will not go in there' : `Too deep for the ${j.noun || 'jeep'}`); }
      break;
    }
    if (j.tank && Math.abs(j.speed) > 0.6) crush(j);
    struck = null; if (clearOf(j) > 1e-4) {   // against something: straight on it stops, at a slant it scrapes along and its nose is turned away
      const nx = OUTBY.x / OUTBY.d, nz = OUTBY.z / OUTBY.d, dx = Math.sin(j.yaw), dz = Math.cos(j.yaw), on = dx * nx + dz * nz, vs = T ? j.sv.vy : 0, hit = -j.speed * on - vs * (dz * nx - dx * nz), other = struck, sp0 = j.speed;
      jeeps.lastBlock = { why: 'hit', x: +j.pos.x.toFixed(2), z: +j.pos.z.toFixed(2), by: +OUTBY.d.toFixed(3), on: +on.toFixed(2) };
      if (OUTBY.d > 1 || pen(j) > 0.05) { j.pos.x = ox; j.pos.z = oz; j.yaw = oy; if (pen(j) < 0.05) j.speed = 0; }   // (wedged: left where it was)
      if (other) { const rel = hit + other.speed * (Math.sin(other.yaw) * nx + Math.cos(other.yaw) * nz); if (rel > 1.5) knock(j, other, rel, nx, nz); }
      if (hit > 0) {
        if (hit > 8.3 && performance.now() - (j.struckAt || 0) > 900) { j.struckAt = performance.now(); jeepCrash(j, hit, true); if (other && !other.charred) jeepCrash(other, hit * 0.8, false); }   // (crash.js)
        if (hit > 2.2 && performance.now() - bumpT > 250) { bumpT = performance.now(); feel('bump', hit / 9, j.pos); thud(Math.min(0.35, hit * 0.03)); }
        if (T && Math.abs(on) <= 0.8) {   // (what drove it into the thing is gone, what ran along it stays, less the scraping)
          const X = dx * sp0 + dz * vs + nx * hit, Z = dz * sp0 - dx * vs + nz * hit, rub = 1 - 0.12 * Math.min(1, hit / 6); j.speed = (X * dx + Z * dz) * rub; j.sv.vy = (X * dz - Z * dx) * rub * 0.7; j.sv.r *= 0.6;
        } else { if (T) { j.sv.vy *= 0.3; j.sv.r *= 0.4; } j.speed *= Math.abs(on) > 0.8 ? other && hit > 3 ? 0.3 : (hit > 3 ? -0.1 : 0) : 1 - on * on * 0.9; } if (Math.abs(on) <= 0.8) j.yaw += clamp((dz * nx - dx * nz) * hit * h * 0.5, -0.03, 0.03) * Math.sign(j.speed || 1);
      }
    }
  }
  const rr = Math.hypot(j.pos.x, j.pos.z); if (rr > EDGE) { j.pos.x *= EDGE / rr; j.pos.z *= EDGE / rr; j.speed *= 0.5; }
  // what the people in it feel, m/s2: along it and across it (smoothed a little: a body does not feel a single frame)
  { const k = 1 - Math.exp(-14 * dt); j.gz = lerp(j.gz || 0, clamp((j.speed - v) / Math.max(dt, 1e-3), -14, 14), k); j.gx = lerp(j.gx || 0, clamp(j.speed * yawRate, -14, 14), k); }
  // the springs
  if (T) {   // (a mass on springs: it goes past, and comes back)
    const [la, lm, sa, sm] = j.sway || [0.013, 0.12, 0.009, 0.075], wantL = clamp(nv * yawRate * la, -lm, lm), wantS = clamp(-(j.sv.axs || 0) * sa, -sm, sm), h2 = Math.min(dt, 0.04) / 2; for (let i = 0; i < 2; i++) { j.leanV = (j.leanV || 0) + ((wantL - j.lean) * 60 - (j.leanV || 0) * 9) * h2; j.lean += j.leanV * h2; j.squatV = (j.squatV || 0) + ((wantS - j.squat) * 60 - (j.squatV || 0) * 9) * h2; j.squat += j.squatV * h2; }
    j.slide = sl; skid(j.air ? 0 : sl * clamp(Math.abs(nv) / 6 + Math.abs(j.sv.vy) / 4, 0, 1), j.off > 0.5); const F = feetOf(j), lift = j.air ? 0 : sl; for (let i = 0; i < 4; i++) { const [x, z] = local(j, F[i][0], F[i][1]), k = i > 1 || Math.abs(j.sv.vy) < 0.5 && !handbrake ? lift : lift * 0.55; mark(j.root.parent, i, x, gAt(x, z), z, k, j.car ? 0.15 : 0.13, j.off > 0.5); if (k > 0.25 && i > 1 && Math.random() < dt * 26 * k) jeeps.onSkid?.(x, gAt(x, z), z, k, j.off > 0.5); }
  } else {
  j.squat = lerp(j.squat, clamp(-acc * (j.tank ? 0.009 : 0.006), -0.075, 0.075), 1 - Math.exp(-5 * dt));
  j.lean = lerp(j.lean, clamp(nv * yawRate * 0.012, -0.07, 0.07), 1 - Math.exp(-5 * dt)); }
  const landed = settle(j, dt);
  if (landed > 3) feel('land', landed / 8, j.pos); if (landed > 3) thud(Math.min(0.4, landed * 0.05)); if (landed > 11 && !j.tank) { jeeps.onLand?.((landed - 11) * 6); j.speed *= 0.8; }
  // the wheels turn and steer
  j.spin += nv * dt / (j.wr || WR);
  for (const w of j.wheels) { w.w.rotation.x = j.spin; if (w.front) w.pivot.rotation.y = j.steer; }
  turnWheel(j);
  // the engine: four gears, the revs climbing through each; it changes up a little late and down a little early, and the foot
  // comes off for a moment in between. An old four that never screams: 800 to about 2300 a minute
  const sp = Math.abs(nv); let rpm, G = nv < -0.2 ? 0 : clamp(j.gear || 0, 0, 3); const GR = j.car ? EIGHT_GEARS : GEARS; while (G < 3 && sp > GR[G + 1] + 0.3) G++; while (G > 0 && sp < GR[G] - (j.car ? 2 : 0.5)) G--;
  if (G !== j.gear) { if (sp > 1) j.shift = 0.32; j.gear = G; } j.shift = Math.max(0, (j.shift || 0) - dt);
  if (j.car) rpm = eightRpm(sp, G) + (j.off < 2 ? sl * 500 * load : 0); else if (nv < -0.2) rpm = 850 + sp / 4.5 * 1100; else rpm = 800 + clamp((sp - GEARS[G] * 0.62) / (Math.min(GEARS[G + 1], 21) - GEARS[G] * 0.62), 0, 1.1) * 1250;
  if (j.shift > 0) load *= 0.15; rpm += load * 180; j.rpm = lerp(j.rpm, rpm, 1 - Math.exp(-(j.shift > 0 ? 7 : 3.5) * dt)); j.load = lerp(j.load || 0, load, 1 - Math.exp(-6 * dt));
  if (j.tank || j.car) wingsSet({ thr: j.load, rpm: j.tank ? 700 + j.rpm * 0.75 : j.rpm, speed: sp, top: 41, within: !!jeeps.within, ground: true });
  if (j.cart) { if (hornDown && !hornOn) jeeps.onCall?.(j); hornOn = hornDown; } else { engineSet(j.tank ? j.rpm * 0.62 : j.rpm, j.tank ? 0.35 + j.load : j.load, sp, rough || j.tank);
  if (hornDown !== hornOn) { hornOn = hornDown; horn(hornOn, { f: j.pos, dy: 1 }, j.car ? [311, 392] : undefined); if (hornOn) jeeps.onHorn?.(j); } } jeeps.honk = hornOn;
  player.pos.copy(j.pos); player.yaw = j.yaw; player.speed = sp; player.dir.set(Math.sin(j.yaw), Math.cos(j.yaw));
  player.vy = 0; player.ground = true; player.swimming = false;
}

/* ---------- run into, and over on its side ---------- */
// The one that is run into is pushed on, sliding on its tyres; hard enough, and it goes over (whose it is, and what they make of it: traffic.js)
function knock(j, o, v, nx, nz) {
  const t = performance.now(); if (t - (o.knockT || 0) < 700 || o.tank && !j.tank) return; o.knockT = t; bumpT = t; thud(Math.min(0.5, 0.1 + v * 0.035)); if (o.remote) return;
  o.push = { x: -nx * v * 0.6, z: -nz * v * 0.6, spin: (Math.random() - 0.5) * v * 0.16 }; o.speed *= 0.3; jeeps.onKnock?.(o, v, -nx, -nz);
}
/** a tank goes over a jeep that nobody sits in: it is pressed flat, and stays so till the next dawn */
function crush(j) {
  for (const o of jeeps.list) if (o !== j && !o.flat && !o.tank && !o.cart && !o.npc && !o.remote && !o.gang && Math.hypot(o.pos.x - j.pos.x, o.pos.z - j.pos.z) < 8 && Math.abs(o.pos.y - j.pos.y) < 1.8 && apart(foot(j), foot(o)) > 1e-4) { o.flat = 0.01; o.speed = 0; o.push = null; o.root.asleep = false; j.speed *= 0.55; feel('crash', 0.7, j.pos); thud(0.5); jeeps.onCrush?.(o); }
}
on('dawn', () => { for (const o of jeeps.list) if (o.flat) { o.flat = 0; o.root.scale.set(1, 1, 1); o.root.asleep = false; } });
/** over it goes; side +1: on to its left, -1: on to its right */
export function topple(j, side) { if (j.fall || j.tank) return; j.fall = { a: 0, w: 1.7, side, up: false, rest: false }; j.speed = j.steer = 0; if (j.cart) bolt(j); }
/** set on its wheels again */
export function raise(j) { if (!j.fall || j.fall.up) return false; j.fall.up = true; j.fall.rest = false; return true; }
/** as good as new, wherever it is */
export const mend = j => { j.fall = j.push = null; if (j.loose) { j.loose = null; j.nose = CART_NOSE; } };
const LIES = 1.5;
function slide(j, dt) {
  const P = j.push, F = j.fall; if (P) {
    const x = j.pos.x, z = j.pos.z, y = j.yaw, k = Math.exp(-(F ? 2.6 : 1.9) * dt); j.pos.x += P.x * dt; j.pos.z += P.z * dt; j.yaw += P.spin * dt; P.x *= k; P.z *= k; P.spin *= k;
    if (clearOf(j) > 0.6 || pen(j) > 0.05 || waterAt(j.pos.x, j.pos.z) - gAt(j.pos.x, j.pos.z) > 0.8) { j.pos.x = x; j.pos.z = z; j.yaw = y; j.push = null; } else if (Math.hypot(P.x, P.z) < 0.15) j.push = null;
  }
  if (F) { if (F.up) { F.a -= dt * 1.1; if (F.a <= 0) { j.fall = null; if (j.loose) { j.loose.back = true; j.loose.t = 0; } } } else if (F.a < LIES || F.w) { F.w += (F.a > 0.55 ? 7 : 3) * dt; F.a += F.w * dt; if (F.a >= LIES) { F.a = LIES; if (F.w > 1.2) thud(0.4); F.w = F.w > 2 ? -F.w * 0.18 : 0; } } }
  settle(j, dt); if (j.fall) { j.root.rotation.z = j.roll - j.fall.side * j.fall.a; j.root.position.y += Math.sin(Math.min(j.fall.a, 1.57)) * (wideOf(j) - 0.05); }
}

/* ---------- one of the valley's own people at the wheel (traffic.js): so fast, the wheels so far round. Far from you it is only moved along ---------- */
export function rollOn(j, dt, want, steer, near, hurry, drag = 5.5) {
  const v = j.speed, slow = Math.abs(want) < Math.abs(v) || want * v < 0, a = slow ? drag : hurry ? 3 : pullAt(Math.abs(v), 13) * 0.75 + 0.3, nv = v + clamp(want - v, -a * dt, a * dt); j.speed = Math.abs(nv) < 0.02 && !want ? 0 : nv;
  j.steer = lerp(j.steer, steer, 1 - Math.exp(-5 * dt)); const turn = j.speed * Math.tan(j.steer) / WB, n = Math.max(1, Math.ceil(Math.abs(j.speed) * dt / 0.3)), h = dt / n;
  for (let i = 0; i < n && j.speed; i++) { const ox = j.pos.x, oz = j.pos.z, oy = j.yaw; j.yaw += turn * h; j.pos.x += Math.sin(j.yaw) * j.speed * h; j.pos.z += Math.cos(j.yaw) * j.speed * h; if (near && (barred(j) || clearOf(j) > 1e-4 && (OUTBY.d > 0.6 || pen(j) > 0.05))) { j.pos.x = ox; j.pos.z = oz; j.yaw = oy; j.speed = 0; break; } }
  const acc = (j.speed - v) / Math.max(dt, 1e-3); j.squat = lerp(j.squat, clamp(-acc * 0.006, -0.05, 0.05), 1 - Math.exp(-5 * dt)); j.gx = lerp(j.gx || 0, j.speed * turn, 1 - Math.exp(-10 * dt)); j.lean = lerp(j.lean, clamp(j.gx * 0.012, -0.07, 0.07), 1 - Math.exp(-5 * dt));
  settle(j, dt); j.spin += j.speed * dt / (j.wr || WR); for (const w of j.wheels) { w.w.rotation.x = j.spin; if (w.front) w.pivot.rotation.y = j.steer; } turnWheel(j);
}

/* ---------- a jeep someone else in the room is driving: where their game says it is ---------- */
export function poseJeep(j, x, y, z, yaw, pitch, roll, steer, speed, dt) {
  j.pos.set(x, y, z); j.y = y; j.yaw = yaw; j.pitch = pitch; j.roll = roll; j.steer = steer; j.speed = speed;
  j.root.position.copy(j.pos); j.root.rotation.set(-pitch, yaw, roll, 'YXZ'); j.g = undefined; j.hw = feetOf(j).map(([u, v]) => under(j, u, v)); wheelsDown(j);
  j.spin += speed * dt / (j.wr || WR);
  for (const w of j.wheels) { w.w.rotation.x = j.spin; if (w.front) w.pivot.rotation.y = steer; }
  turnWheel(j);
}
// what the others need to draw the jeep you are driving
export const jeepState = j => [j.pos.x, j.y, j.pos.z, j.yaw, j.pitch, j.roll, j.steer, j.speed].map(v => +v.toFixed(3));
const SLOW = 3.2, taken = j => !!j.remote;   // (someone else in the room is at its wheel)

/* ---------- getting in and out ---------- */
function nearest(player, r) {
  let best = null, bd = r;
  for (const j of jeeps.list) { const d = Math.hypot(j.pos.x - player.pos.x, j.pos.z - player.pos.z) - (reachOf(j) - 3.4); if (d < bd && inView(j.pos.x, j.pos.z)) { bd = d; best = j; } }
  return best;
}
/** the one you stand by, on foot */
export const jeepBy = player => player.drive || player.mount || player.sit || player.carry ? null : nearest(player, 3.4);
/** how near you must be to get into it */
const reachOf = j => j.tank ? 5 : j.car ? 4 : 3.4;
export function jeepInteract(player) {
  if (player.drive) { if (Math.abs(player.drive.speed) > 1.5) bail(player); else leaveJeep(player); return true; }
  if (player.mount || player.sit || player.carry) return false;
  const j = nearest(player, 3.4); if (!j) return false; if (j.crewed) { jeeps.onToast?.('There are men in that one, and the hatch is shut'); return true; }
  if (j.flat) { jeeps.onToast?.('Pressed flat. Nobody drives that before tomorrow'); return true; }
  if (j.charred) { jeeps.onToast?.(j.cart ? 'There is nothing left of it but black boards' : 'Burnt out. It goes nowhere'); return true; }
  if (j.fall) { if (raise(j)) { jeeps.onRaise?.(j); } return true; }
  if (j.loose) { jeeps.onToast?.('The horse has to come back to it first'); return true; }
  // a friend at the wheel: in beside them (net/seats.js finds a free seat)
  if (taken(j)) { if (!jeeps.board?.(j)) jeeps.onToast?.(j.cart ? 'The cart is full' : 'The jeep is full'); return true; }
  // somebody at the wheel: out with them, if it goes slowly enough to get the door
  if (j.npc) { if (Math.abs(j.speed) > SLOW) return false; jeeps.snatch?.(j); }
  const inside = () => {
  if (player.drive || taken(j) || j.npc || j.fall || j.loose) return;
  if (j.other || j.army) j.stolen = true; if (j.army) jeeps.onArmy?.(j);
  player.drive = j; player.speed = 0; j.speed = 0; j.rpm = 800; if (j.tank) jeeps.onTank?.(); if (!j.cart && !(j.car || j.tank ? wings(j.tank ? 'tank' : 'eight') : false)) engine(true, { f: j.pos, dy: 0.9 });
  if (j.cart) { if (!drove) { drove = true; jeeps.onToast?.('W/S on and back, A/D turn, Shift trot, E call to the horse, F to get down'); } } else if (j.tank) { /* (tank.js says) */ } else if (!told) { told = true; jeeps.onToast?.('W/S drive and brake, A/D steer, Shift for more, Space handbrake, E horn, H headlights, F to get out, or to jump if it is moving'); }
  };
  // to the side of it by the driver's seat, then in
  if (j.tank && player.walkTo) { const c = Math.cos(j.yaw), sn = Math.sin(j.yaw), dx = player.pos.x - j.pos.x, dz = player.pos.z - j.pos.z, u = dx * c - dz * sn, w = clamp(dx * sn + dz * c, -2.4, 2.4), a = u < 0 ? -1 : 1, [tx, tz] = local(j, a * (j.wide + 0.4), w); player.walkTo(tx, tz, j.yaw - a * Math.PI / 2, inside); return true; }
  const O = outOf(j), W = wideOf(j), [x, z] = local(j, O[0][0], O[0][1]);
  if (!player.walkTo) { inside(); return true; }
  // (from its far side: round the nearer end of it, not into its flank)
  const side = Math.sign(O[0][0]), go = () => player.walkTo(x, z, j.yaw - side * 0.7, inside), c = Math.cos(j.yaw), sn = Math.sin(j.yaw), dx = player.pos.x - j.pos.x, dz = player.pos.z - j.pos.z, u = (dx * c - dz * sn) * side, w = dx * sn + dz * c;
  const N = noseOf(j), B = tailOf(j), end = w > (N + B) / 2 ? N + 0.6 : B - 0.6, via = (a, next) => { const [vx, vz] = local(j, a * side * (W + 0.6), end); player.walkTo(vx, vz, j.yaw, next, true); };
  if (u > W * 0.9) go(); else if (Math.abs(w - end) < 0.75 || w > N || w < B) via(1, go); else via(-1, () => via(1, go));
  return true;
}
let hinted = false, drove = false;
// out of it on the move: you on the road, and it goes on without you till it has run out, or struck something (player/bailout.js)
const _bv = new THREE.Vector3(), _bs = new THREE.Vector3();
function bail(player) {
  const j = player.drive, s = Math.sin(j.yaw), c = Math.cos(j.yaw), O = outOf(j), a = Math.sign(O[0][0]) || 1, u = a * (j.tank ? j.wide + 0.5 : wideOf(j) + 0.35), [x, z] = local(j, u, j.tank ? 0 : O[0][1]), k = j.sv?.vy || 0;
  letGo(j); player.drive = null; j.sv = null; if (Math.abs(j.speed) > 1) j.lone = { t: 0, turn: (Math.random() - 0.5) * 0.05 + j.steer * 0.25 }; _bv.set(s * j.speed + c * k, 0, c * j.speed - s * k); _bs.set(c * a, 0, -s * a); player.pos.set(x, Math.max(gAt(x, z), j.pos.y) + (j.tank ? 1.3 : 0.35), z); throwOut(player, _bv, _bs); }
function letGo(j) { skid(0); if (!j.cart) { engine(false); wings(null); } if (hornOn) { hornOn = false; if (!j.cart) horn(false); } }
function coast(j, dt) {
  const L = j.lone, v = j.speed, d = Math.sign(v) || 1, up = (gAt(j.pos.x + Math.sin(j.yaw) * d * 2, j.pos.z + Math.cos(j.yaw) * d * 2) - gAt(j.pos.x, j.pos.z)) / 2; L.t += dt; rollOn(j, dt, 0, L.turn, true, false, Math.max(0.35, (j.tank ? 5 : j.cart ? 2.6 : 1.25) + 9 * clamp(up, -0.6, 0.6)));
  if (waterAt(j.pos.x, j.pos.z) - gAt(j.pos.x, j.pos.z) > 0.8) j.speed *= Math.exp(-4 * dt); const hit = Math.abs(v) - Math.abs(j.speed); if (!j.speed && hit > 2) { thud(Math.min(0.35, hit * 0.03)); if (hit > 8.3 && !j.tank && !j.cart) jeepCrash(j, hit, false); }
  if (Math.abs(j.speed) < 0.05 || L.t > 40) { j.speed = 0; j.lone = null; save(); } }
export function leaveJeep(player) {
  const j = player.drive; if (!j) return; if (j.plane) { leavePlane(player); return; } if (!hinted && !j.mine) { hinted = true; jeeps.onToast?.('Hold on to it: E beside it lets you make it yours, and then it is on your map'); }
  player.drive = null; j.speed = 0; j.steer = 0; j.sv = null; j.lean = 0; skid(0); if (!j.cart) { engine(false); wings(null); } if (hornOn && j.cart) hornOn = false; if (hornOn) { hornOn = false; horn(false); }
  for (const w of j.wheels) if (w.front) w.pivot.rotation.y = 0;
  const spot = stepOut(j, 0);
  player.pos.set(spot[0], gAt(spot[0], spot[1]), spot[1]); player.speed = 0; player.vy = 0;
  player.riseT = 1.5; save();
}
// where someone in seat `seat` steps out: their own side first, then the other, then the back
export function stepOut(j, seat) {
  const O = outOf(j), own = Math.sign(seatOf(j, seat).x) === Math.sign(seatOf(j, 0).x) ? 0 : 1, order = j.tank ? [[j.wide + 0.45, 0], [-j.wide - 0.45, 0], [0, j.tail - 0.8]] : [O[own], O[1 - own], O[2]];
  for (const [u, v] of order) {
    const [x, z] = local(j, u, v); _p.set(x, gAt(x, z) + 0.5, z); const q = _p.clone();
    treeColliders(_p, 0.3); houseCollide(_p, 0.3); townCollide(_p, 0.3);
    if (_p.distanceTo(q) < 0.01 && waterAt(x, z) < gAt(x, z) + 0.6) return [x, z];
  }
  return local(j, order[0][0], order[0][1]);
}
// From fourteen metres off, a jeep of the same pictures but few pieces: its body welded into one mesh for each material, and thinned by what nobody can see
// from there (6 mm). It was 26 pieces and 200,000 corners at that distance, and again in every shadow map. The meshes are made once, for all of them alike.
let MID = null; const thinned = new WeakMap(), slim = g => { let t = thinned.get(g); if (!t) { t = part(g, null, null); t = t ? thin(t, 0.006) : g; thinned.set(g, t); } return t; };
function part(g, gr, m) { const N = g.attributes.normal, U = g.attributes.uv, P = g.attributes.position; if (!N || !U || !gr && g.groups.length > 1) return null; const ix = g.index, all = ix ? ix.count : P.count, a = gr ? gr.start : 0, n = Math.min(gr ? gr.count : all, all - a), p = new Float32Array(n * 3), q = new Float32Array(n * 3), u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const v = ix ? ix.getX(a + i) : a + i; p[i * 3] = P.getX(v); p[i * 3 + 1] = P.getY(v); p[i * 3 + 2] = P.getZ(v); q[i * 3] = N.getX(v); q[i * 3 + 1] = N.getY(v); q[i * 3 + 2] = N.getZ(v); u[i * 2] = U.getX(v); u[i * 2 + 1] = U.getY(v); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.BufferAttribute(q, 3)); o.setAttribute('uv', new THREE.BufferAttribute(u, 2)); if (m) o.applyMatrix4(m); return o; }
function middle(j, d) {
  if (j.car) { const st = d > (j.midAt ? 12.5 : 14) ? 1 : 0; if (j.midAt === undefined) { j.midAt = 0; j.midGeo = []; j.root.traverse(o => { if (o.isMesh && o.material.vertexColors) j.midGeo.push([o, o.geometry, null]); }); } if (st !== j.midAt) { j.midAt = st; for (const m of j.midGeo) m[0].geometry = st ? m[2] ||= thin(m[1].clone(), 0.012) : m[1]; } return; }
  if (j.tank || j.cart) return; if (!j.mid) { if (!j.far || j.far.far?.visible || j.charred) return; const fix = j.body.children[0], parts = [], inv = new THREE.Matrix4(); j.root.updateMatrixWorld(true); inv.copy(j.body.matrixWorld).invert(); fix.traverse(o => { if (o.isMesh) parts.push(o); });
    if (!MID) { const by = new Map(); parts.forEach((o, i) => { const L = Array.isArray(o.material) ? o.material : [o.material], G = Array.isArray(o.material) && o.geometry.groups.length ? o.geometry.groups : [null]; for (const gr of G) { const k = gr?.materialIndex || 0, g = part(o.geometry, gr || { start: 0, count: 1e9 }, _mm.multiplyMatrices(inv, o.matrixWorld)); if (!g) continue; const key = L[k].name + '|' + L[k].transparent; if (!by.has(key)) by.set(key, { i, k, L: [], glass: L[k].transparent }); by.get(key).L.push(g); } }); MID = [...by.values()].map(b => ({ i: b.i, k: b.k, glass: b.glass, g: thin(mergeGeometries(b.L), 0.006) })); }
    j.mid = MID.map(b => { const o = parts[b.i], m = new THREE.Mesh(b.g, Array.isArray(o.material) ? o.material[b.k] : o.material); m.name = 'jeeps'; m.castShadow = !b.glass; m.receiveShadow = true; m.visible = false; j.body.add(m); return m; }); j.midParts = parts; j.midAt = 0; j.midWheels = []; for (const w of j.wheels) w.w.traverse(o => { if (o.isMesh && !Array.isArray(o.material)) j.midWheels.push([o, o.geometry, slim(o.geometry)]); }); }
  const st = j.far.far?.visible ? 2 : d > (j.midAt === 1 ? 12.5 : 14) ? 1 : 0; if (st === j.midAt) return; j.midAt = st; for (const m of j.mid) m.visible = st === 1; if (st < 2) for (const o of j.midParts) o.layers.mask = st ? 0 : 1; for (const [o, a, b] of j.midWheels) o.geometry = st ? b : a;
}
const _mm = new THREE.Matrix4();
// each frame: the lamps at dusk, and what E would do here
export function updateJeeps(dt, player, night, eye = player.pos) {
  if (!wingsReady() && jeeps.list.some(j => (j.car || j.tank) && Math.abs(j.pos.x - eye.x) + Math.abs(j.pos.z - eye.z) < 160)) wingsNear();
  for (const j of jeeps.list) {
    if (j.lone) { if (player.drive === j || j.npc || j.remote || j.fall || j.flat || j.charred) j.lone = null; else coast(j, dt); }
    if (j.push || j.fall && !(j.fall.a >= LIES && !j.fall.w && !j.fall.up)) { if (player.drive === j) { j.push = null; } else slide(j, dt); }
    (j.far ||= farCopy(j.root, { at: 55 * VIEW.small, name: 'jeeps' })).update(player.drive === j ? 0 : Math.hypot(j.pos.x - eye.x, j.pos.z - eye.z)); middle(j, player.drive === j ? 0 : Math.hypot(j.pos.x - eye.x, j.pos.z - eye.z));
    { const k = (j.far.far?.visible ? 4 : 0) + (j.midAt || 0); if (k !== j.drawn) { j.drawn = k; j.lain = 0; j.root.asleep = false; } }   // (another copy of it is shown: it must be awake to be put where it stands, or there are wheels and no jeep)
    if (j.flat && j.flat < 1) { j.flat = Math.min(1, j.flat + dt * 3.2); j.root.scale.set(1 + 0.1 * j.flat, 1 - 0.7 * j.flat, 1 + 0.04 * j.flat); j.lain = 0; }
    { const w = j.pos.x + j.pos.z * 7 + j.pos.y * 3 + j.yaw * 11; j.lain = w === j.where && !j.fall && !j.push && !j.speed && player.drive !== j && !j.remote ? (j.lain || 0) + 1 : 0; j.where = w; j.root.asleep = j.lain > 40; }   // (it stands: core/walk.js goes past it)
    const on = (player.drive === j && jeeps.headOn) || (j.remote && j.lit) || ((j.npc || j.cart) && night > 0.35) ? 1 : 0;   // (the headlights: H, see nightlights.js)
    for (const m of j.M.lamps) m.emissiveIntensity = on * 2.5; if (j.cart) cartHorse(j, dt, player.drive === j ? 0 : Math.hypot(j.pos.x - eye.x, j.pos.z - eye.z), player.drive === j || !!j.npc);
  }
  let pr = '';
  if (player.drive?.plane) pr = ''; else if (player.drive) pr = Math.abs(player.drive.speed) < 1.5 ? player.drive.cart ? 'Get down from the cart' : `Get out of the ${player.drive.noun || 'jeep'}` : '';
  else if (!player.mount && !player.sit && !player.carry) { const j = nearest(player, 3.4); if (j) pr = j.charred || j.flat || j.crewed ? '' : j.fall ? j.fall.up ? '' : `Set the ${j.cart ? 'cart' : 'jeep'} on its wheels` : j.loose ? '' : taken(j) ? (jeeps.boardPrompt?.(j) || (j.cart ? 'The cart is full' : 'The jeep is full')) : j.npc ? Math.abs(j.speed) > SLOW ? '' : `Take the ${j.cart ? 'cart' : 'jeep'} from ${j.npc.m?.name || 'the driver'}` : 'Drive ' + (j.mine ? j.cart ? 'your cart' : `your ${j.noun || 'jeep'}` : j.name) + '  (hold E: more)'; }
  jeeps.prompt = pr;
}
