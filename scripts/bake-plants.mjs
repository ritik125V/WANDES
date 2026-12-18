// Bakes the 3D near plants: the 16 variants of src/world/plantVariants.js built from the Poly Haven scans
// (assets_src/models), simplified with meshoptimizer, into public/assets/plants/plants.bin + plants.json,
// plus one small cut-out WebP per scan (the scans ship JPGs, so the leaf shapes are keyed off the black).
// Run: node scripts/bake-plants.mjs
import { NodeIO } from '@gltf-transform/core';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { TILES, PLANT_MODELS } from '../src/world/plantVariants.js';

const root = new URL('..', import.meta.url).pathname, OUT = root + 'public/assets/plants/';
mkdirSync(OUT, { recursive: true });
await MeshoptSimplifier.ready;
const io = new NodeIO(), docs = {};
const MAX_TRIS = 1400;      // per variant: about 1,000 plants near the camera stay around a million triangles

// column-major 4x4 helpers
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const T = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const RY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
const S = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];

const meta = [], chunks = []; let offset = 0;
const push = arr => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); const o = offset; chunks.push(b); offset += b.length; const pad = (4 - offset % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; } return o; };

for (let i = 0; i < TILES.length; i++) {
  const [id, parts, spread, yaw, rc] = TILES[i];
  const doc = docs[id] ||= await io.read(`${root}assets_src/models/${id}/${id}.gltf`);
  const nodes = doc.getRoot().listNodes().filter(n => n.getMesh());
  const match = (n, p) => n.getName().includes(p) || n.getParentNode?.()?.getName().includes(p);
  // same picking, spread and random turns as the sprite baker, so near and far plants agree
  let seed = i * 7 + 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const picked = parts.map(p => nodes.find(n => match(n, p))).filter(Boolean);
  const P = [], N = [], UV = [], IDX = [];
  for (const n of picked) {
    const px = spread ? (rnd() - 0.5) * 2 * spread : 0, pz = spread ? (rnd() - 0.5) * 2 * spread : 0, ry = rnd() * 6.28;
    const w = n.getWorldMatrix(), sx = Math.hypot(w[0], w[1], w[2]), sy = Math.hypot(w[4], w[5], w[6]), sz = Math.hypot(w[8], w[9], w[10]);
    const m = mul(RY(yaw), mul(T(px, 0, pz), mul(RY(ry), S(sx, sy, sz))));
    for (const prim of n.getMesh().listPrimitives()) {
      const pos = prim.getAttribute('POSITION').getArray(), nor = prim.getAttribute('NORMAL')?.getArray(), uv = prim.getAttribute('TEXCOORD_0').getArray();
      const ind = prim.getIndices()?.getArray() ?? Uint32Array.from({ length: pos.length / 3 }, (_, k) => k), base = P.length / 3;
      for (let k = 0; k < pos.length; k += 3) {
        const x = pos[k], y = pos[k + 1], z = pos[k + 2];
        P.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
        const a = nor ? nor[k] : 0, b = nor ? nor[k + 1] : 1, c = nor ? nor[k + 2] : 0;
        const nx = m[0] * a + m[4] * b + m[8] * c, ny = m[1] * a + m[5] * b + m[9] * c, nz = m[2] * a + m[6] * b + m[10] * c, l = Math.hypot(nx, ny, nz) || 1;
        N.push(nx / l, ny / l, nz / l);
      }
      for (let k = 0; k < uv.length; k++) UV.push(uv[k]);
      for (const v of ind) IDX.push(v + base);
    }
  }
  // stand the plant on its own origin: base at y = 0, centred in x and z
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let k = 0; k < P.length; k += 3) { x0 = Math.min(x0, P[k]); x1 = Math.max(x1, P[k]); y0 = Math.min(y0, P[k + 1]); y1 = Math.max(y1, P[k + 1]); z0 = Math.min(z0, P[k + 2]); z1 = Math.max(z1, P[k + 2]); }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  for (let k = 0; k < P.length; k += 3) { P[k] -= cx; P[k + 1] -= y0; P[k + 2] -= cz; }
  // simplify: keep leaf outlines (open borders) where the budget allows, otherwise let them go too
  const pos = Float32Array.from(P), src = Uint32Array.from(IDX), tris0 = src.length / 3;
  let idx = src;
  if (tris0 > MAX_TRIS) {
    [idx] = MeshoptSimplifier.simplify(src, pos, 3, MAX_TRIS * 3, 0.02, ['LockBorder']);
    if (idx.length / 3 > MAX_TRIS * 1.15) [idx] = MeshoptSimplifier.simplify(src, pos, 3, MAX_TRIS * 3, 0.05, []);
  }
  // drop vertices no triangle uses any more
  const remap = new Int32Array(pos.length / 3).fill(-1); let nv = 0;
  for (const v of idx) if (remap[v] < 0) remap[v] = nv++;
  const oP = new Float32Array(nv * 3), oN = new Int8Array(nv * 4), oUV = new Float32Array(nv * 2);
  for (let v = 0; v < remap.length; v++) { const r = remap[v]; if (r < 0) continue;
    for (let c = 0; c < 3; c++) { oP[r * 3 + c] = pos[v * 3 + c]; oN[r * 4 + c] = Math.round(N[v * 3 + c] * 127); }
    oUV[r * 2] = UV[v * 2]; oUV[r * 2 + 1] = UV[v * 2 + 1]; }
  const oI = nv < 65536 ? Uint16Array.from(idx, v => remap[v]) : Uint32Array.from(idx, v => remap[v]);
  meta.push({ model: id, recolor: rc, vertices: nv, indices: oI.length, index32: nv >= 65536,
    position: push(oP), normal: push(oN), uv: push(oUV), index: push(oI),
    size: [+(x1 - x0).toFixed(3), +(y1 - y0).toFixed(3), +(z1 - z0).toFixed(3)] });
  console.log(`variant ${i} ${id}: ${tris0} -> ${oI.length / 3} triangles, ${(y1 - y0).toFixed(2)} m tall`);
}
writeFileSync(OUT + 'plants.bin', Buffer.concat(chunks));
writeFileSync(OUT + 'plants.json', JSON.stringify(meta));

// textures: key the black background into alpha, bleed leaf colours outward (no dark fringes), 512 px WebP
for (const id of PLANT_MODELS) {
  const { data, info } = await sharp(`${root}assets_src/models/${id}/textures/${id}_diff_1k.jpg`).raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, ch = info.channels, px = Buffer.alloc(W * H * 4);
  let filled = new Uint8Array(W * H);
  for (let k = 0; k < W * H; k++) {
    const r = data[k * ch], g = data[k * ch + 1], b = data[k * ch + 2], m = Math.max(r, g, b);
    const a = Math.max(0, Math.min(1, (m - 14) / 16));
    px[k * 4] = r; px[k * 4 + 1] = g; px[k * 4 + 2] = b; px[k * 4 + 3] = Math.round(a * 255);
    filled[k] = m > 30 ? 1 : 0;
  }
  for (let pass = 0; pass < 16; pass++) {
    const next = filled.slice();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = y * W + x; if (filled[k]) continue;
      let r = 0, g = 0, b = 0, n = 0;
      for (const q of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1]) if (q >= 0 && filled[q]) { r += px[q * 4]; g += px[q * 4 + 1]; b += px[q * 4 + 2]; n++; }
      if (n) { px[k * 4] = r / n; px[k * 4 + 1] = g / n; px[k * 4 + 2] = b / n; next[k] = 1; }
    }
    filled = next;
  }
  await sharp(px, { raw: { width: W, height: H, channels: 4 } }).resize(512, 512).webp({ quality: 86, alphaQuality: 90 }).toFile(`${OUT}${id}.webp`);
  console.log('texture', id);
}
console.log('wrote public/assets/plants/');
