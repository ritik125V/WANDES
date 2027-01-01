// Loads the baked world (heights, water, masks, river) and answers queries about it.
import * as THREE from 'three';
import { clamp } from '../core/math.js';
import { levelStrips } from './strips.js';
import { levelBanks } from './bankSite.js';
import { easeBanks } from './easeBanks.js';
import { gradeOld } from './farRoads.js';
import { layOuter, outerH, outerWater, outerMask, mereDist } from './outer.js';
import { HALF, N, M, MCELL, H_OFF, H_SCALE, LAKE, HILL, hillLakeD, riverIndex } from './layout.js';

export const world = {
  H: null, WL: null, MASK: null, meta: null, river: null,
  heightTex: null, normalTex: null, maskTex: null, maskTex2: null,
};

export async function fetchWithProgress(urls, onProgress) {
  const totals = urls.map(() => 0), got = urls.map(() => 0);
  const report = () => { const t = totals.reduce((a, b) => a + b, 0); if (t) onProgress(got.reduce((a, b) => a + b, 0) / t); };
  return Promise.all(urls.map(async (u, i) => {
    const r = await fetch(u); if (!r.ok) throw new Error(`Could not load ${u} (${r.status})`);
    totals[i] = +r.headers.get('Content-Length') || 1e6;
    const rd = r.body.getReader(), parts = [];
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got[i] += value.length; report(); }
    return await new Blob(parts).arrayBuffer();
  }));
}

export async function loadWorld(onProgress) {
  const base = import.meta.env.BASE_URL + 'assets/world/';
  const [hb, wb, mb, mj, ob] = await fetchWithProgress([base + 'height.bin', base + 'water.bin', base + 'masks.bin', base + 'meta.json', base + 'outer.bin'], onProgress);
  const h16 = new Uint16Array(hb), H = new Float32Array(N * N);
  for (let k = 0; k < H.length; k++) H[k] = h16[k] / H_SCALE - H_OFF;
  levelStrips(H, N, HALF); levelBanks(H, N, HALF);
  world.meta = JSON.parse(new TextDecoder().decode(mj)); easeBanks(H, N, HALF, world.meta.hills); gradeOld(H, world.meta.hills);   // (the roads that go out to it: farRoads.js)
  layOuter(new Uint16Array(ob), H);   // (the country round it: outer.js)
  const w16 = new Uint16Array(wb), WL = new Float32Array(M * M);
  for (let k = 0; k < WL.length; k++) WL[k] = w16[k] ? w16[k] / H_SCALE - H_OFF : -1000;
  world.H = H; world.WL = WL; world.MASK = new Uint8Array(mb);
  const r = world.meta.river;
  world.river = { ...r, n: r.x.length, query: riverIndex(r.x, r.z) };
  buildTextures();
}

/** outside the old map, in the country round it? */
export const beyond = (x, z) => x > HALF || x < -HALF || z > HALF || z < -HALF;
export const hAt = (x, z) => {
  if (x > HALF || x < -HALF || z > HALF || z < -HALF) return outerH(x, z);
  const H = world.H, gx = clamp(x + HALF, 0, N - 1.001), gz = clamp(z + HALF, 0, N - 1.001), i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, k = j * N + i;
  return (H[k] * (1 - fx) + H[k + 1] * fx) * (1 - fz) + (H[k + N] * (1 - fx) + H[k + N + 1] * fx) * fz;
};
export const mIdx = (x, z) => clamp(Math.round((z + HALF) / MCELL), 0, M - 1) * M + clamp(Math.round((x + HALF) / MCELL), 0, M - 1);
export const waterAt = (x, z) => beyond(x, z) ? outerWater(x, z) : world.WL[mIdx(x, z)];
// mask channels: 0 grass, 1 flower, 2 bank, 3 snow, 4 hue, 5 forest, 6 river distance (m), 7 slope*100
export const mask = (x, z, ch) => beyond(x, z) ? outerMask(x, z, ch) : world.MASK[mIdx(x, z) * 8 + ch];
export function normalAt(x, z, out = new THREE.Vector3()) {
  return out.set(hAt(x - 1, z) - hAt(x + 1, z), 2, hAt(x, z - 1) - hAt(x, z + 1)).normalize();
}
export function nearestRiver(x, z) {
  const r = world.river; let best = 1e9, bi = 0;
  for (let i = 0; i < r.n; i += 2) { const dx = r.x[i] - x, dz = r.z[i] - z, d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } }
  return { i: bi, d: Math.sqrt(best), x: r.x[bi], z: r.z[bi] };
}
// (either lake: Naini Lake, or Megh Tal up at Meghtal, measured across its width, the near way)
export const lakeDist = (x, z) => Math.min(Math.hypot(x - LAKE.x, z - LAKE.z) - LAKE.r, hillLakeD(x, z) - HILL.r, mereDist(x, z));

function buildTextures() {
  const { H, MASK, WL } = world;
  // heights as a float texture (GPU grass and water depth)
  const ht = new THREE.DataTexture(H, N, N, THREE.RedFormat, THREE.FloatType);
  ht.minFilter = ht.magFilter = THREE.NearestFilter; ht.needsUpdate = true; world.heightTex = ht;
  // world-space normals for per-pixel terrain shading (independent of mesh LOD)
  const nd = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, l = H[j * N + Math.max(i - 1, 0)], rr = H[j * N + Math.min(i + 1, N - 1)], d = H[Math.max(j - 1, 0) * N + i], u = H[Math.min(j + 1, N - 1) * N + i];
    let nx = l - rr, ny = 2, nzz = d - u; const len = Math.hypot(nx, ny, nzz); nx /= len; ny /= len; nzz /= len;
    nd[k * 4] = (nx * 0.5 + 0.5) * 255; nd[k * 4 + 1] = (ny * 0.5 + 0.5) * 255; nd[k * 4 + 2] = (nzz * 0.5 + 0.5) * 255; nd[k * 4 + 3] = 255;
  }
  const nt = new THREE.DataTexture(nd, N, N, THREE.RGBAFormat); nt.minFilter = THREE.LinearMipmapLinearFilter; nt.magFilter = THREE.LinearFilter; nt.generateMipmaps = true; nt.needsUpdate = true; world.normalTex = nt;
  // masks: (grass, flower, bank, snow) and (forest, wet, slope, hue)
  const a = new Uint8Array(M * M * 4), b = new Uint8Array(M * M * 4);
  for (let k = 0; k < M * M; k++) {
    a[k * 4] = MASK[k * 8]; a[k * 4 + 1] = MASK[k * 8 + 1]; a[k * 4 + 2] = MASK[k * 8 + 2]; a[k * 4 + 3] = MASK[k * 8 + 3];
    b[k * 4] = MASK[k * 8 + 5]; b[k * 4 + 1] = WL[k] > -100 ? 255 : 0; b[k * 4 + 2] = MASK[k * 8 + 7]; b[k * 4 + 3] = MASK[k * 8 + 4] * 50;
  }
  const mk = (d, lin) => { const t = new THREE.DataTexture(d, M, M, THREE.RGBAFormat); t.minFilter = t.magFilter = lin ? THREE.LinearFilter : THREE.NearestFilter; t.needsUpdate = true; return t; };
  world.maskTex = mk(a, true); world.maskTex2 = mk(b, true); world.maskTexNear = mk(a, false); world.maskTex2Near = mk(b, false);
}
