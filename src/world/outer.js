// The country beyond the old map, as it is used in the game: heights every 4 m made from the baked 8 m ones (outer.bin), with what must be exact laid
// on them (outerLand.js), joined to the old map's own edge; its water, its woods. data.js asks here for any place outside the old map.
// Pure (no three.js): the tests and the preview use it as it is.
import { offFort, paved } from './baseSite.js';
import { clamp, sm, fbm, nz, lerp, ridged } from '../core/math.js';
import { HALF, N, H_OFF, H_SCALE } from './layout.js';
import { OHALF, OCELL, ON, BCELL, BN, MERE, LORNE, lorneAt, mereD, nearMere, isleD, shaped, kept, seam, FAR_STRIPS, offStrip, FAR_VILLAGES, TOP_R } from './outerLand.js';
import { gradeFar, onFarRoad } from './farRoads.js';
import { RAIL_LINES, onRail } from './rail.js';

export const outer = { H: null, mask: null, land: null, ready: false };
export const inOld = (x, z) => x >= -HALF && x <= HALF && z >= -HALF && z <= HALF;

/** baked: the 8 m heights as kept; H0: the old map's heights, N by N a metre apart */
export function layOuter(baked, H0, roads = true, rails = roads) {
  const H = outer.H = new Float32Array(ON * ON), B = i => baked[i] / H_SCALE - H_OFF;
  // twice as fine, along smooth curves (Catmull-Rom at the half way points), first along x, then along z
  const at = (a, b, c, d) => (9 * (b + c) - a - d) / 16, L = BN - 1;
  for (let j = 0; j < BN; j++) for (let i = 0; i < BN; i++) { const k = j * BN + i, o = j * 2 * ON + i * 2; H[o] = B(k); if (i < L) H[o + 1] = at(B(k - (i > 0 ? 1 : 0)), H[o], B(k + 1), B(k + (i < L - 1 ? 2 : 1))); }
  for (let j = 0; j < L; j++) for (let i = 0; i < ON; i++) { const g = q => H[clamp(q, 0, L) * 2 * ON + i]; H[(j * 2 + 1) * ON + i] = at(g(j - 1), g(j), g(j + 1), g(j + 2)); }
  const old = (x, z) => H0[Math.round(clamp(z, -HALF, HALF) + HALF) * N + Math.round(clamp(x, -HALF, HALF) + HALF)];
  for (let j = 0; j < ON; j++) for (let i = 0; i < ON; i++) {
    const x = -OHALF + i * OCELL, z = -OHALF + j * OCELL, k = j * ON + i; if (Math.abs(x) < HALF && Math.abs(z) < HALF) { H[k] = old(x, z); continue; }
    let h = H[k]; h += nz(x * 0.045, z * 0.045) * 0.9 * sm(20, 90, h) + (h > 90 ? (ridged(x * 0.017, z * 0.017, 3) - 0.5) * 7 * sm(110, 240, h) : 0); H[k] = shaped(x, z, h);
  }
  // the join: what the old map's edge is higher or lower than the ground here, given back over 170 m; the further from the edge, the longer the
  // stretch of it that is averaged (each metre's own height carried straight out made a comb of ridges all round)
  const c = HALF / OCELL, m = (ON - 1) / 2, side = 2 * c, E = 4 * side, sum = new Float64Array(E * 3 + 1);
  const cell = e => { e = (e % E + E) % E; const q = e % side; return e < side ? [m - c + q, m - c] : e < 2 * side ? [m + c, m - c + q] : e < 3 * side ? [m + c - q, m + c] : [m - c, m + c - q]; };
  const edge = Float32Array.from({ length: E }, (_, e) => { const [i, j] = cell(e); return old(-OHALF + i * OCELL, -OHALF + j * OCELL) - H[j * ON + i]; }); for (let e = 0; e < E * 3; e++) sum[e + 1] = sum[e] + edge[e % E];
  const mean = (e, w) => (sum[e + E + w + 1] - sum[e + E - w]) / (2 * w + 1), reach = Math.ceil(170 / OCELL);
  for (let j = m - c - reach; j <= m + c + reach; j++) for (let i = m - c - reach; i <= m + c + reach; i++) {
    if (Math.abs(i - m) < c && Math.abs(j - m) < c) continue; const x = -OHALF + i * OCELL, z = -OHALF + j * OCELL, s = seam(x, z); if (!(s > 0)) continue;
    const a = clamp(i, m - c, m + c) - m + c, b = clamp(j, m - c, m + c) - m + c, e = b === 0 ? a : a === side ? side + b : b === side ? 3 * side - a : 4 * side - b, d = Math.hypot(Math.max(0, Math.abs(x) - HALF), Math.max(0, Math.abs(z) - HALF)) / OCELL;
    const w = d * 0.9, w0 = Math.floor(w); H[j * ON + i] += lerp(mean(e % E, w0), mean(e % E, w0 + 1), w - w0) * s;
  }
  // the roads: the ground cut and banked up to them, and how far off they are, for the picture of the ground (255 on the middle of one, 0 from 12 m)
  // (every 4 m: r that, g how thick the wildflowers stand, b their colour * 50, a the slope * 100)
  const Q = outer.land = new Uint8Array(ON * ON * 4); if (roads) { const D = gradeFar(H, ON, OCELL, -OHALF, (x, z) => inOld(x, z) ? 1 : 0, rails ? RAIL_LINES : []); for (let k = 0; k < D.length; k++) if (D[k] < 12) Q[k * 4] = 255 * (1 - D[k] / 12); }
  for (let j = 1; j < ON - 1; j++) for (let k = j * ON + 1, e = k + ON - 2; k < e; k++) { const a = H[k + 1] - H[k - 1], b = H[k + ON] - H[k - ON]; Q[k * 4 + 3] = Math.min(255, Math.sqrt(a * a + b * b) * 12.5); }
  // woods (r), wet or stony ground (g), bare earth (b), sown fields (a), every 8 m
  const M = outer.mask = new Uint8Array(BN * BN * 4);
  for (let j = 0; j < BN; j++) for (let i = 0; i < BN; i++) {
    const x = -OHALF + i * BCELL, z = -OHALF + j * BCELL, k = (j * BN + i) * 4; if (Math.abs(x) < HALF - 16 && Math.abs(z) < HALF - 16) continue; const h = H[j * 2 * ON + i * 2], md = nearMere(x, z) ? mereD(x, z) : 9, s = slopeAt(x, z);
    const isle = md < 0.7 ? isleD(x, z) : 99, shore = Math.max(md < 1 ? 1 : 1 - sm(1, 1.0035 + 0.016 * sm(0.05, 0.4, nz(x * 0.011 + 5, z * 0.011)), md), 0) * (isle < -8 ? 0 : 1), clear = kept(x, z, 14) || (roads && onFarRoad(x, z, 4)) || (rails && onRail(x, z, 3)) ? 0 : 1;
    M[k] = 255 * clamp(sm(0.02, 0.2, fbm(x * 0.0034 + 40, z * 0.0034, 4)) * sm(12, 40, h + (isle < 0 ? 40 : 0)) * (1 - sm(235, 300, h)) * (1 - sm(0.75, 1.05, s)) * (1 - shore) * (md < 1.12 && isle > 0 ? 0 : 1), 0, 1) * clear;
    { const R = lorneAt(x, z); M[k + 1] = 255 * Math.max(shore, R ? 1 - sm(LORNE.w - 1, LORNE.w + 6, R.d) : 0); } let b = 0;
    for (const S of FAR_STRIPS) b = Math.max(b, 1 - sm(0, 7, offStrip({ ...S, flat: [-S.hw, S.hw] }, x, z))); for (const V of FAR_VILLAGES) { const dx = x - V.x, dz = z - V.z, u = Math.abs(dx * Math.cos(V.yaw) - dz * Math.sin(V.yaw)), v = Math.abs(dx * Math.sin(V.yaw) + dz * Math.cos(V.yaw)); if (v < TOP_R) b = Math.max(b, 1 - sm(1, 8, u)); }
    if (offFort(x, z) < 4) b = Math.max(b, paved(x, z) ? 1 : 0.3);
    M[k + 2] = 255 * b; M[k + 3] = 255 * clamp(sm(0.05, 0.3, nz(x * 0.0035 + 60, z * 0.0035)) * (1 - sm(0.1, 0.2, s)) * (1 - sm(60, 100, h)) * (md > 1.06 ? 1 : 0) * (1 - M[k] / 255) * (1 - M[k + 1] / 255), 0, 1) * clear;
    // (wildflowers: whole hillsides of one colour, on open sunny ground that is not sown)
    const fl = 255 * clamp(sm(0.12, 0.42, nz(x * 0.0052 - 20, z * 0.0052 + 7) + 0.3 * nz(x * 0.03, z * 0.03)) * (1 - sm(0.42, 0.62, s)) * (1 - sm(250, 320, h)) * (1 - M[k] / 170) * (1 - M[k + 3] / 90) * (1 - M[k + 1] / 128), 0, 1) * clear, hue = 50 * clamp(Math.floor((nz(x * 0.0017 + 90, z * 0.0017) * 0.9 + 0.5) * 5), 0, 4);
    if (fl > 4 && i < BN - 1 && j < BN - 1) for (const o of [0, 1, ON, ON + 1]) { const q = (j * 2 * ON + i * 2 + o) * 4; Q[q + 1] = fl; } for (const o of [0, 1, ON, ON + 1]) { const q = (j * 2 * ON + i * 2 + o) * 4; if (q < Q.length) Q[q + 2] = Math.max(0, hue); }
  }
  outer.ready = true; return outer;
}
export function outerH(x, z) { const H = outer.H, gx = clamp((x + OHALF) / OCELL, 0, ON - 1.001), gz = clamp((z + OHALF) / OCELL, 0, ON - 1.001), i = gx | 0, j = gz | 0, u = gx - i, v = gz - j, k = j * ON + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + ON] * (1 - u) + H[k + ON + 1] * u) * v; }
export const slopeAt = (x, z) => Math.hypot(outerH(x + 6, z) - outerH(x - 6, z), outerH(x, z + 6) - outerH(x, z - 6)) / 12;
export function outerWater(x, z) { const R = lorneAt(x, z); if (R && R.d < LORNE.w + 2 && R.lv > MERE.lv && outerH(x, z) < R.lv - 0.02) return R.lv; return mereWater(x, z); }
const mereWater = (x, z) => Math.abs(x - MERE.x) < 1250 && Math.abs(z - MERE.z) < 950 && mereD(x, z) < 1.03 && outerH(x, z) < MERE.lv + 0.3 ? MERE.lv : -1000;
/** as data.js mask(): 0 grass, 1 flower, 2 bank, 3 snow, 4 hue, 5 forest, 6 how far a river is, 7 slope * 100 */
export function outerMask(x, z, ch) {
  if (ch === 1 || ch === 4) return 0; if (ch === 6) return 255; if (ch === 7) return Math.min(255, slopeAt(x, z) * 100); const h = outerH(x, z); if (ch === 3) return 255 * sm(318, 350, h);
  const k = (clamp(Math.round((z + OHALF) / BCELL), 0, BN - 1) * BN + clamp(Math.round((x + OHALF) / BCELL), 0, BN - 1)) * 4; return ch === 5 ? outer.mask[k] : ch === 2 ? outer.mask[k + 1] : Math.max(0, 255 * (1 - sm(0.5, 0.85, slopeAt(x, z))) * (1 - sm(200, 300, h)) - outer.mask[k + 1]);
}
/** about how many metres to the shore of the great lake (below 0: on it, the island apart) */
export const mereDist = (x, z) => { const d = mereD(x, z), i = d < 0.8 ? -isleD(x, z) : -1e9; return Math.max((d - 1) * (MERE.rx + MERE.rz) / 2, i); };
/** the way back, once near the edge of everything: 0 .. 1 */
export const lerpEdge = (r, a, b) => lerp(0, 1, sm(a, b, r));

/** what grows at a place, for the plants near you (plants3d.js), read off the same pictures the same way as the graphics card reads them (vegetation.js) */
const lin4 = (T, n, cell, x, z, c) => { const u = clamp((x + OHALF) / cell, 0, n - 1.001), v = clamp((z + OHALF) / cell, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = (j * n + i) * 4 + c; return ((T[k] * (1 - a) + T[k + 4] * a) * (1 - b) + (T[k + n * 4] * (1 - a) + T[k + n * 4 + 4] * a) * b) / 255; };
export function outerVeg(x, z) {
  const m = c => lin4(outer.mask, BN, BCELL, x, z, c), l = c => lin4(outer.land, ON, OCELL, x, z, c), shore = m(1), d = (1 - l(0)) * 12;
  return { grass: 1 - Math.min(1, shore + m(3) * 0.75), fl0: 1, bank: shore, snow: 0, forest: m(0), slope: l(3) * 2.55, wet: shore > 0.5, trail: Math.max(m(2), 1 - sm(2.5, 3.9, d)), garden: l(1), hue: l(2) * 5.1 };
}
