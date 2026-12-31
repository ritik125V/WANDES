// The roads beyond the old map (outerRoads.js, planned by scripts/plan-roads.mjs), as the game uses them: how far a place is from one and how high it
// is there, the ground cut and banked up to them, the bridges over the River Lorne, the way along them from anywhere to anywhere.
// Pure (no three.js): the tests use it as it is.
import { clamp } from '../core/math.js';
import { HALF } from './layout.js';
import { OUTER_ROADS } from './outerRoads.js';
import { lorneAt, LORNE, FAR_VILLAGES, TOP_R } from './outerLand.js';
export { OUTER_ROADS };

const CG = 32, grid = new Map(), key = (i, j) => i * 4096 + j;
OUTER_ROADS.forEach((r, a) => { for (let i = 0; i < r.pts.length - 1; i++) { const p = r.pts[i], q = r.pts[i + 1], m = 13; for (let x = Math.floor((Math.min(p[0], q[0]) - m) / CG); x <= Math.floor((Math.max(p[0], q[0]) + m) / CG); x++) for (let z = Math.floor((Math.min(p[1], q[1]) - m) / CG); z <= Math.floor((Math.max(p[1], q[1]) + m) / CG); z++) { const k = key(x + 2048, z + 2048); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(a, i); } } });
/** the road nearest to a place: { d: how far its middle is, y: how high it is there, r: the road, i, t: where along it }; null if none is within 12 m or so */
export function farRoadAt(x, z) {
  const L = grid.get(key(Math.floor(x / CG) + 2048, Math.floor(z / CG) + 2048)); if (!L) return null; let d = 1e9, a = 0, i = 0, t = 0;
  for (let k = 0; k < L.length; k += 2) { const P = OUTER_ROADS[L[k]].pts, p = P[L[k + 1]], q = P[L[k + 1] + 1], ex = q[0] - p[0], ez = q[1] - p[1], s = clamp(((x - p[0]) * ex + (z - p[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1), e = Math.hypot(x - p[0] - ex * s, z - p[1] - ez * s); if (e < d) { d = e; a = L[k]; i = L[k + 1]; t = s; } }
  const r = OUTER_ROADS[a], p = r.pts[i], q = r.pts[i + 1]; return { d, y: p[2] + (q[2] - p[2]) * t, r, i, t };
}
export const onFarRoad = (x, z, m = 0) => { const q = farRoadAt(x, z); return !!q && q.d < q.r.w / 2 + m; };
/** the ground made to fit them: level across the road, cut back above it and banked up below. H: heights, n by n, cell apart, the first at (x0, x0).
    leave(x, z): 0 .. 1, how much of the ground there is not to be touched. Gives how far each place is from a road, where one is near */
export function gradeFar(H, n, cell, x0, leave = () => 0, more = []) {   // (more: other lines the ground is to fit, the railway: each place goes by whichever is nearest)
  const R = 36, D = new Float32Array(n * n).fill(1e9), Y = new Float32Array(n * n), w = new Float32Array(n * n), only = more.length ? new Float32Array(n * n).fill(1e9) : D;
  for (const r of [...OUTER_ROADS, ...more]) for (let i = 0; i < r.pts.length - 1; i++) {
    const p = r.pts[i], q = r.pts[i + 1], ex = q[0] - p[0], ez = q[1] - p[1], l2 = ex * ex + ez * ez || 1, i0 = Math.max(0, Math.ceil((Math.min(p[0], q[0]) - R - x0) / cell)), i1 = Math.min(n - 1, Math.floor((Math.max(p[0], q[0]) + R - x0) / cell)), j0 = Math.max(0, Math.ceil((Math.min(p[1], q[1]) - R - x0) / cell)), j1 = Math.min(n - 1, Math.floor((Math.max(p[1], q[1]) + R - x0) / cell));
    for (let j = j0; j <= j1; j++) for (let a = i0; a <= i1; a++) { const x = x0 + a * cell, z = x0 + j * cell, t = clamp(((x - p[0]) * ex + (z - p[1]) * ez) / l2, 0, 1), dx = x - p[0] - ex * t, dz = z - p[1] - ez * t, d = Math.sqrt(dx * dx + dz * dz), k = j * n + a; if (only !== D && r.far && d < only[k]) only[k] = d; if (d - r.w / 2 < D[k] - w[k] / 2) { D[k] = d; Y[k] = p[2] + (q[2] - p[2]) * t; w[k] = r.w; } }
  }
  for (let k = 0; k < D.length; k++) { if (D[k] > R) continue; const x = x0 + k % n * cell, z = x0 + ((k / n) | 0) * cell, L = lorneAt(x, z); if (L && L.d < LORNE.w + 3) continue;   // (the river goes on under its bridge)
    const e = Math.max(0, D[k] - w[k] / 2 - 1.2 - cell * 0.35), y = Y[k], h = H[k]; let v = clamp(h, y - e * 0.62 - 0.02 * e * e, y + e * 0.8 + 0.02 * e * e); if (e < 6 && e > 0) v = y + (v - y) * Math.min(1, e / 6 + 0.35); H[k] = h + (v - h) * (1 - leave(x, z)); }
  return only;
}
// (two ridges that ran out over the old edge of the map, and were cut off there, stood up as needles once there was land beyond: rounded off)
const NEEDLES = [[1024, -944, 170, 262], [-1024, -824, 150, 238]];
function blunt(H) {
  const N = 2 * HALF + 1; for (const [X, Z, r, top] of NEEDLES) for (let z = Math.max(-HALF, Z - r); z <= Math.min(HALF, Z + r); z++) for (let x = Math.max(-HALF, X - r); x <= Math.min(HALF, X + r); x++) {
    const k = (z + HALF) * N + x + HALF, over = H[k] - top; if (over <= 0) continue; const t = clamp((r - Math.hypot(x - X, z - Z)) / (r * 0.6), 0, 1), w = t * t * (3 - 2 * t); H[k] -= w * (over - 34 * (1 - Math.exp(-over / 34)));
  }
}
// where the old map's own ground stands in steps like organ pipes (up to 48 m in one metre), and along its rim: let down, as scree lies, until no step
// is more than S for each metre. The heights move from the high side to the low one, so the mountain stays as high as it was on the whole
const PIPES = [[470, 660, -755, -290], [204, 252, -640, -594]], S = 1.6;
function relax(H, hold) {
  const N = 2 * HALF + 1, R = 60, even = (k, q) => { const d = H[q] - H[k], a = d < 0 ? -d : d; if (a > S) { const e = (a - S) * (d < 0 ? -0.5 : 0.5); H[k] += e; H[q] -= e; } };
  for (const [x0, x1, z0, z1, n] of [...PIPES.map(p => [...p, 90]), [-HALF, HALF, -HALF, -HALF + R, 34], [-HALF, HALF, HALF - R, HALF, 34], [-HALF, -HALF + R, -HALF + R, HALF - R, 34], [HALF - R, HALF, -HALF + R, HALF - R, 34]]) {
    const w = x1 - x0 + 1, h = z1 - z0 + 1, free = new Uint8Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) free[j * w + i] = hold(x0 + i, z0 + j) > 0 ? 0 : 1; const at = (i, j) => (z0 + j + HALF) * N + x0 + i + HALF;
    for (let r = 0; r < n; r++) { const back = r & 1; for (let a = 0; a < h; a++) { const j = back ? h - 1 - a : a; for (let b = 0; b < w; b++) { const i = back ? w - 1 - b : b, m = j * w + i; if (!free[m]) continue; const k = at(i, j); if (i < w - 1 && free[m + 1]) even(k, k + 1); if (j < h - 1 && free[m + w]) even(k, k + N); } } }
  }
}
/** the same within the old map (its heights a metre apart), but its own roads and the ground of its houses stay as they are */
export function gradeOld(H, hills) {
  blunt(H);
  const keep = new Map(), put = (x, z, r) => { const k = key(Math.floor(x / CG) + 2048, Math.floor(z / CG) + 2048); for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const q = k + a * 4096 + b; if (!keep.has(q)) keep.set(q, []); keep.get(q).push(x, z, r); } };
  for (const r of hills.roads) for (const p of r.pts) put(p[0], p[1], r.w / 2 + 1); for (const p of [...hills.plots, ...hills.pads]) put(p.x, p.z, Math.hypot(p.hw || 4, p.hd || 4) + 2);
  const hold = (x, z) => { const L = keep.get(key(Math.floor(x / CG) + 2048, Math.floor(z / CG) + 2048)); if (!L) return 0; let v = 0; for (let i = 0; i < L.length; i += 3) v = Math.max(v, 1 - clamp((Math.hypot(L[i] - x, L[i + 1] - z) - L[i + 2]) / 5, 0, 1)); return v; };
  relax(H, hold); return gradeFar(H, 2 * HALF + 1, 1, -HALF, hold);
}
/** where one crosses the river: as the other bridges a jeep can cross by (bridges.js) */
export const FAR_BRIDGES = (() => {
  const out = []; for (const r of OUTER_ROADS) { const P = r.pts, at = i => { const q = lorneAt(P[i][0], P[i][1]); return q ? q.d : 1e9; };
    for (let i = 1; i < P.length - 1; i++) { const d = at(i); if (d > 6 || d > at(i - 1) || d >= at(i + 1)) continue; let a = i, b = i; while (a > 0 && at(a) < LORNE.w + 5) a--; while (b < P.length - 1 && at(b) < LORNE.w + 5) b++;
      const p = P[a], q = P[b], l = Math.hypot(q[0] - p[0], q[1] - p[1]), yaw = Math.atan2(q[0] - p[0], q[1] - p[1]), x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2; if (out.some(o => Math.hypot(o.x - x, o.z - z) < 20)) continue;
      out.push({ x, z, yaw, s: Math.sin(yaw), c: Math.cos(yaw), y: (p[2] + q[2]) / 2 + 0.05, h: l / 2, hw: r.w / 2, r0: 1.2, r1: 1.2, lo: lorneAt(x, z).lv - 2, far: true }); } }
  return out;
})();

/* ---------- the way along them ---------- */
let G = null;
function graph() {
  if (G) return G; const X = [], E = [], node = (x, z) => { X.push([x, z]); E.push([]); return X.length - 1; }, join = (a, b) => { const l = Math.hypot(X[a][0] - X[b][0], X[a][1] - X[b][1]); E[a].push([b, l]); E[b].push([a, l]); }, ends = [];
  const first = OUTER_ROADS.map(r => { const f = X.length; r.pts.forEach((p, i) => { const k = node(p[0], p[1]); if (i) join(k - 1, k); }); ends.push(f, X.length - 1); return f; });
  // (where one road leaves another; and through the street of a village)
  for (const e of ends) { let b = -1, d = 9; first.forEach((f, a) => { const n = OUTER_ROADS[a].pts.length; if (e >= f && e < f + n) return; for (let k = f; k < f + n; k++) { const q = Math.hypot(X[k][0] - X[e][0], X[k][1] - X[e][1]); if (q < d) { d = q; b = k; } } }); if (b >= 0) join(e, b); }
  for (const V of FAR_VILLAGES) { const c = node(V.x, V.z); for (const e of ends) if (Math.hypot(X[e][0] - V.x, X[e][1] - V.z) < TOP_R + 12) join(c, e); }
  return G = { X, E };
}
/** the place on the roads nearest to one: [node, how far] */
export function nearestFar(x, z) { const { X } = graph(); let b = 0, d = 1e9; for (let i = 0; i < X.length; i++) { const e = Math.hypot(X[i][0] - x, X[i][1] - z); if (e < d) { d = e; b = i; } } return [b, d]; }
/** from one place on them to another: [[x, z], ...], or null */
export function farWay(a, b) {
  const { X, E } = graph(), n = X.length, C = new Float64Array(n).fill(Infinity), P = new Int32Array(n).fill(-1), hp = []; C[a] = 0;
  const push = (f, k) => { hp.push([f, k]); let i = hp.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (hp[p][0] <= hp[i][0]) break; [hp[p], hp[i]] = [hp[i], hp[p]]; i = p; } }, pop = () => { const t = hp[0], l = hp.pop(); if (hp.length) { hp[0] = l; let i = 0; for (;;) { let m = i; for (const c of [i * 2 + 1, i * 2 + 2]) if (c < hp.length && hp[c][0] < hp[m][0]) m = c; if (m === i) break; [hp[m], hp[i]] = [hp[i], hp[m]]; i = m; } } return t; };
  push(0, a); while (hp.length) { const [f, k] = pop(); if (f > C[k]) continue; if (k === b) break; for (const [q, l] of E[k]) if (f + l < C[q]) { C[q] = f + l; P[q] = k; push(C[q], q); } }
  if (C[b] === Infinity) return null; const L = []; for (let k = b; k >= 0; k = P[k]) L.push([...X[k]]); return L.reverse();
}
/** where the first of them leaves the old map's own roads */
export const LEAVES = OUTER_ROADS.map(r => r.pts[0]).filter(p => Math.max(Math.abs(p[0]), Math.abs(p[1])) < HALF && Math.hypot(p[0], p[1]) < 700);
