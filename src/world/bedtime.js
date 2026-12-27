// Lana's night: the hours she keeps, her way through the house to the bed and down again, and how a body gets into a bed: sat on its
// edge, over on to the side with the legs drawn up after, then on to the back. The hips never leave the mattress. together.js has the rest.
import * as THREE from 'three';
import { houseFloor, houseCollide, toWorld, toLocal } from './houses.js';
import { bend } from './folk.js';
import { point } from './scared.js';

/* ---- her hours: to bed some time from ten to midnight, up from six to eight, other ones every day ---- */
const chance = k => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const hoursOn = n => ({ bed: 22 + chance(n) * 1.95, up: 6 + chance(n + 0.5) * 2 });
export const inBedAt = (tod, n) => { const H = hoursOn(n); return tod >= H.bed || tod < H.up; };

/* ---- the way from one place in the house to another, by the stairs if need be: [[x, z, y], ...] ---- */
const _p = new THREE.Vector3(), free = (x, z, y, r) => { _p.set(x, y, z); houseCollide(_p, r); return Math.hypot(_p.x - x, _p.z - z) < 0.01; };
function* routing(H, from, to) {
  const S = 0.2, key = (i, j, y) => i + ',' + j + ',' + Math.round(y * 1.6), cell = q => { const [u, v] = toLocal(H, q.x, q.z); return [Math.round(u / S), Math.round(v / S)]; }, a = cell(from), b = cell(to), at = (i, j) => toWorld(H, i * S, j * S);
  const open = [[a[0], a[1], from.y, null]], seen = new Set([key(a[0], a[1], from.y)]); let end = null, near = null, nd = 1e9;
  for (let n = 0; n < open.length && n < 9000; n++) {
    if (n % 12 === 11) yield;
    const c = open[n], [i, j, y] = c, d = Math.hypot(i - b[0], j - b[1]) + Math.abs(y - to.y) * 20; if (d < nd) { nd = d; near = c; } if (d < 1.5) { end = c; break; }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const [x, z] = at(i + di, j + dj), f = houseFloor(x, z, y + 0.3); if (f == null || Math.abs(f - y) > 0.5 || !free(x, z, f, n < 40 ? 0.12 : 0.24)) continue; const k = key(i + di, j + dj, f); if (seen.has(k)) continue; seen.add(k); open.push([i + di, j + dj, f, c]); }
  }
  let c = end || (nd < 6 ? near : null); const P = []; for (; c; c = c[3]) { const [x, z] = at(c[0], c[1]); P.push([x, z, c[2]]); } P.reverse(); if (P.length) P.push([to.x, to.z, to.y]);
  // (the corners of the grid taken off: straight on wherever the line is clear, a step up or down at most)
  const clear = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.ceil(l / 0.12); let y = p[2]; for (let k = 1; k <= m; k++) { const x = p[0] + (q[0] - p[0]) * k / m, z = p[1] + (q[1] - p[1]) * k / m, f = houseFloor(x, z, y + 0.3); if (f == null || Math.abs(f - y) > 0.42 || !free(x, z, f, 0.24)) return false; y = f; } return Math.abs(y - q[2]) < 0.3; };
  const out = []; for (let k = 0; k < P.length;) { yield; let m = Math.min(P.length - 1, k + 40); while (m > k + 1 && !clear(P[k], P[m])) { m--; yield; } if (m <= k) break; out.push(P[m]); k = m; }
  return out;
}
/** the same, a little of it each frame (it takes some 0.2 s in all): call it till it gives the way; [] if there is none */
export function finder(H, from, to) {
  const g = routing(H, { x: from.x, y: from.y, z: from.z }, to); return (ms = 1.5) => {
    const was = H.doors.map(d => d.open), t = performance.now(); H.doors.forEach(d => { if (d.y) d.open = 1; });   // (the doors upstairs she opens herself)
    let r; do r = g.next(); while (!r.done && performance.now() - t < ms); H.doors.forEach((d, k) => { d.open = was[k]; }); return r.done ? r.value : null;
  };
}
/** a door upstairs across her way: she opens it as she comes to it */
export function openDoors(H, pos) { for (const d of H.doors) if (d.y && d.target < 0.5) { const [x, z] = toWorld(H, d.u + d.ex * d.w / 2, d.v + d.ez * d.w / 2); if (Math.hypot(x - pos.x, z - pos.z) < 1.15 && Math.abs(pos.y - H.floor - d.y) < 1) { d.target = 1; d.wait = 0; } } }

/* ---- in the bed ---- */
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, c, k) => k < 0.5 ? a.map((v, i) => v + (b[i] - v) * k * 2) : b.map((v, i) => v + (c[i] - v) * (k * 2 - 1));
const U = new THREE.Vector3(), Y = new THREE.Vector3(), W = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), P = new THREE.Vector3(), A = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), bedTop = new THREE.Vector4();
export const EDGE = [5.32, -0.82], STAND = [5.74, -0.82], HIP = [4.84, -0.93];
// thigh, shin, upper arm, forearm (the left ones; x is mirrored for the right): sat, half way over on the side, asleep on the back
const POSE = { th: [[0.12, -0.08, 1], [0.03, -0.6, 0.8], [0.04, -1, 0.05]], sh: [[0.03, -1, 0.04], [0.0, -0.8, -0.55], [0.0, -1, -0.02]], ua: [[0.2, -0.95, 0.12], [0.24, -0.92, 0.25], [0.24, -0.96, -0.02]], fa: [[-0.1, -0.7, 0.7], [-0.42, -0.84, 0.34], [-0.02, -0.98, 0.16]] };
const swayOf = inst => { if (inst.swayIn === undefined) { inst.swayIn = null; inst.root.traverse(o => { if (o.userData.lead?.sway) inst.swayIn = o.userData.lead.sway; }); } return inst.swayIn; };
/** out of the bed: her frock hangs again as it did */
export function hangFree(inst) { const s = inst && swayOf(inst); if (s) { s.lie = 0; s.planes = null; } }
/** inst: her body, already posed by its clip. k 0: sitting on the edge, 1: asleep on her back; r 0..1: how far she has sat down from standing */
export function lieDown(inst, H, k, r, breath) {
  const root = inst.root, hip = inst.hipBone ||= (() => { let b = null; root.traverse(o => { if (!b && o.name === 'Bip01') b = o; }); return b; })(); if (!hip) return;
  root.updateMatrixWorld(true); const top = H.bed.pillow.y, tip = ss(0, 0.55, k) * 1.52, roll = ss(0.42, 0.95, k) * (Math.PI / 2 + 0.16);
  U.set(H.cos, 0, -H.sin); X.set(-H.sin, 0, -H.cos); Y.copy(UP).multiplyScalar(Math.cos(tip)).addScaledVector(X, Math.sin(tip)).normalize(); W.crossVectors(U, Y); Z.copy(U).multiplyScalar(Math.cos(roll)).addScaledVector(W, Math.sin(roll)); X.crossVectors(Y, Z); Q.setFromRotationMatrix(M.makeBasis(X, Y, Z));
  const e = ss(0.05, 0.75, k), [x, z] = toWorld(H, EDGE[0] + (HIP[0] - EDGE[0]) * e, EDGE[1] + (HIP[1] - EDGE[1]) * e); P.set(x, top - 0.1 + 0.08 * e + 0.03 * Math.sin(Math.PI * k), z);
  if (r < 1) { hip.getWorldPosition(A); const f = ss(0, 1, r); P.set(A.x + (P.x - A.x) * f, A.y + (P.y - A.y) * f, A.z + (P.z - A.z) * f); }
  root.quaternion.copy(Q); root.updateMatrixWorld(true); hip.getWorldPosition(A); root.position.add(P).sub(A); root.updateMatrixWorld(true);
  const sway = swayOf(inst); if (sway) { sway.lie = ss(0, 0.2, k); sway.planes = k > 0.02 ? [bedTop.set(0, 1, 0, top - 0.16 - 0.55 * (1 - ss(0.05, 0.4, k)))] : null; }
  const w = ss(0, 0.12, k); if (w < 0.001) return; const L = inst.rig.legs;
  // (the leg that is on top follows the other a little later)
  for (const [s, g, late] of [['L', 1, 0], ['R', -1, 0.08]]) {
    const q = Math.max(0, (k - late) / (1 - late)), to = n => { const v = mix(...POSE[n], q); return [v[0] * g, v[1], v[2]]; }, foot = inst.rig.feet[s === 'L' ? 0 : 1], arm = inst.arms[s];
    point(L[s][0], L[s][1], ...to('th'), root, w); point(L[s][1], foot, ...to('sh'), root, w); point(arm[0], arm[1], ...to('ua'), root, w); point(arm[1], arm[2], ...to('fa'), root, w);
  }
  if (inst.arms.spine) bend(inst.arms.spine, root, 1, 0, 0, 0.22 * Math.sin(Math.PI * Math.min(1, k * 1.3)) + breath); if (inst.arms.head) { bend(inst.arms.head, root, 1, 0, 0, 0.12 * ss(0.6, 1, k)); bend(inst.arms.head, root, 0, 1, 0, -0.4 * ss(0.7, 1, k)); }
}

/* ---- the quilt: folded down at the foot, drawn up over her, and over you when you are there ---- */
let quilt = null, one = null, both = null; const C = (x, a, b) => Math.min(b, Math.max(a, x));
function shape(you) {
  const geo = new THREE.PlaneGeometry(1.86, 1.5, 52, 30); geo.rotateX(-Math.PI / 2); const V = geo.attributes.position, hump = (x, w, h) => h * Math.exp(-((x / w) ** 4));
  for (let i = 0; i < V.count; i++) { const x = V.getX(i), z = V.getZ(i), foot = C((0.72 - z) / 0.25, 0, 1), r = 0.02 * Math.sin(x * 19 + z * 7) * Math.sin(z * 13); V.setY(i, 0.04 + (hump(x - 0.44, 0.33, 0.27 - 0.06 * (z + 0.75)) + (you ? hump(x + 0.42, 0.29, 0.2 - 0.05 * (z + 0.75)) : 0)) * (0.35 + 0.65 * foot) + r - 0.4 * C((Math.abs(x) - 0.84) / 0.09, 0, 1) - 0.3 * C((z - 0.71) / 0.04, 0, 1)); } geo.computeVertexNormals(); return geo;
}
/** up 0..1: how far it is drawn up; you: are you under it too */
export function quiltTo(H, parent, up, you) {
  if (!quilt) {
    if (!parent) return; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), K = ['#a5522e', '#c99a3a', '#e4d6b2', '#5f6a34', '#5a3322']; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) for (let r = 0; r < 4; r++) { g.fillStyle = K[(i * 2 + k * 3 + r * (1 + (i + k) % 2)) % 5]; g.fillRect(i * 64 + r * 8, k * 64 + r * 8, 64 - r * 16, 64 - r * 16); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1.6); one = shape(false); both = shape(true); quilt = new THREE.Mesh(one, new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, side: THREE.DoubleSide })); quilt.castShadow = quilt.receiveShadow = true; parent.add(quilt);
  }
  quilt.visible = up > 0.01; if (!quilt.visible) return; quilt.geometry = you ? both : one; const s = 0.14 + 0.86 * up, [x, z] = toWorld(H, 4.4, -0.67 + 0.75 * (1 - s)); quilt.scale.set(1, 1, s); quilt.position.set(x, H.bed.pillow.y - 0.1, z); quilt.rotation.y = H.yaw;
}
export const quiltAway = () => { if (quilt) quilt.visible = false; };
