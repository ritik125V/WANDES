// The made clothes that are seen closest: the hanging part of a coat with its belt, a canvas rucksack on straps that lie on the
// shoulders, a flat cap. clothes.js measures the body and carries them; everything here is in the rest pose, in metres.
// `fine` (the wanderer): more points, and the coat hangs on bones of its own, moved by springs (player/sway.js).
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Sway } from '../player/sway.js';

const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, PI = Math.PI;
const grid = (P, rows, cols, turn = false) => { const ix = []; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + cols + 1; turn ? ix.push(a, a + 1, b, a + 1, b + 1, b) : ix.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
/** A stuffed thing of cloth: a box with its corners taken off (n: 2 a ball, 8 nearly a box), creased a little, round to the light. */
export function stuffed(w, h, d, { n = 5, seg = [9, 10, 6], crease = 0.003, shape = null } = {}) {
  let g = new THREE.BoxGeometry(2, 2, 2, ...seg); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = 1 / (Math.abs(a) ** n + Math.abs(b) ** n + Math.abs(c) ** n) ** (1 / n), q = [a * k, b * k, c * k]; shape?.(q);
    const f = crease * (Math.sin(q[1] * 9 + q[0] * 4 + 1) + 0.6 * Math.sin(q[0] * 13 - q[1] * 7) + 0.5 * Math.sin(q[2] * 11 + q[1] * 15)); p.setXYZ(i, q[0] * (w / 2 + f), q[1] * (h / 2 + f * 0.5), q[2] * (d / 2 + f));
  }
  g.computeVertexNormals(); return g;
}

/* ---------- the coat from the waist down ---------- */
const CH = 8, lows = M => ({ y0: M.waistY + 0.045 });
const hemOf = (M, F) => F.tails.hem === 'knee' ? M.kneeY + 0.05 : M.hipY - 0.17;
const ringAt = (M, y, a, off) => { const g = M.girth(Math.max(y, M.hipY - 0.06)), h = M.girth(M.hipY), k = sm(M.waistY, M.hipY, y), r = g.map((v, i) => Math.max(v, h[i] * k)), c = Math.cos(a); return [M.midX + Math.sin(a) * (r[0] + off), y, M.midZ + c * ((c > 0 ? r[1] : r[2]) + off)]; };
/** Bones for it: eight chains of two about the waist, hung from the pelvis. inv: bone -> (root's space to the bone's, at rest) */
export function coatBones(root, M, F, inv, find) {
  const old = root.userData.coat; if (old) { for (const c of old.chains) c.links[0]?.bone.removeFromParent(); root.userData.coat = null; } if (!F.fine || !F.tails || F.skirt) return;
  const hip = find(root, /Pelvis$/); if (!hip) return; const toHip = inv[hip.name], { y0 } = lows(M), y1 = hemOf(M, F), ym = (y0 + y1) / 2, chains = [];
  const at = (y, a, o) => new THREE.Vector3(...ringAt(M, y, a, o)).applyMatrix4(toHip), put = (n, p, up, upAt) => { const b = new THREE.Bone(); b.name = n; b.position.copy(p).sub(upAt); up.add(b); inv[n] = new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z).multiply(toHip); return b; };
  for (let i = 0; i < CH; i++) { const a = (i + 0.5) / CH * PI * 2, p0 = at(y0, a, 0.02), p1 = at(ym, a, 0.035), p2 = at(y1, a, 0.055), b0 = put(`tail${i}_0`, p0, hip, new THREE.Vector3()); put(`tail${i}_1`, p1, b0, p0); chains.push({ bones: [`tail${i}_0`, `tail${i}_1`], tip: p2.sub(p1).toArray(), stiff: 8, drag: 5.5, hit: 'legs', pad: 0.022, ring: 1 }); }
  root.userData.coat = new Sway(root, { legs: [0.092, 0.07], chains });
}
const swung = (a, f) => { const t = ((a / (PI * 2) * CH - 0.5) % CH + CH) % CH, i = Math.floor(t), u = t - i, j = (i + 1) % CH, low = sm(0.36, 0.64, f); return [[`tail${i}_0`, (1 - u) * (1 - low)], [`tail${i}_1`, (1 - u) * low], [`tail${j}_0`, u * (1 - low)], [`tail${j}_1`, u * low]]; };
export function coatTails(M, F, { add, over, mul }) {
  const fine = !!F.fine, { y0 } = lows(M), y1 = hemOf(M, F), rows = fine ? 18 : 9, cols = fine ? 88 : 36, A0 = 0.035, P = [], dark = [], at = [], long = y0 - y1;
  // cloth falls in folds that begin at the belt and open downward: deep behind and at the sides, nearly flat where the fronts button
  const fold = (a, f) => { const flat = 0.3 + 0.7 * sm(0.25, 1.0, Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))); return flat * (0.6 * Math.sin(a * 4 + 1.3 + f * 0.9 + 0.9 * Math.sin(a * 2 + 0.6)) + 0.34 * Math.sin(a * 9 + 4.1 - f * 1.3 + 1.1 * Math.sin(a * 3)) + 0.12 * Math.sin(a * 17 + 0.7 + f * 2)); };
  for (let j = 0; j <= rows + 1; j++) { const turned = j > rows, f = Math.min(1, j / rows); for (let i = 0; i <= cols; i++) { const a = A0 + (PI * 2 - A0 * 2) * i / cols, w = fold(a, f), y = y0 - long * f + (turned ? 0.012 : 0), q = ringAt(M, y, a, 0.0185 + 0.045 * f ** 1.2 * Math.min(1, long / 0.3) + w * (0.002 + 0.0125 * f) - (turned ? 0.006 : 0)); q[1] += f === 1 ? w * 0.005 : 0; P.push(...q); at.push([a, f]); dark.push((0.93 + 0.1 * w * (0.4 + f)) * (turned ? 0.5 : 1) * (Math.abs(f - 0.94) < 0.02 ? 0.88 : 1) * (0.82 + 0.18 * sm(0, 0.12, f))); } }
  const g = grid(P, rows + 1, cols), c = new THREE.Color(F.tails.col).multiplyScalar(0.84), key = (x, y, z) => `${x.toFixed(5)},${y.toFixed(5)},${z.toFixed(5)}`, by = new Map(); for (let i = 0; i < at.length; i++) by.set(key(Math.fround(P[i * 3]), Math.fround(P[i * 3 + 1]), Math.fround(P[i * 3 + 2])), i);
  add(g, (o, x, y, z) => o.copy(c).multiplyScalar(dark[by.get(key(x, y, z))] ?? 1), (x, y, z) => { const k = at[by.get(key(x, y, z))]; return fine && k ? swung(...k) : over(x, y); });
  // the belt over the seam, its end tucked through a dull buckle
  const B = []; for (const [dy, o] of [[0.021, 0.0165], [0.018, 0.0245], [-0.018, 0.0255], [-0.021, 0.0175]]) for (let i = 0; i <= cols; i++) B.push(...ringAt(M, y0 + dy, PI * 2 * i / cols, o)); add(grid(B, 3, cols), mul(F.tails.col, 0.7), 'Pelvis');
  const [bx, by2, bz] = ringAt(M, y0, 0, 0.027); for (const [w, h, x, y] of [[0.006, 0.046, -0.022, 0], [0.006, 0.046, 0.022, 0], [0.05, 0.006, 0, 0.022], [0.05, 0.006, 0, -0.022], [0.004, 0.036, 0, 0]]) add(new THREE.BoxGeometry(w, h, 0.005).translate(bx + x, by2 + y, bz + 0.001), '#6b5a3a', 'Pelvis');
}

/* ---------- the rucksack ---------- */
export function rucksack(M, F, { add, place, mul }) {
  const B = M.back, R = M.R, W = M.W, n = R.length / 3, fine = !!F.fine, si = M.body.geometry.attributes.skinIndex, sw = M.body.geometry.attributes.skinWeight, names = M.body.skeleton.bones.map(b => b.name.replace(/^Bip01_?/, '')), trunk = []; for (let i = 0; i < n; i++) if (W[i * 4] > 0.5) trunk.push(i);
  // how far the body reaches from o along d; and the bones that carry the nearest bit of it
  const reach = (o, d, off = F.vest ? 0.03 : 0.019) => { let m = 0.05; for (const wide of [0.0006, 0.002, 0.005]) { if (m > 0.05) break; for (const i of trunk) { const x = R[i * 3] - o[0], y = R[i * 3 + 1] - o[1], z = R[i * 3 + 2] - o[2], t = x * d[0] + y * d[1] + z * d[2]; if (t > m && x * x + y * y + z * z - t * t < wide) m = t; } } return o.map((v, k) => v + d[k] * (m + off)); };
  const near = (x, y, z) => { let b = trunk[0], e = 9; for (const i of trunk) { const q = (R[i * 3] - x) ** 2 + (R[i * 3 + 1] - y) ** 2 + (R[i * 3 + 2] - z) ** 2; if (q < e) { e = q; b = i; } } const o = []; for (let k = 0; k < 4; k++) { const m = names[si.getComponent(b, k)], v = sw.getComponent(b, k); if (m && v > 0.01) o.push([m, v]); } return o.length ? o : [['Spine2', 1]]; };
  const c = F.pack, hide = '#4b3323', brass = '#8a7444', zb = B.z - M.girth(B.y - 0.05)[2], W0 = 0.3, H0 = 0.4, D0 = 0.165, cy = B.y - 0.075, cz = zb - 0.022 - D0 / 2, S = 'Spine2', seg = fine ? [14, 16, 9] : [6, 7, 4], on = (g, x, y, z, rx, ry, rz) => place(g, B.x + x, cy + y, cz + z, rx, ry, rz);
  const worn = (k, x0, y0, z0, h) => { const a = new THREE.Color(c).multiplyScalar(k); return (o, x, y) => o.copy(a).multiplyScalar(0.86 + 0.2 * sm(y0 - h / 2, y0 + h / 2, y) + 0.05 * Math.sin(x * 61 + y * 47)); };
  // full at the foot, drawn in at the neck, flat where it lies on the back
  add(on(stuffed(W0, H0, D0, { n: 4.2, seg, crease: 0.0035, shape: q => { const t = (q[1] + 1) / 2; q[0] *= 1.04 - 0.16 * t * t; q[2] = q[2] > 0 ? q[2] * 0.82 : q[2] * (1.12 - 0.3 * t); } }), 0, 0, 0), worn(0.9, 0, cy, 0, H0), S);
  // the lid comes down over the front, and hangs a little lower there
  add(on(stuffed(W0 * 0.98, 0.1, D0 * 1.14, { n: 3.4, seg: fine ? [14, 6, 10] : [6, 3, 5], crease: 0.0025, shape: q => { if (q[2] < -0.35) q[1] -= (-0.35 - q[2]) * 1.5; q[1] += 0.18 * (1 - q[0] * q[0]); } }), 0, H0 / 2 - 0.022, -0.006), worn(1.0, 0, cy + H0 / 2, 0, 0.1), S);
  // pockets, each with its own flap
  const pocket = (x, y, z, w, h, d, ry) => { const g = stuffed(w, h, d, { n: 3.6, seg: fine ? [7, 8, 5] : [3, 4, 2], crease: 0.002, shape: q => { q[2] *= 1.05 - 0.2 * q[1]; } }), l = stuffed(w * 1.06, h * 0.34, d * 1.14, { n: 3.2, seg: fine ? [7, 4, 5] : [3, 2, 2], crease: 0.0015 }); l.translate(0, h * 0.36, -d * 0.03); add(on(g, x, y, z, 0, ry), worn(0.84, 0, cy + y, 0, h), S); add(on(l, x, y, z, 0, ry), worn(0.97, 0, cy + y, 0, h), S); };
  pocket(0, -0.075, -D0 / 2 - 0.018, 0.19, 0.2, 0.07, 0); for (const e of [-1, 1]) pocket(e * (W0 / 2 + 0.008), -0.07, 0.0, 0.11, 0.2, 0.062, -e * PI / 2);
  // leather: two long straps over the lid, a short one on each pocket, brass buckles
  const band = (pts, w, t, col, by, out) => { const C = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), N = Math.max(6, pts.length * (fine ? 4 : 2)), P = [], T = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3(), q = new THREE.Vector3(); for (let j = 0; j <= N; j++) { C.getPoint(j / N, q); C.getTangent(j / N, T); out(q, U); V.crossVectors(T, U).normalize(); U.crossVectors(V, T).normalize(); for (const [a, b] of [[-1, 0], [-0.9, 1], [0.9, 1], [1, 0], [-1, 0]]) P.push(q.x + V.x * a * w / 2 + U.x * b * t, q.y + V.y * a * w / 2 + U.y * b * t, q.z + V.z * a * w / 2 + U.z * b * t); } add(grid(P, N, 4, true), col, by); };
  const back = (q, o) => o.set(0, 0.25, -1), zf = -D0 * 0.56, buckle = (x, y, z) => { for (const [w, h, a, b] of [[0.004, 0.028, -0.014, 0], [0.004, 0.028, 0.014, 0], [0.03, 0.004, 0, 0.013], [0.03, 0.004, 0, -0.013]]) add(on(new THREE.BoxGeometry(w, h, 0.004), x + a, y + b, z), brass, S); };
  for (const e of [-1, 1]) { const x = e * 0.088, p = (y, z) => [B.x + x, cy + y, cz + z]; band([p(H0 / 2 + 0.034, 0.02), p(H0 / 2 + 0.026, -0.055), p(H0 / 2 - 0.02, zf - 0.016), p(H0 / 2 - 0.075, zf - 0.012), p(H0 / 2 - 0.15, zf - 0.012), p(-0.1, zf - 0.008)], 0.021, 0.003, hide, S, back); buckle(x, H0 / 2 - 0.105, zf - 0.0165); }
  band([[B.x, cy + 0.0, cz - D0 / 2 - 0.052], [B.x, cy - 0.04, cz - D0 / 2 - 0.06], [B.x, cy - 0.1, cz - D0 / 2 - 0.059]], 0.018, 0.003, hide, S, back); buckle(0, -0.045, -D0 / 2 - 0.064);
  // a blanket rolled on top, its turns to be seen at the ends, two straps round it
  { const r = 0.056, L = 0.36, y = H0 / 2 + 0.075, z = -0.012, roll = new THREE.Color(F.roll || '#7a6a50'), K = fine ? 26 : 12, prof = []; for (const [x, k] of [[0, 0.15], [0.004, 0.6], [0.0, 0.84], [0.006, 0.97], [0.03, 1], [0.1, 1.0], [0.12, 0.93], [0.14, 1.0], [0.25, 1.0], [0.33, 1]]) prof.push([x, k]); const all = [...prof.map(([x, k]) => [x - L / 2, k]), ...prof.slice().reverse().map(([x, k]) => [L / 2 - x, k])]; const g = new THREE.LatheGeometry(all.map(([x, k]) => new THREE.Vector2(r * k, x)), K); const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const k = 1 + 0.025 * Math.sin(q.getY(i) * 70) + 0.02 * Math.sin(Math.atan2(q.getZ(i), q.getX(i)) * 3 + q.getY(i) * 20); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k * 0.94); } g.computeVertexNormals(); g.rotateZ(PI / 2);
    add(on(g, 0, y, z), (o, x, py, pz) => { const d = Math.hypot(py - cy - y, pz - cz - z) / r; o.copy(roll).multiplyScalar(Math.abs(Math.abs(x - B.x) - L / 2) < 0.012 ? 0.5 + 0.5 * Math.abs(Math.sin(d * 9)) : 0.95); }, S);
    for (const e of [-0.1, 0.1]) { const t = new THREE.CylinderGeometry(r * 1.0, r * 1.0, 0.02, K, 1, true).rotateZ(PI / 2); add(on(t, e, y, z), hide, S); } }
  // the two that carry it: from the neck of the sack over the shoulder, down the chest, under the arm and back to its foot; laid on the body itself
  const mz = (reach([B.x, B.y, B.z], [0, 0, 1])[2] + reach([B.x, B.y, B.z], [0, 0, -1])[2]) / 2;
  for (const e of [-1, 1]) {
    const pts = [[B.x + e * 0.05, cy + H0 / 2 - 0.05, cz + D0 / 2 - 0.02]], oy = B.y + 0.0, arc = (deg, x) => { const a = deg * PI / 180; pts.push(reach([B.x + e * x, oy, mz], [0, Math.sin(a), Math.cos(a)])); }, side = (deg, y) => { const a = deg * PI / 180; pts.push(reach([B.x, y, mz], [e * Math.sin(a), 0, Math.cos(a)], 0.03)); };
    for (const [d, x] of [[140, 0.088], [122, 0.104], [106, 0.116], [90, 0.122], [74, 0.122], [56, 0.12], [36, 0.118], [14, 0.118]]) arc(d, x); side(52, oy - 0.045); side(70, oy - 0.085); side(92, oy - 0.12); side(118, oy - 0.155); pts.push([B.x + e * 0.12, cy - H0 / 2 + 0.05, cz + D0 / 2 - 0.02]);
    band(pts, 0.042, 0.005, '#54402c', near, (q, o) => o.set((q.x - B.x - e * 0.115 * sm(oy - 0.05, oy + 0.04, q.y)), Math.max(0, q.y - oy) * 1.2, q.z - mz)); 
  }
}

/* ---------- a vest with steel in it, over whatever is worn: a smooth shell round the chest (so lapels and folds do not show through), open at the arms ---------- */
export function vest(M, { add, place, mul }) {
  const { R, W } = M, si = M.body.geometry.attributes.skinIndex, sw = M.body.geometry.attributes.skinWeight, names = M.body.skeleton.bones.map(b => b.name.replace(/^Bip01_?/, '')), trunk = [], X = M.midX, Z = M.midZ, cloth = '#2a2d27', y0 = M.waistY + 0.045, y1 = M.neckY - 0.085, arm = y1 - 0.13, NA = 56, NY = 16, OFF = 0.017;
  for (let i = 0; i < R.length / 3; i++) if (W[i * 4] > 0.55 && R[i * 3 + 1] > y0 - 0.08 && R[i * 3 + 1] < M.neckY + 0.06) trunk.push(i); if (trunk.length < 60) return;
  const near = (x, y, z) => { let b = trunk[0], e = 9; for (const i of trunk) { const q = (R[i * 3] - x) ** 2 + (R[i * 3 + 1] - y) ** 2 + (R[i * 3 + 2] - z) ** 2; if (q < e) { e = q; b = i; } } const o = []; for (let k = 0; k < 4; k++) { const m = names[si.getComponent(b, k)], v = sw.getComponent(b, k); if (m && v > 0.01) o.push([m, v]); } return o.length ? o : [['Spine2', 1]]; };
  // how far out the body comes at each height, each way round; then evened out
  let r = []; for (let j = 0; j <= NY; j++) { const y = y0 + (y1 - y0) * j / NY, row = trunk.filter(i => Math.abs(R[i * 3 + 1] - y) < 0.032); for (let a = 0; a < NA; a++) { const t = a / NA * 2 * PI, dx = Math.sin(t), dz = Math.cos(t); let m = 0; for (const i of row) { const px = R[i * 3] - X, pz = R[i * 3 + 2] - Z, l = px * dx + pz * dz; if (l > m && Math.abs(px * dz - pz * dx) < 0.03) m = l; } r.push(m || 0.1); } }
  const at = (q, j, a) => q[Math.min(NY, Math.max(0, j)) * NA + (a + NA) % NA]; for (let n = 0; n < 4; n++) { const q = r; r = q.map((v, k) => { const j = k / NA | 0, a = k % NA; return Math.max(n < 2 ? v * 0.985 : 0, v * 0.4 + (at(q, j, a - 1) + at(q, j, a + 1) + at(q, j - 1, a) + at(q, j + 1, a)) * 0.15); }); }
  const pt = (j, a, off) => { const t = (a % NA) / NA * 2 * PI, m = at(r, j, a) + off; return [X + Math.sin(t) * m, y0 + (y1 - y0) * j / NY, Z + Math.cos(t) * m]; }, worn = k => { const c = mul(cloth, k); return (o, x, y) => o.copy(c).multiplyScalar(0.9 + 0.14 * sm(y0, y1, y) + 0.04 * Math.sin(y * 240)); };
  // above the arms only the front and the back are left, narrower as they go up
  const kept = (j, a) => { if (j < 0 || j >= NY) return false; const y = y0 + (y1 - y0) * (j + 0.5) / NY; if (y < arm) return true; const q = (a + 0.5) / NA * 2 * PI, side = Math.abs(Math.sin(q)) * (at(r, j, a) + OFF); return side < 0.155 - 0.035 * (y - arm) / (y1 - arm); };
  const P = [], ix = [], quad = (...q) => { const n = P.length / 3; for (const p of q) P.push(...p); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); }, id = new Map(), v = (j, a) => { const k = j * NA + (a + NA) % NA; if (!id.has(k)) { id.set(k, P.length / 3); P.push(...pt(j, (a + NA) % NA, OFF)); } return id.get(k); };
  for (let j = 0; j < NY; j++) for (let a = 0; a < NA; a++) if (kept(j, a)) { const A0 = v(j, a), B0 = v(j, a + 1), C0 = v(j + 1, a + 1), D0 = v(j + 1, a); ix.push(A0, B0, C0, A0, C0, D0); }
  for (let j = 0; j < NY; j++) for (let a = 0; a < NA; a++) if (kept(j, a)) { const e = (j0, a0, j1, a1) => quad(pt(j0, a0, OFF), pt(j0, a0, -0.004), pt(j1, a1, -0.004), pt(j1, a1, OFF)); if (!kept(j - 1, a)) e(j, a, j, a + 1); if (!kept(j + 1, a)) e(j + 1, a + 1, j + 1, a); if (!kept(j, a - 1)) e(j + 1, a, j, a); if (!kept(j, a + 1)) e(j, a + 1, j + 1, a + 1); }   // (its thickness)
  const sheet = (P, ix, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); add(g, c, near); }; sheet(P, ix, worn(1));
  // over each shoulder, from the top of the front to the top of the back
  for (const s of [-1, 1]) {
    const x = X + s * 0.088, hw = 0.03, row = trunk.filter(i => Math.abs(R[i * 3] - x) < 0.035 && R[i * 3 + 1] > y1 - 0.06), o = [y1 - 0.045, Z], L = [], n = 14; for (let k = 0; k <= n; k++) { const t = -0.12 + k / n * (PI + 0.24), dy = Math.sin(t), dz = Math.cos(t); let m = 0.05; for (const i of row) { const py = R[i * 3 + 1] - o[0], pz = R[i * 3 + 2] - o[1], l = py * dy + pz * dz; if (l > m && Math.abs(py * dz - pz * dy) < 0.022) m = l; } L.push([dy, dz, m]); }
    const q = L.map((l, k) => (L[Math.max(0, k - 1)][2] + l[2] * 2 + L[Math.min(n, k + 1)][2]) / 4), p = [], f = [], c = (k, e, off) => [x + e * hw, o[0] + L[k][0] * (q[k] + off), o[1] + L[k][1] * (q[k] + off)], put = (...z) => { const b = p.length / 3; for (const w of z) p.push(...w); f.push(b, b + 1, b + 2, b, b + 2, b + 3); }; for (let k = 0; k < n; k++) { put(c(k, -1, 0.019), c(k, 1, 0.019), c(k + 1, 1, 0.019), c(k + 1, -1, 0.019)); put(c(k, 1, 0.019), c(k, 1, 0), c(k + 1, 1, 0), c(k + 1, 1, 0.019)); put(c(k + 1, -1, 0.019), c(k + 1, -1, 0), c(k, -1, 0), c(k, -1, 0.019)); } sheet(p, f, worn(0.86));
  }
  // the plate in front in its pocket, webbing across it, and three pouches under it
  const out = (x, y) => { const j = (y - y0) / (y1 - y0) * NY, a = Math.atan2(x, 0.14) / (2 * PI) * NA, t = a / NA * 2 * PI, m = at(r, Math.round(j), Math.round(a)) + OFF; return [X + Math.sin(t) * m, y, Z + Math.cos(t) * m, t]; }, py = y1 - 0.125, a = out(0, py), lean = -Math.atan2(out(0, py + 0.09)[2] - out(0, py - 0.09)[2], 0.18);
  add(place(stuffed(0.235, 0.215, 0.036, { n: 7, seg: [12, 10, 3], crease: 0.001, shape: q => { q[2] -= 0.7 * q[0] * q[0]; } }), X, py, a[2] + 0.006, lean), worn(1.16), 'Spine2');
  for (const k of [-1, 0, 1]) add(place(new THREE.BoxGeometry(0.17, 0.016, 0.006), X, py + k * 0.045 + 0.01, a[2] + 0.0235 - k * 0.045 * Math.tan(lean) * -1, lean), mul(cloth, 1.5), 'Spine2');
  for (const s of [-1, 0, 1]) { const [x, y, z, t] = out(s * 0.1, y0 + 0.062), dx = Math.sin(t), dz = Math.cos(t), up = (g, h, d, c) => add(place(g, x + dx * d, y + h, z + dz * d, 0, t), c, 'Spine1'); up(stuffed(0.076, 0.098, 0.038, { n: 4, seg: [6, 7, 3], crease: 0.0015 }), 0, 0.014, mul(cloth, 1.28)); up(stuffed(0.08, 0.036, 0.043, { n: 4, seg: [6, 3, 3], crease: 0.001 }), 0.036, 0.015, mul(cloth, 0.95)); up(new THREE.SphereGeometry(0.0055, 8, 6), 0.026, 0.037, '#8a7a4a'); }
}

/* ---------- a flat cap: cloth drawn forward over its peak ---------- */
export function flatCap(x, y, z, kx, kz, col, { add, mul }, fine) {
  const K = fine ? 40 : 22, prof = [[0.001, 0.09], [0.3, 0.089], [0.55, 0.084], [0.78, 0.07], [0.95, 0.047], [1.045, 0.024], [1.06, 0.012], [1.03, 0.001], [0.99, -0.01], [0.955, -0.016], [0.9, -0.012]], P = [];
  for (const [r, h] of prof) for (let i = 0; i <= K; i++) { const a = i / K * PI * 2, s = Math.sin(a), c = Math.cos(a), up = sm(-0.016, 0.03, h), front = Math.max(0, c) ** 1.5, wide = 1 + 0.075 * up * r, puff = 1 + 0.012 * Math.sin(a * 8 + 1) * sm(0.5, 1, r) * up; P.push(x + s * r * kx * wide * puff, y + h * (1 - 0.34 * front * r) + up * (-0.012 * c * r + 0.004 * (1 - r)), z + c * r * kz * wide * puff + up * front * 0.022 * r + 0.004); }
  const g = grid(P, prof.length - 1, K), base = new THREE.Color(col); add(g, (o, px, py, pz) => { const a = Math.atan2(px - x, pz - z) / (PI * 2) * 8, r = Math.hypot((px - x) / kx, (pz - z) / kz); o.copy(base).multiplyScalar((py < y - 0.004 ? 0.55 : 0.94) * (1 - 0.1 * sm(0.3, 0.5, Math.abs(a - Math.round(a))) * (r > 0.1 ? 1 : 0))); }, 'Head');
  // the peak: stiff, bent down at its sides, with an edge to it
  const N = fine ? 24 : 12, Q = []; for (const [k, h] of [[0, 0.011], [0.35, 0.009], [0.7, 0.004], [1, -0.004], [1.02, -0.0065], [0.97, -0.009], [0, 0.003]]) for (let i = 0; i <= N; i++) { const a = -1.12 + 2.24 * i / N, s = Math.sin(a), c = Math.cos(a), out = 0.052 * Math.cos(a / 1.12 * PI / 2) ** 0.55 * k; Q.push(x + s * kx * 1.035 * (1 + out * 0.9), y + h - s * s * 0.016 - 0.002, z + c * kz * 1.03 + out * (0.55 + 0.45 * c) + 0.006); }
  add(grid(Q, 6, N), mul(col, 0.78), 'Head');
  add(new THREE.SphereGeometry(0.0085, 10, 6).scale(1, 0.55, 1).translate(x, y + 0.0945, z + 0.004), mul(col, 0.9), 'Head');
}

/* ---------- a skirt gathered into its band: small pleats at the waist that run together into a few deep folds ---------- */
export function gathered(M, K, y0, y1, c, band, { add, by }) {
  const rows = 12, cols = 52, P = [], tone = new Map(), key = (x, y, z) => `${Math.fround(x).toFixed(5)},${Math.fround(y).toFixed(5)},${Math.fround(z).toFixed(5)}`; let r0 = [0, 0, 0]; const flare = K.flare ?? 0.075, ph = (M.hipY * 97) % 6.28;
  for (let j = 0; j <= rows; j++) { const f = j / rows, y = y0 + (y1 - y0) * f, g = M.girth(Math.max(y, M.hipY - 0.12)); r0 = r0.map((v, k) => Math.max(v, g[k])); for (let i = 0; i <= cols; i++) {
    const a = -PI + PI * 2 * i / cols, s = Math.sin(a), q = Math.cos(a), deep = 0.5 * Math.sin(a * 5 + ph + 0.8 * Math.sin(a * 2 + f)) + 0.35 * Math.sin(a * 8 - ph + 0.6 * f) + 0.15 * Math.sin(a * 13 + 2), gath = Math.sin(a * 24) * 0.0025 * (1 - sm(0, 0.35, f)), o = 0.021 + flare * f ** 0.9 + deep * 0.024 * f ** 1.1 + gath;
    const x = M.midX + s * (r0[0] + o), yy = y + (j === rows ? deep * 0.007 : 0), z = M.midZ + q * ((q > 0 ? r0[1] : r0[2]) + o); P.push(x, yy, z); tone.set(key(x, yy, z), (0.9 + 0.16 * deep * (0.35 + f)) * (0.8 + 0.2 * sm(0, 0.1, f)) * (j === rows ? 0.75 : 1)); } }
  add(grid(P, rows, cols), (o, x, y, z) => o.copy(y < y1 + 0.045 && y > y1 + 0.012 ? band : c).multiplyScalar(tone.get(key(x, y, z)) ?? 1), by);
}
