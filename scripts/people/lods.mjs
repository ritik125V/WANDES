// Lower levels of detail for the townspeople: node scripts/people/lods.mjs
// Adds two shorter lists of triangles (about 45% and 16%) to each mesh of public/assets/people/*.glb (and three to the animals'), over the same points,
// after the full one; extras.lods = [[start, count], ...]. Points, weights, faces' expressions and pictures stay as they were.
// Safe to run again: a file that has its levels is left alone.
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'; import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'; import { readdirSync, statSync, writeFileSync } from 'node:fs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }); await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
let before = 0, after = 0, T = [0, 0, 0, 0];
for (const [DIR, cuts] of [['public/assets/people/', [[0.45, 0.03], [0.16, 0.1]]], ['public/assets/animals/', [[0.35, 0.02], [0.12, 0.05], [0.04, 0.2]]]]) for (const f of readdirSync(DIR).filter(f => f.endsWith('.glb') && !/^(chaiwala|Horse|Horse_White)\.glb$/.test(f))) {
  const doc = await io.read(DIR + f), size = statSync(DIR + f).size; let did = false;
  for (const node of doc.getRoot().listNodes()) { const mesh = node.getMesh(); if (!mesh) continue; const prims = mesh.listPrimitives(); if (prims.length !== 1 || mesh.getExtras().lods) continue; const p = prims[0], ix = p.getIndices(), P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), U = p.getAttribute('TEXCOORD_0'), n = P.getCount(), pos = new Float32Array(n * 3), at = new Float32Array(n * 5), v = [];
    for (let i = 0; i < n; i++) { P.getElement(i, v); pos.set(v.slice(0, 3), i * 3); N.getElement(i, v); at.set(v.slice(0, 3), i * 5); U.getElement(i, v); at.set(v.slice(0, 2), i * 5 + 3); }
    const full = Uint32Array.from(ix.getArray()), hair = /opacity|hair/.test(p.getMaterial().getName()), cut = (r, e) => { const goal = Math.floor(full.length * r / 3) * 3; let out = MeshoptSimplifier.simplifyWithAttributes(full, pos, 3, at, 5, [0.25, 0.25, 0.25, 0.5, 0.5], null, goal, e, [])[0]; if (out.length < goal * 1.5) return out;
      // (a mesh cut into scraps by its picture's seams hardly shrinks unless it may close over them)
      [out] = MeshoptSimplifier.simplifyWithAttributes(full, pos, 3, at, 5, [0.25, 0.25, 0.25, 0.5, 0.5], null, goal, e, ['Permissive', 'Prune']); if (out.length > goal * 2) console.log('  still', out.length / 3, 'for', goal / 3); return out; };
    const levels = hair ? [full, cut(0.6, 0.04), cut(0.35, 0.1)] : [full, ...cuts.map(c => cut(...c))], all = new Uint16Array(levels.reduce((s, l) => s + l.length, 0)); let o = 0; const lods = levels.map((l, k) => { all.set(l, o); T[k] += l.length / 3; const r = [o, l.length]; o += l.length; return r; });
    ix.setArray(all); mesh.setExtras({ ...mesh.getExtras(), lods }); node.setExtras({ ...node.getExtras(), lods }); did = true; }
  if (!did) continue; if (/animals/.test(DIR)) console.log(f, doc.getRoot().listMeshes().map(m => m.getExtras().lods?.map(l => l[1] / 3).join('/')).join('  ')); doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE }); const b = await io.writeBinary(doc); writeFileSync(DIR + f, b); before += size; after += b.length;
}
console.log('triangles by level', T.map(Math.round), 'files', (before / 1048576).toFixed(1), '->', (after / 1048576).toFixed(1), 'MB');
