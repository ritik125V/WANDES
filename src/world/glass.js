// The windows, and what becomes of them. Every pane in the towns and in the houses by themselves is known by its place; a ball or a
// fist through one leaves a black hole with teeth of glass round it, and the pieces come down. Seen from the room it is the same
// window: the pane inside goes with the one outside. The third morning after, somebody has put in a new one.
import * as THREE from 'three';
import { hAt } from './data.js';
import { townFloor } from './town.js';
import { rng } from '../core/math.js';
import { part } from '../core/save.js';
import { on, emit } from '../core/events.js';
import { share } from '../core/share.js';
import { days } from '../player/rest.js';
import { glassSound } from '../audio/nature.js';

/** m: where it stands, its middle at the origin and its face along z; w, h; in: seen from a room; t: half of what is in front of its middle */
export const panes = [];
let scene = null, hole = null, clear = null, bits = null; const broken = new Map(), fly = []; const MEND = 3, MOST = 60, N = 110;
const _i = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Vector3(), _m = new THREE.Matrix4(), _r = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
export function addPane(m, w, h, t = 0.02, inside = false) { panes.push({ m, w, h, t, in: inside, x: m.elements[12], y: m.elements[13], z: m.elements[14] }); }
/** a thin box of glass, however it lies (town.js) */
export function paneOfBox(m, w, h, d) { if (h < 0.3 || Math.min(w, d) > 0.07 || Math.max(w, d) < 0.3) return; if (w < d) addPane(m.multiply(_m.makeRotationY(Math.PI / 2)), d, h, w / 2); else addPane(m, w, h, d / 2); }

export function buildGlass(sc) {
  scene = sc; hole = new THREE.MeshStandardMaterial({ color: '#070809', roughness: 1, side: THREE.DoubleSide }); clear = new THREE.MeshStandardMaterial({ color: '#c3d6d8', roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.62, side: THREE.DoubleSide });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.4, 0, 0.6, -0.25, 0, -0.05, 0.6, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  bits = new THREE.InstancedMesh(g, clear, N); bits.frustumCulled = false; bits.name = 'glass'; bits.count = 0; scene.add(bits); for (const [i, d] of waiting) shut(i, d);
}
// the teeth round the edge, and the hole between them, on both faces of it
function shape(i) {
  const p = panes[i], R = rng(i * 31 + 7), P = [], H = [], W = p.w / 2, V = p.h / 2, cx = (R() - 0.5) * W * 0.8, cy = (R() - 0.5) * V * 0.8, rim = [], n = 11 + (R() * 5 | 0);
  for (let k = 0; k < n; k++) { const a = (k + R() * 0.6) / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = Math.min(W / Math.max(1e-3, Math.abs(c)), V / Math.max(1e-3, Math.abs(s))); rim.push([c * q, s * q]); }
  for (const z of p.in ? [p.t + 0.006] : [p.t + 0.006, -p.t - 0.006]) {
    for (let k = 0; k < n; k++) { const a = rim[k], b = rim[(k + 1) % n], f = 0.12 + R() * 0.5, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; P.push(a[0], a[1], z, b[0], b[1], z, mx + (cx - mx) * f, my + (cy - my) * f, z); }
    if (!p.in) { const y = z - Math.sign(z) * 0.003; H.push(-W, -V, y, W, -V, y, W, V, y, -W, -V, y, W, V, y, -W, V, y); }
  }
  const geo = a => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); return g; }, o = new THREE.Group(); o.matrixAutoUpdate = false; o.matrix.copy(p.m);
  const add = (a, m) => { const q = new THREE.Mesh(geo(a), m); q.name = 'glass'; q.receiveShadow = true; o.add(q); }; if (H.length) add(H, hole); add(P, clear); o.updateMatrixWorld(true); return o;
}
/** what is left in a broken window: for ruins.js */
export const glassMats = () => [hole, clear].filter(Boolean);
const waiting = [];
function shut(i, day) { if (!panes[i] || broken.has(i)) return; if (broken.size >= MOST * 2) mend(broken.keys().next().value); const o = shape(i); scene.add(o); broken.set(i, { o, day }); }
function mend(i) { const b = broken.get(i); if (!b) return; b.o.removeFromParent(); for (const m of b.o.children) m.geometry.dispose(); broken.delete(i); }
function spray(p, d) {
  const n = Math.min(26, 8 + p.w * p.h * 22 | 0); for (let k = 0; k < n; k++) { _p.set((Math.random() - 0.5) * p.w, (Math.random() - 0.5) * p.h, 0).applyMatrix4(p.m); const z = _q.setFromMatrixColumn(p.m, 2), sg = d ? -Math.sign(z.dot(d)) || 1 : 1, v = 0.4 + Math.random() * 1.5; if (fly.length >= N) fly.shift();
    fly.push({ p: _p.clone(), v: new THREE.Vector3(z.x * sg * v + (Math.random() - 0.5), Math.random() * 1.2, z.z * sg * v + (Math.random() - 0.5)), r: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6), w: 4 + Math.random() * 9, s: 0.03 + Math.random() * 0.09, t: 0, down: false }); }
}
/** pane i goes, with whatever hangs in the same opening */
export function breakPane(i, dir = null, told = false) {
  const p = panes[i]; if (!p || broken.has(i) || !scene) return false; const n = _q.setFromMatrixColumn(p.m, 2).clone(); shut(i, days.n);
  panes.forEach((q, k) => { if (k === i || broken.has(k) || Math.abs(q.x - p.x) > 0.8 || Math.abs(q.z - p.z) > 0.8 || Math.abs(q.y - p.y) > 0.4) return; const a = _s.setFromMatrixColumn(q.m, 2); if (Math.abs(a.dot(n)) > 0.95 && Math.abs((q.x - p.x) * n.z - (q.z - p.z) * n.x) < 0.35) shut(k, days.n); });
  spray(p, dir); glassSound({ x: p.x, y: p.y, z: p.z }); if (!told) { emit('glass', { x: p.x, y: p.y, z: p.z }); if (share.on) share.ev({ e: 'glass', i }); } return true;
}
function at(x, y, z, deep, dir) {
  let best = -1, bd = deep; for (let i = 0; i < panes.length; i++) { const p = panes[i]; if (Math.abs(p.x - x) > 1.6 || Math.abs(p.z - z) > 1.6 || Math.abs(p.y - y) > 1.4 || broken.has(i)) continue; _p.set(x, y, z).applyMatrix4(_i.copy(p.m).invert()); if (Math.abs(_p.x) < p.w / 2 + 0.03 && Math.abs(_p.y) < p.h / 2 + 0.03 && Math.abs(_p.z) < bd) { bd = Math.abs(_p.z); best = i; } }
  return best >= 0 && breakPane(best, dir);
}
/** a ball has struck here, coming along d */
export const glassShot = (h, d) => at(h.x, h.y, h.z, 0.45, d);
/** a blow at arm's length */
export const glassStruck = (p, yaw) => at(p.x + Math.sin(yaw) * 0.6, p.y + 1.4, p.z + Math.cos(yaw) * 0.6, 0.5, new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)));
export function updateGlass(dt) {
  if (!bits || !fly.length && !bits.count) return; let n = 0;
  for (let k = fly.length - 1; k >= 0; k--) { const f = fly[k]; f.t += dt; if (f.t > 25) { fly.splice(k, 1); continue; }
    if (!f.down) { f.v.y -= 9.8 * dt; f.p.addScaledVector(f.v, dt); f.r.x += f.w * dt; f.r.z += f.w * 0.7 * dt; const g = Math.max(hAt(f.p.x, f.p.z), townFloor(f.p.x, f.p.z, f.p.y + 0.4) ?? -1e9); if (f.p.y < g + 0.012) { f.p.y = g + 0.012; f.down = true; f.r.x = -Math.PI / 2; f.r.y = 0; } }
    const s = f.s * Math.min(1, (25 - f.t) / 2); bits.setMatrixAt(n++, _m.compose(f.p, _r.setFromEuler(f.r), _s.set(s, s, s))); }
  bits.count = n; bits.instanceMatrix.needsUpdate = true;
}
export const glassStats = () => ({ panes: panes.length, broken: broken.size, flying: fly.length });
on('dawn', ({ n }) => { for (const [i, b] of [...broken]) if (n >= b.day + MEND) mend(i); });
part('glass', { get: () => [...broken].slice(-MOST).map(([i, b]) => [i, b.day]), set: l => { for (const i of [...broken.keys()]) mend(i); for (const e of (Array.isArray(l) ? l : []).slice(-MOST)) if (Array.isArray(e) && Number.isInteger(e[0]) && Number.isFinite(e[1])) scene ? shut(e[0], e[1]) : waiting.push(e); } });
