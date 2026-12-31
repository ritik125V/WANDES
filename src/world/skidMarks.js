// Black lines left where tyres slid on a road, brown ones on grass. A ring of short pieces, the oldest written over; one mesh for all.
import * as THREE from 'three';
const N = 700; let m = null, at = 0; const last = [null, null, null, null];
function make(scene) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 12), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 16), 4).setUsage(THREE.DynamicDrawUsage)); const n = new Float32Array(N * 12); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); const I = []; for (let i = 0; i < N; i++) { const a = i * 4; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } g.setIndex(I);
  m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, side: THREE.DoubleSide })); m.frustumCulled = false; m.name = 'skidMarks'; m.receiveShadow = true; scene.add(m); }
/** wheel i (0..3) is at x, z, on ground y, sliding k 0..1 (0: it does not) */
export function mark(scene, i, x, y, z, k, wide = 0.15, loose = false) {
  const L = last[i]; if (k < 0.03) { last[i] = null; return; } if (!L) { last[i] = { x, y, z, k, l: null, r: null }; return; } const dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz); if (d < 0.18) return; if (d > 3) { last[i] = null; return; }
  if (!m) make(scene); const px = dz / d * wide / 2, pz = -dx / d * wide / 2, P = m.geometry.attributes.position, C = m.geometry.attributes.color, a = at * 4, l0 = L.l || [L.x + px, L.y, L.z + pz], r0 = L.r || [L.x - px, L.y, L.z - pz], l1 = [x + px, y, z + pz], r1 = [x - px, y, z - pz]; [l0, r0, l1, r1].forEach((q, n) => { P.setXYZ(a + n, q[0], q[1] + 0.025, q[2]); C.setXYZW(a + n, ...(loose ? [0.09, 0.06, 0.035] : [0.012, 0.011, 0.01]), 0.62 * Math.min(1, n < 2 ? L.k : k)); });
  P.needsUpdate = C.needsUpdate = true; at = (at + 1) % N; last[i] = { x, y, z, k, l: l1, r: r1 };
}
