// The horse: "Title Midnight - Rigged & Animated Western Horse" by Hoodbooger420, CC BY 4.0, downloaded (GLB, 2k) from
// https://sketchfab.com/3d-models/title-midnight-rigged-animated-western-horse-3802d005903c4a4d8d0d689367f77b15
// into downloads/. Baked for the game: turned to face +z, simplified, the gaits it needs, 1024 px WebP, meshopt.
// It comes in black only, and its texture is cut into thousands of scraps, so the coats are not painted there: the
// texture becomes a neutral grain, and COLOR_0 says what each vertex is (r: mane or tail, g: muzzle, b: hoof; the
// a: height over 2.3 m), from which animals.js colours every coat.
//   node scripts/bake-horse.mjs [path/to.glb]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample, simplifyPrimitive, weldPrimitive, meshopt } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), SRC = process.argv[2] || join(ROOT, 'downloads/title_midnight__rigged__animated_western_horse.glb'), OUT = join(ROOT, 'public/assets/animals/Horse_Real.glb');
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(SRC), R = doc.getRoot(), buf = R.listBuffers()[0];
const KEEP = { Idle_HeadTail: 1, Graze_Loop: 1, Harness_Walk: 1, Trot: 1, Gallop: 1, Rear: 1 };
for (const a of R.listAnimations()) if (!KEEP[a.getName()]) a.dispose();
const scene = R.listScenes()[0], turn = doc.createNode('Horse').setRotation([0, -Math.SQRT1_2, 0, Math.SQRT1_2]);
for (const n of scene.listChildren()) { scene.removeChild(n); turn.addChild(n); } scene.addChild(turn);
for (const node of R.listNodes()) {
  const mesh = node.getMesh(); if (!mesh) continue; const p = mesh.listPrimitives()[0], saddle = /Saddle/.test(p.getMaterial().getName());
  for (const s of p.listSemantics()) if (/TANGENT|TEXCOORD_[1-9]|COLOR/.test(s)) p.setAttribute(s, null);
  weldPrimitive(p, {});
  const pos = p.getAttribute('POSITION'), N = pos.getCount(), ix = p.getIndices();
  if (!saddle) {
    // what is mane: the tail and mane were cut into tiny scraps on the texture, the smooth body into big ones. So: the size
    // of the scrap each vertex is on, smoothed over its neighbours, and only where a horse has a mane
    const up = Int32Array.from({ length: N }, (_, i) => i), find = a => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }, P = i => pos.getElement(i, []);
    const uv = p.getAttribute('TEXCOORD_0'), seen = new Map(), at = new Map(), spot = new Int32Array(N); let S = 0;
    for (let i = 0; i < N; i++) { const q = P(i).map(x => Math.round(x * 5000)).join(), k = q + '|' + uv.getElement(i, []).map(x => Math.round(x * 8192)).join(); if (seen.has(k)) up[find(i)] = find(seen.get(k)); else seen.set(k, i); if (!at.has(q)) at.set(q, S++); spot[i] = at.get(q); }
    for (let t = 0; t < ix.getCount(); t += 3) { const a = ix.getScalar(t); up[find(ix.getScalar(t + 1))] = find(a); up[find(ix.getScalar(t + 2))] = find(a); }
    const area = new Float32Array(N), sub = (a, b) => a.map((x, k) => x - b[k]);
    for (let t = 0; t < ix.getCount(); t += 3) { const [a, b, c] = [0, 1, 2].map(k => P(ix.getScalar(t + k))), u = sub(b, a), v = sub(c, a); area[find(ix.getScalar(t))] += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; }
    let val = new Float32Array(S); const cnt = new Float32Array(S); for (let i = 0; i < N; i++) { val[spot[i]] += area[find(i)] < 0.0022 ? 1 : 0; cnt[spot[i]]++; } for (let i = 0; i < S; i++) val[i] /= cnt[i];
    for (let r = 0; r < 5; r++) { const n = val.slice(), c = new Float32Array(S).fill(1); for (let t = 0; t < ix.getCount(); t += 3) { const q = [0, 1, 2].map(k => spot[ix.getScalar(t + k)]); for (let k = 0; k < 3; k++) { n[q[k]] += val[q[(k + 1) % 3]]; c[q[k]]++; } } for (let i = 0; i < S; i++) val[i] = n[i] / c[i]; }
    const J = node.getSkin().listJoints().map(j => j.getName()), jn = p.getAttribute('JOINTS_0'), wt = p.getAttribute('WEIGHTS_0'), col = new Uint8Array(N * 4), w = [], j = []; let manes = 0;
    for (let i = 0; i < N; i++) {
      wt.getElement(i, w); jn.getElement(i, j); const v = P(i); let tail = 0, hoof = 0; w.forEach((x, k) => { const n = J[j[k]]; if (/^Tail/.test(n)) tail += x; if (/Hoof/.test(n)) hoof += x; });
      const mane = v[0] > 0.1 && v[0] < 1.02 && v[1] > 1.42 ? Math.max(0, Math.min(1, (val[spot[i]] - 0.45) / 0.25)) : 0, muzzle = v[0] > 1.0 && v[1] < 1.78 ? Math.max(0, Math.min(1, (1.8 - v[1]) / 0.2)) : 0; if (mane > 0.5) manes++;
      col.set([Math.max(mane, Math.max(0, Math.min(1, (tail - 0.72) / 0.22))) * 255, muzzle * 255, v[1] < 0.075 && hoof > 0.3 ? 255 : 0, Math.min(1, v[1] / 2.3) * 255], i * 4);
    } console.log('mane', manes, 'of', N);
    p.setAttribute('COLOR_0', doc.createAccessor().setType('VEC4').setArray(col).setNormalized(true).setBuffer(buf));
  }
  const t0 = ix.getCount() / 3; simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: saddle ? 0.3 : 0.5, error: saddle ? 0.004 : 0.003, lockBorder: false });
  console.log(p.getMaterial().getName(), t0, '->', p.getIndices().getCount() / 3);
}
for (const m of R.listMaterials()) {
  const saddle = /Saddle/.test(m.getName()), W = 1024;
  if (!saddle) {
    // the grain: brightness only, brought up to a middle grey
    const { data, info } = await sharp(Buffer.from(m.getBaseColorTexture().getImage())).resize(W, W).removeAlpha().raw().toBuffer({ resolveWithObject: true }), n = info.width * info.height, L = new Float32Array(n), out = Buffer.alloc(n * 3);
    for (let i = 0; i < n; i++) L[i] = Math.max(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]); const med = Float32Array.from(L).sort()[n >> 1]; console.log('median', med);
    for (let i = 0; i < n; i++) { const g = Math.max(90, Math.min(255, 200 * Math.pow(L[i] / med, 0.35))); out[i * 3] = out[i * 3 + 1] = out[i * 3 + 2] = g; }
    m.getBaseColorTexture().setImage(await sharp(out, { raw: { width: W, height: W, channels: 3 } }).webp({ quality: 82 }).toBuffer()).setMimeType('image/webp');
    m.setMetallicRoughnessTexture(null).setMetallicFactor(0).setRoughnessFactor(0.62);
  } else {
    m.getBaseColorTexture().setImage(await sharp(Buffer.from(m.getBaseColorTexture().getImage())).resize(W, W).webp({ quality: 82 }).toBuffer()).setMimeType('image/webp');
    m.getMetallicRoughnessTexture().setImage(await sharp(Buffer.from(m.getMetallicRoughnessTexture().getImage())).resize(512, 512).webp({ quality: 80 }).toBuffer()).setMimeType('image/webp');
  }
  m.setOcclusionTexture(null); m.setDoubleSided(!saddle);
  m.getNormalTexture().setImage(await sharp(Buffer.from(m.getNormalTexture().getImage())).resize(W, W).webp({ quality: 88 }).toBuffer()).setMimeType('image/webp');
}
const { EXTTextureWebP } = await import('@gltf-transform/extensions'); doc.createExtension(EXTTextureWebP).setRequired(true);
await doc.transform(resample(), prune(), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(OUT, doc); console.log(OUT, (statSync(OUT).size / 1024 | 0) + ' KB');
