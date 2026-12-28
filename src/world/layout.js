// World layout shared by the offline bake (scripts/bake-terrain.mjs) and the game.
import { sm, lerp, fbm, ridged, nz } from '../core/math.js';

export const W = 2048, HALF = W / 2;
export const N = 2049, CELL = 1;          // height grid (1 m)
export const M = 1025, MCELL = 2;         // mask / water grid (2 m)
export const PEAK = { x: -260, z: -340 }, LAKE = { x: 170, z: 300, r: 80 }, VAL = { x: 0, z: 20 };
// the hills: Kedarkantha, the big trekking massif; Nainital, a hill town on the slope above the
// lake; Sankri, the road-head village at the foot of the trek; and the valley road junction
export const MASSIF = { x: -660, z: 300 }, TOWN = { x: 200, z: 540 }, VILLAGE = { x: -350, z: 205 }, JUNCTION = { x: -40, z: 240 };
export const TOWN_UP = (() => { const dx = TOWN.x - LAKE.x, dz = TOWN.z - LAKE.z, l = Math.hypot(dx, dz); return { x: dx / l, z: dz / l }; })();
export const LL = 1.5;                    // lake level
// Meghtal: a second lake town, high in the far north-east hills (a Nainital of the clouds): a pear-shaped lake in a
// bowl ~125 m above the valley, the town terraced up the slopes on its east side, its far end the Flats. The bowl
// opens at its near end (toward the valley, as Naini Lake drains at Tallital), where the narrow road climbs in.
// ax: the lake's long axis, pointing from the far end toward the near end (the valley); stretch: length / width.
// Small places of later: Wrenfield on the river meadows in the east, off the road up to Meghtal; and Blackthorn on the wild
// slope in the west, past the old house, at the end of a road of its own; and Cedarfell, a village at the edge of the forest under Whitecrown. They are laid out last of all (scripts/hills.mjs), so
// that nothing that was there before them moves. dir: the way the street runs (null: along the slope)
export const SMALL = [
  { id: 'Wrenfield', x: 365, z: -165, dir: 1.95, half: 62, from: 2, plots: 13, square: true, keep: [[410, -90, 40], [320, -270, 40], [200, -160, 40], [342, 93, 90]] },
  { id: 'Blackthorn', x: -540, z: -215, dir: null, half: 66, from: 1, plots: 14, square: true, keep: [[-416, -59, 75], [-375, 24, 22], [-329, 102, 22], [-347, 205, 0]] },
  { id: 'Cedarfell', x: -25, z: -485, dir: null, half: 42, from: 2, plots: 9, square: true, keep: [[90, -410, 34], [230, -402, 26]] },
];
export const HILL = { x: 470, z: -545, r: 40, stretch: 1.9, lv: 125, ax: { x: -0.6, z: 0.8 } };
// the distance to Meghtal's lake shore in "radius" units (the ellipse squashed round): < HILL.r is water
export const hillLakeD = (x, z) => { const dx = x - HILL.x, dz = z - HILL.z, u = dx * HILL.ax.x + dz * HILL.ax.z, v = -dx * HILL.ax.z + dz * HILL.ax.x; return Math.hypot(u / HILL.stretch, v); };
// local axes: u along the lake toward the valley end, v across (+v: the east side, where the town climbs)
export const hillUV = (x, z) => { const dx = x - HILL.x, dz = z - HILL.z; return [dx * HILL.ax.x + dz * HILL.ax.z, -dx * HILL.ax.z + dz * HILL.ax.x]; };
export const hillXZ = (u, v) => [HILL.x + u * HILL.ax.x - v * HILL.ax.z, HILL.z + u * HILL.ax.z + v * HILL.ax.x];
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
  // Kedarkantha: a broad, high massif with a sharp summit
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

// Meghtal's bowl, laid onto the ground AFTER the erosion (the droplets are chaotic: any change to the ground before
// them, however far off, reshuffles all their paths and so the fine shape of the whole map, roads and all)
export function hillShape(x, z, h) {
  // Meghtal's bowl: a level shore round the lake; the slopes rising from it, gently on the east (the town's side),
  // steeply on the west (a forested ridge); at the valley end a lip, falling away to the valley (the road's climb)
  {
    const [u, v] = hillUV(x, z), dh = Math.hypot(x - HILL.x, z - HILL.z);
    if (dh < 330) {
      const e = hillLakeD(x, z) - HILL.r;   // (metres-ish beyond the shore: in "radius" units across, longer along)
      const shore = HILL.lv + 2.2;
      let plane;
      if (u > HILL.r * HILL.stretch + 8) plane = shore + 1.5 - (u - HILL.r * HILL.stretch - 8) * 0.75;   // over the lip and down
      else plane = shore + Math.max(0, e - 16) * (v > 0 ? 0.3 : 0.7) + Math.max(0, -u - HILL.r * HILL.stretch - 20) * 0.35;
      plane += fbm(x * 0.01, z * 0.01, 3) * 3 * sm(10, 40, e);
      h = lerp(h, plane, 0.95 * (1 - sm(200, 330, dh)));
    }
  }
  return h;
}
// Meghtal's lake: a bowl ~9 m deep under a level shore
export function hillLakeCarve(x, z, h) {
  const dl = hillLakeD(x, z) + nz(x * 0.025, z * 0.025) * 3, R = HILL.r;
  if (dl < R) { const t = dl / R; return { h: Math.min(h, HILL.lv + 0.35 - 9 * (1 - t * t)), dl }; }
  if (dl < R + 12) return { h: Math.min(h, lerp(HILL.lv + 0.4 + (dl - R) * 0.15, h, sm(R, R + 12, dl))), dl };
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
