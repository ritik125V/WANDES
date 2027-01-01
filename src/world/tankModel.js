// The army's tank, built out of boxes and rounds: a sloped hull between two tracks, a cast turret that turns on it, a long gun. It is one of the
// jeeps' list (jeeps.js) as far as standing, driving and being got into goes; what is its own is here (how it is made, how big, how fast) and in tank.js (its gun, its armour).
import { skinMat } from './planeSkin.js';
import * as THREE from 'three';
import { army, piece, prime } from './armyKit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** half as wide, its front, its back, where the tracks bear on the ground (left front, right front, left back, right back) */
export const TANK = { wide: 1.74, nose: 3.3, tail: -3.25, WB: 4.0, TRACK: 2.6, feet: [[1.3, 2.0], [-1.3, 2.0], [1.3, -2.0], [-1.3, -2.0]], turret: [0, 1.723, 0.578], gun: [0, 0.363, 1.402], long: 3.35, wr: 0.34 };
export const TANK_PACE = { road: 11, roadRun: 14, rough: 8, roughRun: 10 };   // m/s
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _v = new THREE.Vector3();
class Parts {
  constructor() { this.g = []; }
  add(g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { if (g.index) g = g.toNonIndexed(); if (g.attributes.uv) g.deleteAttribute('uv'); _c.set(c); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) _c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); const f = new Float32Array(n * 3), q = c === '#2a2a26' ? [3, 0.5, 0.75] : c === '#1d1c1a' ? [4, 0.9, 0] : c === '#2b2b26' ? [3, 0.45, 0.8] : c === '#e8e2c4' ? [0, 0.1, 0.4] : [3, 0.66, 0.12]; for (let i = 0; i < n; i++) f.set(q, i * 3); g.setAttribute('aF', new THREE.BufferAttribute(f, 3)); g.applyMatrix4(_m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s)); this.g.push(g); return this; }
  box(c, w, h, d, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz); }
  rod(c, r, l, x, y, z, rx, ry, rz, r2 = r, n = 14) { return this.add(new THREE.CylinderGeometry(r2, r, l, n), c, x, y, z, rx, ry, rz); }
  mesh(m) { const o = new THREE.Mesh(mergeGeometries(this.g), m); o.castShadow = o.receiveShadow = true; return o; }
}
/** a solid of one outline [z, y] seen from the side, from x0 to x1; the outline goes round anticlockwise (front to the right) */
function slice(L, x0, x1) { const s = new THREE.Shape(L.map(([z, y]) => new THREE.Vector2(z, y))), g = new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false }); g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0))); g.translate(x1, 0, 0); return g; }
let paint = null, linkMap = null, bare = null, rolls = null;
function links() { const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d'); g.fillStyle = '#35332f'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#1b1a18'; g.fillRect(0, 0, 64, 9); g.fillStyle = '#5a5650'; g.fillRect(4, 20, 24, 26); g.fillRect(36, 20, 24, 26); g.fillStyle = '#6d6860'; g.fillRect(4, 20, 24, 5); g.fillRect(36, 20, 24, 5); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; }
/** the belt of one track: a loop round the wheels, its links running along v */
function belt(x, w, real = false) {
  const P = [], seg = 8, r = 0.4, zf = 2.45, zb = -2.45; if (real) { for (let i = 0; i <= 12; i++) { const a = -0.95 + i / 12 * 2.52; P.push([2.536 + Math.cos(a) * 0.4, 0.824 + Math.sin(a) * 0.4]); } for (let i = 0; i <= 12; i++) { const a = Math.PI / 2 + i / 12 * 2.5; P.push([-2.78 + Math.cos(a) * 0.42, 0.86 + Math.sin(a) * 0.42]); } P.unshift([1.98, -0.012]); P.push([-1.75, -0.012], [1.98, -0.012]); } else { for (let i = 0; i <= seg; i++) { const a = -Math.PI / 2 + i / seg * Math.PI; P.push([zf + Math.cos(a) * r, 0.58 + Math.sin(a) * r]); } for (let i = 0; i <= seg; i++) { const a = Math.PI / 2 + i / seg * Math.PI; P.push([zb + Math.cos(a) * r, 0.58 + Math.sin(a) * r]); }
  P.splice(0, 1, [2.0, 0.02], [zf + 0.1, 0.2]); P.splice(P.length - 1, 1, [zb - 0.1, 0.2], [-2.0, 0.02]); P.push([2.0, 0.02]); }
  const V = [], N = [], U = [], I = []; let l = 0; for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1], q = Math.hypot(c - a, d - b) || 1e-6, ny = -(c - a) / q, nz = (d - b) / q, k = V.length / 3; for (const [z, y, t] of [[a, b, l], [c, d, l + q]]) for (const s of [-1, 1]) { V.push(x + s * w / 2, y, z); N.push(0, ny, nz); U.push(s > 0 ? 1 : 0, t / 0.17); } I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); l += q; }
  // (and it is as thick as a hand: its inner face, and its two edges)
  l = 0; const inn = P.map(([z, y], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dz = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dz, dy) || 1; return [z - dy / q * 0.065, y + dz / q * 0.065]; });
  for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1], [e, f] = inn[i], [m, n] = inn[i + 1], q = Math.hypot(c - a, d - b); for (const s of [-1, 1]) { const k = V.length / 3; for (const [z, y, t] of [[a, b, l], [c, d, l + q], [e, f, l], [m, n, l + q]]) { V.push(x + s * w / 2, y, z); N.push(s, 0, 0); U.push(0.07, t / 0.17); } I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } const k = V.length / 3, ny = (c - a) / (q || 1), nz = -(d - b) / (q || 1); for (const [z, y, t] of [[e, f, l], [m, n, l + q]]) for (const s of [-1, 1]) { V.push(x + s * w / 2, y, z); N.push(0, ny, nz); U.push(s > 0 ? 1 : 0, t / 0.17); } I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); l += q; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
const roadWheel = (P, x, y, z, r, c) => P.rod('#1d1c1a', r, 0.42, x, y, z, 0, 0, Math.PI / 2, r, 18).rod(c, r * 0.78, 0.44, x, y, z, 0, 0, Math.PI / 2, r * 0.78, 18).rod('#2b2b26', r * 0.26, 0.48, x, y, z, 0, 0, Math.PI / 2, r * 0.26, 10);
/** as jeeps.js wants a model: root, body, four wheels on their pivots; and the turret, the gun, the belts */
export function tankModel(o) {
  paint ||= skinMat({ low: true, dirt: 1.3, mud: 1.35 }); bare ||= skinMat({ low: true, dirt: 1 }); rolls ||= skinMat({ low: true, dirt: 1, mud: 0.55 }); linkMap ||= links();
  const root = new THREE.Group(), body = new THREE.Group(), c = o.hex, d = '#' + new THREE.Color(c).multiplyScalar(0.72).getHexString(), l = '#' + new THREE.Color(c).multiplyScalar(1.18).getHexString(), iron = '#2a2a26', B = new Parts(); root.add(body);
  // the hull: a sloped front, a level deck, a lower box between the tracks; shelves over the tracks with bins, tools and a cable
  B.add(slice([[-3.0, 0.62], [2.55, 0.62], [3.2, 0.98], [2.05, 1.5], [-2.9, 1.5], [-3.1, 1.2]], -1.0, 1.0), c).add(slice([[-2.7, 0.42], [2.3, 0.42], [2.75, 0.66], [-2.9, 0.66]], -0.95, 0.95), d);
  for (const s of [1, -1]) { B.box(c, 0.66, 0.05, 6.1, s * 1.31, 1.12, -0.05).box(d, 0.03, 0.2, 5.9, s * 1.63, 1.02, -0.05).box(c, 0.62, 0.04, 0.5, s * 1.31, 1.0, 3.12, 0.5).box(c, 0.62, 0.04, 0.5, s * 1.31, 1.0, -3.16, -0.5).box(l, 0.5, 0.3, 1.2, s * 1.3, 1.29, -1.5).box(l, 0.5, 0.26, 0.9, s * 1.3, 1.27, 0.9).box(iron, 0.06, 0.05, 1.3, s * 1.5, 1.18, 2.1).rod('#6a6658', 0.09, 0.05, s * 0.72, 1.36, 2.62, Math.PI / 2 - 0.42).rod('#e8e2c4', 0.075, 0.06, s * 0.72, 1.365, 2.63, Math.PI / 2 - 0.42).rod(iron, 0.05, 1.0, s * 0.62, 0.72, -3.12, 0.4, 0, 0); for (const z of [-0.2, -0.55]) B.box(iron, 0.4, 0.02, 0.05, s * 1.3, 1.15, z); }
  for (let k = 0; k < 7; k++) B.box(iron, 1.5, 0.03, 0.09, 0, 1.51, -1.75 - k * 0.17); B.rod(d, 0.27, 0.05, 0.5, 1.51, 1.62).rod(d, 0.27, 0.05, -0.5, 1.51, 1.62).box(iron, 0.3, 0.12, 0.08, 0.5, 1.58, 1.95).rod(c, 0.92, 0.1, 0, 1.53, 0.1, 0, 0, 0, 0.92, 30).box('#e9e4d2', 0.44, 0.16, 0.012, 0.0, 0.86, 2.99, -1.07); for (const s of [1, -1]) B.box(iron, 0.1, 0.2, 0.24, s * 0.8, 0.72, 2.92);
  // the wheels between, that only go round with the rest: five each side and the small ones the belt runs back over
  const spin = [], W = (x, z, y, r) => { const P = new Parts(), g = new THREE.Group(); roadWheel(P, 0, 0, 0, r, d); g.position.set(x, y, z); g.add(P.mesh(rolls)); return g; };
  for (const s of [1, -1]) { for (const z of [1.0, 0, -1.0]) { const g = W(s * 1.31, z, 0.38, 0.34); root.add(g); spin.push([g, 0.34]); } for (const [z, y] of [[2.45, 0.6], [-2.45, 0.6]]) { const g = W(s * 1.31, z, y, 0.33); root.add(g); spin.push([g, 0.33]); } for (const z of [1.2, -1.2]) { const g = W(s * 1.31, z, 0.86, 0.09); root.add(g); spin.push([g, 0.09]); } }
  const wheels = TANK.feet.map(([x, z]) => { const pivot = new THREE.Group(), w = new THREE.Group(), g = W(0, 0, 0, 0.34); pivot.position.set(Math.sign(x) * 1.31, 0.38, z); w.add(g); pivot.add(w); root.add(pivot); return { pivot, w, front: false, y: 0.38 }; });
  const tracks = [1, -1].map(s => { const t = linkMap.clone(); t.needsUpdate = true; const m = new THREE.Mesh(belt(s * 1.31, 0.56), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; root.add(m); return t; });
  // the turret: cast, low, round; two hatches, a rail with packs behind, an aerial; and the gun in its mantlet
  const turret = new THREE.Group(), T = new Parts(); turret.position.set(...TANK.turret); T.add(new THREE.SphereGeometry(1, 30, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.12, 0.8, 1.42), c, 0, 0.06, -0.12).rod(c, 1.12, 0.12, 0, 0.05, -0.05, 0, 0, 0, 1.1, 30).box(c, 1.3, 0.42, 0.8, 0, 0.36, -1.32).box(d, 1.36, 0.05, 0.86, 0, 0.58, -1.34);
  T.rod(d, 0.34, 0.16, 0.42, 0.8, -0.2, 0, 0, 0, 0.32, 20).rod(l, 0.29, 0.05, 0.42, 0.9, -0.2, 0, 0, 0, 0.27, 20).rod(d, 0.29, 0.1, -0.42, 0.78, -0.2, 0, 0, 0, 0.27, 20).box(iron, 0.22, 0.1, 0.1, 0.42, 0.87, 0.13).rod(iron, 0.012, 1.9, -0.6, 1.5, -1.2, 0, 0, 0.05, 0.004, 5); for (const [x, q] of [[-0.45, '#5b5a43'], [0.1, '#6e6a4e'], [0.5, '#4f5340']]) T.box(q, 0.42, 0.26, 0.4, x, 0.74, -1.4, 0, x * 0.4);
  T.rod(iron, 0.045, 1.1, 0.42, 1.12, 0.35, Math.PI / 2, 0, 0, 0.02).box(iron, 0.12, 0.14, 0.5, 0.42, 1.1, -0.15).rod(iron, 0.02, 0.24, 0.42, 1.0, 0.0); for (const s of [1, -1]) T.box('#e9e4d2', 0.012, 0.3, 0.3, s * 0.985, 0.36, -0.55, 0, s * 0.35, -s * 0.42).box('#a3231b', 0.014, 0.12, 0.12, s * 0.992, 0.36, -0.55, 0, s * 0.35, -s * 0.42);
  const gun = new THREE.Group(), G = new Parts(), L = TANK.long; gun.position.set(...TANK.gun); G.rod(c, 0.34, 0.8, 0, 0, -0.18, 0, 0, Math.PI / 2, 0.34, 18).rod(c, 0.19, 0.6, 0, 0, 0.25, Math.PI / 2, 0, 0, 0.14).rod(c, 0.1, L, 0, 0, L / 2, Math.PI / 2, 0, 0, 0.075).rod(d, 0.135, 0.5, 0, 0, L * 0.62, Math.PI / 2).rod(d, 0.12, 0.42, 0, 0, L - 0.2, Math.PI / 2).rod('#0d0d0c', 0.06, 0.02, 0, 0, L + 0.012, Math.PI / 2);
  gun.add(G.mesh(bare)); turret.add(T.mesh(bare), gun); body.add(B.mesh(paint), turret);
  const made = { root, body, wheels, M: { lamps: [] }, turret, gun, tracks, rollers: spin, belts: new THREE.Group() }; army.tanks.push({ made, hex: c, drawn: [] }); dress(); return made;
}

// Once the scanned one has come (armyKit.js), it takes the place of the one built here, piece for piece: hull, turret, gun, and the wheels, each on its own axle. Its
// tracks are as they were photographed; when it drives, a belt of links that runs is laid over them.
const TINT = { '#4c5338': '#ffffff', '#525a3a': '#dfe8c8', '#8a7a54': '#ffe2b0' };
export function dress() {
  if (!army.tank) return;
  for (const t of army.tanks.splice(0)) {
    const { made: m, hex } = t, mats = new Map(), wear = o => { o.traverse(q => { if (!q.isMesh) return; if (!mats.has(q.material)) { const k = q.material.clone(); k.color.multiply(prime.set(TINT[hex] || '#ffffff')); if (hex === '#8a7a54') k.color.multiplyScalar(1.35); mats.set(q.material, k); } q.material = mats.get(q.material); q.castShadow = q.receiveShadow = true; }); return o; };
    const old = new Set(); m.root.traverse(o => { if (o.isMesh) old.add(o); }); for (const o of old) { o.removeFromParent(); o.geometry.dispose(); }
    m.body.add(wear(piece(army.tank, 'hull'))); m.turret.add(wear(piece(army.tank, 'turret'))); m.gun.add(wear(piece(army.tank, 'gun'))); m.rollers.length = 0;
    for (const s of 'LR') for (let i = 0; i < 7; i++) { const g = new THREE.Group(), w = wear(piece(army.tank, 'w' + s + i, g.position)); g.add(w); m.root.add(g); m.rollers.push([g, i < 6 ? 0.315 : 0.29]); }
    m.belts.visible = false; m.tracks.forEach((t, i) => { const b = new THREE.Mesh(belt((i ? -1 : 1) * 1.46, 0.585, true), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide })); b.castShadow = b.receiveShadow = true; m.belts.add(b); }); m.root.add(m.belts); m.root.asleep = false; m.root.passed = true; m.root.updateMatrixWorld(true);
  }
}
