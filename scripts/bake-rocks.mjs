// One Poly Haven scan (CC0; assets_src/preview/models/<id>) -> public/assets/rocks/<id>.glb: about 5,000 triangles a
// piece, one 1024 px colour map with the shade of its cracks painted in and greyed toward Himalayan gneiss, one relief map.
// One scan per run, so several can be baked at once:
//   printf '%s\n' rock_face_01 rock_face_02 ... | xargs -P 2 -n 1 node scripts/bake-rocks.mjs      (with no id: lists them)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { weld, simplify, prune, dedup, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { readdirSync, statSync } from 'node:fs';
const ROOT = new URL('..', import.meta.url).pathname;
// grey: how far the colour goes to grey; gain: brightness; tris: per piece; keep: only these pieces; size: map size
const SCANS = {
  rock_face_01: { grey: 0.6, gain: 1.05, tris: 5000 }, rock_face_02: { grey: 0.6, gain: 1, tris: 5000 }, namaqualand_cliff_01: { grey: 0.6, gain: 1.1, tris: 6000 },
  namaqualand_boulder_02: { grey: 0.6, gain: 1.05, tris: 4000 }, rock_moss_set_01: { grey: 0.15, gain: 1.3, tris: 3000, keep: /rock0[134]$/ },
  dead_tree_trunk_02: { grey: 0.15, gain: 1, tris: 4000 }, tree_stump_01: { grey: 0.1, gain: 1, tris: 3000 }, flower_gazania: { grey: 0, gain: 1.15, tris: 900, keep: /_[fgh]_LOD0$/, size: 512, sloppy: true },
};
const id = process.argv[2], c = SCANS[id]; if (!c) { console.log(Object.keys(SCANS).join('\n')); process.exit(id ? 1 : 0); }
sharp.concurrency(2); await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const dir = `${ROOT}assets_src/preview/models/${id}/`, doc = await io.read(dir + readdirSync(dir).find(f => f.endsWith('.gltf'))), root = doc.getRoot();
if (c.keep) for (const n of root.listNodes()) if (n.getMesh() && !c.keep.test(n.getName())) n.dispose();
await doc.transform(prune(), weld());
const report = [];
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) {
  const t0 = p.getIndices().getCount() / 3, idx = Uint32Array.from(p.getIndices().getArray()), pos = Float32Array.from(p.getAttribute('POSITION').getArray());
  if (t0 > c.tris) { const [o] = MeshoptSimplifier.simplify(idx, pos, 3, c.tris * 3, 0.05, []); p.setIndices(doc.createAccessor().setType('SCALAR').setArray(o).setBuffer(root.listBuffers()[0])); }
  report.push(`${m.getName()} ${t0 | 0}->${p.getIndices().getCount() / 3}`);
}
const px = c.size || 1024; doc.createExtension(EXTTextureWebP).setRequired(true);
for (const m of root.listMaterials()) {
  const col = m.getBaseColorTexture(), arm = m.getOcclusionTexture() || (/arm/.test(m.getMetallicRoughnessTexture()?.getURI() || '') ? m.getMetallicRoughnessTexture() : null), nor = m.getNormalTexture();
  const a = await sharp(Buffer.from(col.getImage())).removeAlpha().resize(px, px).raw().toBuffer(), ao = arm && await sharp(Buffer.from(arm.getImage())).removeAlpha().resize(px, px).raw().toBuffer();
  for (let i = 0; i < a.length; i += 3) {
    const l = 0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2], k = c.gain * (ao ? 0.55 + 0.45 * ao[i] / 255 : 1);
    a[i] = Math.min(255, (a[i] + (l * 1.0 - a[i]) * c.grey) * k); a[i + 1] = Math.min(255, (a[i + 1] + (l * 0.99 - a[i + 1]) * c.grey) * k); a[i + 2] = Math.min(255, (a[i + 2] + (l * 0.96 - a[i + 2]) * c.grey) * k);
  }
  col.setImage(await sharp(a, { raw: { width: px, height: px, channels: 3 } }).webp({ quality: 82 }).toBuffer()).setMimeType('image/webp').setURI('');
  nor?.setImage(await sharp(Buffer.from(nor.getImage())).removeAlpha().resize(px, px).webp({ quality: 85 }).toBuffer()).setMimeType('image/webp').setURI('');
  m.setOcclusionTexture(null).setMetallicRoughnessTexture(null).setRoughnessFactor(0.92).setMetallicFactor(0).setAlphaMode('OPAQUE');
}
await doc.transform(prune(), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
const out = `${ROOT}public/assets/rocks/${id}.glb`; await io.write(out, doc);
console.log(id, (statSync(out).size / 1024 | 0) + ' KB', report.join(', '));
