// Flower gardens and dirt trails, laid out once at load from the baked world.
// Flowers grow thickly only in a few gardens; the rest of the valley is plain meadow with thinner grass.
// Trails link the places, routed over the ground the way people would walk it (round steep slopes, past the lake).
// Both mean far fewer grass and flower cards drawn, which is most of the vegetation cost.
import { HALL, FORT, STRIPS, stripAt, hallAt, driveOf } from './hallSite.js';
import * as THREE from 'three';
import { HOME } from './homeSite.js';
import { clamp, sm, nz, rng } from '../core/math.js';
import { world, hAt, mask, waterAt, lakeDist, nearestRiver } from './data.js';
import { HALF, M, MCELL } from './layout.js';
import { carBridges, SLOPE } from './bridges.js';

export const land = { barns: [], fords: [], gardens: [], trails: [], path: null, garden: null, tex: null, houses: [], hills: null, road: null, paved: null };

const idx = (x, z) => clamp(Math.round((z + HALF) / MCELL), 0, M - 1) * M + clamp(Math.round((x + HALF) / MCELL), 0, M - 1);
export const pathAt = (x, z) => land.path ? land.path[idx(x, z)] / 255 : 0;
export const gardenAt = (x, z) => land.garden ? land.garden[idx(x, z)] / 255 : 0;
export const fieldAt = (x, z) => land.field ? land.field[idx(x, z)] / 255 : 0;

// Share of the whole map that is flower garden: one huge Valley of Flowers plus small gardens.
// Everywhere else is green meadow with only the odd wildflower.
export const GARDEN_SHARE = 0.025;
const SMALL_GARDENS = 10;
const SMALL_NAMES = ['Wildflower Garden', 'Sunlit Garden', 'Primrose Patch', 'Bluebell Hollow', 'Poppy Corner', 'Daisy Bank', 'Lupin Glade', 'Buttercup Rise', 'Clover Nook', 'Iris Dell'];

// can flowers grow here: low, gentle, dry ground, away from the lake and off the river banks
// (and not on the roads, the town, the village or the treks)
const okSite = (x, z) => { const h = hAt(x, z); return h > 4 && h < 60 && mask(x, z, 7) < 25 && waterAt(x, z) < -100 && lakeDist(x, z) > 40 && mask(x, z, 6) > 24 && !nearBuilt(x, z); };

/* 0. the hill country (baked with the ground: scripts/hills.mjs): roads, the town and village
   terraces, the treks. A coarse grid of where they are, so gardens and cabins keep clear. */
const BG = 8, BN = Math.ceil(2 * HALF / BG);
let builtGrid = null, markBuilt = null;
export const nearBuilt = (x, z) => !!builtGrid && builtGrid[clamp(Math.floor((z + HALF) / BG), 0, BN - 1) * BN + clamp(Math.floor((x + HALF) / BG), 0, BN - 1)] > 0;
export function loadHills() {
  const hl = land.hills = world.meta.hills;
  builtGrid = new Uint8Array(BN * BN);
  const mark = markBuilt = (x, z, r) => { for (let a = -r; a <= r; a += BG) for (let b = -r; b <= r; b += BG) { const i = Math.floor((x + a + HALF) / BG), j = Math.floor((z + b + HALF) / BG); if (i >= 0 && j >= 0 && i < BN && j < BN) builtGrid[j * BN + i] = 1; } };
  for (const r of hl.roads) for (const [x, z] of r.pts) mark(x, z, 16);
  for (const t of hl.treks) for (const [x, z] of t.pts) mark(x, z, 8);
  for (const p of [...hl.plots, ...hl.pads]) mark(p.x, p.z, 24);
  return hl;
}
// a rectangle (x, z, yaw, hw, hd) painted into a mask, with a soft edge
function paintRect(pm, p, grow, v0 = 255) {
  const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), r = Math.hypot(p.hw, p.hd) + grow + 2;
  const i0 = idx(p.x - r, p.z - r), i1 = idx(p.x + r, p.z + r);
  for (let j = Math.floor(i0 / M); j <= Math.floor(i1 / M); j++) for (let i = i0 % M; i <= i1 % M; i++) {
    const x = i * MCELL - HALF, z = j * MCELL - HALF, dx = x - p.x, dz = z - p.z, u = dx * cs - dz * sn, v = dx * sn + dz * cs;
    const o = Math.hypot(Math.max(0, Math.abs(u) - p.hw), Math.max(0, Math.abs(v) - p.hd)), w = Math.round((1 - sm(grow * 0.4, grow + 0.8, o)) * v0), k = j * M + i;
    if (w > pm[k]) pm[k] = w;
  }
}

// paints a garden into the mask; shape(x, z) gives 0..1, b = [x0, z0, x1, z1] bounds. Returns its area in m².
function rasterGarden(gm, shape, b, write = true) {
  const i0 = idx(b[0], b[1]), i1 = idx(b[2], b[3]);
  let area = 0;
  for (let j = Math.floor(i0 / M); j <= Math.floor(i1 / M); j++) for (let i = i0 % M; i <= i1 % M; i++) {
    const x = i * MCELL - HALF, z = j * MCELL - HALF, k = j * M + i;
    let v = shape(x, z);
    if (v <= 0) continue;
    // nothing in the water or on steep ground, and a soft fade onto the river banks
    v *= (world.WL[k] > -100 ? 0 : 1) * (1 - sm(25, 45, world.MASK[k * 8 + 7])) * sm(6, 14, world.MASK[k * 8 + 6]) * (lakeDist(x, z) > 30 ? 1 : 0);
    const old = gm[k] / 255;
    if (v > old) { area += (v - old) * MCELL * MCELL; if (write) gm[k] = Math.round(v * 255); }
  }
  return area;
}

/* 1. gardens */
export function buildGardens() {
  const gm = new Uint8Array(M * M), target = GARDEN_SHARE * (2 * HALF) ** 2;
  // the main garden: the open, flower-rich stretch of valley with the most room, as a long organic oval
  let best = null;
  for (let z = -420; z <= 420; z += 20) for (let x = -420; x <= 420; x += 20) {
    if (!okSite(x, z)) continue;
    let s = 0;
    for (let dz = -120; dz <= 120; dz += 24) for (let dx = -120; dx <= 120; dx += 24) s += okSite(x + dx, z + dz) ? 1 + mask(x + dx, z + dz, 1) / 255 : -1.5;
    if (!best || s > best.s) best = { x, z, s };
  }
  // its long axis follows the valley: the direction with the most open ground
  let bestA = 0, bestN = -1;
  for (let a = 0; a < Math.PI; a += Math.PI / 12) {
    let n = 0; for (let t = -240; t <= 240; t += 12) n += okSite(best.x + Math.cos(a) * t, best.z + Math.sin(a) * t) ? 1 : 0;
    if (n > bestN) { bestN = n; bestA = a; }
  }
  const ca = Math.cos(bestA), sa = Math.sin(bestA), mainShape = k => (x, z) => {
    const dx = x - best.x, dz = z - best.z, lx = dx * ca + dz * sa, lz = -dx * sa + dz * ca;
    const d = Math.hypot(lx / (k * 1.6), lz / k) + nz(x * 0.012, z * 0.012) * 0.22 + nz(x * 0.04, z * 0.04) * 0.06;
    return 1 - sm(0.8, 1.0, d);
  };
  const bounds = k => { const R = k * 1.6 * 1.3; return [best.x - R, best.z - R, best.x + R, best.z + R]; };
  // size it so the main garden holds about 90% of the garden share (bisection on its width)
  let lo = 40, hi = 260;
  for (let it = 0; it < 12; it++) { const k = (lo + hi) / 2; if (rasterGarden(new Uint8Array(M * M), mainShape(k), bounds(k), false) < target * 0.9) lo = k; else hi = k; }
  const kMain = (lo + hi) / 2;
  rasterGarden(gm, mainShape(kMain), bounds(kMain));
  const g = [{ x: best.x, z: best.z, r: kMain * 1.6 * 1.25, rs: kMain, axis: bestA, name: 'Valley of Flowers', main: true }];

  // small gardens: flower-rich spots in the open valley, apart from each other and the main garden
  const cand = [];
  for (let z = -520; z <= 520; z += 10) for (let x = -520; x <= 520; x += 10) {
    // open meadow within reach of the valley, not in the forest
    if (!okSite(x, z) || gm[idx(x, z)] > 0 || mask(x, z, 5) > 40 || Math.hypot(x, z) > 420) continue;
    let s = 0;
    for (let dz = -24; dz <= 24; dz += 12) for (let dx = -24; dx <= 24; dx += 12) s += okSite(x + dx, z + dz) ? mask(x + dx, z + dz, 1) - mask(x + dx, z + dz, 5) * 0.5 : -60;
    cand.push({ x, z, s });
  }
  cand.sort((a, b) => b.s - a.s);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const c of cand) {
    if (g.length > SMALL_GARDENS) break;
    if (Math.hypot(c.x - best.x, c.z - best.z) < kMain * 1.6 + 60) continue;
    if (!g.every(o => o.main || Math.hypot(o.x - c.x, o.z - c.z) > 110)) continue;
    const r = 15 + rnd() * 15;
    const shape = (x, z) => 1 - sm(r * 0.72, r, Math.hypot(x - c.x, z - c.z) + nz(x * 0.03, z * 0.03) * r * 0.28);
    if (rasterGarden(gm, shape, [c.x - r * 1.3, c.z - r * 1.3, c.x + r * 1.3, c.z + r * 1.3]) < r * r) continue;   // mostly blocked: skip
    g.push({ x: c.x, z: c.z, r, rs: r, name: SMALL_NAMES[g.length - 1] });
  }
  land.gardens = g; land.garden = gm;
  let a = 0; for (let k = 0; k < M * M; k++) a += gm[k] / 255 * MCELL * MCELL;
  land.gardenArea = a; land.gardenShare = a / (2 * HALF) ** 2;
}

/* 2. trails: least-effort routes on a 4 m grid (A*), smoothed and painted into a mask */
const G = 4, EXT = 680, GN = Math.floor(EXT * 2 / G) + 1;
let GH, GW;   // per-cell height and extra walking cost (Infinity where no trail may go)
function gridCosts() {
  GH = new Float32Array(GN * GN); GW = new Float32Array(GN * GN);
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const x = i * G - EXT, z = j * G - EXT, k = j * GN + i;
    GH[k] = hAt(x, z);
    GW[k] = lakeDist(x, z) < 6 ? Infinity                    // round the lake, not through it
      : (waterAt(x, z) > -100 ? 120 : 0)                     // ford the river once, at a narrow place
      + mask(x, z, 5) / 255 * 0.6 * G;                       // a little easier in the open than through forest
  }
}
function route(ax, az, bx, bz, used) {
  const cell = (x, z) => clamp(Math.round((z + EXT) / G), 0, GN - 1) * GN + clamp(Math.round((x + EXT) / G), 0, GN - 1);
  const start = cell(ax, az), goal = cell(bx, bz), gx = goal % GN, gz = Math.floor(goal / GN);
  const cost = new Float32Array(GN * GN).fill(Infinity), from = new Int32Array(GN * GN).fill(-1), done = new Uint8Array(GN * GN);
  const heap = [], hpush = (f, n) => { heap.push([f, n]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const hpop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const H = n => { const x = n % GN, z = Math.floor(n / GN); return Math.hypot(x - gx, z - gz) * G * 0.55; };
  cost[start] = 0; hpush(H(start), start);
  const NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [1, 2], [-2, 1], [-1, 2], [2, -1], [1, -2], [-2, -1], [-1, -2]];
  while (heap.length) {
    const [, n] = hpop(); if (done[n]) continue; done[n] = 1;
    if (n === goal) break;
    const nx = n % GN, nzz = Math.floor(n / GN), h = GH[n];
    for (const [dx, dz] of NB) {
      const mx = nx + dx, mz = nzz + dz; if (mx < 0 || mz < 0 || mx >= GN || mz >= GN) continue;
      const m = mz * GN + mx; if (done[m]) continue;
      if (GW[m] === Infinity) continue;
      const d = Math.hypot(dx, dz) * G, grade = Math.abs(GH[m] - h) / d;
      let c = d * (1 + 3 * grade + 500 * Math.max(0, grade - 0.14) ** 2) + GW[m];   // gentle grades: switchbacks on the mountain
      if (used[m]) c *= 0.55;                                                       // join trails already walked                                              // join trails already walked
      const nc = cost[n] + c;
      if (nc < cost[m]) { cost[m] = nc; from[m] = n; hpush(nc + H(m), m); }
    }
  }
  const pts = []; for (let n = goal; n >= 0; n = from[n]) { pts.push([n % GN * G - EXT, Math.floor(n / GN) * G - EXT]); used[n] = 1; if (n === start) break; }
  return pts.reverse();
}
function smooth(pts, iters = 3) {
  for (let k = 0; k < iters; k++) {
    const o = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; o.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]); }
    o.push(pts[pts.length - 1]); pts = o;
  }
  return pts;
}
// exact: a made road (tarmac): its width is the road's own, without the wander a trodden path has. With the wander
// (±20% by noise) the asphalt edge bowed in and out by up to 1.5 m, and the painted edge line, laid at a fixed
// distance from the centre, ran out onto the grass where it narrowed (T8). Now the line keeps ~0.45 m of tarmac outside it.
function paint(pm, pts, half, exact = false) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], R = half + 2.5;
    const i0 = idx(Math.min(ax, bx) - R, Math.min(az, bz) - R), i1 = idx(Math.max(ax, bx) + R, Math.max(az, bz) + R);
    const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1;
    for (let j = Math.floor(i0 / M); j <= Math.floor(i1 / M); j++) for (let ii = i0 % M; ii <= i1 % M; ii++) {
      const x = ii * MCELL - HALF, z = j * MCELL - HALF, t = clamp(((x - ax) * ex + (z - az) * ez) / l2, 0, 1);
      const d = Math.hypot(x - ax - ex * t, z - az - ez * t), w = exact ? half : half * (0.8 + 0.4 * (nz(x * 0.05, z * 0.05) * 0.5 + 0.5));
      const v = Math.round((1 - sm(w - 0.6, w + 1.2, d)) * 255), k = j * M + ii;
      if (v > pm[k]) pm[k] = v;
    }
  }
}

export function buildTrails(places) {
  gridCosts();
  const used = new Uint8Array(GN * GN), pm = new Uint8Array(M * M), trails = [];
  const [valley, river, lake, pines, summit] = places, g = land.gardens;
  const links = [[valley, lake], [valley, river], [valley, pines], [pines, summit]];
  for (const [a, b] of links) trails.push(smooth(route(a.x, a.z, b.x, b.z, used)));
  // the main garden: a path along its length and a loop through its heart
  const m = g[0];
  if (m) {
    const L = m.rs * 1.6 * 0.85, ca = Math.cos(m.axis), sa = Math.sin(m.axis);
    trails.push(smooth(route(m.x - ca * L, m.z - sa * L, m.x + ca * L, m.z + sa * L, used)));
    const loop = [];
    for (let k = 0; k <= 64; k++) {
      const t = k / 64 * Math.PI * 2, f = 0.42 + nz(Math.cos(t) * 1.3 + m.x, Math.sin(t) * 1.3) * 0.08;
      const lx = Math.cos(t) * m.rs * 1.6 * f, lz = Math.sin(t) * m.rs * f;
      loop.push([m.x + lx * ca - lz * sa, m.z + lx * sa + lz * ca]);
    }
    trails.push(loop);
  }
  // each small garden: a short spur to the nearest trail, nearest gardens first
  const pts = () => trails.flat();
  for (const o of g.slice(1).sort((a, b) => Math.hypot(a.x - valley.x, a.z - valley.z) - Math.hypot(b.x - valley.x, b.z - valley.z))) {
    let nb = null, nd = Infinity;
    for (const p of pts()) { const d = Math.hypot(p[0] - o.x, p[1] - o.z); if (d < nd) { nd = d; nb = p; } }
    if (nb && nd > o.r * 0.6) trails.push(smooth(route(o.x, o.z, nb[0], nb[1], used)));
  }
  placeHouses(places, trails, used);
  if (location.search.includes('test')) window.__houseTrial = seed => placeHouses(places, trails.slice(), used, seed).map(h => h.kind);
  for (const t of trails) paint(pm, t, t.narrow ? 0.8 : 1.3);
  placeBarns(trails); for (const h of [...land.houses, ...land.barns]) clearYard(pm, h);
  carBridges.length = 0; for (const f of land.fords) { const b = besideFord(f); if (b) { carBridges.push(b); paint(pm, b.track, 2.3); } }
  // the hill country: tarmac roads, paved terraces and squares, and the trek footpaths (as trails)
  const rm = new Uint8Array(M * M), am = new Uint8Array(M * M), hl = land.hills;
  if (hl) {
    for (const r of hl.roads) paint(rm, r.pts, r.w / 2 - 0.3, true);
    for (const t of hl.treks) { const tp = t.pts.map(p => [p[0], p[1]]); tp.narrow = true; trails.push(tp); paint(pm, tp, 1.2); }
    for (const t of hl.paths || []) { const tp = t.map(p => [p[0], p[1]]); tp.narrow = true; trails.push(tp); paint(pm, tp, 0.9); }
    for (const p of [...hl.plots, ...hl.pads]) paintRect(am, p, p.kind === 'house' ? 1.6 : 1.0);
    // the gangs' big house: a drive on from the end of the road, a yard paved before it (hallSite.js)
    land.drive = driveOf(hl.roads); if (land.drive.length) { paint(rm, land.drive, 2.1, true); const [x, z] = hallAt(0, 0); paintRect(am, { x, z, yaw: HALL.yaw, hw: HALL.hw - 5, hd: HALL.hd - 1 }, 1.4); { const [px, pz] = hallAt(-5, 60); paintRect(am, { x: px, z: pz, yaw: HALL.yaw, hw: 27, hd: 32 }, 2.5); } for (const [px, pz] of land.drive) markBuilt(px, pz, 12); for (let u = FORT.u0; u <= FORT.u1; u += 8) for (let v = FORT.v0; v <= FORT.v1; v += 8) markBuilt(...hallAt(u, v), 8); }
    // the strips the aeroplanes use: worn down the middle, nothing growing on them nor where one stands
    for (const S of STRIPS) if (!S.of || land.drive.length) { const L = []; for (let v = -S.len / 2 - 40; v <= S.len / 2 + 40; v += 2) { const on = Math.abs(v) <= S.len / 2; if (on) L.push(stripAt(S, 0, v)); for (const u of on ? [-12, 0, 10, 20] : [-6, 6]) markBuilt(...stripAt(S, u, v), 7); } paint(rm, L, S.hw * 0.72, true); }
    for (let k = 0; k < M * M; k++) { if (rm[k] > 0 || am[k] > 0) land.garden[k] = Math.round(land.garden[k] * (1 - Math.max(rm[k], am[k]) / 255)); }
  }
  land.trails = trails; GH = GW = null;
  land.road = rm; land.paved = am;
  // for the plants and trees: anywhere trodden, driven or built on
  const all = new Uint8Array(M * M); for (let k = 0; k < M * M; k++) all[k] = Math.max(pm[k], rm[k], am[k]);
  if (land.drive?.length) { const [cx, cz] = hallAt((FORT.u0 + FORT.u1) / 2, 0); paintRect(all, { x: cx, z: cz, yaw: HALL.yaw, hw: (FORT.u1 - FORT.u0) / 2 + 5, hd: FORT.v1 + 5 }, 2, 100); }   // (no tree inside their wall, nor one to climb over it by)
  land.path = all;
  // one texture for the GPU: R trail, G garden, B road, A paved ground
  const d = new Uint8Array(M * M * 4);
  for (let k = 0; k < M * M; k++) { d[k * 4] = pm[k]; d[k * 4 + 1] = land.garden[k]; d[k * 4 + 2] = rm[k]; d[k * 4 + 3] = am[k]; }
  const t = new THREE.DataTexture(d, M, M, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  land.tex = t;
  // the terraced fields (carved in the bake): where the steps are, for the crops on the ground and no trees
  const fd = new Uint8Array(M * M), fl = land.hills?.fields || [];
  if (fl.length) for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const x = -HALF + i * MCELL, z = -HALF + j * MCELL, k = j * M + i;
    let w = 0;
    for (const f of fl) { const dd = Math.hypot(x - f.x, z - f.z); if (dd < f.r1 && dd > f.r0 - 10) w = Math.max(w, sm(f.r0 - 10, f.r0, dd) * sm(f.r1, f.r1 - 25, dd)); }
    if (w < 0.02 || rm[k] > 0 || am[k] > 0 || waterAt(x, z) > hAt(x, z) - 0.5) continue;
    const sl = Math.hypot(hAt(x + 3, z) - hAt(x - 3, z), hAt(x, z + 3) - hAt(x, z - 3)) / 6;
    w *= sm(0.07, 0.13, sl) * sm(0.8, 0.62, sl);
    fd[k] = Math.round(clamp(w, 0, 1) * 255);
  }
  land.field = fd;
  const ft = new THREE.DataTexture(fd, M, M, THREE.RedFormat); ft.minFilter = ft.magFilter = THREE.LinearFilter; ft.needsUpdate = true;
  land.fieldTex = ft;
}

/* houses: a few old wooden cabins, about one per half kilometre, and one hidden house deep in the woods */
const CABINS = 4, CABIN_GAP = 380;
// footprint half-sizes (with porch) per kind, used for flatness, clearing and collisions
export const HOUSE_SIZE = { cabin: [5, 4.6], haunted: [6.5, 6.2], home: [7.4, 7.6], barn: [5.2, 4.1] };
function siteOk(x, z, kind, yaw, flat) {
  const [hw, hd] = HOUSE_SIZE[kind], c = Math.cos(yaw), s = Math.sin(yaw);
  let lo = Infinity, hi = -Infinity;
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const px = x + (a * hw) * c + (b * hd) * s, pz = z - (a * hw) * s + (b * hd) * c, h = hAt(px, pz);
    if (waterAt(px, pz) > -100 || gardenAt(px, pz) > 0.02 || nearBuilt(px, pz)) return null;
    lo = Math.min(lo, h); hi = Math.max(hi, h);
  }
  return hi - lo < (flat ?? (kind === 'haunted' ? 1.6 : 1.3)) ? { lo, hi } : null;
}
function placeHouses(places, trails, used, trial = 0) {
  // the same for everybody, so that friends who play together stand before the same houses (?hseed=: another, to try)
  const qs = new URLSearchParams(location.search);
  const seed = trial || +qs.get('hseed') || 77;
  const R = rng(seed), pts = trails.flat(), houses = [];
  const trailDist = (x, z) => { let d = Infinity; for (const p of pts) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); return d; };
  const nearTrail = (x, z) => { let nb = null, d = Infinity; for (const p of pts) { const e = Math.hypot(p[0] - x, p[1] - z); if (e < d) { d = e; nb = p; } } return nb; };
  const far = (x, z, gap) => Math.hypot(HOME.x - x, HOME.z - z) > 110 && houses.every(h => Math.hypot(h.x - x, h.z - z) > gap) && places.every(p => Math.hypot(p.x - x, p.z - z) > 70);
  const clearOfWater = (x, z) => lakeDist(x, z) > 35 && nearestRiver(x, z).d > 30;
  // the hidden house first, so it always gets its place: a clearing deep in the darkest woods,
  // away from the trails. If no spot passes, the rules relax step by step until one does.
  const LEVELS = [[170, 30, 60, 260, 1.6], [140, 38, 40, 320, 2.0], [100, 45, 25, 420, 2.6], [60, 55, 15, 600, 3.4]];
  let best = null;
  for (const [fMin, slMax, tdMin, tdMax, flat] of LEVELS) {
    for (let i = 0; i < 5000; i++) {
      const x = (R() * 2 - 1) * 680, z = (R() * 2 - 1) * 680, h = hAt(x, z), f = mask(x, z, 5);
      if (f < fMin || h < 6 || h > 180 || mask(x, z, 7) > slMax || !clearOfWater(x, z) || !far(x, z, 120)) continue;
      const td = trailDist(x, z); if (td < tdMin || td > tdMax) continue;
      const score = f - mask(x, z, 7) * 2 - td * 0.15;
      if (best && score <= best.score) continue;
      const nb = nearTrail(x, z), yaw = Math.atan2(nb[0] - x, nb[1] - z), site = siteOk(x, z, 'haunted', yaw, flat);
      if (site) best = { kind: 'haunted', x, z, yaw, ...site, score, nb };
    }
    if (best) break;
  }
  if (best) houses.push(best);
  // cabins: anywhere in the middle band of the map (not the heart of the valley, not the rim),
  // on gentle dry ground, well apart; the door faces downhill-ish toward the nearest trail
  for (let i = 0; i < 6000 && houses.length < CABINS; i++) {
    const a = R() * Math.PI * 2, r = 170 + R() * 390, x = Math.cos(a) * r, z = Math.sin(a) * r, h = hAt(x, z);
    if (h < 6 || h > 170 || mask(x, z, 7) > 25 || mask(x, z, 5) > 160 || mask(x, z, 3) > 20 || !clearOfWater(x, z)) continue;
    if (!far(x, z, CABIN_GAP) || trailDist(x, z) < 15) continue;   // (also keeps them well away from the old house)
    const nb = nearTrail(x, z), yaw = Math.atan2(nb[0] - x, nb[1] - z);
    const site = siteOk(x, z, 'cabin', yaw); if (!site) continue;
    houses.push({ kind: 'cabin', x, z, yaw, ...site, seed: houses.length + seed });
  }

  if (trial) return houses;
  { // the family's cottage: always in the same place, whatever the layout (home.js)
    const [hw, hd] = HOUSE_SIZE.home, c = Math.cos(HOME.yaw), s = Math.sin(HOME.yaw); let lo = Infinity, hi = -Infinity; for (let a = -1; a <= 1; a += 0.25) for (let b = -1; b <= 1; b += 0.25) { const h = hAt(HOME.x + a * hw * c + b * hd * s, HOME.z - a * hw * s + b * hd * c); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    houses.push({ kind: 'home', ...HOME, lo, hi, seed: 0 });
  }
  // a footpath from each door to the nearest trail (narrow, overgrown)
  for (const hs of houses) {
    const nb = nearTrail(hs.x, hs.z), dx = Math.sin(hs.yaw), dz = Math.cos(hs.yaw), r = HOUSE_SIZE[hs.kind][1] + 1.5;
    const t = smooth(route(hs.x + dx * r, hs.z + dz * r, nb[0], nb[1], used)); t.narrow = true; trails.push(t);
    hs.floor = hs.hi + (hs.kind === 'haunted' ? 0.55 : 0.35);
  }
  land.houses = houses;
}
// barns: two or three in the fields about each town, on fairly level ground, off the paths; and where a trail wades a stream, a
// footbridge (both are built by town.js)
function placeBarns(trails) {
  const R = rng(1970), pts = trails.flat(), barns = land.barns = []; land.fords = [];
  for (const [i, pad] of (land.hills?.pads || []).filter(p => /^(chowk|trailhead|flats)$/.test(p.kind)).entries()) for (let k = 0, n = 0; k < 1500 && n < 3; k++) {
    const a = R() * 6.283, r = 40 + R() * 190, x = pad.x + Math.cos(a) * r, z = pad.z + Math.sin(a) * r; if (mask(x, z, 7) > 30 || mask(x, z, 5) > 150 || lakeDist(x, z) < 22 || nearestRiver(x, z).d < 24 || Math.hypot(x - HOME.x, z - HOME.z) < 45) continue;
    if (barns.some(b => Math.hypot(b.x - x, b.z - z) < 55) || land.houses.some(b => Math.hypot(b.x - x, b.z - z) < 40) || pts.some(p => Math.hypot(p[0] - x, p[1] - z) < 11)) continue;
    const yaw = Math.atan2(pad.x - x, pad.z - z) + (R() - 0.5) * 0.8, s = siteOk(x, z, 'barn', yaw, 1.5); if (s) { barns.push({ kind: 'barn', x, z, yaw, ...s, seed: i * 10 + n }); n++; }
  }
  for (const t of trails) for (let i = 1, a = -1; i < t.length; i++) {
    const wet = waterAt(t[i][0], t[i][1]) > -100; if (wet && a < 0) a = i; if ((!wet || i === t.length - 1) && a >= 0) {
      const p = t[Math.max(0, a - 1)], q = t[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]); a = -1;
      const side = v => { const r = world.river, n = nearestRiver(v[0], v[1]), j = Math.min(r.n - 2, n.i); return Math.sign((r.x[j + 1] - r.x[j]) * (v[1] - r.z[j]) - (r.z[j + 1] - r.z[j]) * (v[0] - r.x[j])); };   // (over it, not along its edge)
      if (side(p) !== side(q) && L > 2 && L < 26 && !land.fords.some(f => Math.hypot(f.x - (p[0] + q[0]) / 2, f.z - (p[1] + q[1]) / 2) < 12)) land.fords.push({ x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, L: L + 3, yaw: Math.atan2(q[0] - p[0], q[1] - p[1]) });
    }
  }
}
// Beside each footbridge, one for the jeeps: a few steps up or down the river from it, where the banks are gentlest, and a track from
// the path to each end of it
function besideFord(f) {
  const s = Math.sin(f.yaw), c = Math.cos(f.yaw); let best = null;
  for (const u of [4.6, -4.6, 5.6, -5.6, 7, -7]) {
    const at = (v, q = u) => [f.x + c * q + s * v, f.z - s * q + c * v], h = v => hAt(...at(v)); let lo = 0; for (let v = -8; v <= 8; v += 0.5) if (h(v) < h(lo)) lo = v;
    let w = -1e9; for (let v = -8; v <= 8; v += 1) { const q = waterAt(...at(v)); if (q > w) w = q; } if (w < -100) w = h(lo) + 0.8;
    let v0 = lo, v1 = lo; while (v0 > lo - 15 && h(v0) < w + 0.4) v0 -= 0.5; while (v1 < lo + 15 && h(v1) < w + 0.4) v1 += 0.5; v0 -= 0.8; v1 += 0.8;
    const y = Math.max(h(v0), h(v1), w + 0.75) + 0.1, ramp = (v, k) => { let d = 0.5; while (d < 16 && h(v + k * d) < y - SLOPE * d) d += 0.25; return d + 0.3; }, r0 = ramp(v0, -1), r1 = ramp(v1, 1); if (r0 > 15 || r1 > 15 || v1 - v0 > 28) continue;
    const steep = Math.max(...[2, 5, 8].flatMap(d => [Math.abs(h(v0 - r0 - d) - h(v0 - r0 - d + 2)), Math.abs(h(v1 + r1 + d) - h(v1 + r1 + d - 2))])), near = Math.min(99, ...[...land.houses, ...land.barns].map(b => Math.hypot(b.x - at(0)[0], b.z - at(0)[1]))), score = r0 + r1 + (v1 - v0) * 0.5 + steep * 12 + (near < 14 ? 60 : 0) + Math.abs(u) * 0.5; if (best && best.score <= score) continue;
    const m = (v0 + v1) / 2, [x, z] = at(m); best = { x, z, yaw: f.yaw, s, c, y, h: (v1 - v0) / 2, hw: 1.8, r0, r1, score, lo: h(lo), track: smooth([at(v0 - r0 - 15, 0), at(v0 - r0 - 8, u * 0.6), at(v0 - r0 - 2), at(v0), at(v1), at(v1 + r1 + 2), at(v1 + r1 + 8, u * 0.6), at(v1 + r1 + 15, 0)]) };
  }
  return best;
}
// trodden earth around each house, so no grass grows through the floor and no tree through the roof
function clearYard(pm, h) {
  const [hw, hd] = HOUSE_SIZE[h.kind], r = Math.hypot(hw, hd) + (h.kind === 'haunted' ? 2 : h.kind === 'home' ? 8 : 4);
  const c = Math.round((h.z + HALF) / MCELL), cI = Math.round((h.x + HALF) / MCELL), n = Math.ceil(r / MCELL) + 2;
  for (let j = c - n; j <= c + n; j++) for (let i = cI - n; i <= cI + n; i++) {
    if (i < 0 || j < 0 || i >= M || j >= M) continue;
    const x = i * MCELL - HALF, z = j * MCELL - HALF, d = Math.hypot(x - h.x, z - h.z) + nz(x * 0.2, z * 0.2) * 1.5;
    const v = Math.round((1 - sm(r - 2.5, r, d)) * (h.kind === 'haunted' ? 200 : 235)), k = j * M + i;
    if (v > pm[k]) pm[k] = v;
  }
}
