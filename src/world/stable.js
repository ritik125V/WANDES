// The stable beside the cottage: an open-fronted shelter with two stalls, where your horse goes when you have left it far
// behind, and a rail before it to tie a horse to with a rope. A horse that is tied stays, whoever calls it.
import * as THREE from 'three';
import { hAt } from './data.js';
import { toWorld } from './houses.js';
import { animals, halterAt } from './animals.js';
import { inView } from '../core/facing.js';

export const stable = { prompt: '', home: null };
const X0 = 9.6, X1 = 14.4, Z0 = -9.5, Z1 = -6.2, RAIL = { x0: 10.4, x1: 14.2, z: -3.1 };

/** the building itself, in the cottage's own axes and from its materials (home.js) */
export function buildStable(kit, h, { B, W, P, at, R }) {
  const mid = (X0 + X1) / 2, g = Math.min(at(X0, Z0), at(X1, Z0), at(X0, Z1), at(X1, Z1)) - 0.5, y = Math.max(at(X0, Z1), at(X1, Z1), at(mid, Z0)) + 2.45, back = y - 0.75;
  // posts, the wall plates, planks up to the back and the two ends, a low partition between the stalls
  for (const x of [X0, mid, X1]) for (const [z, t] of [[Z1, y], [Z0, back]]) { kit.cyl('beamW', 0.09, t - g, x, (t + g) / 2, z, 'y', 8); P(x, z, 0.12); }
  for (const [z, t] of [[Z1, y], [Z0, back]]) B('beamW', X1 - X0 + 0.5, 0.16, 0.16, mid, t, z);
  B('plank', X1 - X0, back - g, 0.05, mid, (back + g) / 2, Z0); for (const x of [X0, X1]) { B('plank', 0.05, back - g, Z1 - Z0, x, (back + g) / 2, (Z0 + Z1) / 2); W(x, Z0, x, Z1, 0.08); } W(X0, Z0, X1, Z0, 0.08);
  for (const v of [0.55, 1.0, 1.4]) B('beamW', 0.06, 0.09, Z1 - Z0 - 0.5, mid, at(mid, -8) + v, (Z0 + Z1) / 2 - 0.2); W(mid, Z0, mid, Z1 - 0.4, 0.06);
  { const d = Z1 - Z0 + 1.0, a = Math.atan2(y - back, Z1 - Z0), L = d / Math.cos(a); B('plank', X1 - X0 + 0.8, 0.05, L, mid, (y + back) / 2 + 0.14, (Z0 + Z1) / 2 + 0.05, 0, 0.7, -a); for (let k = 0; k < 7; k++) { const f = (k + 0.5) / 7 - 0.5; B('slate', X1 - X0 + 0.9, 0.035, L / 7 * 1.02, mid, (y + back) / 2 + 0.2 + f * d * Math.tan(a), (Z0 + Z1) / 2 + 0.05 + f * d, 0, 0.45, -a - 0.05); } }
  // straw underfoot, hay in the manger, a trough, a bucket and a bale or two
  for (let i = 0; i < 26; i++) { const x = X0 + 0.5 + R() * (X1 - X0 - 1), z = Z0 + 0.4 + R() * (Z1 - Z0 - 0.4); kit.add('straw', new THREE.CylinderGeometry(0.35 + R() * 0.4, 0.5 + R() * 0.4, 0.05, 7), x, at(x, z) + 0.02, z, 0, R() * 3); }
  for (const x of [X0 + 1.2, X1 - 1.2]) { const f = at(x, Z0 + 0.4); B('oak', 1.5, 0.06, 0.45, x, f + 0.75, Z0 + 0.32); B('oak', 1.5, 0.32, 0.05, x, f + 0.9, Z0 + 0.55); for (let i = 0; i < 9; i++) kit.add('straw', new THREE.IcosahedronGeometry(0.13 + R() * 0.07, 0), x - 0.6 + i * 0.15, f + 0.95, Z0 + 0.33, R() * 3, R() * 3); }
  for (const [x, z, a, dy] of [[X1 + 0.75, Z1 - 0.6, 0.1, 0], [X1 + 0.8, Z1 - 1.5, -0.15, 0], [X1 + 0.75, Z1 - 1.05, 0.05, 0.45]]) B('straw', 0.55, 0.45, 0.9, x, at(x, z) + 0.2 + dy, z, a, 1); W(X1 + 0.77, Z1 - 1.6, X1 + 0.77, Z1 - 0.5, 0.3);
  { const x = RAIL.x0 - 0.9, z = RAIL.z + 0.1, f = at(x, z); B('oak', 0.5, 0.42, 1.3, x, f + 0.2, z); B('pane', 0.4, 0.02, 1.2, x, f + 0.38, z); W(x, z - 0.4, x, z + 0.4, 0.27); kit.cyl('iron', 0.14, 0.26, x + 0.1, f + 0.13, z + 0.95, 'y', 12); }
  // the rail, with an iron ring for each horse
  const top = Math.max(at(RAIL.x0, RAIL.z), at(RAIL.x1, RAIL.z)) + 1.15; for (const x of [RAIL.x0, (RAIL.x0 + RAIL.x1) / 2, RAIL.x1]) { const f = at(x, RAIL.z) - 0.4; kit.cyl('beamW', 0.075, top - f + 0.1, x, (top + f) / 2, RAIL.z, 'y', 8); P(x, RAIL.z, 0.09); } kit.cyl('beamW', 0.06, RAIL.x1 - RAIL.x0 + 0.4, (RAIL.x0 + RAIL.x1) / 2, top, RAIL.z, 'x', 8);
  const place = (u, v, f) => { const [x, z] = toWorld(h, u, v); return { x, z, y: hAt(x, z), yaw: h.yaw + f }; }, ring = u => { const q = place(u, RAIL.z - 0.07, 0); q.y = h.floor + top - 0.02; kit.add('iron', new THREE.TorusGeometry(0.05, 0.009, 6, 14), u, top - 0.06, RAIL.z - 0.075); return q; };
  h.stable = { stalls: [place(X0 + 1.25, Z1 - 1.25, 0), place(X1 - 1.25, Z1 - 1.25, 0)], ties: [X0 + 1.7, X1 - 1.0].map(u => ({ ...place(u, RAIL.z - 1.75, 0), ring: ring(u) })), middle: place((RAIL.x0 + RAIL.x1) / 2, RAIL.z - 0.8, 0), out: [place(9.0, -4.4, 0), place(9.6, 3.2, 0), place(9.0, 9.6, 0)] };
}

/* ---- the rope ---- */
const N = 14, S = 5, _a = new THREE.Vector3(), _p = new THREE.Vector3(); let mat = null, scene = null;
function rope() {
  const g = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * S * 3), 3)); for (let i = 0; i < N - 1; i++) for (let k = 0; k < S; k++) { const a = i * S + k, b = i * S + (k + 1) % S; ix.push(a, b, a + S, b, b + S, a + S); } g.setIndex(ix);
  mat ||= new THREE.MeshStandardMaterial({ color: '#b79a68', roughness: 1 }); const m = new THREE.Mesh(g, mat); m.name = 'animals'; m.frustumCulled = false; m.castShadow = true; scene.add(m); return m;
}
function hang(m, a, b) {   // from a to b, sagging the more the nearer they are (the rope is 2.1 m long)
  const pos = m.geometry.attributes.position, d = a.distanceTo(b), sag = Math.sqrt(Math.max(0.01, 2.1 * 2.1 - d * d)) * 0.42, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
  for (let i = 0; i < N; i++) { const t = i / (N - 1); _p.lerpVectors(a, b, t); _p.y = Math.max(_p.y - sag * 4 * t * (1 - t), hAt(_p.x, _p.z) + 0.02); for (let k = 0; k < S; k++) { const q = k / S * 6.283, c = Math.cos(q) * 0.013, s = Math.sin(q) * 0.013; pos.setXYZ(i * S + k, _p.x - dz / l * c, _p.y + s, _p.z + dx / l * c); } }
  pos.needsUpdate = true; m.geometry.computeVertexNormals();
}

/* ---- tying and untying ---- */
export function openStable(sc, home) { scene = sc; stable.home = home?.stable || null; animals.stable = stable.home; }
const free = () => stable.home.ties.findIndex((t, i) => !animals.list.some(a => a.tied === i + 1));
const mine = (player, r) => { let best = null, bd = r; for (const a of animals.list) if (a.kind === 'horse' && a.tamed && !a.called && a !== player.mount) { const d = Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z); if (d < bd && inView(a.pos.x, a.pos.z)) { bd = d; best = a; } } return best; };
export function updateStable(player) {
  stable.prompt = ''; const H = stable.home; if (!H) return;
  const d = Math.hypot(player.pos.x - H.middle.x, player.pos.z - H.middle.z);
  if (d < 7 && !player.mount && !player.sit && !player.busy && !player.carry && !player.drive) { const a = mine(player, 3.4); if (a) stable.prompt = a.tied ? 'Untie the horse' : free() >= 0 ? 'Tie the horse to the rail' : ''; }
  for (const a of animals.list) if (a.rope || a.tied) { const on = !!a.tied && d < 90 && a.root.visible; if (on) { a.rope ||= rope(); const t = H.ties[a.tied - 1], near = halterAt(a, _a) && Math.hypot(a.pos.x - t.x, a.pos.z - t.z) < 1.4; a.rope.visible = near; if (near) hang(a.rope, _a, t.ring); } else if (a.rope) a.rope.visible = false; }
}
export function stableInteract(player) {
  if (!stable.prompt) return false; const a = mine(player, 3.4); if (!a) return false;
  if (a.tied) { a.tied = 0; a.stay = false; a.hold = 1; animals.onToast?.('Untied. F to ride. To call it from anywhere, hold X and lean to the horse'); }
  else { a.tied = free() + 1; a.stay = false; a.speed = 0; const t = stable.home.ties[a.tied - 1]; animals.onTouch?.(v => halterAt(a, v) || v.copy(a.pos), { T: 1.6 }); if (Math.hypot(a.pos.x - t.x, a.pos.z - t.z) > 9) a.pos.set(t.x, t.y, t.z); animals.onToast?.('You tie the horse to the rail. It will wait here'); }
  return true;
}
