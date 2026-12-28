// The old aeroplanes: a red biplane, a yellow high-winged one and a bomber with two engines at the gangs' strip, and a silver one high in the mountains. Built
// here out of drawn sections; how they fly: flight.js; where they stand: hallSite.js. At the controls you are at the wheel of a thing
// (player.drive, with .plane set), so whatever asks if you drive has its answer; the jeeps' own business asks .plane first.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { fly, newFlight } from './flight.js';
import { STRIPS, stripAt, inStrip, onStrip } from './hallSite.js';
import { hAt, waterAt } from './data.js';
import { town, townBlocked, townCollide } from './town.js';
import { treeColliders } from './flora.js';
import { land } from './landscape.js';
import { clamp, lerp } from '../core/math.js';
import { engine, engineSet, thud } from '../audio/ambience.js';
import { inView } from '../core/facing.js';
import { part, save } from '../core/save.js';
import { share } from '../core/share.js';
import { on } from '../core/events.js';
import { VIEW } from '../core/viewdist.js';

export const planes = { list: [], prompt: '', onToast: null, onCrash: null, onTake: null };
/* ---------- the three kinds ---------- */
// (seat: the hips; wheel: where the hands are, on the stick; half: half the span)
const KINDS = [
  { name: 'the red biplane', short: 'biplane', rack: 12, top: 36, stall: 13, pull: 5.2, turn: 1.75, sit: 0.2, half: 4.3, tail: -3.9, nose: 2.6, high: 2.7, seat: [0, 1.02, -0.75], c: { body: '#9a2a20', wing: '#e6d9b4', trim: '#e6d9b4', dark: '#3a2c22' } },
  { name: 'the yellow high-wing', short: 'high-wing', rack: 8, top: 31, stall: 10.5, pull: 4.6, turn: 1.5, sit: 0.16, half: 5.2, tail: -4.1, nose: 2.5, high: 2.35, seat: [0, 0.8, -0.12], c: { body: '#d9a526', wing: '#d9a526', trim: '#2d2a26', dark: '#2d2a26' } },
  { name: 'the silver monoplane', short: 'monoplane', rack: 16, top: 50, stall: 15.5, pull: 6.4, turn: 1.9, sit: 0.19, half: 4.7, tail: -4.4, nose: 2.7, high: 2.3, seat: [0, 1.16, -0.65], c: { body: '#b9bdbf', wing: '#b2b7ba', trim: '#24466e', dark: '#24466e' } },
  // (the bomber: it carries the great bombs, two of them. wide: half its body; cold: how long its engines want before it moves)
  { name: 'the bomber', short: 'bomber', rack: 2, great: true, top: 42, stall: 16, pull: 5, turn: 1.15, sit: 0.17, half: 8.6, tail: -7.4, nose: 4.6, high: 3.4, wide: 0.8, cold: 9, seat: [0, 2.0, 1.75], c: { body: '#4f5540', wing: '#4a503c', trim: '#c9b98a', dark: '#2b2c26' }, props: [[-2.75, 1.62, 3.0, 1.45], [2.75, 1.62, 3.0, 1.45]] },
];
/* ---------- drawing them ---------- */
const mats = {}; const mat = () => mats.body ||= { body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.05 }), silver: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.55 }), glass: new THREE.MeshStandardMaterial({ color: '#cfe0e2', roughness: 0.05, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }), disc: new THREE.MeshBasicMaterial({ color: '#5a4a38', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }) };
const tinted = (g, c) => { g = g.index ? g.toNonIndexed() : g; if (g.attributes.uv) g.deleteAttribute('uv'); const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const box = (w, h, d, c, x, y, z, rx = 0, ry = 0, rz = 0) => tinted(new THREE.BoxGeometry(w, h, d).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))), c);
/** a round thing from a to b */
const rod = (a, b, r, c, n = 7, r2 = r) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r2, r, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return tinted(g, c); };
const flatRod = (a, b, w, t, c) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(1, 1, d.length(), 8); g.scale(t, 1, w); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return tinted(g, c); };
/** a skin over rings of points (each as many), closed at both ends */
function skin(rings, c) {
  const P = [], I = [], n = rings[0].length; for (const r of rings) for (const p of r) P.push(...p); for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n, d = a + n, e = b + n; I.push(a, b, d, b, e, d); }
  for (const [i, f] of [[0, 1], [rings.length - 1, 0]]) { const m = P.length / 3, r = rings[i]; P.push(...[0, 1, 2].map(q => r.reduce((s, p) => s + p[q], 0) / n)); for (let k = 0; k < n; k++) f ? I.push(m, i * n + (k + 1) % n, i * n + k) : I.push(m, i * n + k, i * n + (k + 1) % n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return tinted(g, c);
}
/** the body: sections [z, y of the middle, half width, half height, how square (2 round, 4 boxy)] from the tail to the nose */
const hull = (L, c, n = 18) => skin(L.map(([z, y, w, h, e = 2.4]) => Array.from({ length: n }, (_, k) => { const a = k / n * Math.PI * 2, s = Math.sin(a), q = Math.cos(a); return [Math.sign(q) * Math.abs(q) ** (2 / e) * w, y + Math.sign(s) * Math.abs(s) ** (2 / e) * h, z]; })), c);
/** a wing or a tail plane, from the middle outwards on side s: stations [x, y, z of the front edge, how deep]; thick; rounded off at the tip */
const AIR = [[0, 0], [0.03, 0.42], [0.12, 0.8], [0.3, 1], [0.6, 0.66], [1, 0.04], [0.6, -0.12], [0.3, -0.22], [0.12, -0.26], [0.03, -0.2]];
function wing(L, thick, c, upright = false) {
  return skin(L.map(([x, y, z, d]) => AIR.map(([f, t]) => upright ? [t * thick * d * (t < 0 ? 3 : 0.8), y, z - f * d] : [x, y + t * thick * d, z - f * d])), c);
}
const both = f => [f(1), f(-1)];
const wheel = (x, y, z, r, c) => [tinted(new THREE.TorusGeometry(r - 0.05, 0.06, 8, 18).rotateY(Math.PI / 2).translate(x, y, z), '#23211f'), rod([x - 0.05, y, z], [x + 0.05, y, z], r - 0.07, c, 16)];
const tips = (s, x, y, z, d, dy = 0) => [[0, 0], [0.5, 0], [0.9, 0.0], [0.97, 0.1], [1, 0.3]].map(([f, cut]) => [s * x * f, y + dy * f, z - d * cut * 0.5, d * (1 - cut)]);
function draw(K, i) {
  const { c } = K, m = [], glass = [], D = c.dark;
  const tail = (y, z, span, d, h) => { for (const s of [1, -1]) m.push(wing(tips(s, span, y, z, d), 0.07, c.wing)); m.push(wing([[0, y - 0.05, z + 0.1, d * 1.05], [0, y + h * 0.5, z - 0.1, d], [0, y + h * 0.88, z - 0.28, d * 0.8], [0, y + h, z - 0.42, d * 0.45]], 0.07, c.trim === D ? c.body : c.trim, true)); };
  if (i === 0) {   // two wings, two holes to sit in, wires
    m.push(hull([[-3.9, 1.02, 0.05, 0.16], [-3.2, 1.0, 0.14, 0.24], [-2, 0.98, 0.28, 0.34, 3], [-1.1, 0.98, 0.36, 0.42, 3.2], [-0.2, 0.98, 0.39, 0.46, 3.2], [0.6, 0.98, 0.39, 0.44, 3], [1.35, 0.97, 0.38, 0.4], [1.42, 0.97, 0.44, 0.44]], c.body), hull([[1.4, 0.97, 0.46, 0.46], [1.75, 0.97, 0.47, 0.47], [2.05, 0.97, 0.42, 0.42], [2.14, 0.97, 0.3, 0.3]], '#2c2a28'));
    for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; m.push(rod([Math.sin(a) * 0.16, 0.97 + Math.cos(a) * 0.16, 2.1], [Math.sin(a) * 0.36, 0.97 + Math.cos(a) * 0.36, 2.1], 0.07, '#4a4744', 8)); }
    for (const s of [1, -1]) { m.push(wing(tips(s, 4.3, 2.32, 1.15, 1.3, 0.1), 0.085, c.wing), wing(tips(s, 4.0, 0.66, 0.65, 1.25, 0.22), 0.085, c.wing)); const X = s * 2.95; m.push(flatRod([X, 0.86, 0.45], [X, 2.36, 0.92], 0.055, 0.018, '#6a4a2e'), flatRod([X, 0.86, -0.25], [X, 2.36, 0.2], 0.055, 0.018, '#6a4a2e'), flatRod([s * 0.32, 1.32, 0.75], [s * 0.55, 2.32, 0.95], 0.045, 0.016, '#6a4a2e'), flatRod([s * 0.32, 1.32, 0.1], [s * 0.55, 2.32, 0.25], 0.045, 0.016, '#6a4a2e'));
      for (const [a, b] of [[[s * 0.4, 0.75, 0.3], [X, 2.34, 0.6]], [[s * 0.55, 2.3, 0.6], [X, 0.88, 0.1]]]) m.push(rod(a, b, 0.006, '#8d8f90', 4)); }
    tail(1.06, -3.0, 1.45, 0.85, 1.0); m.push(box(0.5, 0.04, 0.62, D, 0, 1.415, -0.86), box(0.46, 0.04, 0.55, D, 0, 1.44, 0.28), tinted(new THREE.TorusGeometry(0.27, 0.035, 6, 20).rotateX(Math.PI / 2).scale(0.9, 1, 1.15).translate(0, 1.42, -0.86), '#4a3022'), tinted(new THREE.TorusGeometry(0.25, 0.03, 6, 20).rotateX(Math.PI / 2).scale(0.9, 1, 1.1).translate(0, 1.45, 0.28), '#4a3022'));
    glass.push(new THREE.CylinderGeometry(0.3, 0.32, 0.26, 10, 1, true, -0.9, 1.8).translate(0, 1.55, -0.66));
    for (const s of [1, -1]) m.push(...wheel(s * 0.85, 0.34, 0.95, 0.34, c.body), flatRod([s * 0.3, 0.62, 1.15], [s * 0.82, 0.34, 0.95], 0.05, 0.02, '#4a4744'), flatRod([s * 0.3, 0.6, 0.35], [s * 0.82, 0.34, 0.95], 0.05, 0.02, '#4a4744')); m.push(rod([-0.85, 0.34, 0.95], [0.85, 0.34, 0.95], 0.03, '#4a4744'));
    for (const s of [1, -1]) m.push(box(0.012, 0.09, 2.6, c.trim, s * 0.385, 1.05, -0.3));
  } else if (i === 1) {   // the wing over a little cabin with windows
    m.push(hull([[-4.1, 1.0, 0.04, 0.12], [-3.2, 1.0, 0.13, 0.2, 3], [-1.6, 1.0, 0.32, 0.36, 4], [-0.7, 1.02, 0.42, 0.44, 5], [0.75, 1.0, 0.43, 0.42, 5], [1.5, 0.96, 0.38, 0.34, 3.4], [2.1, 0.94, 0.3, 0.26, 2.6], [2.25, 0.94, 0.2, 0.18]], c.body)); m.push(box(0.7, 0.012, 1.3, D, 0, 1.33, 1.45, 0.16), box(0.012, 0.07, 3.6, c.trim, 0.41, 0.98, -0.5, 0, -0.045), box(0.012, 0.07, 3.6, c.trim, -0.41, 0.98, -0.5, 0, 0.045));
    for (const s of [1, -1]) { m.push(wing(tips(s, 5.2, 2.0, 1.0, 1.55, 0.12), 0.09, c.wing), flatRod([s * 0.4, 0.68, 0.45], [s * 2.7, 2.03, 0.55], 0.06, 0.02, D), flatRod([s * 0.4, 0.68, -0.1], [s * 2.7, 2.03, -0.15], 0.05, 0.018, D)); for (const [z, y0] of [[0.92, 1.36], [0.05, 1.42], [-0.72, 1.4]]) m.push(box(0.045, 0.66, 0.05, c.body, s * 0.4, y0 + 0.3, z, z > 0.5 ? -0.42 : 0)); glass.push(new THREE.PlaneGeometry(1.5, 0.56).rotateY(s * Math.PI / 2).translate(s * 0.405, 1.7, 0.08)); }
    glass.push(new THREE.PlaneGeometry(0.8, 0.66).rotateX(-0.42).translate(0, 1.68, 0.93)); m.push(skin([[-0.72, 1.98, 0.4], [-1.9, 1.42, 0.18]].map(([z, y, w]) => [[w, y, z], [-w, y, z], [-w, y - 0.5, z - 0.01], [w, y - 0.5, z - 0.01]]), c.body), box(0.6, 0.45, 0.1, '#5a4232', 0, 1.35, -0.42, -0.12), box(0.6, 0.08, 0.5, '#5a4232', 0, 0.98, -0.15), box(0.7, 0.3, 0.05, '#2a2725', 0, 1.42, 0.86));
    for (const s of [1, -1]) m.push(rod([s * 0.22, 0.98, 2.0], [s * 0.46, 0.98, 1.85], 0.1, '#4a4744', 8), ...wheel(s * 0.95, 0.33, 0.85, 0.33, '#2d2a26'), flatRod([s * 0.32, 0.66, 0.95], [s * 0.92, 0.35, 0.85], 0.06, 0.025, D), flatRod([s * 0.32, 0.66, 0.2], [s * 0.92, 0.35, 0.85], 0.05, 0.02, D)); tail(1.06, -3.2, 1.6, 0.85, 1.1);
  } else if (i === 3) {   // the bomber: two engines, glass in the nose, a gun's blister on its back, a belly deep enough for what it carries
    m.push(hull([[-7.4, 2.25, 0.05, 0.16], [-6, 2.15, 0.26, 0.38], [-3.6, 1.98, 0.6, 0.72, 2.8], [-1, 1.86, 0.78, 0.94, 3], [1.4, 1.86, 0.8, 0.96, 3], [2.8, 1.88, 0.76, 0.86, 2.8], [3.35, 1.88, 0.7, 0.76]], c.body, 22), box(1.08, 0.03, 3.4, c.dark, 0, 0.92, -0.3), box(0.03, 0.035, 3.4, '#6d7058', 0, 0.9, -0.3));
    for (const z of [3.36, 3.82, 4.2]) { const r = { 3.36: 0.71, 3.82: 0.6, 4.2: 0.4 }[z]; m.push(tinted(new THREE.TorusGeometry(r, 0.028, 6, 24).scale(1, 1.05, 1).translate(0, 1.88, z), c.dark)); } for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, P = (r, z) => [Math.sin(a) * r, 1.88 + Math.cos(a) * r * 1.05, z]; m.push(rod(P(0.71, 3.36), P(0.6, 3.82), 0.02, c.dark, 5), rod(P(0.6, 3.82), P(0.4, 4.2), 0.02, c.dark, 5), rod(P(0.4, 4.2), P(0.05, 4.46), 0.02, c.dark, 5)); }
    glass.push(new THREE.SphereGeometry(0.72, 20, 10, 0, 6.283, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1.05, 1.5).translate(0, 1.88, 3.36), new THREE.SphereGeometry(0.52, 16, 10, 0, 6.283, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 2.6).translate(0, 2.62, 1.3), new THREE.SphereGeometry(0.42, 14, 8, 0, 6.283, 0, Math.PI / 2).translate(0, 2.6, -2.3));
    for (const x of [-0.26, 0.26]) m.push(rod([x, 2.7, 2.72], [x, 3.06, 2.2], 0.02, c.dark, 5), rod([x, 3.06, 2.2], [x, 3.06, 1.4], 0.02, c.dark, 5)); m.push(box(0.5, 0.6, 0.1, '#5a4232', 0, 2.3, 1.42, -0.1), rod([0, 2.8, -2.5], [0, 3.12, -3.5], 0.03, '#1d1d1b', 6), tinted(new THREE.TorusGeometry(0.43, 0.035, 6, 20).rotateX(Math.PI / 2).translate(0, 2.62, -2.3), c.dark), hull([[-1.3, 2.6, 0.06, 0.08], [0, 2.62, 0.36, 0.34], [1.3, 2.62, 0.5, 0.48]], c.body));
    for (const s of [1, -1]) { m.push(wing([[0, 1.5, 1.7, 3.1], [s * 2.75, 1.62, 1.6, 2.85], [s * 6.4, 1.98, 1.1, 1.9], [s * 8.1, 2.15, 0.75, 1.2], [s * 8.6, 2.2, 0.35, 0.5]], 0.085, c.wing), hull([[-1.7, 1.58, 0.1, 0.14], [-0.4, 1.52, 0.42, 0.44], [1.4, 1.56, 0.56, 0.58], [2.2, 1.6, 0.62, 0.62]], c.body).translate(s * 2.75, 0, 0), hull([[2.1, 1.62, 0.7, 0.7], [2.55, 1.62, 0.72, 0.72], [2.84, 1.62, 0.62, 0.62], [2.9, 1.62, 0.5, 0.5]], c.dark).translate(s * 2.75, 0, 0));
      for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283; m.push(rod([s * 2.75 + Math.sin(a) * 0.18, 1.62 + Math.cos(a) * 0.18, 2.92], [s * 2.75 + Math.sin(a) * 0.46, 1.62 + Math.cos(a) * 0.46, 2.88], 0.075, '#55524d', 7)); }
      m.push(...wheel(s * 2.75, 0.46, 0.75, 0.46, '#5b5a50'), ...[-0.2, 0.2].map(q => flatRod([s * 2.75 + q, 1.3, 0.75], [s * 2.75 + q, 0.46, 0.75], 0.05, 0.05, '#4a4744')), rod([s * 2.75, 1.2, -0.3], [s * 2.75, 0.62, 0.6], 0.03, '#4a4744'), tinted(new THREE.CircleGeometry(0.42, 24).rotateX(-Math.PI / 2).translate(s * 6.2, 2.09, 0.35), c.trim), tinted(new THREE.CircleGeometry(0.22, 24).rotateX(-Math.PI / 2).translate(s * 6.2, 2.105, 0.35), '#7e2a1e')); }
    tail(2.4, -5.9, 3.1, 1.25, 0.5); for (const s of [1, -1]) m.push(wing([[0, 1.95, -5.6, 1.35], [0, 2.7, -5.75, 1.3], [0, 3.25, -5.95, 0.95], [0, 3.42, -6.1, 0.55]], 0.07, c.body, true).translate(s * 3.0, 0, 0)); m.push(...wheel(0, 1.42, -5.9, 0.2, '#5b5a50'), rod([0, 1.9, -5.8], [0, 1.45, -5.9], 0.04, '#4a4744'));
  } else {   // low, bright metal, a big round engine, its wheels in shoes
    m.push(hull([[-4.4, 1.12, 0.04, 0.14], [-3.4, 1.1, 0.16, 0.26], [-2, 1.08, 0.33, 0.42], [-0.8, 1.06, 0.44, 0.52], [0.4, 1.04, 0.5, 0.54], [1.2, 1.04, 0.54, 0.55], [1.5, 1.04, 0.56, 0.56]], c.body), hull([[1.42, 1.04, 0.66, 0.66], [1.8, 1.04, 0.69, 0.69], [2.15, 1.04, 0.64, 0.64], [2.28, 1.04, 0.5, 0.5]], c.trim), hull([[-2.4, 1.42, 0.05, 0.05], [-1.35, 1.52, 0.24, 0.24], [-1.02, 1.56, 0.27, 0.27]], c.body));
    for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283; m.push(rod([Math.sin(a) * 0.15, 1.04 + Math.cos(a) * 0.15, 2.3], [Math.sin(a) * 0.45, 1.04 + Math.cos(a) * 0.45, 2.27], 0.075, '#3c3a38', 8)); }
    for (const s of [1, -1]) { m.push(wing([[0, 0.66, 0.95, 1.9], [s * 0.6, 0.68, 0.95, 1.9], [s * 2.6, 0.8, 0.72, 1.55], [s * 4.1, 0.92, 0.48, 1.15], [s * 4.5, 0.95, 0.33, 0.85], [s * 4.7, 0.97, 0.12, 0.5]], 0.1, c.wing)); m.push(hull([[-0.35, 0.36, 0.03, 0.05], [0.1, 0.36, 0.13, 0.22], [0.7, 0.36, 0.17, 0.3], [1.05, 0.36, 0.1, 0.18], [1.14, 0.36, 0.03, 0.05]], c.trim, 12).translate(s * 1.35, 0.02, 0), flatRod([s * 1.35, 0.75, 0.45], [s * 1.35, 0.4, 0.45], 0.22, 0.07, c.body), ...wheel(s * 1.35, 0.27, 0.55, 0.27, '#333'));
      m.push(wing([[s * 2.9, 0.87, 0.6, 1.4], [s * 3.5, 0.905, 0.5, 1.2]], 0.107, c.trim), box(0.012, 0.13, 3.4, c.trim, s * 0.43, 1.12, -1.3, 0, s * -0.085)); }
    m.push(box(0.5, 0.05, 0.72, '#33291f', 0, 1.53, -0.68), tinted(new THREE.TorusGeometry(0.3, 0.04, 6, 20).rotateX(Math.PI / 2).scale(0.92, 1, 1.2).translate(0, 1.555, -0.68), '#3a2a1e')); glass.push(new THREE.CylinderGeometry(0.3, 0.36, 0.34, 12, 1, true, -1.1, 2.2).translate(0, 1.72, -0.5)); tail(1.16, -3.4, 1.65, 0.95, 1.15);
  }
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); const M = mat(), add = (g, mt) => { const o = new THREE.Mesh(g, mt); o.castShadow = mt !== M.glass; o.receiveShadow = true; o.name = 'planes'; body.add(o); return o; };
  add(mergeGeometries(m), i === 2 ? mats.body.silver : mats.body.body).material.side = THREE.DoubleSide; for (const g of glass) { g.deleteAttribute('uv'); } add(mergeGeometries(glass.map(g => g.index ? g.toNonIndexed() : g)), mats.body.glass);
  // the propeller: two blades with a twist, and a blur of them when they go round
  const more = (K.props || [[0, [0.97, 0.94, 1.04][i], [2.24, 2.36, 2.44][i], [1.05, 0.95, 1.15][i]]]).map(([px, py, pz, len]) => { const prop = new THREE.Group(), blades = both(s => skin([[0.05, 0.05, 0.4], [0.3, 0.075, 0.75], [0.7, 0.085, 0.35], [0.93, 0.07, 0.2], [1, 0.03, 0.15]].map(([f, w, t]) => { const c2 = Math.cos(t), s2 = Math.sin(t); return [[w, 0], [0, 0.018], [-w, 0], [0, -0.018]].map(([a, b]) => [(a * c2 - b * s2) * s, f * len * s, a * s2 + b * c2]); }), i === 2 ? '#8f9496' : '#7a5230'));
  const B = new THREE.Mesh(mergeGeometries([...blades, hull([[-0.12, 0, 0.13, 0.13], [0.02, 0, 0.12, 0.12], [0.13, 0, 0.04, 0.04]], i === 2 ? '#24466e' : c.body === '#d9a526' ? '#2d2a26' : '#b8a878', 12)]), mats.body.body); B.castShadow = true; const disc = new THREE.Mesh(new THREE.CircleGeometry(len, 28), mats.body.disc); disc.visible = false; prop.add(B, disc); prop.position.set(px, py, pz); body.add(prop); return { prop, blades: B, disc }; });
  // the stick between the knees
  add(mergeGeometries([rod([0, 0.8, K.seat[2] + 0.42], [0, 1.28, K.seat[2] + 0.36], 0.014, '#2a2826'), rod([0, 1.26, K.seat[2] + 0.363], [0, 1.36, K.seat[2] + 0.35], 0.021, '#1c1a18')]), mats.body.body);
  root.name = 'planes'; return { root, body, props: more };
}
/* ---------- where they are ---------- */
let scene = null; const saved = new Map(); const gAt = (x, z) => { const h = hAt(x, z); return h; };
export const planeSeat = (j, out) => out.set(...j.K.seat).applyMatrix4(j.body.matrixWorld);
const homeOf = i => { for (const S of STRIPS) for (const [k, u, v, a] of S.planes) if (k === i) { const [x, z] = stripAt(S, u, v); return { x, z, yaw: S.yaw + a, S }; } };
export function buildPlanes(sc) {
  scene = sc; planes.list.length = 0; if (!land.drive?.length) return;
  KINDS.forEach((K, i) => { const H = homeOf(i), m = draw(K, i), o = saved.get(i) || H; m.root.traverse(q => { q.frustumCulled = q.isMesh ? true : q.frustumCulled; });
    const j = { plane: true, get alt() { return Math.max(0, this.S.y - gAt(this.S.x, this.S.z)); }, i, K, name: K.name, ...m, pos: new THREE.Vector3(), S: newFlight(K, { x: o.x, z: o.z, yaw: o.yaw }), home: H, yaw: o.yaw, speed: 0, steer: 0, pitch: 0, roll: 0, spin: 0, turn: 0, wheels: [], M: { lamps: [] }, lamps: [], wreck: 0, seatAt: K.seat, wheelAt: [0, 1.3, K.seat[2] + 0.355], color: '#fff' }; scene.add(j.root); planes.list.push(j); j.S.y = gAt(o.x, o.z); show(j, 0); });
  for (const S of STRIPS) sock(S);
}
/** a sock for the wind and white stones along the edges; up in the mountains also some drums, and a board */
const socks = []; function sock(S) {
  const [x, z] = stripAt(S, -9.5, S.len / 2 - 22), y = gAt(x, z), l = [rod([0, 0, 0], [0, 5, 0], 0.05, '#d8d2c2', 8)], g = new THREE.Group(); const rings = Array.from({ length: 6 }, (_, k) => k), cone = rings.slice(0, 5).map(k => { const a = 0.26 - k * 0.032, q = tinted(new THREE.CylinderGeometry(a - 0.032, a, 0.42, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.21 + k * 0.42), k % 2 ? '#e6dfcd' : '#c0482c'); return q; });
  const pole = new THREE.Mesh(mergeGeometries(l), mat() && mats.body.body), s = new THREE.Mesh(mergeGeometries(cone), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })); s.position.y = 4.75; s.castShadow = pole.castShadow = true; g.add(pole, s); g.position.set(x, y, z); scene.add(g); socks.push(s);
  const st = []; for (let v = -S.len / 2; v <= S.len / 2; v += 10) for (const u of [-S.hw - 0.6, S.hw + 0.6]) { if (u > 0 && S.planes.some(p => Math.abs(p[2] - v) < 5)) continue; const [a, b] = stripAt(S, u, v); st.push(tinted(new THREE.IcosahedronGeometry(0.3, 1).scale(1.2, 0.55, 0.9).rotateY(v).translate(a - x, gAt(a, b) - y + 0.06, b - z), '#e4e0d4')); }
  if (!S.of) { for (const [u, v] of [[14, -40], [14.7, -40.2], [14.2, -39.3], [15, -57]]) { const [a, b] = stripAt(S, u, v); st.push(tinted(new THREE.CylinderGeometry(0.29, 0.29, 0.88, 14).translate(a - x, gAt(a, b) - y + 0.44, b - z), '#7a4a2c')); } }
  const o = new THREE.Mesh(mergeGeometries(st), mats.body.body); o.receiveShadow = o.castShadow = true; o.position.set(x, y, z); scene.add(o);
}
const E = new THREE.Euler();
function show(j, dt) {
  const s = j.S; j.pos.set(s.x, s.y, s.z); j.y = s.y; j.yaw = s.yaw; j.pitch = s.pitch; j.roll = s.roll; j.speed = s.speed; j.root.position.copy(j.pos); j.root.rotation.set(0, s.yaw, 0); j.body.rotation.copy(E.set(-s.pitch, 0, s.roll + (j.wreck ? 0.16 : 0), 'YXZ'));
  // (it stands on its two wheels: what turns, turns about them)
  j.body.position.set(0, j.wreck ? -0.25 : 0, 0); const rate = j.on ? 9 + s.thr * 34 : j.windDown || 0; j.turn += rate * dt; const fast = rate > 20; for (const q of j.props) { q.prop.rotation.z = j.turn; q.disc.visible = fast && !j.charred; q.blades.visible = !fast || (j.turn * 3 | 0) % 3 === 0; }
}
/* ---------- in and out ---------- */
const near = p => { let b = null, d = 4.6; for (const j of planes.list) { const q = Math.hypot(j.pos.x - p.pos.x, j.pos.z - p.pos.z); if (q < d && Math.abs(j.pos.y - p.pos.y) < 3 && inView(j.pos.x, j.pos.z)) { d = q; b = j; } } return b; };
let told = false;
export function planeInteract(player) {
  if (player.drive?.plane) { const j = player.drive; if (j.S.air) { planes.onToast?.('Bring it down first'); return true; } if (j.speed > 2) return true; leavePlane(player); return true; }
  if (player.drive || player.mount || player.sit || player.carry) return false; const j = near(player); if (!j || j.wreck) return false;
  if (j.remote) { planes.onToast?.('Somebody has it already'); return true; }
  const side = Math.sign((player.pos.x - j.pos.x) * Math.cos(j.yaw) - (player.pos.z - j.pos.z) * Math.sin(j.yaw)) || 1, x = j.pos.x + Math.cos(j.yaw) * side * 1.15 + Math.sin(j.yaw) * -1.5, z = j.pos.z - Math.sin(j.yaw) * side * 1.15 + Math.cos(j.yaw) * -1.5;
  planes.onTake?.(j); const inside = () => { if (player.drive || j.remote || j.wreck) return; player.drive = j; player.speed = 0; j.on = true; j.S.thr = 0; j.cold = ofGang(j) ? j.K.cold || 5 : 0; engine(true, { f: j.pos, dy: 1 }); if (!told) { told = true; planes.onToast?.('Shift faster, Space slower. S nose up, W nose down, A and D lean and turn. Get up speed, then S. F to get out', 9000); } };
  if (!player.walkTo) { inside(); return true; } player.walkTo(x, z, j.yaw - side * 0.9, inside); return true;
}
export function leavePlane(player, thrown = false) {
  const j = player.drive; if (!j?.plane) return; player.drive = null; j.on = false; j.windDown = 16; j.S.thr = 0; engine(false);
  if (!thrown && j.S.air) { put(j, j.home); }   // (taken out of it in the air, by a journey on the map: it is back on its strip)
  j.S.speed = 0; j.speed = 0; for (const u of [1.7, -1.7]) { const x = j.pos.x + Math.cos(j.yaw) * u - Math.sin(j.yaw) * 1.4, z = j.pos.z - Math.sin(j.yaw) * u - Math.cos(j.yaw) * 1.4; player.pos.set(x, gAt(x, z), z); if (!townBlocked(x, z, player.pos.y)) break; } player.speed = 0; player.vy = 0; player.riseT = 1.5; save();
}
function put(j, o) { Object.assign(j.S, newFlight(j.K, { x: o.x, z: o.z, yaw: o.yaw })); j.S.y = gAt(o.x, o.z); j.wreck = 0; j.windDown = 0; j.bombs = j.K.rack; show(j, 0); }
/* ---------- at the controls ---------- */
const _p = new THREE.Vector3(), _q = new THREE.Vector3(); let warned = 0;
const reach = (j, u, v) => [j.pos.x + u * Math.cos(j.yaw) + v * Math.sin(j.yaw), j.pos.z - u * Math.sin(j.yaw) + v * Math.cos(j.yaw)];
// what its nose and wing tips would strike: a wall, a roof, a tree
function strikes(j) {
  const h = j.pos.y - gAt(j.pos.x, j.pos.z); if (h > 26) return false; const c = Math.cos(j.roll), s = Math.sin(j.roll);
  for (const [u, v] of [[0, j.K.nose], [j.K.half * 0.92, 0.3], [-j.K.half * 0.92, 0.3], [0, 0]]) { const [x, z] = reach(j, u * c, v), y = j.pos.y + 0.9 + u * s; if (townBlocked(x, z, y, 0.15)) return true; const g = gAt(x, z); if (y - g < 9) { _p.set(x, g, z); _q.copy(_p); treeColliders(_p, 0.12); if (_p.distanceTo(_q) > 0.02) return true; } if (h > 2.5 && y < g - 0.4) return true; }
  return false;
}
export function flyStep(dt, player, f, side, fast, slow) {
  const j = player.drive, s = j.S, v0 = s.speed, cold = j.cold > 0, inp = { up: -f, side: cold ? 0 : side, fast: fast && !cold, slow }, r = Math.hypot(s.x, s.z), n = Math.max(1, Math.ceil(dt * 60)); let ev = '';
  if (cold) { if (fast && !j.saidCold) { j.saidCold = true; planes.onToast?.('The engine is cold: a few seconds before it pulls', 3200); } j.cold -= dt; if (j.cold <= 0) j.saidCold = false; }   // (with every man of them running at you)
  // the edge of the country, and the top of the sky
  if (r > 850 && s.air) { const back = Math.atan2(-s.x, -s.z), d = Math.atan2(Math.sin(back - s.yaw), Math.cos(back - s.yaw)); if (Math.abs(d) > 0.5) { inp.side = d > 0 ? -1 : 1; if (performance.now() - warned > 9000) { warned = performance.now(); planes.onToast?.('Nothing but mountains that way. You turn back'); } } } if (s.y > 430 && inp.up > 0) inp.up = 0;
  const old = { x: s.x, y: s.y, z: s.z }, caught = !s.air && strikes(j);   // (standing in a bush already: it may roll out of it)
  for (let i = 0; i < n && ev !== 'crash'; i++) ev = fly(s, j.K, inp, dt / n, gAt) || ev; j.pos.set(s.x, s.y, s.z); j.yaw = s.yaw; j.roll = s.roll;
  if (ev !== 'crash' && waterAt(s.x, s.z) > s.y + 0.25) ev = 'crash';
  if (ev !== 'crash' && !caught && strikes(j)) { if (s.air || s.speed > 7) ev = 'crash'; else { s.x = old.x; s.z = old.z; s.y = old.y; s.speed = 0; s.thr = Math.min(s.thr, 0.1); } }
  if (ev === 'land') { thud(Math.min(0.4, 0.06 + (s.hit || 0) * 0.05)); }
  j.steer = -side * 0.25; j.gz = clamp((s.speed - v0) / Math.max(dt, 1e-3), -9, 9); j.gx = 0; j.on = true; show(j, dt); j.body.updateMatrixWorld(true);
  engineSet(900 + s.thr * 1500 + s.speed * 9, 0.25 + s.thr * 0.7, s.speed, false);
  player.pos.copy(j.pos); player.yaw = j.yaw; player.speed = s.speed; player.dir.set(Math.sin(j.yaw), Math.cos(j.yaw)); player.vy = 0; player.ground = true; player.swimming = false;
  if (ev === 'crash') crash(j, player);
}
function crash(j, player) {
  const hard = clamp(j.S.speed / 30, 0.35, 1); thud(0.6); const y = Math.max(gAt(j.S.x, j.S.z), waterAt(j.S.x, j.S.z) - 0.6); j.S.speed = 0; j.S.vy = 0; j.S.air = false; j.S.y = y; j.S.pitch = -0.28; j.S.roll = 0.22; j.wreck = 70; j.S.thr = 0; leavePlane(player, true); j.windDown = 0; show(j, 0); planes.onCrash?.(j, 40 + 75 * hard);
}
/** one that stands there, struck by a bomb */
export function wreckPlane(j) { if (j.on || j.wreck) return; j.S.pitch = -0.28; j.S.roll = 0.22; j.S.speed = 0; j.wreck = 70; j.windDown = 0; show(j, 0); }
/** each frame: those that stand, what F would do here, and a wreck brought home when nobody sees it */
export function updatePlanes(dt, player, wind = 0, t = 0) {
  planes.prompt = ''; if (!planes.list.length) return; for (const s of socks) { s.rotation.y = 2.2 + Math.sin(t * 0.23) * 0.4; s.rotation.x = 0.75 - 0.6 * clamp(wind, 0, 1) + Math.sin(t * 2.1) * 0.06; }
  for (const j of planes.list) {
    const mine = player.drive === j, d = Math.hypot(j.pos.x - player.pos.x, j.pos.z - player.pos.z); j.root.visible = d < 420 * VIEW.k; if (mine) continue;
    if (j.wreck > 0 && !j.charred) { j.wreck = Math.max(0.01, j.wreck - dt); if (j.wreck < 1 && (d > 160 || !inView(j.pos.x, j.pos.z) && d > 60)) put(j, j.home); }
    if (j.windDown > 0 && !j.remote) { j.windDown = Math.max(0, j.windDown - 7 * dt); show(j, dt); }
    if (j.remote) { j.far0 = (j.far0 || 0) + dt; if (j.far0 > 3) { j.remote = null; j.on = false; j.windDown = 12; } }
  }
  if (player.drive?.plane) planes.prompt = !player.drive.S.air && player.drive.speed < 2 ? 'Get out of the aeroplane' : ''; else if (!player.drive && !player.mount && !player.sit && !player.carry) { const j = near(player); if (j) planes.prompt = j.wreck ? '' : j.remote ? '' : 'Fly ' + j.name; }
}
/** you do not walk through one: the body and the wheels */
export function planeCollide(p, r) { for (const j of planes.list) { const dx = p.x - j.pos.x, dz = p.z - j.pos.z; if (Math.abs(dx) + Math.abs(dz) > 12 || p.y > j.pos.y + 1.4 || p.y < j.pos.y - 2 || j.S.air) continue; const c = Math.cos(j.yaw), s = Math.sin(j.yaw), u = dx * c - dz * s, v = dx * s + dz * c, w = (j.K.wide || 0.45) + r, a = j.K.tail + 0.5 - r, b = j.K.nose - 0.5 + r; if (Math.abs(u) >= w || v <= a || v >= b) continue; const pu = w - Math.abs(u), pv = Math.min(v - a, b - v), U = pu < pv ? Math.sign(u || 1) * w : u, V = pu < pv ? v : v - a < b - v ? a : b; p.x = j.pos.x + U * c + V * s; p.z = j.pos.z - U * s + V * c; } }
/** where a hand, a foot of whoever flies it goes (player.js), in the world */
export const stickAt = (j, side, out) => j.body.localToWorld(out.set(side === 'L' ? 0.03 : -0.03, j.wheelAt[1] + (side === 'L' ? 0.02 : -0.03), j.wheelAt[2]));
export const pedalAt = (j, side, out) => j.body.localToWorld(out.set(side === 'L' ? 0.13 : -0.13, j.K.seat[1] - 0.34, j.K.seat[2] + 0.66));
/** a friend has it: their numbers, as yours are told to them */
export const planeState = j => [j.i, +j.S.x.toFixed(2), +j.S.y.toFixed(2), +j.S.z.toFixed(2), +j.S.yaw.toFixed(3), +j.S.pitch.toFixed(3), +j.S.roll.toFixed(3), +j.S.speed.toFixed(2), +j.S.thr.toFixed(2)];
export function poseRemote(by, a, b, k, dt) { const j = planes.list[b[0]]; if (!j || a.length !== 9 || b.length !== 9 || ![...a, ...b].every(Number.isFinite)) return null; const q = i => lerp(a[i], b[i], k), w = i => a[i] + Math.atan2(Math.sin(b[i] - a[i]), Math.cos(b[i] - a[i])) * k; Object.assign(j.S, { x: q(1), y: q(2), z: q(3), yaw: w(4), pitch: q(5), roll: q(6), speed: q(7), thr: q(8) }); j.remote = by; j.on = true; j.far0 = 0; j.wreck = 0; show(j, dt); return j; }
/** is this one the gang's, on their ground? */
export const ofGang = j => !!j?.home.S.of && onStrip(j.home.S, j.pos.x, j.pos.z, 12);
export const stripNear = (x, z, m = 0) => STRIPS.find(S => onStrip(S, x, z, m)) || null;
planes.stripNear = stripNear;
/** brought back to where it belongs, as new */
export const planeHome = j => put(j, j.home);
part('aeroplanes', { get: () => planes.list.filter(j => !j.S.air && !j.wreck && !j.remote).map(j => [j.i, +j.S.x.toFixed(2), +j.S.z.toFixed(2), +j.S.yaw.toFixed(3)]), set: l => { for (const e of Array.isArray(l) ? l : []) if (Array.isArray(e) && e.length === 4 && e.every(Number.isFinite) && Math.hypot(e[1], e[2]) < 900) { saved.set(e[0], { x: e[1], z: e[2], yaw: e[3] }); const j = planes.list[e[0]]; if (j) put(j, saved.get(e[0])); } } });
