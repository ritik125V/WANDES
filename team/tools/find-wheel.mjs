// Where the jeep's steering wheel is (it has no node of its own): connected pieces of the mesh that are flat rings,
// printed in the jeep's own space as src/world/jeeps.js sets it up.   node team/tools/find-wheel.mjs
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
await MeshoptDecoder.ready;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(new URL('../../public/assets/vehicles/jeep.glb', import.meta.url).pathname);
const meshes = [];
for (const n of doc.getRoot().listNodes()) if (n.getMesh()) {
  let nm = [], p = n; while (p && p.getName) { nm.push(p.getName()); p = p.getParentNode?.(); }
  const M = new THREE.Matrix4().fromArray(n.getWorldMatrix());
  for (const pr of n.getMesh().listPrimitives()) { const P = pr.getAttribute('POSITION'), v = [], e = []; for (let i = 0; i < P.getCount(); i++) { P.getElement(i, e); v.push(new THREE.Vector3(...e).applyMatrix4(M)); } meshes.push({ name: nm.join('<'), v, idx: pr.getIndices().getArray() }); }
}
const box = t => new THREE.Box3().setFromPoints(meshes.filter(m => t.test(m.name)).flatMap(m => m.v)), C = v => v.getCenter(new THREE.Vector3());
const c = C(box(/./)), l = C(box(/(^|<)HeadLights/)).sub(c), ry = Math.abs(l.x) > Math.abs(l.z) ? (l.x > 0 ? -Math.PI / 2 : Math.PI / 2) : (l.z > 0 ? 0 : Math.PI);
const X = new THREE.Matrix4().makeRotationY(ry), all = f => meshes.forEach(m => m.v.forEach(f)); all(v => v.applyMatrix4(X));
let b = box(/./); const s = 3.36 / (b.max.z - b.min.z); all(v => v.multiplyScalar(s)); b = box(/./);
const W = ['Front_LH', 'Front_RH', 'Rear_LH', 'Rear_RH'].map(n => box(new RegExp('(^|<)' + n))), g = Math.min(...W.map(w => w.min.y)), o = new THREE.Vector3(-(b.min.x + b.max.x) / 2, -g, -(C(W[0]).z + C(W[2]).z) / 2); all(v => v.add(o));
const f = v => v.toArray().map(x => +x.toFixed(3)).join(' ');
console.log('seats', f(box(/Seats/).min), '|', f(box(/Seats/).max), 'front wheels z', C(W[0]).z.toFixed(2));
for (const m of meshes) {
  const key = v => v.toArray().map(x => Math.round(x * 2000)).join(), id = new Map(), par = [], find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, vi = m.v.map(v => { const k = key(v); if (!id.has(k)) { id.set(k, par.length); par.push(par.length); } return id.get(k); });
  for (let i = 0; i < m.idx.length; i += 3) { const a = find(vi[m.idx[i]]); par[find(vi[m.idx[i + 1]])] = a; par[find(vi[m.idx[i + 2]])] = find(a); }
  const G = new Map(); m.v.forEach((v, i) => { const r = find(vi[i]); (G.get(r) || G.set(r, []).get(r)).push(v); });
  for (const P of G.values()) { const bb = new THREE.Box3().setFromPoints(P), z = bb.getSize(new THREE.Vector3()); if (P.length > 40 && z.x > 0.28 && z.x < 0.55 && bb.min.y > 0.6 && bb.max.y < 1.5 && Math.max(z.y, z.z) > 0.15 && Math.max(z.y, z.z) < 0.6) console.log(m.name.slice(0, 40), P.length, 'centre', f(C(bb)), 'size', f(z)); }
}
