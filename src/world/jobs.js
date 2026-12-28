// People at work: somebody sweeping before the shops, somebody splitting logs, somebody mending a bench at the sawhorse, a hawker with
// his barrow. Each has a tool in their hands and the thing they work at before them; the arms are laid over the standing clip.
// They stop when spoken to or frightened, and go home in the evening like everybody else (people.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bend } from './folk.js';
import { point } from './scared.js';
import { sky } from './sky.js';

const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
const part = (geo, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); g.rotateX(rx); g.rotateZ(rz); g.rotateY(ry); g.translate(x, y, z); const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const box = (w, h, d, ...r) => part(new THREE.BoxGeometry(w, h, d), ...r), cyl = (a, b, h, ...r) => part(new THREE.CylinderGeometry(a, b, h, 9), ...r);
const whole = l => { const m = new THREE.Mesh(mergeGeometries(l), wood); m.castShadow = m.receiveShadow = true; return m; };
// (a tool lies along its own y: the grip at 0, the working end below)
const TOOL = {
  sweep: () => whole([cyl(0.013, 0.015, 1.25, '#9a7a4e', 0, -0.55), cyl(0.03, 0.12, 0.34, '#b89a58', 0, -1.3), cyl(0.034, 0.034, 0.04, '#7a2f24', 0, -1.17)]),
  chop: () => whole([cyl(0.015, 0.018, 0.74, '#a07c4c', 0, -0.32), box(0.035, 0.09, 0.17, '#5d6064', 0, -0.64, 0.05)]),
  mend: () => whole([cyl(0.013, 0.014, 0.3, '#a07c4c', 0, -0.1), box(0.035, 0.04, 0.12, '#4c4f52', 0, -0.25, 0)]),
  hawk: () => whole([box(0.17, 0.02, 0.12, '#c9b48c', 0, -0.05, 0.02), part(new THREE.IcosahedronGeometry(0.042, 1), '#a8362a', -0.035, 0, 0.02), part(new THREE.IcosahedronGeometry(0.042, 1), '#b8502e', 0.045, 0, 0.02)]),
};
const THING = {   // what stands before them, 0.75 m ahead (z)
  chop: () => { const l = [cyl(0.24, 0.27, 0.46, '#6e5236', 0, 0.23, 0.78), cyl(0.235, 0.235, 0.01, '#b8935e', 0, 0.465, 0.78), cyl(0.065, 0.065, 0.3, '#8a6a44', 0.01, 0.62, 0.78)]; for (let i = 0; i < 13; i++) l.push(cyl(0.06, 0.07, 0.42, i % 3 ? '#8a6a44' : '#a27e50', 0.95 + (i % 5) * 0.14 + (i / 5 | 0) * 0.07, 0.07 + (i / 5 | 0) * 0.12, 0.6, Math.PI / 2)); for (let i = 0; i < 7; i++) l.push(box(0.09, 0.03, 0.17, '#c49e66', Math.sin(i * 2.4) * 0.5, 0.02, 0.8 + Math.cos(i * 2.4) * 0.4, 0, i)); return whole(l); },
  mend: () => { const l = [box(1.3, 0.06, 0.34, '#9a7a4e', 0, 0.84, 0.62), box(0.5, 0.05, 0.09, '#c49e66', 0.1, 0.9, 0.6, 0, 0.12)]; for (const x of [-0.5, 0.5]) for (const z of [-0.14, 0.14]) l.push(box(0.06, 0.84, 0.06, '#6e5236', x, 0.42, 0.62 + z, z * 0.6)); l.push(box(0.36, 0.2, 0.2, '#5a4630', -0.8, 0.1, 0.6), cyl(0.012, 0.012, 0.36, '#3a2a1a', -0.8, 0.3, 0.6, 0, 0, Math.PI / 2)); return whole(l); },
  hawk: () => { const l = [box(1.35, 0.06, 0.75, '#7a5a38', 0, 0.78, 0.85), cyl(0.34, 0.34, 0.05, '#5a4630', -0.72, 0.36, 0.85, 0, 0, Math.PI / 2), cyl(0.34, 0.34, 0.05, '#5a4630', 0.72, 0.36, 0.85, 0, 0, Math.PI / 2), box(1.45, 0.05, 0.05, '#4a3a28', 0, 0.36, 0.85)]; for (const s of [-1, 1]) l.push(box(1.35, 0.13, 0.03, '#8a6a44', 0, 0.86, 0.85 + s * 0.37), box(0.03, 0.13, 0.75, '#8a6a44', s * 0.67, 0.86, 0.85)); for (let i = 0; i < 40; i++) l.push(part(new THREE.IcosahedronGeometry(0.052, 0), i % 10 < 4 ? '#a8362a' : i % 10 < 7 ? '#8a9a3c' : '#c98a3a', -0.58 + (i % 10) * 0.128, 0.87, 0.6 + (i / 10 | 0) * 0.16)); for (const s of [-1, 1]) l.push(box(0.04, 1.25, 0.04, '#6e5236', s * 0.65, 1.42, 1.18)); l.push(box(1.5, 0.03, 0.95, '#a5523a', 0, 2.05, 0.95, 0.14), box(0.36, 0.03, 0.96, '#e4d6b2', -0.37, 2.055, 0.95, 0.14), box(0.36, 0.03, 0.96, '#e4d6b2', 0.37, 2.055, 0.95, 0.14)); return whole(l); },
};
export const WORDS = {
  sweep: ['Mind the dust! I do the whole street before noon.', 'You sweep, and the wind brings it all back. Steady work, that\u2019s what I call it.'],
  chop: ['Winter is long up here. A house eats a cartload of this a week.', 'Let the axe do the work. That\u2019s all there is to it.'],
  mend: ['Chairs, doors, cartwheels. If it\u2019s wood, I can mend it.', 'They don\u2019t make joints like this any more. Look at that.'],
  hawk: ['Apples! Hill apples, picked this morning!', 'My brother grows them, I sell them. He has the easier end of it.'],
};
const list = []; let scene = null;
export function atWork(sc, m, kind) { scene = sc; m.job = kind; const J = { m, kind, tool: null, thing: null, at: '' }; list.push(J); m.work = J; }
const _l = new THREE.Vector3(), _r = new THREE.Vector3(), _d = new THREE.Vector3(), _Y = new THREE.Vector3(0, -1, 0);
export const working = m => !!m.job && (!m.g.day || m.g.day.at === 'work') && sky.tod > 6.5 && sky.tod < 19.5;
/** the arms at it, and the tool in the hands; t: seconds */
export function workPose(m, A, root, t) {
  const J = m.work; if (!A.L[2] || !A.R[2]) return; root.updateMatrixWorld(true); const k = m.seed % 7, aim = (s, up, low) => { point(A[s][0], A[s][1], ...up, root, 1); point(A[s][1], A[s][2], ...low, root, 1); };
  if (J.kind === 'sweep') { const s = Math.sin(t * 2.9 + k); bend(A.spine, root, 1, 0, 0, 0.2); bend(A.spine, root, 0, 1, 0, s * 0.2); aim('L', [0.35 - s * 0.1, -0.8, 0.45], [-0.75, 0.1, 0.6]); aim('R', [-0.2 - s * 0.25, -1, 0.35], [0.35 - s * 0.5, -0.65, 0.7]); }
  else if (J.kind === 'chop') { const p = (t / 2.6 + k / 7) % 1, u = p < 0.55 ? p / 0.55 : p < 0.66 ? 1 - (p - 0.55) / 0.11 : 0, e = u * u * (3 - 2 * u); bend(A.spine, root, 1, 0, 0, 0.42 - 0.55 * e); aim('L', [0.05, -0.75 + 1.6 * e, 0.75], [-0.42, -0.45 + 1.4 * e, 0.8 - 0.75 * e]); aim('R', [-0.05, -0.75 + 1.6 * e, 0.75], [0.42, -0.45 + 1.4 * e, 0.8 - 0.75 * e]); if (p > 0.66 && J.was <= 0.66) J.hit = true; J.was = p; J.e = e; }
  else if (J.kind === 'mend') { const p = (t * 1.5 + k) % 1, on = Math.sin(t * 0.4 + k) > -0.4, e = on ? p < 0.7 ? p / 0.7 : 1 - (p - 0.7) / 0.3 : 0.2; bend(A.spine, root, 1, 0, 0, 0.3); if (A.head) bend(A.head, root, 1, 0, 0, 0.25); aim('L', [0.15, -0.85, 0.5], [-0.15, -0.35, 0.9]); aim('R', [-0.2, -0.85, 0.35], [0.12, -0.3 + e * 1.1, 0.9 - e * 0.35]); if (on && p > 0.96 && J.was <= 0.96) J.hit = true; J.was = p; J.e = e; }
  else { const s = Math.sin(t * 0.9 + k) * 0.5 + 0.5; aim('L', [0.35, -0.85, 0.4], [-0.1, 0.1 + s * 0.3, 0.95]); }
  J.t = t; J.live = 2;
  if (!J.tool) { J.tool = TOOL[J.kind](); scene.add(J.tool); }
  root.updateMatrixWorld(true); A.L[2].getWorldPosition(_l); A.R[2].getWorldPosition(_r); const T = J.tool; T.visible = true;
  if (J.kind === 'sweep') { T.position.copy(_l); _d.copy(_r).sub(_l).normalize(); T.quaternion.setFromUnitVectors(_Y, _d); }
  else if (J.kind === 'hawk') { T.position.copy(_l); T.position.y += 0.1; T.rotation.set(0, root.rotation.y, 0); }
  else { T.position.copy(_r); const a = J.kind === 'chop' ? 1.15 - 2.7 * J.e : 1.25 - 1.0 * J.e; T.quaternion.setFromAxisAngle(_d.set(0, 1, 0), root.rotation.y).multiply(new THREE.Quaternion().setFromAxisAngle(_d.set(1, 0, 0), -a)); T.translateY(0.05); }
}
/** each frame, after the people: whoever is not at it has put the tool down; and the knock of it. knock(at, kind) */
export function jobsTick(player, knock) {
  for (const J of list) {
    const m = J.m; if (J.live > 0) J.live--; else if (J.tool) J.tool.visible = false; if (J.hit) { J.hit = false; if (m.dist < 45) knock(m.pos, J.kind); }
    const f = J.post || m.fx; if (!THING[J.kind] || !f) continue; const near = Math.hypot(f.x - player.pos.x, f.z - player.pos.z) < 90; if (near && !J.thing) { J.thing = THING[J.kind](); J.thing.position.set(f.x, f.y ?? J.y ?? m.pos.y, f.z); J.thing.rotation.y = f.yaw; scene.add(J.thing); } if (J.thing) J.thing.visible = near;
  }
}
export const jobs = list;
