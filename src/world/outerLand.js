// The country beyond the first valley: seven kilometres across, round the two of the old map, which stays exactly as it was (its own
// files, its own metre grid). Here is where things lie out there and how the ground is shaped to them; pure, shared by the bake
// (scripts/bake-outer.mjs) and the game (outer.js). x to the east, z to the south, metres from the middle of the old map.
import { levelBase, offFort } from './baseSite.js';
import { levelBank, onBank } from './bankSite.js';
import { sm, lerp, fbm, nz, clamp, ridged } from '../core/math.js';
import { HALF, base } from './layout.js';

export const OHALF = 3584, OCELL = 4, ON = OHALF * 2 / OCELL + 1;   // (the ground as it is used: 4 m)
export const BCELL = 8, BN = OHALF * 2 / BCELL + 1;                  // (as it is baked and kept: 8 m, and the masks)
export const EDGE = 3380;                                            // (how far out anybody gets)

// Silvermere: the great lake in the east, an island in the middle of it with a short runway
export const MERE = { name: 'Silvermere', x: 2250, z: 480, rx: 900, rz: 640, lv: 9 };
export const ISLE = { name: 'Heron Isle', x: 2230, z: 470, yaw: 1.2, len: 340, y: 13.5, hw: 95 };
/** 1 at the shore, 0 in the middle; bays and headlands */
export function mereD(x, z) {
  const u = (x - MERE.x) / MERE.rx, v = (z - MERE.z) / MERE.rz, r = Math.hypot(u, v); if (r > 3) return r;
  return r + (fbm(x * 0.0014 + 31, z * 0.0014 - 12, 5) * 0.34 + nz(x * 0.011, z * 0.011) * 0.012) * sm(0.45, 0.8, r);
}
/** quickly: can the shore's bays reach here at all? */
export const nearMere = (x, z) => { const u = (x - MERE.x) / MERE.rx, v = (z - MERE.z) / MERE.rz; return u * u + v * v < 2.7; };
/** the way across and along the island, and how far outside its shore: below 0 on land */
export const isleUV = (x, z) => { const dx = x - ISLE.x, dz = z - ISLE.z, c = Math.cos(ISLE.yaw), s = Math.sin(ISLE.yaw); return [dx * c - dz * s, dx * s + dz * c]; };
export function isleD(x, z) { const [u, v] = isleUV(x, z); return Math.hypot(u * 1.0, Math.max(0, Math.abs(v) - ISLE.len / 2 + 40)) - ISLE.hw + nz(x * 0.013 + 4, z * 0.013) * 16; }

// Long Vale: a broad green valley from the lake round the south of the old map and away to the west: [x, z, how high its floor lies]
export const VALE = [[1500, 1000, 16], [1050, 1500, 24], [350, 1760, 32], [-450, 1830, 42], [-1250, 1640, 56], [-1900, 1180, 72], [-2350, 500, 92]], VALE_W = 210;
export function valeAt(x, z) {
  let d = 1e9, y = 0; for (let i = 0; i < VALE.length - 1; i++) { const [ax, az, ay] = VALE[i], [bx, bz, by] = VALE[i + 1], ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1), q = Math.hypot(x - ax - ex * t, z - az - ez * t); if (q < d) { d = q; y = lerp(ay, by, t); } }
  return { d: d + fbm(x * 0.003 + 9, z * 0.003, 2) * 90, y };
}

// The River Lorne: down Long Vale from the western hills and into the lake. [x, z, how high its water stands]
export const LORNE = { name: 'River Lorne', w: 8.5 };
const LCTRL = [[-2560, 250, 92], [-2430, 480, 87], [-2130, 800, 78], [-1780, 1240, 66], [-1250, 1580, 53], [-820, 1850, 44], [-480, 1935, 38.2], [-250, 1972, 36.2], [40, 1905, 33], [350, 1790, 29], [740, 1670, 24], [1060, 1470, 19], [1330, 1130, 13.5], [1500, 850, 9.6], [1640, 730, 8.9], [1800, 640, 8.8]];
/** its middle, every six metres or so: [x, z, level] */
export const lorne = (() => {
  const P = [], C = LCTRL, n = C.length, cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); let s = 0;
  for (let i = 0; i < n - 1; i++) { const q = [C[Math.max(0, i - 1)], C[i], C[i + 1], C[Math.min(n - 1, i + 2)]], l = Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1]), m = Math.max(2, Math.round(l / 6)), nx = -(q[2][1] - q[1][1]) / l, nz_ = (q[2][0] - q[1][0]) / l;
    for (let k = 0; k < m; k++) { const t = k / m, w = (Math.sin(s * 0.021) * 17 + Math.sin(s * 0.0083 + 2) * 20) * (i > 0 && i < n - 4 ? 1 : 0.3) * (Math.abs(q[1][0] + 300) < 350 ? 0.35 : 1); s += l / m; P.push([cr(q[0][0], q[1][0], q[2][0], q[3][0], t) + nx * w, cr(q[0][1], q[1][1], q[2][1], q[3][1], t) + nz_ * w, lerp(q[1][2], q[2][2], t)]); } }
  // (evened out where the bends were joined)
  for (let r = 0; r < 6; r++) for (let i = 1; i < P.length - 1; i++) for (const c of [0, 1]) P[i][c] = (P[i - 1][c] + P[i][c] * 2 + P[i + 1][c]) / 4;
  // (into the lake as high as the lake is: down to it over the last two hundred metres, or it lay on top of it as a ribbon)
  const m = P.findIndex(p => mereD(p[0], p[1]) < 1.03); if (m > 0) { const r = 34, y0 = P[Math.max(0, m - r)][2]; for (let i = Math.max(0, m - r); i < P.length; i++) { const t = clamp((i - m + r) / r, 0, 1); P[i][2] = Math.min(P[i][2], y0 + (MERE.lv - y0) * t); } } return P;
})();
const LG = 64, lgrid = new Map(); lorne.forEach((p, i) => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const k = (Math.floor(p[0] / LG) + a) * 1000 + Math.floor(p[1] / LG) + b; if (!lgrid.has(k)) lgrid.set(k, []); lgrid.get(k).push(i); } });
/** how far from the middle of the river, and how high its water stands there; null where it is more than about a hundred metres off */
export function lorneAt(x, z) {
  const L = lgrid.get(Math.floor(x / LG) * 1000 + Math.floor(z / LG)); if (!L) return null; let d = 1e9, b = 0, lv = 0; for (const i of L) { const q = (lorne[i][0] - x) ** 2 + (lorne[i][1] - z) ** 2; if (q < d) { d = q; b = i; } }
  d = 1e9; for (const i of [b - 1, b]) { const p = lorne[i], q = lorne[i + 1]; if (!p || !q) continue; const ex = q[0] - p[0], ez = q[1] - p[1], t = clamp(((x - p[0]) * ex + (z - p[1]) * ez) / (ex * ex + ez * ez), 0, 1), e = Math.hypot(x - p[0] - ex * t, z - p[1] - ez * t); if (e < d) { d = e; lv = lerp(p[2], q[2], t); } } return { d, lv, i: b };
}

// The villages: seven on hill tops two to three kilometres out, one on the floor of the vale. y: the top made level; yaw: the way the street runs
export const FAR_VILLAGES = [
  { id: 'Skyreach', x: 1480, z: -1520, y: 262, yaw: 0.5, houses: 10, col: '#c9a26a', shops: ['kirana', 'cafe'] },
  { id: 'Larkrise', x: 2660, z: -760, y: 206, yaw: 1.9, houses: 11, col: '#b98ad0', shops: ['bakery', 'fruits'] },
  { id: 'Stonecrest', x: 2560, z: 1720, y: 222, yaw: 0.9, houses: 10, col: '#a8b0b8', shops: ['kirana2', 'dhaba'] },
  { id: 'Windhollow', x: 960, z: 2360, y: 214, yaw: 2.4, houses: 9, col: '#7fb8a0', shops: ['bakery', 'tailor'] },
  { id: 'Eaglesmoor', x: -1080, z: 2420, y: 236, yaw: 1.3, houses: 10, col: '#d08a5a', shops: ['kirana', 'dhaba'] },
  { id: 'Ravenshaw', x: -2500, z: -260, y: 280, yaw: 0.2, houses: 9, col: '#7f86a8', shops: ['kirana2'] },
  { id: 'Frostwick', x: -1560, z: -1820, y: 286, yaw: 2.0, houses: 9, col: '#cfe0ea', shops: ['woollens', 'cafe'] },
  { id: 'Valeford', x: -250, z: 1850, y: 41, yaw: 1.62, houses: 12, col: '#8fb35a', shops: ['kirana', 'butcher', 'bakery'] },
];
export const TOP_R = 66;   // (how far from its middle the top is level)

// Grass strips out here, in the form strips.js has them. planes: [kind, across, along, which way it faces]
export const FAR_STRIPS = [
  { name: 'Heron Isle airstrip', far: true, x: ISLE.x, z: ISLE.z, yaw: ISLE.yaw, y: ISLE.y, g: 0, len: 290, hw: 9, paved: true, flat: [-22, 34], planes: [[5, 20, 26, -Math.PI / 2], [6, 20, 6, -Math.PI / 2]] },
  { name: 'Valeford airstrip', far: true, x: -470, z: 1735, yaw: 1.62, y: 41, g: 0, len: 250, hw: 8, flat: [-14, 22], planes: [[4, 14, 18, -Math.PI / 2]] },
  { name: 'Larkrise airstrip', far: true, x: 2560, z: -905, yaw: 1.9, y: 206, g: 0, len: 210, hw: 7, flat: [-14, 20], planes: [[7, 13, 10, -Math.PI / 2]] },
];
const inS = (S, x, z) => { const dx = x - S.x, dz = z - S.z, c = Math.cos(S.yaw), s = Math.sin(S.yaw); return [dx * c - dz * s, dx * s + dz * c]; };
/** how far outside the level ground of a strip: 0 on it */
export const offStrip = (S, x, z, m = 0) => { const [u, v] = inS(S, x, z); return Math.hypot(Math.max(0, S.flat[0] - m - u, u - S.flat[1] - m), Math.max(0, Math.abs(v) - S.len / 2 - 8 - m)); };

/** the far ranges, seen from inside but never walked: past the edge of the country, and what its own hills lean on at the rim; to the north they
    fall away, so that the snow range behind them is seen over them */
export function farHill(x, z) {
  const r = Math.hypot(x, z), m = Math.max(Math.abs(x), Math.abs(z)), north = Math.max(0, -z / (r || 1)), low = 1 - 0.6 * Math.pow(north, 1.5);
  const wx = x + fbm(x * 0.0009, z * 0.0009 + 5, 3) * 330, wz = z + fbm(x * 0.0009 + 8, z * 0.0009, 3) * 330, rdg = Math.pow(clamp(ridged(wx * 0.0008, wz * 0.0008, 5), 0, 1.1), 1.5), hill = fbm(x * 0.0017 + 11, z * 0.0017, 4) * 0.5 + 0.5;
  return (70 + hill * 90 + rdg * (150 + 190 * sm(3300, 4600, m))) * low;
}
/** how hard the land is pushed up here, 0 .. 1: great massifs, downs between them, high round the old map (its own rim runs on into them) and under the villages */
export function lift(x, z) {
  const m = Math.max(Math.abs(x), Math.abs(z)), r = Math.hypot(x, z), north = Math.max(0, -z / (r || 1)), mass = sm(-0.12, 0.42, fbm(x * 0.00062 + 3, z * 0.00062 - 6, 3));
  let u = 0.05 + 0.6 * mass + 0.26 * sm(2700, 3500, m) * (1 - 0.6 * north) + 0.4 * (1 - sm(0, 420, m - HALF)); for (const V of FAR_VILLAGES) if (V.id !== 'Valeford') { const d = Math.hypot(x - V.x, z - V.z); if (d < 620) u += (V.up ?? 0.45) * (1 - sm(40, 620, d)); }
  return clamp(u, 0.04, 1.05) * (1 - 0.3 * Math.pow(north, 1.5));
}
/** the floors all of it drains to: the bed of the vale, the basin of the lake; null elsewhere */
export function floorAt(x, z) {
  const md = mereD(x, z), roll = fbm(x * 0.004 + 3, z * 0.004, 3) * 3; if (md < 1.1) return MERE.lv + 2.5; const v = valeAt(x, z), R = lorneAt(x, z), w = VALE_W * (0.5 + 0.28 * nz(x * 0.0021, z * 0.0021 + 9));
  if (R && R.d < 45) return R.lv + 1.5; return v.d < w ? v.y + 2 + roll + v.d * 0.02 : null;
}
/** a level top with banks: brought up to y where the ground is lower, cut down to it where it is higher. d: how far outside it */
const top = (h, y, d, up = 0.5, down = 0.46) => { const lo = y - Math.max(0, d) * down - Math.max(0, d - 60) * 0.12, hi = y + Math.max(0, d - 4) * up; return Math.min(hi, Math.max(lo, h)); };
/** what is laid on the worn ground: the lake, its island, the level tops */
export function shaped(x, z, h) {
  const md = nearMere(x, z) ? mereD(x, z) : 9;
  if (md < 1) h = Math.min(h, MERE.lv + 0.4 - 17 * (1 - md * md) ** 0.8); else if (md < 1.2) h = Math.max(MERE.lv + 0.4 + (md - 1) * 12, lerp(MERE.lv + 0.4 + (md - 1) * 12, h, sm(1, 1.2, md)));
  // the river in its bed, a low bank each side, water meadows to them
  const R = lorneAt(x, z); if (R && md > 0.9) { const { d, lv } = R, w = LORNE.w; if (d < 90) { h = lerp(lv + 1.1 + Math.max(0, d - 26) * 0.03, h, sm(18, 90, d)); h = Math.max(h, lv + 0.7); if (d < w + 5) h = Math.min(h, d < w ? lv - 1.8 * (1 - (d / w) ** 2) - 0.15 : lerp(lv - 0.15, h, sm(w, w + 5, d))); } }
  if (md < 0.7) { const d = isleD(x, z); if (d < 60) { const land = d < -34 ? ISLE.y : lerp(ISLE.y, MERE.lv + 0.4, sm(-34, 0, d)) - Math.max(0, d) * 0.28, [u] = isleUV(x, z); h = Math.max(h, land + (d < -14 ? 7 * sm(40, 78, Math.abs(u)) * sm(-14, -30, d) * (0.6 + 0.4 * nz(x * 0.02, z * 0.02)) : 0)); } }
  for (const V of FAR_VILLAGES) { if (Math.abs(x - V.x) > 700 || Math.abs(z - V.z) > 700) continue; const d = Math.hypot(x - V.x, z - V.z); if (d < 700) h = top(h, V.y, d - TOP_R - nz(x * 0.012 + V.y, z * 0.012) * 7 * sm(TOP_R, TOP_R + 40, d), 0.4, 0.4); }
  for (const S of FAR_STRIPS) { if (Math.abs(x - S.x) > 780 || Math.abs(z - S.z) > 780) continue; if (S.x === ISLE.x) { const d = offStrip(S, x, z); if (d < 12) h = lerp(S.y, h, sm(0, 12, d)); continue; } const d = offStrip(S, x, z); if (d < 600) h = top(h, S.y, d);
    // (nothing in the way of coming in: beyond either end the ground may rise only gently)
    const [u, v] = inS(S, x, z), a = Math.abs(v) - S.len / 2, w = Math.abs(u) - 34 - a * 0.12; if (a > 0 && a < 520 && w < 120) h = Math.min(h, S.y + a * 0.06 + Math.max(0, w) * 0.55 + Math.max(0, a - 400) * 1.2); }
  return levelBank(x, z, levelBase(x, z, h));
}
/** level ground where nothing grows: 1 in a village street or on a strip */
export function kept(x, z, m = 0) { if (offFort(x, z) < 8 + m || onBank(x, z, 2 + m)) return true; for (const V of FAR_VILLAGES) if (Math.hypot(x - V.x, z - V.z) < TOP_R + m) return true; for (const S of FAR_STRIPS) if (offStrip(S, x, z, 0) <= m) return true; return false; }
/** the houses of a village: along both sides of its street, their fronts to it. In the form the town's plots have */
export function villagePlots(V) {
  const L = [], s = Math.sin(V.yaw), c = Math.cos(V.yaw), rnd = k => { const q = Math.sin(V.x * 12.9 + V.z * 4.1 + k * 78.233) * 43758.5453; return q - Math.floor(q); };
  for (const side of [1, -1]) { let v = -50 + rnd(side + 3) * 4; for (let k = 0; v < 50 && L.length < V.houses; k++) {
    const hw = 3.3 + rnd(k * 7 + side) * 1.1, hd = 3.7 + rnd(k * 11 + side * 2) * 0.7, off = 4.6 + hd + rnd(k * 5 + side) * 1.6; if (v + hw * 2 > 54) break; const a = v + hw; v += hw * 2 + 2.4 + rnd(k * 3 + side) * 3;
    if (side < 0 && Math.abs(a) < hw + 6.5) continue;   // (the square, with its bell, opens on that side)
    if (side > 0 && L.length >= Math.ceil(V.houses * 0.6)) break;
    L.push({ x: V.x + side * off * c + a * s, z: V.z - side * off * s + a * c, y: V.y, road: V.y, yaw: V.yaw - side * Math.PI / 2, hw, hd, town: V.id, shop: false, far: true }); } }
  // (its shops: the two houses nearest the middle on the sunny side)
  L.filter(p => (p.x - V.x) * c - (p.z - V.z) * s > 0).sort((a, b) => Math.hypot(a.x - V.x, a.z - V.z) - Math.hypot(b.x - V.x, b.z - V.z)).slice(0, V.shops.length).forEach((p, i) => { p.shop = V.shops[i]; });
  return L;
}
/** how much the edge of the old map pulls the ground out here to itself: 1 at its edge, 0 from 170 m on */
export const seam = (x, z) => 1 - sm(0, 170, Math.hypot(Math.max(0, Math.abs(x) - HALF), Math.max(0, Math.abs(z) - HALF)));
