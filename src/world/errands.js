// What people have in their hands on their errands, and where they stand in a shop: a basket or a loaf home from it, a glass of tea at
// the stall, two pails of water from the well; one at the counter, the next behind, a third looking along the shelves, and always the
// middle of the counter left free for you. The things are laid into the hands over whatever clip is playing, as the tools of jobs.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { point } from './scared.js';
import { clear } from './homesIn.js';
import { findWay } from './ways.js';

/* ---------- in the shop ---------- */
const NOT = /^(barber|gunsmith|tapri)$/;
/** may people of the town go in here to buy? */
export const sellsToAll = s => !!(s.plan && s.room && !NOT.test(s.kind));
/** the ways and places of a shop in the world: { box (its floor), way (spot, doorstep, inside), slots } */
export function shopWays(s) {
  if (s.ways) return s.ways.fits || !s.room.inner ? s.ways : fit(s); const P = s.plan, c = Math.cos(s.yaw), n = Math.sin(s.yaw), y = s.y + s.B, at = (u, v, o) => ({ x: s.x + u * c + v * n, z: s.z - u * n + v * c, ...o }), kx = (P.c0 + P.c1) / 2;
  s.ways = { box: { x: s.x, z: s.z, cs: c, sn: n, hw: s.W / 2 - 0.55, hd: s.D / 2 - 0.55, y }, way: [at(0, s.D / 2 + 1.5), at(0, s.D / 2 + 0.35), at(0, s.D / 2 - 1.05, { y, inside: true })],
    slots: [at(kx - 1.35, P.cz + 0.74, { yaw: s.yaw + Math.PI }), at(kx - 1.45, P.cz + 1.9, { yaw: s.yaw + Math.PI }), at(kx + 1.65, P.cz + 1.85, { yaw: s.yaw + Math.PI / 2 })],
    keep: [at(P.keep[0], P.keep[1], { y, inside: true }), at(P.c1 + 0.42, P.keep[1], { y, inside: true }), at(P.c1 + 0.42, P.cz + 0.85, { y, inside: true })] }; return s.room.inner ? fit(s) : s.ways;
}
// once its furniture stands: each place moved to the nearest spot with a clear way to it from the door, and the keeper's way out round the counter
function fit(s) {
  const W = s.ways, r = s.room, P = s.plan, L = q => { const dx = q.x - r.x, dz = q.z - r.z; return [dx * r.cos - dz * r.sin, dx * r.sin + dz * r.cos]; }, to = (u, v) => ({ x: r.x + u * r.cos + v * r.sin, z: r.z - u * r.sin + v * r.cos }), door = L(W.way[2]), done = [], hand = P.reach[0]; W.fits = true;
  const good = (u, v) => Math.abs(u) < P.X - 0.25 && v < P.Z - 0.6 && v > P.cz + 0.4 && Math.hypot(u - hand[0], v - hand[1]) > 0.8 && done.every(d => Math.hypot(u - d[0], v - d[1]) > 0.75) && clear(r, door, [u, v], 0.22);
  W.slots = W.slots.filter(q => { const [a, b] = L(q); for (let d = 0; d < 2.4; d += 0.15) for (let k = 0; k < (d ? 16 : 1); k++) { const u = a + Math.sin(k * 0.3927) * d, v = b + Math.cos(k * 0.3927) * d; if (good(u, v)) { done.push([u, v]); Object.assign(q, to(u, v)); return true; } } return false; });
  const round = t => findWay(P.keep, (u, v) => Math.hypot(u - door[0], v - door[1]) < 0.35, (a, b, c, d) => Math.abs(c) > P.X || Math.abs(d) > P.Z || !clear(r, [a, b], [c, d], t) ? Infinity : 0, { cell: 0.2, reach: 9 }), w = round(0.17) || round(0.04); W.out = !!w; if (w) W.keep = w.map(([u, v]) => ({ ...to(u, v), y: W.box.y, inside: true })); return W;
}
/** what they bought there, to carry home */
export const boughtAt = (s, u) => s.kind === 'bakery' || u < 0.25 ? 'loaf' : 'basket';

/* ---------- in the hands ---------- */
const stuff = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), glass = new THREE.MeshStandardMaterial({ color: '#dfe8e8', roughness: 0.05, transparent: true, opacity: 0.28, depthWrite: false }), tea = new THREE.MeshStandardMaterial({ color: '#8a5528', roughness: 0.25 }), water = new THREE.MeshStandardMaterial({ color: '#53686c', roughness: 0.08 });
const part = (g, c, x = 0, y = 0, z = 0, rx = 0, rz = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const cyl = (a, b, h, ...r) => part(new THREE.CylinderGeometry(a, b, h, 12), ...r), ball = (r, sx, sy, sz, c, ...p) => { const g = new THREE.SphereGeometry(r, 10, 7); g.scale(sx, sy, sz); return part(g, c, ...p); };
const hoop = (r, t, c, y) => part(new THREE.TorusGeometry(r, t, 5, 14, Math.PI), c, 0, y, 0);
const whole = l => { const m = new THREE.Mesh(mergeGeometries(l), stuff); m.castShadow = true; return m; };
const pail = () => { const g = new THREE.Group(), w = new THREE.Mesh(new THREE.CircleGeometry(0.128, 14).rotateX(-Math.PI / 2), water); w.position.y = -0.19; g.add(whole([cyl(0.14, 0.105, 0.27, '#7d8284', 0, -0.295), cyl(0.146, 0.146, 0.016, '#94999a', 0, -0.165), hoop(0.135, 0.005, '#55595a', -0.155)]), w); return g; };
const MAKE = {   // (each hangs from the hand, or stands in it, at 0)
  basket: () => { const l = [cyl(0.17, 0.13, 0.17, '#a07c48', 0, -0.27), hoop(0.155, 0.009, '#8a6838', -0.19)]; for (const y of [-0.33, -0.27, -0.21]) l.push(cyl(0.176 - (-0.19 - y) * 0.2, 0.174 - (-0.19 - y) * 0.2, 0.014, '#7f5f34', 0, y)); l.push(ball(0.05, 1, 0.9, 1, '#9c3a2a', 0.06, -0.17, 0.05), ball(0.048, 1, 0.9, 1, '#b08038', -0.05, -0.17, 0.06), ball(0.09, 1.2, 0.7, 0.8, '#d8cfb8', 0, -0.17, -0.05)); return whole(l); },
  loaf: () => { const l = [ball(0.075, 1, 0.8, 2.2, '#b07a3e')]; for (let k = -1; k <= 1; k++) l.push(ball(0.02, 2.4, 0.5, 0.6, '#d8b06c', 0, 0.056 - Math.abs(k) * 0.006, k * 0.07)); l.push(cyl(0.079, 0.079, 0.15, '#cfc4a6', 0, -0.004, -0.05, Math.PI / 2)); return whole(l); },
  cup: () => { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.026, 0.085, 12, 1, true), glass), b = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.025, 0.055, 12), tea); b.position.y = -0.012; g.add(a, b); return g; },
  pails: () => { const g = new THREE.Group(); g.add(pail(), pail()); return g; },
};
const live = new Set(); let scene = null; const _l = new THREE.Vector3(), _r = new THREE.Vector3();
export function errandsIn(sc) { scene = sc; }
export const holds = m => !!(m.bag || m.cup);
const aim = (A, root, s, up, low) => { point(A[s][0], A[s][1], ...up, root, 1); point(A[s][1], A[s][2], ...low, root, 1); };
const thing = (m, k) => { const H = m.held3 ||= {}; if (!H[k]) { H[k] = MAKE[k](); scene.add(H[k]); } H[k].visible = true; (m.heldT ||= {})[k] = 2; live.add(m); return H[k]; };
/** the arms round it, and the thing in the hand (people.js, after the clip); t: seconds */
export function holdPose(m, A, root, t) {
  if (!A.L[2] || !A.R[2] || m.dist > 60) return; const down = m.speed < 0.1, sway = down ? 0 : Math.sin(t * 5.2 + m.seed) * 0.06;
  if (m.cup && down) { const p = (t / 9 + (m.seed % 13) / 13) % 1, e = p < 0.07 ? p / 0.07 : p < 0.2 ? 1 : p < 0.28 ? 1 - (p - 0.2) / 0.08 : 0, s = e * e * (3 - 2 * e); aim(A, root, 'R', [-0.16, -0.95 + 0.4 * s, 0.3 + 0.35 * s], [0.12 + 0.28 * s, 0.25 + 0.75 * s, 0.95 - 0.7 * s]); }
  if (m.bag === 'basket') aim(A, root, 'L', [0.2, -1, 0.05 + sway], [0.02, -0.95, 0.3 + sway]); else if (m.bag === 'loaf') aim(A, root, 'L', [0.24, -0.95, -0.12], [-0.38, -0.1, 0.9]); else if (m.bag === 'pails' && !down) { aim(A, root, 'L', [0.2, -1, sway], [0.06, -1, 0.06 + sway]); aim(A, root, 'R', [-0.2, -1, -sway], [-0.06, -1, 0.06 - sway]); }
  root.updateMatrixWorld(true); A.L[2].getWorldPosition(_l); A.R[2].getWorldPosition(_r); const y = root.rotation.y, c = Math.cos(y), s = Math.sin(y);
  if (m.cup && down) { const o = thing(m, 'cup'); o.position.set(_r.x + s * 0.06 + c * 0.035, _r.y + 0.05, _r.z + c * 0.06 - s * 0.035); }
  if (m.bag === 'pails') { const o = thing(m, 'pails'); o.position.set(0, 0, 0); for (const [i, h, e] of [[0, _l, 1], [1, _r, -1]]) { const q = o.children[i]; if (down) q.position.set(m.pos.x + c * e * 0.42 + s * 0.1, m.pos.y + 0.43, m.pos.z - s * e * 0.42 + c * 0.1); else q.position.set(h.x + c * e * 0.03, h.y - 0.07, h.z - s * e * 0.03); q.rotation.y = y + Math.PI / 2; } }
  else if (m.bag) { const o = thing(m, m.bag); if (m.bag === 'loaf') { o.position.set(_l.x + c * 0.05 - s * 0.06, _l.y + 0.05, _l.z - s * 0.05 - c * 0.06); o.rotation.set(0, y + 0.9, 0); } else { o.position.set(_l.x + c * 0.02, _l.y - 0.06, _l.z - s * 0.02); o.rotation.set(sway, y + Math.PI / 2, 0); } }
}
/** each frame, after the people: whoever does not hold it any more has it no more */
export function errandsTick() { for (const m of live) { let n = 0; for (const k in m.heldT) if (m.heldT[k] > 0) { n++; if (--m.heldT[k] === 0) m.held3[k].visible = false; } if (!n) live.delete(m); } }
