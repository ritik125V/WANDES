// World layout shared by the offline bake (scripts/bake-terrain.mjs) and the game.
import { sm, lerp, fbm, ridged, nz } from '../core/math.js';

export const W = 2048, HALF = W / 2;
export const N = 2049, CELL = 1;          // height grid (1 m)
export const M = 1025, MCELL = 2;         // mask / water grid (2 m)
export const PEAK = { x: -260, z: -340 }, LAKE = { x: 170, z: 300, r: 80 }, VAL = { x: 0, z: 20 };
// the hills: Bhairav Dhar, the big trekking massif; Kafalgarh, a hill town on the slope above the
// lake; Bhairav Gaon, the road-head village at the foot of the trek; and the valley road junction
export const MASSIF = { x: -660, z: 300 }, TOWN = { x: 200, z: 540 }, VILLAGE = { x: -350, z: 205 }, JUNCTION = { x: -40, z: 240 };
export const TOWN_UP = (() => { const dx = TOWN.x - LAKE.x, dz = TOWN.z - LAKE.z, l = Math.hypot(dx, dz); return { x: dx / l, z: dz / l }; })();
export const LL = 1.5;                    // lake level
export const H_OFF = 50, H_SCALE = 50;    // height.bin encoding: (h + H_OFF) * H_SCALE as Uint16
export const RIVER_CTRL = [[-130, -200], [-80, -150], [-30, -112], [20, -70], [55, -10], [62, 60], [45, 120], [85, 190], [118, 238], [132, 256]];
export const LAYERS = ['meadow', 'forest', 'rock', 'scree', 'snow', 'pebbles'];

export function base(x, z) {
  const r = Math.hypot(x * 0.95, z);
  let h = 5 + fbm(x * 0.004, z * 0.004, 4) * 4 + fbm(x * 0.03, z * 0.03, 2) * 0.6;
  h += Math.max(0, fbm(x * 0.003 + 7, z * 0.003 - 3, 3) + 0.15) * 30 * sm(140, 380, r);
  const ring = sm(420, 800, r);
  if (ring > 0) {
    const wx = x + fbm(x * 0.002, z * 0.002 + 9, 3) * 160, wz = z + fbm(x * 0.002 + 5, z * 0.002, 3) * 160;
    h += ring * (Math.pow(ridged(wx * 0.0015, wz * 0.0015, 4), 1.6) * 260 + (fbm(x * 0.0025, z * 0.0025, 4) * 0.5 + 0.5) * 90 + 50 * ring);
  }
  // the town's hillside: an even slope rising away from the lake, so the streets can terrace it
  const dt = Math.hypot(x - TOWN.x, z - TOWN.z);
  if (dt < 230) {
    const along = (x - TOWN.x) * TOWN_UP.x + (z - TOWN.z) * TOWN_UP.z;
    const plane = 55 + along * 0.26 + fbm(x * 0.012, z * 0.012, 3) * 5;
    h = lerp(h, plane, 0.88 * (1 - sm(120, 230, dt)));
  }
  // Bhairav Dhar: a broad, high massif with a sharp summit
  const mx = x - MASSIF.x, mz = z - MASSIF.z, m2 = mx * mx + mz * mz;
  h += Math.exp(-m2 / (2 * 165 * 165)) * (270 + 90 * ridged(x * 0.004 + 11, z * 0.004 - 4, 4)) + Math.exp(-m2 / (2 * 70 * 70)) * 85;
  const dx = x - PEAK.x, dz = z - PEAK.z, d2 = dx * dx + dz * dz;
  h += Math.exp(-d2 / (2 * 130 * 130)) * (235 + 75 * ridged(x * 0.005 + 3, z * 0.005, 4)) + Math.exp(-d2 / (2 * 60 * 60)) * 28;
  return h;
}

export function lakeCarve(x, z, h) {
  const dl = Math.hypot(x - LAKE.x, z - LAKE.z) + nz(x * 0.02, z * 0.02) * 14, R = LAKE.r;
  if (dl < R) { const t = dl / R; return { h: Math.min(h, LL + 0.35 - 7 * (1 - t * t)), dl }; }
  if (dl < R + 45) return { h: lerp(LL + 0.35 + (dl - R) * 0.08, h, sm(R, R + 45, dl)), dl };
  return { h, dl };
}

// Builds the spatial index used to find the distance to the river polyline.
export function riverIndex(RX, RZ) {
  const G = 25, GN = Math.ceil(W / G), cells = new Map();
  for (let i = 0; i < RX.length - 1; i++) {
    const reach = 40, x0 = Math.min(RX[i], RX[i + 1]) - reach, x1 = Math.max(RX[i], RX[i + 1]) + reach, z0 = Math.min(RZ[i], RZ[i + 1]) - reach, z1 = Math.max(RZ[i], RZ[i + 1]) + reach;
    for (let cx = Math.floor((x0 + HALF) / G); cx <= Math.floor((x1 + HALF) / G); cx++)
      for (let cz = Math.floor((z0 + HALF) / G); cz <= Math.floor((z1 + HALF) / G); cz++) { const k = cz * GN + cx; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); }
  }
  return (x, z) => {
    const list = cells.get(Math.floor((z + HALF) / G) * GN + Math.floor((x + HALF) / G));
    if (!list) return null;
    let best = 1e9, bs = 0;
    for (const i of list) {
      const ax = RX[i], az = RZ[i], bx = RX[i + 1] - ax, bz = RZ[i + 1] - az;
      const t = Math.min(1, Math.max(0, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)));
      const dx = x - (ax + bx * t), dz = z - (az + bz * t), d = dx * dx + dz * dz;
      if (d < best) { best = d; bs = i + t; }
    }
    return { d: Math.sqrt(best), s: bs };
  };
}
export const rAt = (arr, s) => { const i = Math.floor(s), f = s - i; return lerp(arr[i], arr[Math.min(i + 1, arr.length - 1)], f); };
