// The old jeeps: two Willys-type hill jeeps (the model: "Willy Jeep" by Ranger_08, CC-BY-4.0, baked by
// scripts/bake-jeep.mjs), the olive one parked on the Nainital road by the junction, a white one on the road into
// Sankri. F (or E) to get in and drive: W/S throttle and brake (and reverse), A/D steer, Shift to put your foot down,
// Space the handbrake, E the horn, F to get out. They stay where you leave them, and show on the maps. Left-hand drive, as the old Willys were.
import { slot } from '../core/save.js';
import * as THREE from 'three';
import { farCopy } from '../core/hlod.js';
import { VIEW } from '../core/viewdist.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clamp, lerp, nz } from '../core/math.js';
import { hAt, waterAt } from './data.js';
import { land } from './landscape.js';
import { HALF, M as GRID } from './layout.js';
import { treeColliders } from './flora.js';
import { houseCollide } from './houses.js';
import { townCollide } from './town.js';
import { engine, engineSet, horn, thud } from '../audio/ambience.js';
import { inView } from '../core/facing.js';

export const jeeps = { list: [], prompt: '', onToast: null };
// measured from the model when it loads (local: +z forward, +x the left side, y up, origin on the ground midway
// between the axles): wheelbase, track, wheel radius, the body's half width, its nose and tail
let WB = 2.03, TRACK = 1.25, WR = 0.33, HW = 0.79, NOSE = 1.65, TAIL = -1.7, WHEELS = [], PROBES = [];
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
  PROBES = [[HW, NOSE - 0.1], [-HW, NOSE - 0.1], [0, NOSE], [HW, 0], [-HW, 0], [HW, TAIL + 0.1], [-HW, TAIL + 0.1], [0, TAIL]];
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
  const a = (side === 'L' ? 0.3 : Math.PI - 0.3) - Math.max(-0.75, Math.min(0.75, j.steer * WHEEL.turn));
  out.copy(WHEEL.c).addScaledVector(WHEEL_U, Math.sin(a) * WHEEL.r); out.x += Math.cos(a) * WHEEL.r;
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
      if (/^jeep$/i.test(mt.name) && o.white && whiteMap) { const c = mt.clone(); c.map = whiteMap; return c; }
      if (/^jeep$/i.test(mt.name) && o.tint) { const c = mt.clone(); c.color = new THREE.Color(o.tint); return c; }   // (the olive paint tinted: maroon)
      if (/headlight/i.test(mt.name)) { const c = mt.clone(); c.emissive = new THREE.Color(0xfff1c8); c.emissiveIntensity = 0; c.emissiveMap = c.map; M.lamps.push(c); return c; }
      return mt;
    });
    if (m.material.length === 1) m.material = m.material[0];
  });
  root.updateMatrixWorld(true);
  const wheels = template.wheels.map(w => {
    const steer = new THREE.Group(), spin = new THREE.Group();
    steer.position.copy(w.c); steer.add(spin); root.add(steer); root.updateMatrixWorld(true);
    const node = fix.getObjectByName(w.n); spin.attach(node);
    return { pivot: steer, w: spin, front: w.front };
  });
  return { root, body, wheels, M };
}
// where a foot rests in the jeep, the ankle, in the world: the floor is at 0.48 (measured off the mesh), the driver's by the pedals
export function jeepFoot(j, seat, side, out) {
  const S = SEATS[seat] || SEAT, sg = side === 'L' ? 1 : -1, front = seat < 2;
  out.set(S.x + sg * (seat === 0 ? 0.115 : 0.1), 0.6, S.z + (front ? 0.7 : 0.42)); return j.body.localToWorld(out);
}
// what a long coat or a skirt must stay inside of, in the seat: the floor, the open side and the seat's front edge
const _p0 = new THREE.Vector3(), _n0 = new THREE.Vector3(), PL = [new THREE.Vector4(), new THREE.Vector4()];
export function jeepPlanes(j, seat) {
  const S = SEATS[seat] || SEAT, sg = Math.sign(S.x) || 1; j.body.updateMatrixWorld(true);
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
];
function makeJeep(scene, i, k, s) {
    const m = buildModel(k); scene.add(m.root);
    const j = { id: i, name: k.name, color: '#' + new THREE.Color(k.paint).getHexString(), ...m, pos: new THREE.Vector3(s.x, hAt(s.x, s.z), s.z), yaw: s.yaw, speed: 0, steer: 0, pitch: 0, roll: 0, vy: 0, y: hAt(s.x, s.z), lean: 0, squat: 0, spin: 0, rpm: 800, prevY: 0 };
    settle(j, 0, true); jeeps.list.push(j);
    return j;
}
// (one jeep, put down anywhere: the animation lab)
export async function addJeep(scene, x, z, yaw) { await loadJeeps(); return makeJeep(scene, jeeps.list.length, KINDS[0], { x, z, yaw }); }
export const placeJeep = (j, x, z, yaw) => { j.pos.set(x, hAt(x, z), z); j.yaw = yaw; j.speed = j.steer = 0; settle(j, 0, true); };
export async function buildJeeps(scene) {
  const hl = land.hills; if (!hl) return;
  try { await loadJeeps(); } catch (e) { console.warn('jeeps: could not load the model', e); return; }
  let saved = null; try { saved = JSON.parse(localStorage.getItem('wl-jeeps') || 'null'); } catch (e) { }
  KINDS.forEach((k, i) => {
    const road = hl.roads.find(r => r.name === k.road) || hl.roads[i % hl.roads.length]; if (!road) return;
    const s = saved?.[i] && isFinite(saved[i].x) ? saved[i] : verge(road, k.dist, k.fromEnd);
    makeJeep(scene, i, k, s);
  });
}
function save() { if (slot.name !== 'free') return; try {   /* (where the story leaves them is not where you did) */ localStorage.setItem('wl-jeeps', JSON.stringify(jeeps.list.map(j => ({ x: +j.pos.x.toFixed(2), z: +j.pos.z.toFixed(2), yaw: +j.yaw.toFixed(3) })))); } catch (e) { } }

/* ---------- on the ground ---------- */
const local = (j, u, v) => { const c = Math.cos(j.yaw), s = Math.sin(j.yaw); return [j.pos.x + u * c + v * s, j.pos.z - u * s + v * c]; };
function onRoad(x, z) { const r = Math.round((z + HALF) / 2) * GRID + Math.round((x + HALF) / 2); return (land.road && land.road[r] > 110) || (land.paved && land.paved[r] > 110); }
// the four wheels on the ground: the body's height, pitch and roll; in the air when the ground falls away faster
// than it can drop (over a crest at speed)
function settle(j, dt, snap) {
  const h = WHEELS.map(([u, v]) => hAt(...local(j, u, v)));
  const g = (h[0] + h[1] + h[2] + h[3]) / 4, pitch = Math.atan2((h[0] + h[1]) / 2 - (h[2] + h[3]) / 2, WB), roll = Math.atan2((h[0] + h[2]) / 2 - (h[1] + h[3]) / 2, TRACK);
  let landed = 0;
  if (snap) { j.y = g; j.vy = 0; j.pitch = pitch; j.roll = roll; }
  else if (j.y > g + 0.03) {   // flying
    j.vy -= 20 * dt; j.y += j.vy * dt;
    if (j.y <= g) { landed = -j.vy; j.y = g; j.vy = 0; }
  } else { j.vy = clamp((g - j.y) / Math.max(dt, 1e-3), -2, 7); j.y = g; }
  if (!snap) { const k = 1 - Math.exp(-(j.y > g + 0.03 ? 2 : 10) * dt); j.pitch = lerp(j.pitch, pitch, k); j.roll = lerp(j.roll, roll, k); }
  j.pos.y = j.y;
  j.root.position.copy(j.pos);
  j.root.rotation.set(-j.pitch, j.yaw, j.roll, 'YXZ');
  // the body on its springs: a squat as it pulls away, a dive under the brakes, a lean out of a turn, a shake on the rough
  const shake = !snap && Math.abs(j.speed) > 1.5 && !onRoad(j.pos.x, j.pos.z) ? nz(j.pos.x * 1.7, j.pos.z * 1.7) * 0.025 * Math.min(1, Math.abs(j.speed) / 8) : 0;
  j.body.position.y = shake; j.body.rotation.set(j.squat, 0, j.lean + shake * 0.6);
  return landed;
}

/* ---------- bumping into things ---------- */
const _p = new THREE.Vector3();
// how far into things it is: trees, walls, barriers, the other jeep
function pen(j) {
  let t = 0;
  for (const [u, v] of PROBES) {
    const [x, z] = local(j, u, v); _p.set(x, j.y + 0.6, z);
    treeColliders(_p, 0.2); houseCollide(_p, 0.2); townCollide(_p, 0.2);
    t += Math.hypot(_p.x - x, _p.z - z);
  }
  for (const o of jeeps.list) if (o !== j) t += Math.max(0, 3.3 - Math.hypot(o.pos.x - j.pos.x, o.pos.z - j.pos.z));
  return t;
}
// a move is refused if it goes further into something (so a jeep touching a wall can always back out of it),
// into deep water, or up a bank too steep to climb
function blocked(j, pen0) {
  if (pen(j) > pen0 + 0.01) return 'hit';
  const [fx, fz] = local(j, 0, j.speed < 0 ? TAIL : NOSE);
  if (waterAt(fx, fz) - hAt(fx, fz) > 0.95) return 'water';
  if (hAt(fx, fz) - j.y > 1.0 && !onRoad(fx, fz)) return 'bank';   // (on the road it is never a bank: the inside of a hairpin climbs)
  return null;
}
// keep the wanderer (on foot) out of the jeeps
export function jeepCollide(p, r) {
  for (const j of jeeps.list) {
    if (p.y > j.y + 1.9) continue;
    const dx = p.x - j.pos.x, dz = p.z - j.pos.z, c = Math.cos(j.yaw), s = Math.sin(j.yaw);
    const u = dx * c - dz * s, v = dx * s + dz * c, hu = HW + r, v0 = TAIL - r, v1 = NOSE + r;
    if (Math.abs(u) >= hu || v <= v0 || v >= v1) continue;
    const pu = hu - Math.abs(u), pv = Math.min(v - v0, v1 - v);
    let nu = u, nv = v; if (pu < pv) nu = Math.sign(u || 1) * hu; else nv = v - v0 < v1 - v ? v0 : v1;
    p.x = j.pos.x + nu * c + nv * s; p.z = j.pos.z - nu * s + nv * c;
  }
}

// is x, z within `m` metres of the jeep's body? (for a jeep running someone down)
export function jeepTouches(j, x, z, m) {
  const dx = x - j.pos.x, dz = z - j.pos.z, c = Math.cos(j.yaw), s = Math.sin(j.yaw), u = dx * c - dz * s, v = dx * s + dz * c;
  return Math.abs(u) < HW + m && v > TAIL - m && v < NOSE + m;
}

/* ---------- driving (called from the player's update while in the driver's seat) ---------- */
export const GEARS = [0, 4, 7.5, 11, 99];
let hornOn = false, waterWarned = 0, told = false;
export function driveStep(dt, player, f, s, run, hornDown, handbrake = false) {
  const j = player.drive, v = j.speed, rough = !onRoad(j.pos.x, j.pos.z);
  // (a hill-road jeep: ~42 km/h, ~48 with Shift, about 60% of that off the road. It pulls away briskly, 25 km/h
  // in ~2 s, then the last of its speed comes slowly: the engine's pull falls away as the square of what's left)
  const vmax = (run ? 22.5 : 18.5) * (rough ? 0.62 : 1);
  // throttle, brake, reverse
  let acc = 0, load = 0;
  if (f > 0.05) { if (v < -0.3) acc = 9 * f; else { acc = 6 * f * (v > vmax ? -0.5 : Math.pow(1 - v / vmax, 2.2)); load = f; } }
  else if (f < -0.05) { if (v > 0.3) acc = 9 * f; else { acc = 2.4 * f * clamp(1 + v / 4.5, -0.5, 1); load = -f * 0.6; } }
  // the road holds it back: rolling, the rough, the air, and the hill
  const roll = (rough ? 1.1 : 0.3) + 0.003 * v * v;
  if (Math.abs(v) > 0.05) acc -= Math.sign(v) * roll;
  acc -= 9.8 * Math.sin(j.pitch) * 0.6;
  const depth = waterAt(j.pos.x, j.pos.z) - j.y; if (depth > 0.25) acc -= Math.sign(v) * depth * 7;
  if (handbrake && Math.abs(v) > 0.05) { acc = -Math.sign(v) * Math.min(Math.abs(v) / dt, 8); load = 0; }   // (the rear wheels locked: a hard stop)
  let nv = v + acc * dt;
  if (Math.abs(f) < 0.05 && Math.abs(nv) < 0.25 && Math.abs(j.pitch) < 0.12) nv = 0;
  if (Math.sign(nv) !== Math.sign(v) && v !== 0 && Math.abs(f) < 0.05) nv = 0;   // (drag stops it, never pushes it back)
  j.speed = nv;
  // steering: less lock the faster it goes
  const lock = 0.72 / (1 + Math.abs(nv) * 0.09);   // (full lock at a crawl, for the hairpins; little at speed)
  // (the wheel turns slowly, as a real one does under the hands: a tap of A or D barely moves it, holding turns it
  // fully in about a second; it comes back to centre a little quicker)
  const want = -s * lock, back = Math.abs(want) < Math.abs(j.steer) || Math.sign(want) !== Math.sign(j.steer);
  j.steer = lerp(j.steer, want, 1 - Math.exp(-(back ? 3.2 : 1.9) * dt));
  const yawRate = nv * Math.tan(j.steer) / WB;
  // move in short steps, so nothing is driven through
  const n = Math.max(1, Math.ceil(Math.abs(nv) * dt / 0.25)), h = dt / n;
  for (let i = 0; i < n; i++) {
    const ox = j.pos.x, oz = j.pos.z, oy = j.yaw, p0 = pen(j);
    j.yaw += yawRate * h; j.pos.x += Math.sin(j.yaw) * nv * h; j.pos.z += Math.cos(j.yaw) * nv * h;
    const b = blocked(j, p0);
    if (b) {
      jeeps.lastBlock = { why: b, x: +j.pos.x.toFixed(2), z: +j.pos.z.toFixed(2), pen: +pen(j).toFixed(3), p0: +p0.toFixed(3), ground: +(hAt(...local(j, 0, NOSE)) - j.y).toFixed(2) };   // (for the tests)
      j.pos.x = ox; j.pos.z = oz; j.yaw = oy;
      if (b === 'water') { j.speed = 0; if (performance.now() - waterWarned > 4000) { waterWarned = performance.now(); jeeps.onToast?.('Too deep for the jeep'); } }
      else { if (Math.abs(j.speed) > 2.5) thud(Math.min(0.35, Math.abs(j.speed) * 0.03)); j.speed = -j.speed * 0.2; }
      break;
    }
  }
  const rr = Math.hypot(j.pos.x, j.pos.z); if (rr > 890) { j.pos.x *= 890 / rr; j.pos.z *= 890 / rr; j.speed *= 0.5; }
  // what the people in it feel, m/s2: along it and across it (smoothed a little: a body does not feel a single frame)
  { const k = 1 - Math.exp(-14 * dt); j.gz = lerp(j.gz || 0, clamp((j.speed - v) / Math.max(dt, 1e-3), -14, 14), k); j.gx = lerp(j.gx || 0, clamp(j.speed * yawRate, -14, 14), k); }
  // the springs
  j.squat = lerp(j.squat, clamp(-acc * 0.006, -0.05, 0.05), 1 - Math.exp(-5 * dt));
  j.lean = lerp(j.lean, clamp(nv * yawRate * 0.012, -0.07, 0.07), 1 - Math.exp(-5 * dt));
  const landed = settle(j, dt);
  if (landed > 3.5) thud(Math.min(0.4, landed * 0.05));
  // the wheels turn and steer
  j.spin += nv * dt / WR;
  for (const w of j.wheels) { w.w.rotation.x = j.spin; if (w.front) w.pivot.rotation.y = j.steer; }
  turnWheel(j);
  // the engine: four gears, the revs climbing through each
  const sp = Math.abs(nv); let rpm;
  if (nv < -0.2) rpm = 800 + sp / 4.5 * 2000;
  else { let g = 0; while (g < 3 && sp > GEARS[g + 1]) g++; rpm = 800 + clamp((sp - GEARS[g] * 0.7) / (Math.min(GEARS[g + 1], 14) - GEARS[g] * 0.7), 0, 1.1) * 2800; }
  rpm += load * 300; j.rpm = lerp(j.rpm, rpm, 1 - Math.exp(-6 * dt));
  engineSet(j.rpm, load, sp, rough);
  if (hornDown !== hornOn) { hornOn = hornDown; horn(hornOn, { f: j.pos, dy: 1 }); }
  player.pos.copy(j.pos); player.yaw = j.yaw; player.speed = sp; player.dir.set(Math.sin(j.yaw), Math.cos(j.yaw));
  player.vy = 0; player.ground = true; player.swimming = false;
}

/* ---------- a jeep someone else in the room is driving: where their game says it is ---------- */
export function poseJeep(j, x, y, z, yaw, pitch, roll, steer, speed, dt) {
  j.pos.set(x, y, z); j.y = y; j.yaw = yaw; j.pitch = pitch; j.roll = roll; j.steer = steer; j.speed = speed;
  j.root.position.copy(j.pos); j.root.rotation.set(-pitch, yaw, roll, 'YXZ');
  j.spin += speed * dt / WR;
  for (const w of j.wheels) { w.w.rotation.x = j.spin; if (w.front) w.pivot.rotation.y = steer; }
  turnWheel(j);
}
// what the others need to draw the jeep you are driving
export const jeepState = j => [j.pos.x, j.y, j.pos.z, j.yaw, j.pitch, j.roll, j.steer, j.speed].map(v => +v.toFixed(3));
const taken = j => !!j.remote;   // (someone else in the room is at its wheel)

/* ---------- getting in and out ---------- */
function nearest(player, r) {
  let best = null, bd = r;
  for (const j of jeeps.list) { const d = Math.hypot(j.pos.x - player.pos.x, j.pos.z - player.pos.z); if (d < bd && inView(j.pos.x, j.pos.z)) { bd = d; best = j; } }
  return best;
}
export function jeepInteract(player) {
  if (player.drive) { if (Math.abs(player.drive.speed) > 1.5) return true; leaveJeep(player); return true; }
  if (player.mount || player.sit || player.carry) return false;
  const j = nearest(player, 3.4); if (!j) return false;
  // a friend at the wheel: in beside them (net/seats.js finds a free seat)
  if (taken(j)) { if (!jeeps.board?.(j)) jeeps.onToast?.('The jeep is full'); return true; }
  const inside = () => {
  if (player.drive || taken(j)) return;
  player.drive = j; player.speed = 0; j.speed = 0; j.rpm = 800; engine(true, { f: j.pos, dy: 0.9 });
  if (!told) { told = true; jeeps.onToast?.('W/S drive and brake, A/D steer, Shift for more, Space handbrake, E horn, H headlights, F to get out'); }
  };
  // to the side of it by the driver's seat, then in
  const [x, z] = local(j, OUT[0][0], OUT[0][1]);
  if (!player.walkTo) { inside(); return true; }
  // (from its far side: round the nearer end of it, not into its flank)
  const side = Math.sign(OUT[0][0]), go = () => player.walkTo(x, z, j.yaw - side * 0.7, inside), c = Math.cos(j.yaw), sn = Math.sin(j.yaw), dx = player.pos.x - j.pos.x, dz = player.pos.z - j.pos.z, u = (dx * c - dz * sn) * side, w = dx * sn + dz * c;
  const end = w > (NOSE + TAIL) / 2 ? NOSE + 0.6 : TAIL - 0.6, via = (a, next) => { const [vx, vz] = local(j, a * side * (HW + 0.6), end); player.walkTo(vx, vz, j.yaw, next, true); };
  if (u > HW * 0.9) go(); else if (Math.abs(w - end) < 0.75 || w > NOSE || w < TAIL) via(1, go); else via(-1, () => via(1, go));
  return true;
}
export function leaveJeep(player) {
  const j = player.drive; if (!j) return;
  player.drive = null; j.speed = 0; j.steer = 0; engine(false); if (hornOn) { hornOn = false; horn(false); }
  for (const w of j.wheels) if (w.front) w.pivot.rotation.y = 0;
  const spot = stepOut(j, 0);
  player.pos.set(spot[0], hAt(spot[0], spot[1]), spot[1]); player.speed = 0; player.vy = 0;
  player.riseT = 1.5; save();
}
// where someone in seat `seat` steps out: their own side first, then the other, then the back
export function stepOut(j, seat) {
  const own = Math.sign(SEATS[seat]?.x ?? SEAT.x) === Math.sign(SEAT.x) ? 0 : 1, order = [OUT[own], OUT[1 - own], OUT[2]];
  for (const [u, v] of order) {
    const [x, z] = local(j, u, v); _p.set(x, hAt(x, z) + 0.5, z); const q = _p.clone();
    treeColliders(_p, 0.3); houseCollide(_p, 0.3); townCollide(_p, 0.3);
    if (_p.distanceTo(q) < 0.01 && waterAt(x, z) < hAt(x, z) + 0.6) return [x, z];
  }
  return local(j, order[0][0], order[0][1]);
}
// each frame: the lamps at dusk, and what E would do here
export function updateJeeps(dt, player, night, eye = player.pos) {
  for (const j of jeeps.list) {
    (j.far ||= farCopy(j.root, { at: 55 * VIEW.k, name: 'jeeps' })).update(player.drive === j ? 0 : Math.hypot(j.pos.x - eye.x, j.pos.z - eye.z));
    const on = player.drive === j && jeeps.headOn ? 1 : 0;   // (the headlights: H, see nightlights.js)
    for (const m of j.M.lamps) m.emissiveIntensity = on * 2.5;
  }
  let pr = '';
  if (player.drive) pr = Math.abs(player.drive.speed) < 1.5 ? 'Get out of the jeep' : '';
  else if (!player.mount && !player.sit && !player.carry) { const j = nearest(player, 3.4); if (j) pr = taken(j) ? (jeeps.boardPrompt?.(j) || 'The jeep is full') : 'Drive ' + j.name; }
  jeeps.prompt = pr;
}
