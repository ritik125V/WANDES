// The railway as it moves: the track by you, two trains that go round by the clock (rail.js), their steam, lamps and sound, the lamps and gates of the crossings;
// and you: aboard at a station by F, in a seat by the window or beside the driver, off again at another; or knocked aside, if you stand before one.
// What is built along it: railYard.js; the trains' bodies: trainModel.js.
import { skinMat } from './planeSkin.js';
import * as THREE from 'three';
import { RAIL, M, LEN, KIND, HALTS, PLAT, TUNNELS, CROSSINGS, BED, TRAINS, trainAt, nextHalt, dueAt, railPos, railAt, yawAt, haltAt, kindAt } from './rail.js';
import { farRoadAt } from './farRoads.js';
import { makeTrain, turnWheels, seatIn, WHEEL, ENGINE, COACH } from './trainModel.js';
import { BORE } from './railYard.js';
import { steam } from './bombs.js';
import { sky } from './sky.js';
import { bodySources } from '../core/bodies.js';
import { clamp } from '../core/math.js';
import { trainSound, trainSet, chuff, clack, knock, whistle, bell } from '../audio/train.js';

export const railway = { trains: [], prompt: '', onToast: null, onHit: null, onJeep: null, onRide: null, chunks: [], board: null, ready: false };
export const clockNow = () => Date.now() / 1000 + (railway.shift || 0);   // (the wall clock: the same for everybody in a room)
const mats = {}, _a = {}, _b = {}, _q = {}, _v = new THREE.Vector3(), _w = new THREE.Vector3(), _r = new THREE.Vector3(), _m = new THREE.Matrix4(), _u = new THREE.Vector3();
let scene, group, sleepers, tubes = [], gates = railway.gates = [], frameNo = 0, near = null, heard = -1;

/* ---------- the track ---------- */
function picture() {   // (stones, and the sleepers among them, for the track further off)
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); let k = 7; const r = () => (k = (k * 16807) % 2147483647) / 2147483647; g.fillStyle = '#4b4741'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 15000; i++) { const v = 48 + r() * 92, w = 1.6 + r() * 3.4; g.fillStyle = `rgb(${v * 1.02 | 0},${v * 0.97 | 0},${v * 0.9 | 0})`; g.beginPath(); g.ellipse(r() * 512, r() * 512, w, w * (0.6 + r() * 0.4), r() * 3, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(70,45,28,.22)'; g.fillRect(166, 0, 52, 512); g.fillRect(294, 0, 52, 512); g.fillStyle = 'rgba(30,26,22,.25)'; g.fillRect(218, 0, 76, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function track() {
  mats.stones = (t => new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2.2, roughness: 0.96 }))(picture()); mats.rail = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.75 });
  const N = 48; for (let c = 0; c < M; c += N) {
    const n = Math.min(N, M - c), P = [], U = [], I = [], RP = [], RC = [], RI = [], X = [[-3.1, -BED - 0.12, 0], [-1.78, -0.13, 0.27], [-0.62, -0.16, 0.42], [0.62, -0.16, 0.58], [1.78, -0.13, 0.73], [3.1, -BED - 0.12, 1]], [mx, mz, my] = RAIL[(c + (n >> 1)) % M]; let v = c * 4;
    for (let i = 0; i <= n; i++) { const p = RAIL[(c + i) % M], yaw = yawAt((c + i) % M), co = Math.cos(yaw), s = Math.sin(yaw), x = p[0] - mx, y = p[2] - my, z = p[1] - mz; v = (c + i) * 4; const over = CROSSINGS.some(q => q.kind === 'level' && Math.abs(q.i - c - i) < 2) ? 0.14 : 0;   /* (a road goes over it here) */ for (const [u, h, t] of X) { P.push(x + co * u, y + h - over, z - s * u); U.push(t, v / 5.2); } if (i < n) for (let k = 0; k < 5; k++) { const a = i * 6 + k; I.push(a, a + 6, a + 1, a + 1, a + 6, a + 7); }
      for (const e of [-1, 1]) for (const [u, h, shine] of [[-0.036, -0.17, 0], [-0.036, 0, 1], [0.036, 0, 1], [0.036, -0.17, 0]]) { RP.push(x + co * (e * 0.7535 + u), y + h, z - s * (e * 0.7535 + u)); RC.push(...(shine ? [0.62, 0.64, 0.66] : [0.13, 0.07, 0.045])); } if (i < n) for (const e of [0, 4]) for (let k = 0; k < 3; k++) { const a = i * 8 + e + k; RI.push(a, a + 8, a + 1, a + 1, a + 8, a + 9); } }
    const make = (P, I, m, f) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); f(g); g.setIndex(I); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.position.set(mx, my, mz); o.receiveShadow = true; o.matrixAutoUpdate = false; o.updateMatrix(); group.add(o); return o; };
    railway.chunks.push({ x: mx, z: mz, a: make(P, I, mats.stones, g => g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2))), b: make(RP, RI, mats.rail, g => g.setAttribute('color', new THREE.Float32BufferAttribute(RC, 3))) });
  }
  const g = new THREE.BoxGeometry(2.55, 0.15, 0.25); sleepers = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#5a4938', roughness: 0.92 }), 420); sleepers.receiveShadow = true; sleepers.frustumCulled = false; sleepers.count = 0; group.add(sleepers); sleepers.userData.at = -1;
}
// (the sleepers themselves, by you: 260 m of them, laid again as you go along)
function lay(p) {
  const q = railAt(p.x, p.z) || nearest(p); if (!q || q.d > 90) { sleepers.count = 0; sleepers.userData.at = -1; return; } const i0 = q.i; if (Math.abs(i0 - sleepers.userData.at) < 8 && sleepers.count) return; sleepers.userData.at = i0; let n = 0; const s0 = Math.round(i0 / M * LEN / 0.65) * 0.65;
  for (let k = -210; k < 210; k++) { const s = s0 + k * 0.65; railPos(s, _a); railPos(s + 0.4, _b); const yaw = Math.atan2(_b.x - _a.x, _b.z - _a.z), j = Math.sin(k * 91.7 + s0) * 0.5; _m.makeRotationY(yaw + j * 0.02).setPosition(_a.x, _a.y - 0.215 + j * 0.012, _a.z); sleepers.setMatrixAt(n++, _m); } sleepers.count = n; sleepers.instanceMatrix.needsUpdate = true;
}
function nearest(p) { let d = 1e9, b = null; for (const c of railway.chunks) { const e = Math.hypot(c.x - p.x, c.z - p.z); if (e < d) { d = e; b = c; } } if (!b || d > 260) return null; const c = railway.chunks.indexOf(b) * 48; let bi = 0; d = 1e9; for (let i = c; i < c + 48 && i < M; i++) { const e = Math.hypot(RAIL[i][0] - p.x, RAIL[i][1] - p.z); if (e < d) { d = e; bi = i; } } return { d, i: bi }; }

/* ---------- the tunnels from within: brick, and a lamp every forty metres; there only while you ride through ---------- */
function bores() {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }); for (const [a, b] of TUNNELS) { const P = [], C = [], I = [], n = b - a, R = 14, [mx, mz, my] = RAIL[a], prof = [[-BORE.w, -0.6], ...Array.from({ length: R + 1 }, (_, k) => { const f = k / R * Math.PI; return [-Math.cos(f) * BORE.w, BORE.h + Math.sin(f) * BORE.w]; }), [BORE.w, -0.6]], K = prof.length;
    for (let i = 0; i <= n * 2; i++) { const e = i / 2, j = Math.min(n - 1, e | 0), t = e - j, p = RAIL[a + j], q = RAIL[a + j + 1], yaw = yawAt(a + j), x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t, y = p[2] + (q[2] - p[2]) * t, near = Math.min(e % 10, 10 - e % 10), L = Math.exp(-near * near / 1.6); prof.forEach(([u, h], k) => { P.push(x + Math.cos(yaw) * u - mx, y + h - my, z - Math.sin(yaw) * u - mz); const g = (0.5 + 0.5 * Math.abs(Math.sin(i * 12.9 + k * 7.3))) * (0.016 + 0.3 * L * (k < 7 ? 1 : 0.35)); C.push(g * 1.25, g * 0.86, g * 0.5); }); if (i < n * 2) for (let k = 0; k < K - 1; k++) { const o = i * K + k; I.push(o, o + 1, o + K, o + 1, o + K + 1, o + K); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); const o = new THREE.Mesh(g, mat); o.position.set(mx, my, mz); o.visible = false; group.add(o); tubes.push({ a, b, o }); }
}

/* ---------- the crossings: two lamps that wink, a pole that comes down ---------- */
function crossings() {
  const red = () => new THREE.MeshBasicMaterial({ color: '#3a0906', toneMapped: false }), W = new THREE.MeshStandardMaterial({ color: '#f0ece0', roughness: 0.6 }), D = new THREE.MeshStandardMaterial({ color: '#a8231c', roughness: 0.6 });
  for (const c of CROSSINGS) if (c.kind === 'level') { const p = RAIL[c.i], r = farRoadAt(p[0], p[1]), a = r.r.pts[r.i], b = r.r.pts[r.i + 1], ry = Math.atan2(b[0] - a[0], b[1] - a[1]), y0 = yawAt(c.i), G = { i: c.i, x: p[0], z: p[1], lamps: [red(), red()], poles: [], k: 0 };
    for (const e of [1, -1]) { const d = 4.9 / Math.max(0.5, Math.abs(Math.sin(ry - y0))), w = r.r.w / 2 + 0.9, x = p[0] + Math.sin(ry) * e * d - Math.cos(ry) * e * w, z = p[1] + Math.cos(ry) * e * d + Math.sin(ry) * e * w, o = new THREE.Group(); o.position.set(x, railway.hAt(x, z), z); o.rotation.y = ry + (e > 0 ? 0 : Math.PI); for (const s of [0, 1]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 8), G.lamps[s]); m.position.set((s - 0.5) * 0.44, 2.1, 0.1); o.add(m); }
      const pole = new THREE.Group(); pole.position.set(0, 1.05, -0.18); const l = r.r.w * 0.62 + 0.7; for (let k = 0; k < 7; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(l / 7, 0.11, 0.05), k % 2 ? D : W); m.position.x = (k + 0.5) * l / 7; m.castShadow = true; pole.add(m); } const t = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.34, 0.12), D); t.position.x = -0.35; pole.add(t); o.add(pole); G.poles.push(pole); group.add(o); (G.sets ||= []).push(o); }
    gates.push(G); }
}

export function buildRailway(sc, { hAt }) {
  scene = sc; railway.hAt = hAt; group = new THREE.Group(); group.name = 'railway'; scene.add(group); Object.assign(mats, { body: skinMat({ low: true, dirt: 1.2, mud: 0.85, roof: 3.25 }), glass: new THREE.MeshStandardMaterial({ color: '#a9bcc0', roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.24, depthWrite: false, emissive: '#ffb25a', emissiveIntensity: 0 }), lamp: new THREE.MeshBasicMaterial({ vertexColors: true }) });
  track(); bores(); crossings(); TRAINS.forEach((t, n) => { const T = makeTrain(t.id, mats); T.id = t.id; T.n = n; T.now = {}; T.beat = 0; T.joint = 0; T.turn = 0; T.root.visible = false; group.add(T.root); railway.trains.push(T); });
  bodySources.push((x, z, f) => { for (const T of railway.trains) if (T.root.visible && T.now.v < 2.5) for (const c of T.cars) { if (Math.hypot(c.x - x, c.z - z) > c.len) continue; const s = Math.sin(c.yaw), co = Math.cos(c.yaw), v = clamp((x - c.x) * s + (z - c.z) * co, -c.len / 2, c.len / 2); for (const e of [-0.75, 0, 0.75]) f(c.x + s * v + co * e, c.z + co * v - s * e, 0.62); } }); railway.ready = true;
}

/* ---------- every frame ---------- */
function setCar(T, c) {   // (each goes by its two bogies, so that it leans into the bends as a real one does)
  const s = T.now.s - c.at, h = Math.max(1.35, c.len / 2 - 2.6); railPos(s + h, _a); railPos(s - h, _b); c.x = (_a.x + _b.x) / 2; c.y = (_a.y + _b.y) / 2; c.z = (_a.z + _b.z) / 2; const dx = _a.x - _b.x, dy = _a.y - _b.y, dz = _a.z - _b.z; c.yaw = Math.atan2(dx, dz); c.pitch = -Math.atan2(dy, Math.hypot(dx, dz)); const v = T.now.v, j = v > 1 ? (Math.sin(s * 0.34 + c.at) * 0.0055 + Math.sin(s * 0.9 + c.at) * 0.0022 + Math.max(0, 1 - ((s + c.at) % 18.3) / 0.9) * 0.004) * Math.min(1, v / 12) : 0; c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(c.pitch, c.yaw, j);
}
const ORDER = [];
/** before you are placed (net/seats.js): where the trains are now. player.carry of kind 'train' is a seat in one */
export function moveTrains() { const now = clockNow(); for (const T of railway.trains) { trainAt(T.n, now, T.now); for (const c of T.cars) setCar(T, c); } }
export function trainSeat(player, cam) {
  const c = player.carry, T = railway.trains[c.n], K = T.cars[c.car]; K.g.updateMatrixWorld(true); c.seat.set(...c.at).applyMatrix4(K.g.matrixWorld); K.g.getWorldQuaternion(c.quat); player.pos.set(c.seat.x, c.seat.y - c.at[1] + (K.cab ? 1.6 : COACH.floor), c.seat.z); const d = K.yaw - (c.yaw ?? K.yaw); cam.yaw += Math.atan2(Math.sin(d), Math.cos(d)); c.yaw = player.yaw = K.yaw; c.speed = T.now.v; c.dark = kindAt(T.now.s - K.at) === 1; return true;
}
const minutes = s => s < 50 ? 'in less than a minute' : s < 100 ? 'in about a minute' : `in about ${Math.round(s / 60)} minutes`;
export const trainPrompt = c => railway.trains[c.n].now.halt >= 0 ? `Get out at ${HALTS[railway.trains[c.n].now.halt].name}` : '';
/** off the train, on to the platform; null: it is not standing at one */
export function trainOut(c) { const T = railway.trains[c.n], n = T.now.halt; if (n < 0) { const q = nextHalt(c.n, clockNow()); railway.onToast?.(`Next stop: ${q.name}, ${minutes(q.in)}`); return null; } const H = HALTS[n], K = T.cars[c.car], v = clamp((K.x - H.x) * Math.sin(H.yaw) + (K.z - H.z) * Math.cos(H.yaw), -PLAT.len / 2 + 1, PLAT.len / 2 - 1), [x, z] = haltAt(H, H.side * (PLAT.off + 1.5), v); return { x, y: H.y + PLAT.up + 0.05, z, yaw: H.yaw + H.side * Math.PI / 2 }; }
/** F by a train that stands, E on a platform while none does */
export function railInteract(player) {
  if (!near) return false; if (near.H) { const q = dueAt(near.n, clockNow()), h = nextHalt(q.train, clockNow() + q.in + 1); railway.onToast?.(`The next train: ${minutes(q.in)}, for ${h.name}`); return true; }
  const { T, k, cab } = near, K = T.cars[k]; let at = ENGINE.cab, side = 1; if (!cab) { const c = Math.cos(K.yaw), s = Math.sin(K.yaw), v = (player.pos.x - K.x) * s + (player.pos.z - K.z) * c; side = (player.pos.x - K.x) * c - (player.pos.z - K.z) * s > 0 ? -1 : 1; at = seatIn(clamp(Math.round(v / COACH.pitch + (COACH.bays - 1) / 2), 0, COACH.bays - 1), side); }   // (by the window on the far side: the hills, not the platform)
  player.carry = { kind: 'train', n: T.n, car: k, at, cab, seat: new THREE.Vector3(), quat: new THREE.Quaternion(), speed: 0 }; railway.onRide?.(K.yaw, cab ? 0.1 : side); const q = nextHalt(T.n, clockNow() + (T.now.left || 0) + 1); railway.onToast?.(`${cab ? 'On the footplate, beside the driver' : 'You find a seat by the window'}. Next stop: ${q.name}. V: look from outside`); return true;
}
function look(player) {
  near = null; railway.prompt = ''; if (player.drive || player.mount || player.carry || player.sit || player.busy || player.swimming || player.knockedOut) return; const p = player.pos;
  for (const T of railway.trains) if (T.root.visible && T.now.halt >= 0) { let b = null, d = 3.6; T.cars.forEach((c, k) => { if (!c.seats && !c.cab) return; const s = Math.sin(c.yaw), co = Math.cos(c.yaw), dx = p.x - c.x, dz = p.z - c.z, u = Math.abs(dx * co - dz * s), v = dx * s + dz * co, over = Math.max(0, Math.abs(c.cab ? v + 4.2 : v) - (c.cab ? 1.6 : c.len / 2)), e = Math.hypot(Math.max(0, u - 1.3), over); if (Math.abs(p.y - c.y) < 2 && e < d) { d = e; b = k; } }); if (b !== null) { const cab = !!T.cars[b].cab; near = { T, k: b, cab }; railway.prompt = cab ? 'Climb up beside the driver' : 'Board the train'; return; } }
  HALTS.forEach((H, n) => { if (Math.abs(p.x - H.x) > 60 || Math.abs(p.z - H.z) > 60) return; const c = Math.cos(H.yaw), s = Math.sin(H.yaw), u = ((p.x - H.x) * c - (p.z - H.z) * s) * H.side, v = (p.x - H.x) * s + (p.z - H.z) * c; if (u > PLAT.off && u < PLAT.off + PLAT.w && Math.abs(v) < 30 && Math.abs(p.y - H.y - PLAT.up) < 1.2) { near = { H, n }; railway.prompt = 'When does the next train come?'; } });
}
/** true when what is offered is the train itself (F), not the timetable (E) */
export const atTrain = () => !!near?.T;
export function updateRailway(dt, player, camera, t, cam) {
  if (!railway.ready) return; frameNo++; const now = clockNow(), cp = camera.position, c = player.carry?.kind === 'train' ? player.carry : null, night = sky.night || 0; if (!c) moveTrains();
  const f = frameNo % 20 === 1; if (f) { for (const q of railway.chunks) { const d = Math.hypot(q.x - cp.x, q.z - cp.z); q.a.visible = d < 1500; q.b.visible = d < 900; } lay(player.pos); }
  const tint = 0.25 + 0.75 * Math.max(night, c?.dark ? 1 : 0); mats.lamp.color.setScalar(0.5 + tint * 2.2);
  // (from your seat the glass is clear; in a tunnel no sun comes in)
  mats.glass.opacity = c && cam_fpv() ? (c.dark ? 0.02 : 0.05) : 0.24; const lit = c?.dark ? 0.16 : 1; if (mats.lit !== lit) { mats.lit = lit; mats.body.color.setScalar(lit); mats.body.envMapIntensity = lit; } const glow = c && cam_fpv() ? 0 : night; mats.glass.emissiveIntensity = glow * 0.9; mats.glass.opacity += glow * 0.34;   // (at night the windows are lit)
  let best = null, bd = 1e9; for (const T of railway.trains) { const mid = T.cars[T.cars.length >> 1], d = Math.min(Math.hypot(mid.x - cp.x, mid.z - cp.z), Math.hypot(T.cars[0].x - cp.x, T.cars[0].z - cp.z)); T.d = d; T.root.visible = d < 2600; if (d < bd) { bd = d; best = T; }
    if (!T.root.visible) continue; const v = T.now.v; for (const q of T.cars) { q.dark = kindAt(T.now.s - q.at) === 1; q.g.visible = !q.dark || !!c; const e = Math.hypot(q.x - cp.x, q.z - cp.z); q.body.castShadow = e < 160; }
    if (T.drive && d < 500) { T.turn += v * dt / WHEEL; turnWheels(T.drive, T.turn % (Math.PI * 2)); } breath(T, dt, d, v, !!c && c.n === T.n); if (d < 60 || c) hit(T, player, dt); }
  for (const q of tubes) q.o.visible = !!c && ((i => i >= q.a - 6 && i <= q.b + 6)(Math.floor(railway.trains[c.n].now.s / LEN * M)));
  // the crossings: from twenty seconds before it comes until it has gone by
  for (const G of gates) { const far = Math.hypot(G.x - cp.x, G.z - cp.z); for (const o of G.sets) o.visible = far < 450; if (far > 900) continue; const s = G.i / M * LEN; let on = false; for (const T of railway.trains) { const a = ((s - T.now.s) % LEN + LEN) % LEN; if (a < 260 && T.now.v > 0.5 || LEN - a < T.len + 8) on = true; } G.k = clamp(G.k + (on ? dt / 3 : -dt / 3), 0, 1); const w = on && (now * 2 | 0) % 2; G.lamps[0].color.set(on && w ? '#ff2a14' : '#3a0906'); G.lamps[1].color.set(on && !w ? '#ff2a14' : '#3a0906'); const k = G.k * G.k * (3 - 2 * G.k); for (const p of G.poles) p.rotation.z = (1 - k) * 1.35; if (on && far < 160) bell((1 - far / 160) ** 1.6, t); }
  sound(best, bd, player, camera, c, dt); look(player);
}
// the smoke of the engine: a beat of it with every stroke, thick when it climbs, thin and white when it stands
function breath(T, dt, d, v, aboard) {
  T.pull = clamp(0.25 + (T.now.acc || 0) * 1.6 - Math.sin(T.cars[0].pitch) * 9, 0, 1); if (!T.drive || d > 1100 || T.cars[0].dark && !aboard) return; const n = v / (2 * Math.PI * WHEEL) * 4; T.beat += dt * n; const E = T.cars[0], beat = T.beat >= 1; if (beat) T.beat %= 1; T.idle = (T.idle || 0) + dt; if (d < 420 && beat && !E.dark) heardBeat(T, v); else if (beat && heard === T.n) heardBeat(T, v);
  T.puffT = (T.puffT || 0) - dt; if (E.dark || T.puffT > 0) return; T.puffT = v > 1 ? Math.max(0.09, Math.min(0.3, 1 / Math.max(1, n))) : 0.4; _v.set(...(T.id === 'coal' ? ENGINE.tall : ENGINE.chimney)).applyMatrix4(E.g.matrixWorld); const s = Math.sin(E.yaw) * v, co = Math.cos(E.yaw) * v, g = (v > 1 ? 0.62 - T.pull * 0.34 : 0.85) * (T.id === 'coal' ? 0.045 : 0.8), day = 0.35 + 0.65 * (sky.day ?? 1); const C = T.id === 'coal', big = C ? 1.75 : 1.15;   // (coal smoke, black and thick, that hangs over the whole train; the express burns cleaner)
  steam(_v.x, _v.y, _v.z, s * 0.42 + (Math.random() - 0.5) * 0.9, 4.2 + T.pull * 4.5 + Math.random() * 1.6, co * 0.42 + (Math.random() - 0.5) * 0.9, g * day * (0.85 + Math.random() * 0.3), (C ? 0.95 : 0.5) + T.pull * (C ? 0.05 : 0.24), (0.85 + T.pull * 0.6) * big, (C ? 5.5 : 3.8) + Math.random() * 2.5 + T.pull); if (v > 1) for (const k of [0.95, 0.72]) steam(_v.x, _v.y + 0.1, _v.z, s * k, 5 + T.pull * 3, co * k, g * day, C ? 0.95 : 0.6, 0.42 * big, 0.55);   // (what has just left the chimney still goes along with it)
  if (C && T.pull > 0.55 && (sky.night || 0) > 0.4 && Math.random() < 0.3) steam(_v.x, _v.y, _v.z, s * 0.5, 7, co * 0.5, 3, 0.9, 0.12, 0.7);
  if (v < 1 && Math.random() < 0.5) { const e = Math.random() < 0.5 ? 1 : -1; _v.set(e * 1.2, 0.7, 4.7).applyMatrix4(E.g.matrixWorld); steam(_v.x, _v.y, _v.z, Math.cos(E.yaw) * e * 1.6, 0.3, -Math.sin(E.yaw) * e * 1.6, 0.9 * day, 0.3, 0.5, 1.5); }
}
let beatN = 0; const heardBeat = (T, v) => { if (heard === T.n) chuff(T.pull, v, beatN++ % 4 === 0, T.id === 'coal'); };
function sound(T, d, player, camera, c, dt) {
  if (c) { T = railway.trains[c.n]; d = 0; } const on = d < 620; if (on !== heard >= 0 || heard >= 0 && T.n !== heard) { trainSound(false); heard = -1; if (on) { trainSound(true); heard = T.n; T.blew = null; } } if (!on) return;
  const v = T.now.v, E = T.cars[0]; let b = E, bd = 1e9; for (const q of T.cars) { const e = Math.hypot(q.x - camera.position.x, q.z - camera.position.z); if (e < bd) { bd = e; b = q; } } _r.setFromMatrixColumn(camera.matrixWorld, 0); _w.set(b.x - camera.position.x, 0, b.z - camera.position.z).normalize(); const dark = c ? c.dark : b.dark, inside = c && cam_fpv();
  trainSet({ v, loud: (c ? 0.5 : 0.75 * (1 - bd / 620) ** 2.4 / (1 + bd / 40)) * (dark && !c ? 0.2 : 1), side: _r.dot(_w), within: inside, dark, pull: T.pull || 0 });
  T.joint += v * dt; if (T.joint > 18.3) { T.joint -= 18.3; if (c || bd < 90) { clack(c ? 0.1 : 0.14 * (1 - bd / 90)); setTimeout(() => clack(c ? 0.08 : 0.1 * (1 - bd / 90)), 2200 / Math.max(3, v)); } }
  // (the trucks of the coal train: they take up the slack one after another as it starts, and run up on one another as it stops)
  if (T.id === 'coal') { const w = v < 0.3 ? 0 : 1; if (T.slack != null && w !== T.slack && bd < 140) knock(9, 0.32 * (1 - bd / 140)); T.slack = w; }
  // the whistle: away from a station, before a tunnel, before a crossing
  const i = Math.floor(T.now.s / LEN * M), go = T.now.halt < 0 && T.was >= 0; T.was = T.now.halt; const A = q => { const a = (q - i + M) % M; return a > 24 && a < 30; }, w = go ? 'go' + i : TUNNELS.some(([a]) => A(a)) ? 't' : CROSSINGS.some(q => q.kind === 'level' && A(q.i)) ? 'x' : HALTS.some(H => A((H.i + M - 40) % M)) ? 'h' : null; if (w && w !== T.blew) whistle(T.id === 'coal', go ? [0.35] : w === 'x' ? [0.9, 0.9, 0.35, 1.3] : w === 't' ? [1.7] : [0.5, 1.1]); T.blew = w;
}
let cam_fpv = () => true; export const railView = f => { cam_fpv = f; };
// before a train: whoever stands there is thrown aside; a jeep too
function hit(T, player, dt) {
  const p = player.pos, v = T.now.v; T.hitT = Math.max(0, (T.hitT || 0) - dt); for (const c of T.cars) { if (c.dark) continue; const s = Math.sin(c.yaw), co = Math.cos(c.yaw), rel = (x, z) => [(x - c.x) * co - (z - c.z) * s, (x - c.x) * s + (z - c.z) * co];
    if (!player.carry && !player.drive) { const [u, w] = rel(p.x, p.z), r = player.mount ? 2.1 : 1.62; if (v >= 2.5 && Math.abs(u) < r && Math.abs(w) < c.len / 2 + 0.5 && p.y > c.y - 1.2 && p.y < c.y + 3.4) { const e = Math.sign(u) || 1; p.x += co * e * (r + 0.7 - Math.abs(u)); p.z -= s * e * (r + 0.7 - Math.abs(u)); if (!T.hitT) { T.hitT = 1.2; railway.onHit?.(v, { x: c.x, z: c.z }); } } }
    railway.onJeep?.(c, v, rel, T); }
}
/** for the map: where they are */
export const trainMarks = () => railway.trains.map(T => ({ x: T.cars[0]?.x ?? 0, z: T.cars[0]?.z ?? 0, yaw: T.cars[0]?.yaw ?? 0, id: T.id }));
