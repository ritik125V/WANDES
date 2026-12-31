// The horse carts of the hills: a low four-wheeled cart with a bench, a load behind, and one horse in the shafts. It is one of the
// jeeps' list (jeeps.js) as far as standing, turning, being got into and being taken goes; what is its own is here: how it is
// made, the horse that goes before it, the reins, and the clatter. The bench is where a jeep's front seat is, so whoever sits there sits right.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hAt, waterAt } from './data.js';
import { townSolid } from './town.js';
import { VIEW } from '../core/viewdist.js';
import { rng } from '../core/math.js';
import { SEAT } from './jeeps.js';
import { proxyHorse, setReins } from './animals.js';

export const NOSE = 4.25, WHEEL_R = 0.42, HORSE = 2.95;   // (from the cart's middle to the horse's nose, and to the horse's middle)
export const PACE = { road: 4.2, roadRun: 7.6, rough: 3, roughRun: 5.2 };
const mats = {}, mat = (k, o) => mats[k] ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...o });
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _v = new THREE.Vector3();
class Parts {   // boxes and rounds of one stuff, each its own colour, in one mesh
  constructor() { this.g = []; }
  add(g, c, x, y, z, rx = 0, ry = 0, rz = 0) { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); _c.set(c); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = 0.94 + 0.06 * Math.sin(i * 1.7); a[i * 3] = _c.r * k; a[i * 3 + 1] = _c.g * k; a[i * 3 + 2] = _c.b * k; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.applyMatrix4(_m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s)); this.g.push(g); return this; }
  box(c, w, h, d, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz); }
  rod(c, r, l, x, y, z, rx, ry, rz, r2 = r, n = 7) { return this.add(new THREE.CylinderGeometry(r2, r, l, n), c, x, y, z, rx, ry, rz); }
  mesh(m) { const o = new THREE.Mesh(mergeGeometries(this.g), m); o.castShadow = o.receiveShadow = true; for (const g of this.g) g.dispose(); return o; }
}
function wheel(paint) {
  const P = new Parts(), n = 12; P.add(new THREE.TorusGeometry(WHEEL_R - 0.035, 0.035, 5, 26), '#5b4430', 0, 0, 0, 0, Math.PI / 2).add(new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.05, 26, 1, true), '#3b3a38', 0, 0, 0, 0, 0, Math.PI / 2).rod('#4a3626', 0.075, 0.17, 0, 0, 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = WHEEL_R * 0.5; P.box(i % 2 ? paint : '#6b4f35', 0.03, WHEEL_R - 0.07, 0.035, 0, Math.cos(a) * r, Math.sin(a) * r, a); } return P.mesh(mat('wood'));
}
/** the cart itself, as jeeps.js wants a model: root, body, four wheels on their pivots, its lamp */
export function cartModel(o, WHEELS) {
  const root = new THREE.Group(), body = new THREE.Group(), R = rng(o.seed || 5), P = new Parts(), C = new Parts(), w = '#7a5a3c', dk = '#53402c', jit = c => '#' + new THREE.Color(c).multiplyScalar(0.86 + R() * 0.28).getHexString(); root.add(body);
  // the bed, its planks and its frame
  for (let i = 0; i < 7; i++) P.box(jit(w), 0.205, 0.04, 2.62, (i - 3) * 0.211, 0.62, -1.02 + 0.03 * (i % 2)); for (const x of [-0.5, 0.5]) P.box(dk, 0.08, 0.12, 3.1, x, 0.53, -0.6); for (const z of [WHEELS[0][1], WHEELS[2][1]]) P.rod('#3c3a37', 0.03, 1.36, 0, WHEEL_R, z, 0, 0, Math.PI / 2).box(dk, 1.0, 0.12, 0.1, 0, WHEEL_R + 0.06, z);
  // where the feet go, and the board before them
  P.box(jit(w), 1.42, 0.04, 0.95, 0, 0.47, 0.32).box(o.hex, 1.42, 0.42, 0.04, 0, 0.72, 0.84, 0.25).box(dk, 1.46, 0.05, 0.07, 0, 0.93, 0.9);
  // the bench, with its low back and a folded blanket on it
  const y = SEAT.y - 0.06, z = SEAT.z; P.box(jit(w), 1.36, 0.05, 0.46, 0, y, z + 0.02).box(dk, 1.3, y - 0.62, 0.04, 0, (y + 0.62) / 2, z + 0.2); for (const x of [-0.62, 0, 0.62]) P.box(dk, 0.05, 0.42, 0.05, x, y + 0.2, z - 0.24, -0.1); P.box(o.hex, 1.38, 0.13, 0.03, 0, y + 0.36, z - 0.27, -0.1); C.box(o.cloth, 1.2, 0.035, 0.42, 0, y + 0.042, z + 0.02);
  // sides that lean out a little, and the tail
  for (const s of [1, -1]) { for (const [h, c] of [[0.76, o.hex], [0.99, jit(w)]]) P.box(c, 0.03, 0.16, 1.66, s * (0.74 + (h - 0.7) * 0.22), h, -1.5, 0, 0, -s * 0.2); for (const q of [-0.75, -1.5, -2.26]) P.box(dk, 0.05, 0.56, 0.05, s * 0.79, 0.85, q, 0, 0, -s * 0.2); }
  P.box(o.hex, 1.5, 0.34, 0.035, 0, 0.82, -2.33, -0.12);
  // the shafts, out to the horse's shoulders, and the bar they hang from
  for (const s of [1, -1]) P.rod(dk, 0.042, 2.5, s * 0.41, 0.8, 2.1, Math.PI / 2 - 0.17, 0, 0, 0.03).box('#33241a', 0.03, 0.05, 0.9, s * 0.4, 1.0, 2.75, -0.17); P.box(dk, 0.95, 0.07, 0.07, 0, 0.6, 0.95);
  // what it carries
  if (o.load === 'hay') { for (let i = 0; i < 46; i++) { const a = R() * 6.28, r = Math.sqrt(R()), h = R(); C.add(new THREE.IcosahedronGeometry(0.2 + R() * 0.12, 0), jit('#b79a54'), Math.cos(a) * r * 0.5, 0.8 + h * 0.62 * (1.15 - r * 0.7), -1.55 + Math.sin(a) * r * 0.66, R() * 3, R() * 3, R() * 3); } for (let i = 0; i < 40; i++) C.box(jit('#cbb06a'), 0.012, 0.012, 0.4, (R() - 0.5) * 1.3, 0.9 + R() * 0.55, -1.55 + (R() - 0.5) * 1.6, R() * 2, R() * 3, R() * 2); }
  else if (o.load === 'churns') { for (let i = 0; i < 6; i++) { const x = (i % 3 - 1) * 0.42, q = -1.1 - (i / 3 | 0) * 0.55; C.rod(jit('#9aa0a0'), 0.16, 0.46, x, 0.87, q, 0, 0, 0, 0.15, 12).rod('#8a9090', 0.15, 0.1, x, 1.15, q, 0, 0, 0, 0.09, 12).rod('#a5abab', 0.105, 0.08, x, 1.24, q, 0, 0, 0, 0.105, 12); } C.box(jit('#8d7a55'), 0.9, 0.2, 0.3, 0, 0.74, -2.12); }
  else { for (let i = 0; i < 7; i++) { const g = new THREE.SphereGeometry(0.27, 9, 7); g.scale(1, 0.62, 1.5); C.add(g, jit(i % 3 ? '#a08f6c' : '#8c7f66'), (i % 3 - 1) * 0.42 + (i > 5 ? 0.4 : 0), 0.8 + (i / 3 | 0) * 0.24, -1.45 - (i % 2) * 0.28, 0, R() * 0.5, 0); } C.box(jit('#7a5b3a'), 0.55, 0.34, 0.4, 0.38, 0.82, -2.06, 0, 0.1).box(jit('#6c5136'), 0.5, 0.3, 0.38, -0.36, 0.8, -2.06, 0, -0.15); }
  body.add(P.mesh(mat('wood')), C.mesh(mat('cloth', { roughness: 1, flatShading: o.load === 'hay' })));
  // a lantern on a hook, for the dark
  const lamp = new THREE.MeshStandardMaterial({ color: '#e8d8a8', emissive: new THREE.Color(0xffb45a), emissiveIntensity: 0, roughness: 0.4 }), L = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.12, 8), lamp); L.position.set(-0.8, 1.02, 0.86); body.add(L); body.add(new Parts().rod('#2d2b29', 0.065, 0.03, -0.8, 0.95, 0.86).rod('#2d2b29', 0.065, 0.05, -0.8, 1.1, 0.86, 0, 0, 0, 0.02).box('#2d2b29', 0.03, 0.42, 0.03, -0.72, 0.9, 0.86).mesh(mat('iron', { metalness: 0.4, roughness: 0.6 })));
  const wheels = WHEELS.map(([u, v], i) => { const st = new THREE.Group(), sp = new THREE.Group(); st.position.set(Math.sign(u) * 0.68, WHEEL_R, v); st.add(sp); sp.add(wheel(o.hex)); root.add(st); return { pivot: st, w: sp, front: i < 2, y: WHEEL_R }; });
  return { root, body, wheels, M: { lamps: [lamp] } };
}
/** where the hands have the reins, in the cart */
export const reinHand = (j, side, out) => j.body.localToWorld(out.set(SEAT.x + (side === 'L' ? 0.1 : -0.1) - Math.max(-0.1, Math.min(0.1, j.steer * 0.2)), SEAT.y + 0.4, SEAT.z + 0.4));
const _l = new THREE.Vector3(), _r = new THREE.Vector3();
/** the cart goes over: the horse breaks out and bolts */
export function bolt(j) { if (!j.horse || j.loose) return; const p = j.horse.a.pos; j.loose = { x: p.x, z: p.z, yaw: j.yaw + (Math.random() - 0.5) * 0.7, t: 0, back: false }; j.nose = 2.2; }
/** the horse goes where the cart does; `held`: somebody has the reins */
export function cartHorse(j, dt, d, held) {
  if (!j.horse) { if (d > 140 * VIEW.small) return; j.horse = proxyHorse(j.coat) || null; if (!j.horse) return; const a = j.horse.a; if (a.tack) a.tack.visible = false; a.longReins = true; }
  const a = j.horse.a, show = d < 150 * VIEW.small; a.root.visible = show; if (!show) { setReins(a, null); return; }
  if (j.loose) {   // (broken out of the shafts: off at a gallop, and then it stands; back to them once the cart is up again)
    const L = j.loose, hx = j.pos.x + Math.sin(j.yaw) * HORSE, hz = j.pos.z + Math.cos(j.yaw) * HORSE, l = Math.hypot(hx - L.x, hz - L.z); L.t += dt; let v = L.back ? Math.min(2.6, l / Math.max(dt, 1e-3)) : L.t < 3.5 ? 7 : Math.max(0, 7 - (L.t - 3.5) * 3);
    if (L.back) { const to = l > 0.5 ? Math.atan2(hx - L.x, hz - L.z) : j.yaw; L.yaw += Math.atan2(Math.sin(to - L.yaw), Math.cos(to - L.yaw)) * (1 - Math.exp(-4 * dt)); if (l < 0.12 || L.t > 40) { j.loose = null; j.nose = NOSE; } }
    const x = L.x + (L.back ? (hx - L.x) / (l || 1) : Math.sin(L.yaw)) * v * dt, z = L.z + (L.back ? (hz - L.z) / (l || 1) : Math.cos(L.yaw)) * v * dt, y = hAt(x, z); if (!L.back && v && (townSolid(x + Math.sin(L.yaw), z + Math.cos(L.yaw)) || waterAt(x, z) > y + 0.3 || Math.abs(y - hAt(x + Math.sin(L.yaw) * 2, z + Math.cos(L.yaw) * 2)) > 1.8)) { L.yaw += 2.4 * dt; v = Math.min(v, 1); } else { L.x = x; L.z = z; }
    j.horse.update(dt, L.x, hAt(L.x, L.z), L.z, L.yaw, v); setReins(a, null); return;
  }
  const yaw = j.yaw + j.steer * 0.3 * Math.min(1, Math.abs(j.speed)), x = j.pos.x + Math.sin(j.yaw) * 1.3 + Math.sin(yaw) * (HORSE - 1.3), z = j.pos.z + Math.cos(j.yaw) * 1.3 + Math.cos(yaw) * (HORSE - 1.3), y = hAt(x, z);
  const v = Math.abs(j.speed) < 0.05 ? 0 : Math.abs(j.speed); j.horse.update(dt, x, y, z, yaw, v); if (held && d < 40) { j.body.updateMatrixWorld(true); setReins(a, [reinHand(j, 'L', _l).clone(), reinHand(j, 'R', _r).clone()]); } else setReins(a, null);
}
