// The ground beyond the old map, drawn: tiles of 512 m, finer the nearer they are (4 m between points close by, 64 far off), and round them all
// a coarse ring of hills to the horizon. The material is terrain.js's own, its far kind, told what grows where by outer.js.
import * as THREE from 'three';
import { outer, outerH, outerWater } from './outer.js';
import { OHALF, OCELL, ON, BN, MERE, LORNE, lorne, mereD, farHill } from './outerLand.js';
import { HALF } from './layout.js';
import { bands } from '../core/weld.js';
import { VIEW } from '../core/viewdist.js';

const T = 128, SIZE = T * OCELL, NT = OHALF * 2 / SIZE, STEPS = [1, 2, 4, 8, 16], DIST = [240, 640, 1400, 2600];
export const outerTiles = { list: [], ring: null };
const index = STEPS.map(s => { let I = null; return () => { if (I) return I; const n = T / s + 1, L = [], q = (a, b, c, d) => L.push(a, c, b, b, c, d); bands(n - 1, (j, i) => { const a = j * n + i; q(a, a + 1, a + n, a + n + 1); });
  const S = [0, 1, 2, 3].map(k => n * n + k * n); for (let i = 0; i < n - 1; i++) { q(S[0] + i, S[0] + i + 1, i, i + 1); q((n - 1) * n + i, (n - 1) * n + i + 1, S[1] + i, S[1] + i + 1); q(S[2] + i, i * n, S[2] + i + 1, (i + 1) * n); q(i * n + n - 1, S[3] + i, (i + 1) * n + n - 1, S[3] + i + 1); } return I = new THREE.BufferAttribute(new Uint16Array(L), 1); }; });
function tile(cx, cz, lod) {
  const H = outer.H, s = STEPS[lod], n = T / s + 1, x0 = cx * T, z0 = cz * T, vc = n * n + 4 * n, P = new Float32Array(vc * 3), Q = new Float32Array(vc * 3); let p = 0;
  const h = (i, j) => H[Math.min(Math.max(j, 0), ON - 1) * ON + Math.min(Math.max(i, 0), ON - 1)], put = (i, j, drop) => { const a = x0 + i * s, b = z0 + j * s; P[p] = a * OCELL - OHALF; P[p + 1] = h(a, b) - drop; P[p + 2] = b * OCELL - OHALF; const x = h(a - s, b) - h(a + s, b), y = 2 * s * OCELL, z = h(a, b - s) - h(a, b + s), l = Math.hypot(x, y, z); Q[p] = x / l; Q[p + 1] = y / l; Q[p + 2] = z / l; p += 3; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) put(i, j, 0); const sk = s * OCELL * 1.1 + 14;
  for (let i = 0; i < n; i++) put(i, 0, sk); for (let i = 0; i < n; i++) put(i, n - 1, sk); for (let j = 0; j < n; j++) put(0, j, sk); for (let j = 0; j < n; j++) put(n - 1, j, sk);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setIndex(index[lod]()); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
/** the hills beyond even that: nobody gets there */
function ring() {
  const R = 7296, S = 64, n = 2 * R / S + 1, P = new Float32Array(n * n * 3), I = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = -R + i * S, z = -R + j * S, k = (j * n + i) * 3, m = Math.max(Math.abs(x), Math.abs(z)); P[k] = x; P[k + 2] = z; P[k + 1] = m < OHALF - S ? -60 : m <= OHALF ? outerH(x, z) - 6 : farHill(x, z) - 3; }
  const inner = i => { const x = -R + i * S; return x > -OHALF + S && x < OHALF - 2 * S; }; bands(n - 1, (j, i) => { if (inner(i) && inner(j)) return; const a = j * n + i; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
let maskTex = null; export function outerMaskTexture() { if (maskTex) return maskTex; const t = maskTex = new THREE.DataTexture(outer.mask, BN, BN, THREE.RGBAFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
/** every 4 m: how near a road is, wildflowers, their colour, the slope; and the heights, for the grass (vegetation.js) */
let landTex = null, highTex = null;
export function outerLandTexture() { if (landTex) return landTex; const t = landTex = new THREE.DataTexture(outer.land, ON, ON, THREE.RGBAFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
export function outerHighTexture() { if (highTex) return highTex; const t = highTex = new THREE.DataTexture(outer.H, ON, ON, THREE.RedFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; }
/** the River Lorne's surface: a ribbon along it, wide enough to reach under its banks, with how deep it is and which way it runs (water.js) */
export function lorneGeo() {
  const L = lorne, n = L.length, C = 9, P = [], D = [], F = [], S = [], I = []; for (let i = 0; i < n; i++) {
    const a = L[Math.max(0, i - 1)], b = L[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, fall = Math.max(0, a[2] - b[2]) / l, sp = 0.7 + fall * 16;
    for (let c = 0; c < C; c++) { const s = c / (C - 1) * 2 - 1, w = (LORNE.w + 1.5) * s, x = L[i][0] - tz * w, z = L[i][1] + tx * w; P.push(x, Math.max(L[i][2], MERE.lv), z); D.push(L[i][2] - outerH(x, z)); F.push(tx * sp * (1 - s * s * 0.6), tz * sp * (1 - s * s * 0.6)); S.push(s); }
    if (i < n - 1 && mereD(L[i][0], L[i][1]) > 0.985) for (let c = 0; c < C - 1; c++) { const q = i * C + c; I.push(q, q + 1, q + C, q + 1, q + C + 1, q + C); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aDepth', new THREE.Float32BufferAttribute(D, 1)); g.setAttribute('aFlow', new THREE.Float32BufferAttribute(F, 2)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(S, 1)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
export function buildOuterTerrain(group, mat) {
  outerTiles.list.length = 0;
  for (let cz = 0; cz < NT; cz++) for (let cx = 0; cx < NT; cx++) {
    const x = cx * SIZE - OHALF, z = cz * SIZE - OHALF; if (x >= -HALF && x < HALF && z >= -HALF && z < HALF) continue;
    const m = new THREE.Mesh(tile(cx, cz, 4), mat); m.receiveShadow = true; m.renderOrder = 0.55; m.name = 'terrain'; m.userData = { cx, cz, x, z, lod: 4, want: 4, dist: 1e9, cache: { 4: m.geometry } }; group.add(m); outerTiles.list.push(m);
  }
  const r = outerTiles.ring = new THREE.Mesh(ring(), mat); r.receiveShadow = false; r.renderOrder = 0.56; r.name = 'terrain'; group.add(r);
}
export function updateOuterTerrain(c, force) {
  let next = null; for (const m of outerTiles.list) {
    const u = m.userData, d = u.dist = Math.hypot(Math.max(u.x - c.x, 0, c.x - u.x - SIZE), Math.max(u.z - c.z, 0, c.z - u.z - SIZE), Math.max(0, c.y - 250) * 0.4), k = Math.min(1.5, Math.max(0.75, VIEW.k)); let l = 0; while (l < 4 && d > DIST[l] * k * (l < u.lod ? 0.96 : 1.04)) l++; u.want = l; m.castShadow = d < 700;
    if (l === u.lod) continue; if (u.cache[l] || (force && d < 700)) { u.lod = l; m.geometry = u.cache[l] ||= tile(u.cx, u.cz, l); } else if (!next || d < next.userData.dist) next = m;
  }
  if (next) { const u = next.userData; u.lod = u.want; next.geometry = u.cache[u.lod] = tile(u.cx, u.cz, u.lod); }
  // (the finest are large: those far behind are let go of)
  for (const m of outerTiles.list) { const u = m.userData; for (const l of [0, 1]) if (u.cache[l] && u.lod !== l && u.dist > DIST[l] * 2.2) { u.cache[l].index = null; u.cache[l].dispose(); delete u.cache[l]; } }
}
/** the great lake's surface: a sheet over the water only, its depth at every point (water.js) */
export function mereGeo() {
  const S = 10, w = 2480, d = 1800, nx = w / S + 1, nz = d / S + 1, P = new Float32Array(nx * nz * 3), D = new Float32Array(nx * nz), Q = new Float32Array(nx * nz * 3), I = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, x = MERE.x - w / 2 + i * S, z = MERE.z - d / 2 + j * S; P[k * 3] = x; P[k * 3 + 1] = MERE.lv; P[k * 3 + 2] = z; Q[k * 3 + 1] = 1; D[k] = mereD(x, z) < 1.05 ? MERE.lv - outerH(x, z) : -1; }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, e = c + 1; if (Math.max(D[a], D[b], D[c], D[e]) > 0) I.push(a, c, b, b, c, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setAttribute('aDepth', new THREE.BufferAttribute(D, 1)); g.setAttribute('aFlow', new THREE.BufferAttribute(new Float32Array(nx * nz * 2), 2)); g.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(nx * nz), 1)); g.setIndex(I); g.computeBoundingSphere(); return g;
}
export { outerWater };
