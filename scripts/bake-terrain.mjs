// Offline terrain bake: base shape -> hydraulic + thermal erosion -> 1 m upsample with detail
// -> lake and river carving -> masks.   node scripts/bake-terrain.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { clamp, sm, lerp, rng, nz, fbm } from '../src/core/math.js';
import { buildHills } from './hills.mjs';
import { W, HALF, N, CELL, M, MCELL, PEAK, LAKE, VAL, LL, H_OFF, H_SCALE, RIVER_CTRL, HILL, base, hillShape, lakeCarve, hillLakeCarve, riverIndex, rAt } from '../src/world/layout.js';

const OUT = (process.env.OUT || join(new URL('..', import.meta.url).pathname, 'public/assets/world'));
mkdirSync(OUT, { recursive: true });
const t0 = Date.now(), log = m => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', m);

/* 1. base shape on the 2 m grid */
const E = new Float32Array(M * M);
for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) E[j * M + i] = base(-HALF + i * MCELL, -HALF + j * MCELL);
log('base shape');

/* 2. hydraulic erosion (droplets), on heights normalised by 400 m */
{
  const S = 400; for (let k = 0; k < E.length; k++) E[k] /= S;
  const inertia = 0.05, capF = 4, minCap = 0.01, depS = 0.3, eroS = 0.3, evap = 0.015, grav = 4, life = 40, R = 3;
  const bo = [], bw = []; let ws = 0;
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const d = Math.hypot(x, y); if (d <= R) { bo.push([x, y]); bw.push(1 - d / R); ws += 1 - d / R; } }
  for (let i = 0; i < bw.length; i++) bw[i] /= ws;
  const hg = (x, y) => {
    const ix = x | 0, iy = y | 0, u = x - ix, v = y - iy, k = iy * M + ix;
    const a = E[k], b = E[k + 1], c = E[k + M], d = E[k + M + 1];
    return [a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v, (b - a) * (1 - v) + (d - c) * v, (c - a) * (1 - u) + (d - b) * u];
  };
  const R0 = rng(99), DROPS = 900000, minH = 25 / S;
  for (let n = 0; n < DROPS; n++) {
    let x = 4 + R0() * (M - 9), y = 4 + R0() * (M - 9);
    if (E[(y | 0) * M + (x | 0)] < minH) continue;
    let dx = 0, dy = 0, speed = 1, water = 1, sed = 0;
    for (let l = 0; l < life; l++) {
      const ix = x | 0, iy = y | 0, u = x - ix, v = y - iy;
      const [h, gx, gy] = hg(x, y);
      dx = dx * inertia - gx * (1 - inertia); dy = dy * inertia - gy * (1 - inertia);
      const len = Math.hypot(dx, dy); if (len < 1e-9) break; dx /= len; dy /= len;
      x += dx; y += dy;
      if (x < 4 || y < 4 || x > M - 5 || y > M - 5) break;
      const dh = hg(x, y)[0] - h;
      const cap = Math.max(-dh * speed * water * capF, minCap);
      const k = iy * M + ix;
      if (sed > cap || dh > 0) {
        const amt = dh > 0 ? Math.min(dh, sed) : (sed - cap) * depS; sed -= amt;
        E[k] += amt * (1 - u) * (1 - v); E[k + 1] += amt * u * (1 - v); E[k + M] += amt * (1 - u) * v; E[k + M + 1] += amt * u * v;
      } else {
        const amt = Math.min((cap - sed) * eroS, -dh);
        for (let b = 0; b < bo.length; b++) { const kk = k + bo[b][1] * M + bo[b][0], w = amt * bw[b], dd = E[kk] < w ? E[kk] : w; E[kk] -= dd; sed += dd; }
      }
      speed = Math.sqrt(Math.max(0, speed * speed + dh * grav)); water *= 1 - evap;
    }
    if (n % 150000 === 0) log('erosion ' + Math.round(n / DROPS * 100) + '%');
  }
  for (let k = 0; k < E.length; k++) E[k] *= S;
  // thermal erosion: let material slide down where slopes exceed the talus angle
  const talus = Math.tan(40 * Math.PI / 180) * MCELL, T = new Float32Array(E.length);
  for (let it = 0; it < 24; it++) {
    T.fill(0);
    for (let j = 1; j < M - 1; j++) for (let i = 1; i < M - 1; i++) {
      const k = j * M + i, h = E[k];
      for (const o of [1, -1, M, -M]) { const d = h - E[k + o]; if (d > talus) { const m = (d - talus) * 0.12; T[k] -= m; T[k + o] += m; } }
    }
    for (let k = 0; k < E.length; k++) E[k] += T[k];
  }
  // high ground: rock slides off whatever the water left standing as needles, until no slope there
  // is steeper than the rock will hold (the big massif would otherwise keep thin spires)
  const talusHi = Math.tan(36 * Math.PI / 180) * MCELL;
  for (let it = 0; it < 90; it++) {
    T.fill(0);
    for (let j = 1; j < M - 1; j++) for (let i = 1; i < M - 1; i++) {
      const k = j * M + i, h = E[k]; if (h < 220) continue;
      for (const o of [1, -1, M, -M, M + 1, M - 1, -M + 1, -M - 1]) { const lim = (o === 1 || o === -1 || o === M || o === -M) ? talusHi : talusHi * 1.414, d = h - E[k + o]; if (d > lim) { const m = (d - lim) * 0.1; T[k] -= m; T[k + o] += m; } }
    }
    for (let k = 0; k < E.length; k++) E[k] += T[k];
  }
  log('erosion done');
}
// Meghtal's bowl (after the erosion: see hillShape)
for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) E[j * M + i] = hillShape(-HALF + i * MCELL, -HALF + j * MCELL, E[j * M + i]);

/* 3. 1 m heights: Catmull-Rom upsample + rock detail */
const H = new Float32Array(N * N);
{
  const cr = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
  const e = (i, j) => E[clamp(j, 0, M - 1) * M + clamp(i, 0, M - 1)];
  for (let j = 0; j < N; j++) {
    const gz = j / 2, jz = Math.floor(gz), tz = gz - jz;
    for (let i = 0; i < N; i++) {
      const gx = i / 2, ix = Math.floor(gx), tx = gx - ix;
      const r = [-1, 0, 1, 2].map(o => cr(e(ix - 1, jz + o), e(ix, jz + o), e(ix + 1, jz + o), e(ix + 2, jz + o), tx));
      let h = cr(r[0], r[1], r[2], r[3], tz);
      const x = -HALF + i, z = -HALF + j;
      const s = Math.hypot(e(ix + 1, jz) - e(ix - 1, jz), e(ix, jz + 1) - e(ix, jz - 1)) / (2 * MCELL);
      const rock = sm(0.5, 1.1, s) + sm(120, 200, h) * 0.5;
      h += fbm(x * 0.09, z * 0.09, 3) * (0.12 + 0.9 * rock) + (1 - Math.abs(nz(x * 0.035 + 3, z * 0.035))) * rock * 0.8;
      H[j * N + i] = h;
    }
  }
  log('upsampled to 1 m');
}
const hAt = (x, z) => { const gx = clamp(x + HALF, 0, N - 1.001), gz = clamp(z + HALF, 0, N - 1.001), i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, k = j * N + i; return (H[k] * (1 - fx) + H[k + 1] * fx) * (1 - fz) + (H[k + N] * (1 - fx) + H[k + N + 1] * fx) * fz; };

/* 4. lake */
const DL = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, r = lakeCarve(-HALF + i, -HALF + j, H[k]); H[k] = r.h; DL[k] = r.dl; }
// Meghtal's lake, high in the north-east
const DL2 = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, x = -HALF + i, z = -HALF + j; if (Math.hypot(x - HILL.x, z - HILL.z) > 200) { DL2[k] = 999; continue; } const r = hillLakeCarve(x, z, H[k]); H[k] = r.h; DL2[k] = r.dl; }
log('lakes');

/* 5. river: path, water level as a running minimum of the ground, then carve */
const curve = new THREE.CatmullRomCurve3(RIVER_CTRL.map(p => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal');
const RSTEP = 2, RP = curve.getSpacedPoints(Math.ceil(curve.getLength() / RSTEP)), RN = RP.length;
const RX = RP.map(p => p.x), RZ = RP.map(p => p.z), RLV = new Array(RN), RWD = RP.map((p, i) => lerp(4.2, 8.5, sm(0, 0.55, i / (RN - 1)))), RSP = new Array(RN);
{
  let m = 1e9;
  for (let i = 0; i < RN; i++) {
    let g = 1e9; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) g = Math.min(g, hAt(RX[i] + a, RZ[i] + b));
    m = Math.min(m, g - 1.1, m - 0.02); RLV[i] = Math.max(m, LL);
  }
  const tmp = RLV.slice();
  for (let i = 0; i < RN; i++) { let s = 0; for (let k = -3; k <= 3; k++) s += tmp[clamp(i + k, 0, RN - 1)]; RLV[i] = Math.min(s / 7, tmp[i] + 0.4); }
  for (let i = 0; i < RN; i++) RSP[i] = clamp((RLV[Math.max(0, i - 2)] - RLV[Math.min(RN - 1, i + 2)]) / (4 * RSTEP), 0, 1);
}
const rq = riverIndex(RX, RZ);
const WL = new Float32Array(M * M).fill(-1000), BANK = new Float32Array(M * M), RD = new Float32Array(M * M).fill(255);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = -HALF + i, z = -HALF + j, k = j * N + i, onM = !(i & 1) && !(j & 1), mk = (j >> 1) * M + (i >> 1);
  let h = H[k]; const inLake = DL[k] < LAKE.r;
  let bank = Math.max(1 - sm(LAKE.r - 4, LAKE.r + 9, DL[k]), 1 - sm(HILL.r - 3, HILL.r + 6, DL2[k])), wl = DL[k] < LAKE.r + 2 ? LL : DL2[k] < HILL.r + 1.5 ? HILL.lv : -1000, rd = 255;
  const q = rq(x, z);
  if (q) {
    const w = rAt(RWD, q.s), L = rAt(RLV, q.s), d = q.d; rd = d;
    if (d < w * 3.5) {
      if (d < w) { const t = d / w; h = Math.min(h, L + 0.35 - 2.4 * (1 - t * t)); wl = Math.max(wl, L); }
      else { const nh = lerp(L + 0.35 + (d - w) * 0.25, h, sm(w, w * 3.5, d)); h = inLake ? Math.min(h, nh) : nh; }
      bank = Math.max(bank, 1 - sm(w * 0.85, w * 1.6, d));
    }
  }
  H[k] = h;
  if (onM) { WL[mk] = wl; BANK[mk] = bank; RD[mk] = Math.min(255, rd); }
}
log('river');

/* 5b. the hill country: roads, the town, the village, treks */
const HILLS = buildHills(H, WL, RD, log), BUILT = HILLS.BUILT; delete HILLS.BUILT;

/* 6. summit platform */
let sx = PEAK.x, sz = PEAK.z, sh = -1;
for (let a = 0; a < 20000; a++) { const r = Math.sqrt(a / 20000) * 170, an = a * 2.39996, x = PEAK.x + Math.cos(an) * r, z = PEAK.z + Math.sin(an) * r, h = hAt(x, z); if (h > sh) { sh = h; sx = x; sz = z; } }
for (let j = Math.floor(sz + HALF - 20); j <= sz + HALF + 20; j++) for (let i = Math.floor(sx + HALF - 20); i <= sx + HALF + 20; i++) {
  const d = Math.hypot(-HALF + i - sx, -HALF + j - sz), k = j * N + i; H[k] = lerp(sh - 0.8 + nz(i * 0.3, j * 0.3) * 0.15, H[k], sm(6, 16, d));
}
log('summit at ' + sx.toFixed(1) + ',' + sz.toFixed(1) + ' h=' + sh.toFixed(1));

/* 7. masks on the 2 m grid */
const MASK = new Uint8Array(M * M * 8); // grass, flower, bank, snow, hue, forest, riverDist, slope*100
for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
  const mk = j * M + i, x = -HALF + i * MCELL, z = -HALF + j * MCELL, h0 = hAt(x, z);
  // (round Meghtal the land grows as it would ~45 m lower: grass and pines on its slopes, not bare rock)
  const h = h0 - 45 * (1 - sm(180, 320, Math.hypot(x - HILL.x, z - HILL.z)));
  const s = Math.hypot(hAt(x + 2, z) - hAt(x - 2, z), hAt(x, z + 2) - hAt(x, z - 2)) / 4;
  const n1 = nz(x * 0.01, z * 0.01);
  const snow = sm(185 + n1 * 25, 210 + n1 * 25, h) * (1 - sm(1.0, 1.5, s));
  const wet = WL[mk] > h0 - 0.05 ? 1 : 0;
  const grass = clamp((1 - sm(0.5, 0.85, s)) * (1 - sm(120, 185, h)) * (1 - BANK[mk] * 0.85) * (1 - wet) * (1 - snow) * (0.75 + 0.25 * nz(x * 0.05, z * 0.05)), 0, 1);
  const fz = 1 - sm(130, 290, Math.hypot(x - VAL.x, z - VAL.z) + nz(x * 0.008, z * 0.008) * 70);
  const patch = sm(-0.15, 0.45, nz(x * 0.018 + 5, z * 0.018));
  let f = fz * (0.15 + 0.85 * patch) * (1 - sm(0.3, 0.55, s));
  f += 0.35 * sm(55, 85, h) * (1 - sm(130, 160, h)) * patch * (1 - sm(0.4, 0.6, s));
  f = clamp(f * (1 - BANK[mk]) * (grass > 0.05 ? 1 : 0), 0, 1);
  f *= 1 - BUILT[mk];
  const hue = clamp(Math.floor((nz(x * 0.006 + 20, z * 0.006) * 0.5 + 0.5) * 5), 0, 4);
  const forest = sm(0.05, 0.35, fbm(x * 0.005 + 40, z * 0.005, 3)) * sm(8, 20, h) * (1 - sm(150, 190, h)) * (1 - f) * (1 - BUILT[mk]);
  const o = mk * 8;
  MASK[o] = grass * 255; MASK[o + 1] = f * 255; MASK[o + 2] = BANK[mk] * 255; MASK[o + 3] = snow * 255; MASK[o + 4] = hue; MASK[o + 5] = forest * 255; MASK[o + 6] = RD[mk]; MASK[o + 7] = clamp(s * 100, 0, 255);
}
log('masks');

/* 8. write */
const enc = v => clamp(Math.round((v + H_OFF) * H_SCALE), 1, 65535);
const HB = new Uint16Array(N * N); for (let k = 0; k < HB.length; k++) HB[k] = enc(H[k]);
const WB = new Uint16Array(M * M); for (let k = 0; k < WB.length; k++) WB[k] = WL[k] > -100 ? enc(WL[k]) : 0;
writeFileSync(join(OUT, 'height.bin'), Buffer.from(HB.buffer));
writeFileSync(join(OUT, 'water.bin'), Buffer.from(WB.buffer));
writeFileSync(join(OUT, 'masks.bin'), Buffer.from(MASK.buffer));
const r2 = a => a.map(v => Math.round(v * 100) / 100);
writeFileSync(join(OUT, 'meta.json'), JSON.stringify({ W, N, M, summit: { x: sx, z: sz, h: sh }, hills: HILLS, river: { step: RSTEP, x: r2(RX), z: r2(RZ), level: r2(RLV), width: r2(RWD), speed: RSP.map(v => Math.round(v * 1000) / 1000) } }));
log('wrote ' + OUT);
