// What is built along the railway: viaducts of stone, the mouths of the tunnels, six stations with a platform, a house, a canopy and a clock, signal posts,
// water towers, telegraph poles beside the line, posts at the level crossings. All put into the town's own kit (town.js), so it is drawn as the houses are.
// The line itself, the trains and whatever moves: railway.js.
import * as THREE from 'three';
import { RAIL, M, KIND, HALTS, PLAT, TUNNELS, VIADUCTS, CROSSINGS, BED, yawAt, railAt } from './rail.js';
import { farRoadAt } from './farRoads.js';
import { MERE, lorneAt } from './outerLand.js';
import { slab, lampPost } from './frontier.js';
import { rng } from '../core/math.js';

/** the opening of a tunnel: half its width, how high its walls are straight, over the rails */
export const BORE = { w: 2.75, h: 3.1 }, BRIDGE = { hw: 2.55, top: 0.62 };
const at = i => RAIL[((i % M) + M) % M];
// flat pieces with their own pictures' places, gathered into one geometry
class Sheet {
  constructor(s = 0.42) { this.P = []; this.N = []; this.U = []; this.s = s; }
  quad(a, b, c, d) {   // (anticlockwise, seen from the side it shows)
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, s = this.s, ax = Math.abs(n[0]) / l > 0.7 ? 0 : Math.abs(n[1]) / l > 0.7 ? 1 : 2;
    for (const p of [a, b, c, a, c, d]) { this.P.push(...p); this.N.push(n[0] / l, n[1] / l, n[2] / l); this.U.push((ax === 0 ? p[2] : p[0]) * s, (ax === 1 ? p[2] : p[1]) * s); }
  }
  put(T, mat, c) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); T.putBase(mat, g, T.L(0, 0, 0), c); }
}

/** T: the kit; o: { frame, hAt, painted(a, b): a lettered board, bench(b), solid } */
export function buildRail(T, o) {
  const R = rng(1894), { frame, hAt } = o; for (const [a, b] of VIADUCTS) viaduct(T, o, a, b); for (const [a, b] of TUNNELS) { mouth(T, o, a, Math.PI); mouth(T, o, b, 0); }
  HALTS.forEach((H, n) => station(T, o, H, n, R));
  // the crossings: planks between the rails, a cross on a post each side, with two lamps (which wink when one comes: railway.js)
  const S = o.painted('TRAINS', 'Stop when the lamps show');
  for (const c of CROSSINGS) if (c.kind === 'level') { const p = at(c.i), r = farRoadAt(p[0], p[1]), q0 = r.r.pts[r.i], q1 = r.r.pts[r.i + 1], ry = Math.atan2(q1[0] - q0[0], q1[1] - q0[1]), y0 = yawAt(c.i);
    frame(p[0], p[2], p[1], y0); for (const x of [-0.42, -0.14, 0.14, 0.42, -0.98, 0.98, -1.26, 1.26]) T.bbox('wood', '#6d5f50', 0.26, 0.1, r.r.w + 1.4, x, 0.0, 0, 0, 0, 0, 0.8);
    for (const e of [1, -1]) { const d = 4.9 / Math.max(0.5, Math.abs(Math.sin(ry - y0))); const x = p[0] + Math.sin(ry) * e * d + Math.cos(ry) * -e * (r.r.w / 2 + 0.9), z = p[1] + Math.cos(ry) * e * d - Math.sin(ry) * -e * (r.r.w / 2 + 0.9), y = hAt(x, z); frame(x, y, z, ry + (e > 0 ? 0 : Math.PI)); T.cyl('metal', '#e8e4da', 0.06, 0.05, 3.1, 0, 1.5, 0, 8, false); for (const a of [0.72, -0.72]) T.box('plaster', '#f0ece0', 1.3, 0.17, 0.03, 0, 2.75, 0.07, 0, 0, a, 0.5, false); for (const a of [0.72, -0.72]) T.box('plaster', '#a8231c', 0.42, 0.172, 0.032, 0, 2.75, 0.071, 0, 0, a); T.board(S, 0.95, 0.24, 0, 1.55, 0.08); T.bbox('metal', '#23231f', 0.78, 0.26, 0.1, 0, 2.1, 0.04); T.solidL(0, 0, 0.08, 0.08, 0, y - 1, y + 3); } }
  poles(T, o, R);
}

/* ---------- viaducts ---------- */
function viaduct(T, o, a, b) {
  const { frame, hAt } = o, N = b - a, step = 3; let off = 0, best = -1;
  // (the piers so that none stands in a road or in the river)
  for (let q = 0; q < step; q++) { let m = 99; for (let i = a + q; i <= b; i += step) { const p = at(i), r = farRoadAt(p[0], p[1]), l = lorneAt(p[0], p[1]); if (r) m = Math.min(m, r.d - r.r.w / 2); if (l) m = Math.min(m, l.d / 3); } if (m > best) { best = m; off = q; } }
  const cuts = [a]; for (let i = a + (off || step); i < b - 1; i += step) cuts.push(i); cuts.push(b);
  for (let k = 0; k < cuts.length - 1; k++) { const p = at(cuts[k]), q = at(cuts[k + 1]), L = Math.hypot(q[0] - p[0], q[1] - p[1]) / 2, yaw = Math.atan2(q[0] - p[0], q[1] - p[1]), x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2, y = (p[2] + q[2]) / 2, up = (q[2] - p[2]) / 2 / L, g = Math.max(hAt(x, z), Math.abs(x - MERE.x) < 1200 && Math.abs(z - MERE.z) < 900 && hAt(x, z) < MERE.lv ? MERE.lv : -99);
    frame(x, y, z, yaw); const w = BRIDGE.hw, top = v => v * up - 0.4, half = Math.max(0.6, L - 0.95), clear = y - 1.3 - g, rise = Math.min(half, Math.max(0.8, clear * 0.62)), spring = -1.35 - rise, S = new Sheet(), n = 12, arc = i => { const f = i / n * Math.PI; return [-Math.cos(f) * half, spring + Math.sin(f) * rise]; };
    for (let i = 0; i < n; i++) { const [v0, y0] = arc(i), [v1, y1] = arc(i + 1); S.quad([w, y0, v1 * 0 + v0], [w, top(v0), v0], [w, top(v1), v1], [w, y1, v1]); S.quad([-w, y1, v1], [-w, top(v1), v1], [-w, top(v0), v0], [-w, y0, v0]); S.quad([-w, y0, v0], [w, y0, v0], [w, y1, v1], [-w, y1, v1]); }
    for (const e of [-1, 1]) { const v0 = e * half, v1 = e * (L + 0.06), [i0, i1] = e > 0 ? [v0, v1] : [v1, v0]; S.quad([w, spring, i0], [w, top(i0), i0], [w, top(i1), i1], [w, spring, i1]); S.quad([-w, spring, i1], [-w, top(i1), i1], [-w, top(i0), i0], [-w, spring, i0]); }
    S.quad([-w, top(-L), -L], [-w, top(L), L], [w, top(L), L], [w, top(-L), -L]); S.put(T, 'vstone', '#b3ab9c');
    // the ring of the arch stands out a little; a string course and the breastwork over it
    for (const e of [1, -1]) { for (let i = 0; i < n; i++) { const [v0, y0] = arc(i), [v1, y1] = arc(i + 1); T.box('stone', '#a59c8c', 0.12, 0.42, Math.hypot(v1 - v0, y1 - y0) + 0.06, e * (w + 0.02), (y0 + y1) / 2 + 0.2 * Math.sin((i + 0.5) / n * Math.PI), (v0 + v1) / 2 - 0.2 * Math.cos((i + 0.5) / n * Math.PI), 0, -Math.atan2(y1 - y0, v1 - v0), 0, 0.6, rise < 3); }
      const a = -Math.atan(up), l = 2 * L + 0.12; T.bbox('stone', '#a59c8c', 0.34, 0.2, l, e * (w + 0.05), -0.38, 0, 0, a, 0, 0.6); T.bbox('vstone', '#b3ab9c', 0.36, 0.95, l, e * (w - 0.1), 0.14, 0, 0, a, 0, 0.45); T.bbox('stone', '#bab2a2', 0.48, 0.13, l, e * (w - 0.1), BRIDGE.top + 0.04, 0, 0, a, 0, 0.6); T.solidL(e * (w - 0.1), 0, 0.2, L, 0, y - 1, y + 1.1); }
    T.floorL(0, 0, w, L, y - 0.14);
    // the pier at its far end, down into the ground (the first and the last are built into the bank)
    for (const [i, v, end] of [[cuts[k], -L, k === 0], [cuts[k + 1], L, true]]) { if (i === cuts[k + 1] && k < cuts.length - 2) continue; const c = at(i), foot = Math.min(...[-3, 0, 3].flatMap(e => [-2, 2].map(f => hAt(c[0] + Math.cos(yaw) * e + Math.sin(yaw) * f, c[1] - Math.sin(yaw) * e + Math.cos(yaw) * f)))) - 1.4 - y, head = spring + 0.05, hgt = head - foot; if (hgt < 0.4) continue; const d = end ? 1.5 : 0.95, B = hgt * 0.022, P = new Sheet();
      const c4 = (h, e) => [[-w - e, h, v - d - e], [w + e, h, v - d - e], [w + e, h, v + d + e], [-w - e, h, v + d + e]], lo = c4(foot, B), hi = c4(head, 0); for (let j = 0; j < 4; j++) { const m = (j + 1) % 4; P.quad(lo[m], lo[j], hi[j], hi[m]); } P.put(T, 'vstone', '#aaa293'); T.bbox('stone', '#a59c8c', 2 * w + 0.36, 0.26, 2 * d + 0.36, 0, head, v, 0, 0, 0, 0.6); T.solidL(0, v, w, d, 0, y + foot, y + head); }
  }
}

/* ---------- the mouths of the tunnels ---------- */
function mouth(T, o, i, turn) {
  const p = at(i), yaw = yawAt(i) + turn, y = p[2]; o.frame(p[0], y, p[1], yaw); const W = 7.4, H = 8.6, w = BORE.w, h = BORE.h, S = new Sheet(), n = 12, arc = k => { const f = k / n * Math.PI; return [-Math.cos(f) * w, h + Math.sin(f) * w]; }, lo = -1.6, d = 1.5;
  // (z: 0 is the face, out of the hill is +)
  S.quad([-W, lo, 0], [-w, lo, 0], [-w, H, 0], [-W, H, 0]); S.quad([w, lo, 0], [W, lo, 0], [W, H, 0], [w, H, 0]); for (let k = 0; k < n; k++) { const [x0, y0] = arc(k), [x1, y1] = arc(k + 1); S.quad([x0, y0, 0], [x1, y1, 0], [x1, H, 0], [x0, H, 0]); S.quad([x1, y1, 0], [x0, y0, 0], [x0, y0, -d], [x1, y1, -d]); }
  for (const e of [1, -1]) S.quad(...(e > 0 ? [[w, lo, 0], [w, h, 0], [w, h, -d], [w, lo, -d]] : [[-w, lo, -d], [-w, h, -d], [-w, h, 0], [-w, lo, 0]])); S.quad([-W, H, 0], [W, H, 0], [W, H, -3.4], [-W, H, -3.4]); for (const e of [1, -1]) S.quad(...(e > 0 ? [[W, lo, 0], [W, lo, -3.4], [W, H, -3.4], [W, H, 0]] : [[-W, lo, -3.4], [-W, lo, 0], [-W, H, 0], [-W, H, -3.4]])); S.put(T, 'vstone', '#a8a091');
  for (let k = 0; k < 13; k++) { const f = (k + 0.5) / 13 * Math.PI, big = k === 6; T.bbox('stone', k % 2 ? '#b5ac9c' : '#a89f8f', 0.78, big ? 1.0 : 0.76, 0.22, -Math.cos(f) * (w + 0.36), h + Math.sin(f) * (w + 0.36), 0.05, 0, 0, Math.PI / 2 - f, 0.6); } T.bbox('stone', '#a59c8c', 2 * W + 0.5, 0.32, 0.75, 0, H - 0.75, 0.02, 0, 0, 0, 0.6); T.bbox('stone', '#b5ac9c', 2 * W + 0.4, 0.24, 1.0, 0, H + 0.1, -0.2, 0, 0, 0, 0.6);
  for (const e of [1, -1]) { T.bbox('vstone', '#aaa293', 1.1, H - lo + 0.6, 0.7, e * (W - 0.4), (H + lo) / 2 + 0.3, 0.2, 0, 0, 0, 0.45); T.bbox('vstone', '#a8a091', 0.6, 4.4, 6, e * (W + 0.9), 0.6, 2.6, e * 0.42, 0, 0, 0.45); T.solidL(e * (W + w) / 2, -0.8, (W - w) / 2, 1, 0, y - 2, y + H); }
  // (the dark inside: it is what is seen of the tunnel, and nobody walks in)
  T.bbox('plastic', '#020202', 2 * w + 0.2, h + w - lo + 0.1, 0.05, 0, (h + w + lo) / 2, -d + 0.06); T.solidL(0, -d, w, 0.3, 0, y - 2, y + 6);
}

/* ---------- a station ---------- */
const LOOKS = [['brick', '#a2604a', '#e6dcc4', '#2f5a3f'], ['vstone', '#b8b0a0', '#efe7d2', '#1f4e6b'], ['lime', '#e9e0ca', '#7a2f26', '#7a2f26'], ['vstone', '#a39b8c', '#e8dfc8', '#5b3a2a'], ['brick', '#8d5b48', '#efe6cf', '#3a5b6b'], ['lime', '#d9cfb0', '#4b5a3a', '#3f5637']];
function station(T, o, H, n, R) {
  const { frame, painted } = o, e = H.side, [wall, wc, trim, paint] = LOOKS[n % LOOKS.length], L = PLAT.len, W = PLAT.w, mid = e * (PLAT.off + W / 2), up = PLAT.up, y = H.y, f = (u, v, dy = 0, a = 0) => { const c = Math.cos(H.yaw), s = Math.sin(H.yaw); frame(H.x + c * u + s * v, y + dy, H.z - s * u + c * v, H.yaw + a); };
  // the platform: stone, a pale edge with a white line, a ramp at each end, steps down to the road side
  for (let k = 0; k < 4; k++) { const v = -L / 2 + (k + 0.5) * L / 4; f(mid, v); T.bbox('vstone', '#a39b8c', W, up + BED + 0.7, L / 4, 0, (up - BED - 0.7) / 2, 0, 0, 0, 0, 0.45); T.bbox('concrete', '#a9a59a', W - 0.7, 0.05, L / 4, e * 0.35, up + 0.01, 0, 0, 0, 0, 0.4); T.bbox('stone', '#c8c1b2', 0.72, 0.09, L / 4, -e * (W / 2 - 0.34), up, 0, 0, 0, 0, 0.6); T.box('plaster', '#f4f1e6', 0.09, 0.012, L / 4, -e * (W / 2 - 0.62), up + 0.05, 0, 0, 0, 0, 0.5, false); T.solidL(0, 0, W / 2, L / 8, 0, y - 1.4, y + up); T.floorL(0, 0, W / 2, L / 8, y + up + 0.03); }
  for (const q of [-1, 1]) for (let k = 0; k < 4; k++) { f(mid, q * (L / 2 + 0.45 + k * 0.9)); const h = up + BED - (k + 1) * (up + BED) / 5; T.bbox('stone', '#b0a899', W, h + 0.7, 0.9, 0, (h - 0.7) / 2 - BED, 0, 0, 0, 0, 0.6); T.floorL(0, 0, W / 2, 0.45, y - BED + h); }
  const back = e * (PLAT.off + W);   // (its far edge)
  for (const v of [-13, 13]) for (let k = 0; k < 3; k++) { f(back + e * (0.2 + k * 0.38), v); const h = up + BED - (k + 1) * (up + BED) / 4; T.bbox('stone', '#b8b0a1', 0.4, h + 0.6, 2.4, 0, (h - 0.6) / 2 - BED, 0, 0, 0, 0, 0.6); T.floorL(0, 0, 0.2, 1.2, y - BED + h); }
  // the house: along the platform, its floor level with it
  const D = 5.2, B = 15, hx = back + e * (D / 2 + 0.05), HH = 3.5; f(hx, 0, up, e > 0 ? -Math.PI / 2 : Math.PI / 2);   // (its own frame: x along the platform, z out towards the line)
  T.bbox(wall, wc, B, HH + BED + up + 0.6, D, 0, (HH - BED - up - 0.6) / 2, 0, 0, 0, 0, 0.4); T.solidL(0, 0, B / 2, D / 2, 0, y - 1.5, y + up + HH + 1.6); T.bbox('stone', '#a59c8c', B + 0.16, 0.5, D + 0.16, 0, 0.1, 0, 0, 0, 0, 0.6);
  const ov = 0.55, rh = 2.0; for (const s of [1, -1]) slab(T, 'slate', '#7e7d7c', [-B / 2 - ov, HH - 0.12, s * (D / 2 + ov)], [B / 2 + ov, HH - 0.12, s * (D / 2 + ov)], [B / 2 + ov, HH + rh, 0], [-B / 2 - ov, HH + rh, 0], 0.12, 0.6); { const G = new Sheet(0.4); for (const s of [1, -1]) { const x = s * B / 2, a = [x, HH - 0.1, D / 2], b = [x, HH - 0.1, -D / 2], c = [x, HH + rh * 0.94, 0]; G.quad(...(s > 0 ? [a, b, c, c] : [b, a, c, c])); } G.put(T, wall, wc); } T.bbox('slate', '#6f6e6d', B + 1.1, 0.12, 0.3, 0, HH + rh + 0.02, 0);
  for (const x of [-B * 0.32, B * 0.3]) { T.bbox('brick', '#9a5c47', 0.95, 2.3, 0.7, x, HH + rh + 0.1, -0.5, 0, 0, 0, 0.5); T.bbox('stone', '#a59c8c', 1.1, 0.14, 0.85, x, HH + rh + 1.25, -0.5); for (const q of [-0.22, 0.22]) T.cyl('brick', '#b0694f', 0.13, 0.1, 0.4, x + q, HH + rh + 1.5, -0.5, 10); }
  for (const s of [1, -1]) for (let k = 0; k < 6; k++) { const x = -B / 2 + 1.3 + k * 2.48, z = s * (D / 2 + 0.02), door = s > 0 ? k === 1 || k === 4 : k === 2, r = s > 0 ? 0 : Math.PI; T.bbox('stone', trim, door ? 1.5 : 1.42, door ? 2.6 : 1.9, 0.07, x, door ? 1.2 : 1.72, z, 0, 0, 0, 0.6); if (door) { T.bbox('wood', paint, 1.14, 2.26, 0.09, x, 1.1, z + s * 0.02, 0, 0, 0, 0.7); T.box((k + n) % 2 ? 'glassLit' : 'glass', '#fff', 0.8, 0.8, 0.03, x, 1.62, z + s * 0.07); for (const q of [-0.27, 0.27]) T.box('wood', trim, 0.03, 0.8, 0.02, x + q * 0.5, 1.62, z + s * 0.09); T.cyl('brass', '#c9a24a', 0.035, 0.035, 0.05, x + 0.44, 1.05, z + s * 0.1, 8, true, Math.PI / 2); } else { T.box((k * 3 + n) % 4 ? 'glassLit' : 'glass', '#fff', 1.14, 1.6, 0.05, x, 1.74, z + s * 0.03, r); for (const q of [-0.28, 0, 0.28]) T.box('wood', paint, 0.05, 1.6, 0.03, x + q, 1.74, z + s * 0.065); for (const q of [-0.4, 0.15]) T.box('wood', paint, 1.14, 0.05, 0.03, x, 1.74 + q, z + s * 0.065); T.bbox('stone', '#bdb5a6', 1.6, 0.12, 0.24, x, 0.76, z + s * 0.06); if (s < 0) { T.bbox('wood', '#6b5540', 1.2, 0.22, 0.26, x, 0.94, z - 0.18); for (let g = 0; g < 7; g++) T.box('leaf', g % 3 ? '#4d6e36' : ['#c4473a', '#e2b43c', '#d97fa0'][(g + n) % 3], 0.2, 0.22, 0.2, x - 0.5 + g * 0.165, 1.12 + (g % 2) * 0.05, z - 0.18, g); } } }
  // the canopy over the platform: a roof of glass and slate on iron posts, its edge cut into teeth
  const cz = D / 2, out = W - 0.9, CL = B + 4; slab(T, 'slate', '#77767a', [-CL / 2, 3.05, cz + out], [CL / 2, 3.05, cz + out], [CL / 2, 3.42, cz], [-CL / 2, 3.42, cz], 0.09, 0.6); for (let k = 0; k <= 4; k++) { const x = -CL / 2 + 0.4 + k * (CL - 0.8) / 4; T.cyl('metal', paint, 0.085, 0.06, 3, x, 1.5, cz + out - 0.45, 10, false); T.cyl('metal', paint, 0.14, 0.12, 0.35, x, 0.18, cz + out - 0.45, 10); for (const q of [-1, 1]) T.box('metal', paint, 0.05, 0.75, 0.05, x + q * 0.25, 2.72, cz + out - 0.45, 0, 0, q * -0.8); T.bbox('metal', paint, 0.07, 0.12, out, x, 3.1, cz + out / 2, 0, 0.12); T.solidL(x, cz + out - 0.45, 0.1, 0.1, 0, y, y + up + 3); }
  for (let k = 0; k < Math.floor(CL / 0.3); k++) T.box('wood', k % 2 ? trim : '#f3ecd9', 0.27, 0.42 + (k % 2) * 0.09, 0.04, -CL / 2 + 0.17 + k * 0.3, 2.86 - (k % 2) * 0.04, cz + out + 0.02, 0, 0, 0, 0.6, false);
  for (const x of [-4.5, 4.5]) { T.box('bulb', '#fff', 0.26, 0.2, 0.26, x, 2.75, cz + out / 2); T.lampAt(x, 2.6, cz + out / 2, 1.1); }
  // the clock, hung out from the wall; boards: whose station it is
  T.bbox('metal', '#22241f', 0.06, 0.06, 0.9, 0, 2.75, cz + 0.5); T.cyl('metal', paint, 0.36, 0.36, 0.16, 0, 2.4, cz + 0.9, 24, false, 0, Math.PI / 2); for (const s of [1, -1]) { T.cyl('plaster', '#f7f2e2', 0.31, 0.31, 0.02, s * 0.085, 2.4, cz + 0.9, 24, true, 0, Math.PI / 2); T.box('plastic', '#141414', 0.012, 0.23, 0.026, s * 0.1, 2.5, cz + 0.9); T.box('plastic', '#141414', 0.012, 0.03, 0.17, s * 0.1, 2.4, cz + 0.97 ); }
  const name = painted(H.name.toUpperCase(), 'Lorne Valley Railway'), times = painted('Trains', 'one each way round the hills, about every ten minutes'); T.board(name, 3.6, 0.9, 0, HH - 0.28, -D / 2 - 0.09, Math.PI); T.bbox('wood', '#3d3226', 3.76, 1.04, 0.05, 0, HH - 0.28, -D / 2 - 0.05); T.board(times, 1.5, 0.38, -2.2, 1.7, D / 2 + 0.09);
  for (const v of [-34, 34]) { f(back - e * 0.5, v, up, e > 0 ? -Math.PI / 2 : Math.PI / 2); for (const x of [-1.5, 1.5]) T.bbox('wood', '#f0eadb', 0.12, 2.3, 0.12, x, 1.15, 0, 0, 0, 0, 0.8); T.bbox('wood', '#f0eadb', 3.3, 0.86, 0.07, 0, 1.75, 0, 0, 0, 0, 0.8); T.board(name, 3.1, 0.76, 0, 1.75, 0.045); T.solidL(0, 0, 1.6, 0.08, 0, y, y + up + 2.2); }
  // what stands about: benches, lamps, trunks on a barrow, milk churns, a fire bucket or two, a fence behind
  for (const v of [-20, -4.8, 4.8, 21]) { const x = v > -10 && v < 10 ? back - e * 0.6 : back - e * 0.7, c = Math.cos(H.yaw), s = Math.sin(H.yaw); o.bench({ x: H.x + c * x + s * v, z: H.z - s * x + c * v, y: y + up + 0.03, yaw: H.yaw + (e > 0 ? -Math.PI / 2 : Math.PI / 2), where: 'town' }, R); }
  for (const v of [-41, -27, 27, 41]) { f(back - e * 0.45, v, up, 0); lampPost(T, 0, 0, 3.1, 0.9, e > 0 ? Math.PI : 0); T.solidL(0, 0, 0.1, 0.1, 0, y, y + up + 3); }
  f(back - e * 1.1, 10.4, up, 0.3); T.bbox('wood', '#7a6a52', 0.9, 0.07, 1.7, 0, 0.42, 0); for (const [x, z] of [[-0.45, -0.6], [0.45, -0.6], [-0.45, 0.6], [0.45, 0.6]]) T.cyl('metal', '#2b2b29', 0.16, 0.16, 0.06, x, 0.17, z, 12, true, 0, Math.PI / 2); for (const [c, w, h, d, x, h0, z, a] of [['#6b3d24', 0.7, 0.32, 0.5, 0, 0.62, -0.4, 0.1], ['#33485a', 0.62, 0.26, 0.42, 0.05, 0.92, -0.42, -0.15], ['#84613a', 0.6, 0.42, 0.36, -0.05, 0.67, 0.4, 0.3]]) { T.box('wood', c, w, h, d, x, h0, z, a); T.box('brass', '#b89346', 0.08, 0.05, d + 0.02, x, h0 + h * 0.2, z, a); } T.solidL(0, 0, 0.5, 0.9, 0, y, y + up + 0.9);
  f(back - e * 0.5, -10.2, up); for (let k = 0; k < 4; k++) { T.cyl('tin', '#aeb2b0', 0.17, 0.15, 0.5, (k % 2) * 0.05, 0.27, k * 0.42, 12); T.cyl('tin', '#aeb2b0', 0.12, 0.09, 0.14, (k % 2) * 0.05, 0.59, k * 0.42, 12); T.cyl('tin', '#9a9e9c', 0.1, 0.1, 0.05, (k % 2) * 0.05, 0.68, k * 0.42, 12); } T.solidL(0, 0.63, 0.2, 0.85, 0, y, y + up + 0.7);
  for (const [v0, v1] of [[-L / 2 + 1, -15.2], [15.2, L / 2 - 1]]) { const l = v1 - v0; f(back - e * 0.08, (v0 + v1) / 2, up); for (const h of [0.35, 0.9]) T.bbox('wood', '#ece5d3', 0.04, 0.09, l, 0, h, 0, 0, 0, 0, 0.8); for (let k = 0; k <= l / 0.24; k++) T.box('wood', '#f0eadb', 0.03, 1.1, 0.09, -e * 0.03, 0.6, -l / 2 + k * 0.24, 0, 0, 0, 0.8); T.solidL(0, 0, 0.05, l / 2, 0, y, y + up + 1.1); }
  // a signal at each end of the platform, on the far side of the line; a tower with water for the engines
  for (const [v, a] of [[TRAIN_AT, 0], [-L / 2 - 6, 0]]) { f(-e * 2.9, v, -BED, a); T.cyl('metal', '#e9e4d6', 0.1, 0.07, 6.2, 0, 3, 0, 10, false); T.cyl('metal', '#22241f', 0.13, 0.12, 1.2, 0, 0.5, 0, 10, false); T.cyl('metal', '#22241f', 0.02, 0.09, 0.4, 0, 6.3, 0, 8); T.box('metal', '#b0251d', 1.25, 0.24, 0.04, -e * 0.62, 5.5, -0.1, 0, 0, e * 0.6, 0.5, false); T.box('plaster', '#f3eee0', 0.14, 0.245, 0.045, -e * 0.95, 5.27, -0.1, 0, 0, e * 0.6); T.bbox('metal', '#22241f', 0.2, 0.3, 0.2, e * 0.16, 5.3, 0); T.box('bulb', '#fff', 0.1, 0.12, 0.03, e * 0.16, 5.32, -0.11); for (let k = 0; k < 14; k++) T.box('metal', '#3a3b38', 0.32, 0.03, 0.03, 0, 0.7 + k * 0.33, 0.14); T.solidL(0, 0, 0.12, 0.12, 0, y - 1, y + 6); }
  if (n % 2 === 0) { f(-e * 5.1, L / 2 - 6, -BED); for (const a of [-1, 1]) for (const b of [-1, 1]) T.bbox('wood', '#5e5142', 0.22, 5, 0.22, a * 0.95, 2.4, b * 0.95, 0, 0, 0, 0.8); for (const h of [1.3, 3.2]) for (const s of [-1, 1]) { T.bbox('wood', '#5e5142', 2.1, 0.14, 0.12, 0, h, s * 0.95); T.bbox('wood', '#5e5142', 0.12, 0.14, 2.1, s * 0.95, h, 0); } T.cyl('wood', '#7b5f45', 1.5, 1.42, 2.2, 0, 6.1, 0, 20, false); for (const h of [5.3, 6.1, 6.9]) T.cyl('metal', '#33342f', 1.52, 1.5, 0.07, 0, h, 0, 20, false); T.cyl('slate', '#6f6e6d', 1.75, 0.05, 0.8, 0, 7.6, 0, 20, false); T.cyl('metal', '#33342f', 0.09, 0.09, 2.3, e * 1.4, 5, 0, 8, false, 0, Math.PI / 2); T.cyl('cloth', '#2b2a27', 0.09, 0.1, 1.6, e * 2.5, 4.2, 0, 8); T.solidL(0, 0, 1.1, 1.1, 0, y - 1, y + 7); }
}
const TRAIN_AT = PLAT.len / 2 + 3;

/* ---------- telegraph poles, along the other side of the line; a white stone every five hundred metres ---------- */
function poles(T, o, R) {
  let was = null; for (let i = 6; i < M; i += 12) { const p = at(i), yaw = yawAt(i); if (KIND[i] || KIND[(i + 2) % M] || KIND[(i + M - 2) % M] || HALTS.some(H => Math.abs(H.i - i) < 17) || CROSSINGS.some(c => Math.abs(c.i - i) < 4)) { was = null; continue; }
    const u = -4.4, x = p[0] + Math.cos(yaw) * u, z = p[1] - Math.sin(yaw) * u, y = o.hAt(x, z), r = farRoadAt(x, z); if (r && r.d < r.r.w / 2 + 1.5 || railAt(x, z)?.d < 3.6) { was = null; continue; } const h = Math.max(5.2, p[2] - y + 5.2); if (h > 11) { was = null; continue; }
    o.frame(x, y, z, yaw); T.cyl('wood', '#6b5c4a', 0.12, 0.08, h + 0.8, 0, h / 2 - 0.4, 0, 8, false); const now = []; for (const [k, q] of [[0.3, 0.62], [0.85, 0.5]]) { T.box('wood', '#5e5142', 2 * q + 0.1, 0.1, 0.09, 0, h - k, 0.08); for (const e of [-q, q]) { T.cyl('plaster', '#e8ece6', 0.045, 0.03, 0.13, e, h - k + 0.11, 0.08, 8); now.push([x + Math.cos(yaw) * e, y + h - k + 0.16, z - Math.sin(yaw) * e]); } }
    if (was) for (let k = 0; k < 4; k++) { const a = was[k], b = now[k]; let q = a; for (let s = 1; s <= 4; s++) { const t = s / 4, c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * t * (1 - t) * 0.55, a[2] + (b[2] - a[2]) * t]; o.rod(q, c); q = c; } } was = now;
  }
}
