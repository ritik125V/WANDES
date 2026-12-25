// Three guns of the hills about 1970, original models made here: node scripts/weapons/make.mjs
//   revolver  a break-top six-shot service pattern, worn blueing, wooden grips    rifle  a bolt-action with a short telescope
//   shotgun   a side-by-side hammer gun, as farmers keep against boar
// Metres; the barrel along +z, up +y, the origin where the right hand closes. Empty nodes mark where things go: grip, support
// (the left hand), muzzle, sight, stow (what lies in the holster or against the back). Looks only: nothing here fires.
import * as THREE from 'three'; import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Document, NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'; import { quantize } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'; import { writeFileSync } from 'node:fs';
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const MAT = { steel: [[0.07, 0.075, 0.085], 0.38, 0.9], worn: [[0.2, 0.195, 0.185], 0.45, 0.9], wood: [[0.075, 0.03, 0.013], 0.5, 0], brass: [[0.5, 0.33, 0.12], 0.4, 1], glass: [[0.03, 0.04, 0.07], 0.05, 0.4], leather: [[0.07, 0.035, 0.018], 0.8, 0] };
let P; const V = (x, y) => new THREE.Vector2(x, y);
const add = (m, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))); (P[m] ||= []).push(g); };
// turned along z: [radius, z] pairs; and a flat shape in (z, y) given width across
const turn = (m, pts, x, y, seg = 20) => add(m, new THREE.LatheGeometry(pts.map(p => V(p[0], p[1])), seg), x, y, 0, Math.PI / 2);
const tube = (m, r, z0, z1, x, y, seg = 18, bore = 0) => turn(m, [[bore, z0], [r - 0.0008, z0], [r, z0 + 0.0008], [r, z1 - 0.0008], [r - 0.0008, z1], [bore, z1], ...(bore ? [[bore, z1 - 0.03], [0, z1 - 0.03]] : [])], x, y, seg);
const slab = (m, pts, w, bev = 0.0015, x = 0, curve = true) => { const s = new THREE.Shape(); if (curve) { s.moveTo(...pts[0]); s.splineThru([...pts.slice(1), pts[0]].map(p => V(...p))); } else { pts.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); s.closePath(); } const g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 5 }); g.translate(0, 0, -(w - 2 * bev) / 2); g.rotateY(-Math.PI / 2); add(m, g, x); };   // (shape x becomes z)
const screw = (x, y, z, r = 0.003) => add('worn', new THREE.CylinderGeometry(r, r, 0.0015, 10), x, y, z, 0, 0, Math.PI / 2);
// a stock: rings of an oval [z, y centre, half width, half height] along the gun
function loft(m, rings, seg = 18) { const pos = [], idx = []; for (const [z, y, w, h] of rings) for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = 0.86; pos.push(Math.sign(c) * Math.abs(c) ** q * w, y + Math.sign(s) * Math.abs(s) ** q * h, z); } const n = rings.length; for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg; idx.push(a, b, a + seg, b, b + seg, a + seg); } for (const [i, f] of [[0, 1], [n - 1, 0]]) { const c = pos.length / 3; pos.push(0, rings[i][1], rings[i][0]); for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg; f ? idx.push(c, b, a) : idx.push(c, a, b); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); add(m, g); }
const guard = (z, y, rz, ry, t = 0.0022, w = 0.008) => { const c = new THREE.EllipseCurve(0, 0, rz, ry, Math.PI, 2 * Math.PI), pts = c.getPoints(14); const g = new THREE.BoxGeometry(w, t, 1); g.dispose(); for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = a.distanceTo(b); add('steel', new THREE.BoxGeometry(w, t, l + 0.001), 0, y + (a.y + b.y) / 2, z + (a.x + b.x) / 2, -Math.atan2(b.y - a.y, b.x - a.x)); } };
const small = p => p.map(([z, y]) => [-0.012 + (z + 0.012) * 0.76, 0.03 + (y - 0.03) * 0.74]);
const GUNS = {
  revolver() {
    tube('steel', 0.0078, 0.062, 0.168, 0, 0.052, 20, 0.0046); slab('steel', [[0.058, 0.06], [0.166, 0.06], [0.166, 0.0625], [0.058, 0.0645]], 0.006, 0.0008, 0, false); slab('worn', [[0.156, 0.062], [0.165, 0.062], [0.163, 0.071], [0.159, 0.071]], 0.0025, 0.0005, 0, false);
    slab('steel', [[0.06, 0.034], [0.15, 0.04], [0.15, 0.046], [0.06, 0.046]], 0.009, 0.001, 0, false);   // (the rod's housing)
    slab('steel', [[0.062, 0.022], [0.062, 0.0665], [-0.006, 0.0665], [-0.022, 0.056], [-0.03, 0.03], [-0.02, 0.008], [0.02, 0.016]], 0.0135, 0.0015, 0, false);   // the frame
    turn('steel', [[0, 0.004], [0.0195, 0.004], [0.0208, 0.006], [0.0208, 0.05], [0.0195, 0.0525], [0, 0.0525]], 0, 0.041, 30);
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; add('worn', new THREE.CapsuleGeometry(0.0033, 0.02, 3, 8), Math.sin(a) * 0.0203, 0.041 + Math.cos(a) * 0.0203, 0.042, Math.PI / 2); add('brass', new THREE.CylinderGeometry(0.0056, 0.0056, 0.002, 14), Math.sin(a + 0.52) * 0.0128, 0.041 + Math.cos(a + 0.52) * 0.0128, 0.0032, Math.PI / 2); }
    slab('worn', [[-0.02, 0.05], [-0.012, 0.062], [-0.022, 0.082], [-0.037, 0.081], [-0.034, 0.076], [-0.029, 0.06]], 0.0075, 0.001); slab('worn', [[0.012, 0.016], [0.017, 0.016], [0.016, 0.002], [0.009, -0.007], [0.008, -0.004], [0.012, 0.004]], 0.005, 0.0008); guard(0.017, 0.015, 0.021, 0.026);
    slab('wood', small([[-0.012, 0.03], [-0.03, 0.036], [-0.042, 0.012], [-0.058, -0.03], [-0.07, -0.066], [-0.04, -0.078], [-0.024, -0.042], [-0.012, -0.006]]), 0.027, 0.005); slab('steel', small([[-0.008, 0.03], [-0.036, 0.042], [-0.049, 0.012], [-0.066, -0.03], [-0.08, -0.068], [-0.042, -0.086], [-0.021, -0.042], [-0.008, -0.006]]), 0.012, 0.001);
    add('worn', new THREE.TorusGeometry(0.008, 0.0016, 6, 16), 0, -0.056, -0.047, 0, Math.PI / 2); for (const s of [-1, 1]) { screw(s * 0.0136, -0.008, -0.034); screw(s * 0.0072, 0.026, 0.052); screw(s * 0.0072, 0.024, -0.014); }
    return { support: [0, -0.02, -0.03], muzzle: [0, 0.052, 0.168], sight: [0, 0.07, -0.005], stow: [0, 0.047, 0.03] };
  },
  rifle() {
    turn('steel', [[0.0038, 0.72], [0.0076, 0.72], [0.0082, 0.7185], [0.0095, 0.4], [0.0125, 0.21], [0.0155, 0.16], [0.0165, 0.13], [0.0165, -0.03], [0, -0.03]], 0, 0.052, 20); turn('steel', [[0.0038, 0.72], [0.0038, 0.69], [0, 0.69]], 0, 0.052, 14);
    loft('wood', [[-0.405, -0.038, 0.017, 0.058], [-0.395, -0.037, 0.0205, 0.063], [-0.3, -0.022, 0.0215, 0.054], [-0.2, -0.004, 0.0205, 0.041], [-0.11, 0.008, 0.0175, 0.027], [-0.055, 0.012, 0.017, 0.022], [-0.02, 0.02, 0.0195, 0.024], [0.03, 0.028, 0.0225, 0.022], [0.14, 0.032, 0.0225, 0.021], [0.26, 0.037, 0.0195, 0.018], [0.4, 0.041, 0.017, 0.0155], [0.43, 0.042, 0.0145, 0.0125], [0.437, 0.043, 0.008, 0.007]]);
    loft('steel', [[-0.411, -0.038, 0.0205, 0.0635], [-0.403, -0.038, 0.021, 0.0645]]); loft('steel', [[0.2, 0.035, 0.0215, 0.0205], [0.212, 0.0355, 0.0212, 0.0202]]); loft('steel', [[0.36, 0.04, 0.0185, 0.017], [0.372, 0.0405, 0.0182, 0.0168]]);
    tube('worn', 0.0085, -0.105, 0.03, 0, 0.055, 16); tube('worn', 0.0105, -0.118, -0.098, 0, 0.055, 16); add('worn', new THREE.CylinderGeometry(0.0042, 0.005, 0.052, 12), 0.026, 0.041, -0.03, 0, 0, 1.05); add('worn', new THREE.SphereGeometry(0.0095, 14, 10), 0.051, 0.027, -0.03);
    slab('steel', [[0.0, 0.006], [0.1, 0.01], [0.098, -0.006], [0.01, -0.012]], 0.021, 0.002, 0, false); guard(0.004, -0.004, 0.033, 0.03); slab('worn', [[0.006, 0], [0.011, 0], [0.009, -0.016], [0.001, -0.025], [0, -0.022], [0.005, -0.012]], 0.006, 0.0008);
    // the telescope, on two rings
    turn('steel', [[0, -0.115], [0.0165, -0.115], [0.0172, -0.112], [0.0172, -0.075], [0.0128, -0.055], [0.0128, 0.1], [0.0185, 0.135], [0.0185, 0.17], [0.0178, 0.173], [0.016, 0.173], [0.016, 0.168], [0, 0.168]], 0, 0.099, 24); add('glass', new THREE.CylinderGeometry(0.0158, 0.0158, 0.001, 24), 0, 0.099, 0.169, Math.PI / 2); add('glass', new THREE.CylinderGeometry(0.0135, 0.0135, 0.001, 24), 0, 0.099, -0.1155, Math.PI / 2);
    for (const z of [-0.03, 0.075]) { tube('worn', 0.0152, z - 0.007, z + 0.007, 0, 0.099, 20); slab('worn', [[z - 0.008, 0.066], [z + 0.008, 0.066], [z + 0.006, 0.088], [z - 0.006, 0.088]], 0.012, 0.001, 0, false); screw(0.0158, 0.099, z); } add('steel', new THREE.CylinderGeometry(0.0085, 0.0095, 0.013, 16), 0, 0.117, 0.022); add('steel', new THREE.CylinderGeometry(0.0085, 0.0095, 0.013, 16), 0.018, 0.099, 0.022, 0, 0, -Math.PI / 2);
    slab('steel', [[0.695, 0.058], [0.712, 0.058], [0.709, 0.074], [0.704, 0.074]], 0.003, 0.0005, 0, false); sling([[0.366, 0.02], [0.2, -0.05], [-0.05, -0.115], [-0.25, -0.13], [-0.33, -0.092]]);
    return { support: [0, 0.018, 0.25], muzzle: [0, 0.052, 0.72], sight: [0, 0.099, -0.17], stow: [0, 0.02, 0.12] };
  },
  shotgun() {
    for (const s of [-1, 1]) { turn('steel', [[0.009, 0.76], [0.0104, 0.76], [0.0108, 0.758], [0.0112, 0.4], [0.0135, 0.1], [0.0145, 0.045], [0, 0.045]], s * 0.0118, 0.05, 20); turn('steel', [[0.009, 0.76], [0.009, 0.72], [0, 0.72]], s * 0.0118, 0.05, 14); }
    slab('steel', [[0.05, 0.057], [0.75, 0.054], [0.75, 0.0575], [0.05, 0.0625]], 0.0075, 0.0008, 0, false); add('brass', new THREE.SphereGeometry(0.0022, 10, 8), 0, 0.0592, 0.746);
    slab('worn', [[0.048, 0.062], [0.048, 0.016], [0.0, 0.01], [-0.05, 0.006], [-0.06, 0.03], [-0.03, 0.05], [-0.005, 0.062]], 0.036, 0.003, 0, false);
    for (const s of [-1, 1]) { slab('worn', [[0.034, 0.045], [-0.036, 0.04], [-0.052, 0.024], [-0.03, 0.013], [0.034, 0.018]], 0.004, 0.0012, s * 0.0195); slab('steel', [[-0.012, 0.034], [-0.002, 0.05], [-0.01, 0.07], [-0.024, 0.078], [-0.021, 0.07], [-0.014, 0.056], [-0.02, 0.038]], 0.0055, 0.001, s * 0.0215); screw(s * 0.0222, 0.034, 0.018); screw(s * 0.0222, 0.024, -0.03); }
    slab('steel', [[-0.05, 0.053], [-0.012, 0.0635], [-0.012, 0.067], [-0.052, 0.058]], 0.007, 0.001, 0, false);
    for (const z of [0.004, -0.02]) slab('worn', [[z, 0.008], [z + 0.005, 0.008], [z + 0.003, -0.006], [z - 0.005, -0.014], [z - 0.006, -0.011], [z - 0.001, -0.004]], 0.005, 0.0008); guard(-0.006, 0.006, 0.037, 0.03);
    loft('wood', [[-0.385, -0.055, 0.018, 0.06], [-0.377, -0.054, 0.021, 0.0635], [-0.3, -0.036, 0.0215, 0.053], [-0.2, -0.012, 0.02, 0.037], [-0.12, 0.008, 0.0172, 0.0235], [-0.06, 0.022, 0.0175, 0.021], [-0.045, 0.026, 0.018, 0.021]]); loft('steel', [[-0.389, -0.055, 0.0205, 0.063], [-0.383, -0.055, 0.021, 0.064]]);
    loft('wood', [[0.055, 0.03, 0.019, 0.014], [0.1, 0.03, 0.0225, 0.016], [0.2, 0.034, 0.021, 0.013], [0.265, 0.038, 0.016, 0.009], [0.28, 0.04, 0.009, 0.005]]);
    return { support: [0, 0.018, 0.17], muzzle: [0, 0.05, 0.76], sight: [0, 0.066, -0.05], stow: [0, 0.02, 0.12] };
  },
};
function sling(pts) { const c = new THREE.CatmullRomCurve3(pts.map(([z, y]) => new THREE.Vector3(0, y, z))), p = c.getPoints(26); for (let i = 0; i < 26; i++) { const a = p[i], b = p[i + 1], l = a.distanceTo(b); add('leather', new THREE.BoxGeometry(0.024, 0.003, l + 0.002), 0, (a.y + b.y) / 2, (a.z + b.z) / 2, -Math.atan2(b.y - a.y, b.z - a.z)); } }
const rows = [];
for (const [id, make] of Object.entries(GUNS)) {
  P = {}; const at = make(), doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(id), root = doc.createNode(id); scene.addChild(root); let v = 0; const T = [0, 0, 0];
  for (const [k, list] of Object.entries(P)) {
    const g = mergeVertices(mergeGeometries(list), 1e-5), [c, r, m] = MAT[k], n = g.attributes.position.count, full = Uint32Array.from(g.index.array), pos = Float32Array.from(g.attributes.position.array); v += n;
    const cut = (q, e) => { const goal = Math.floor(full.length * q / 3) * 3; return MeshoptSimplifier.simplify(full, pos, 3, goal, e, ['Permissive', 'Prune'])[0]; }, levels = [full, cut(0.4, 0.02), cut(0.12, 0.08)], all = new Uint16Array(levels.reduce((s, l) => s + l.length, 0)); let o = 0; const lods = levels.map((l, i) => { all.set(l, o); T[i] += l.length / 3; const q = [o, l.length]; o += l.length; return q; });
    const mat = doc.createMaterial('gun_' + k).setBaseColorFactor([...c, 1]).setRoughnessFactor(r).setMetallicFactor(m), acc = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf);
    const pr = doc.createPrimitive().setMaterial(mat).setAttribute('POSITION', acc('VEC3', pos)).setAttribute('NORMAL', acc('VEC3', Float32Array.from(g.attributes.normal.array))).setIndices(acc('SCALAR', all)); root.addChild(doc.createNode(id + '_' + k).setMesh(doc.createMesh(id + '_' + k).addPrimitive(pr).setExtras({ lods })).setExtras({ lods }));
  }
  for (const [k, p] of Object.entries({ grip: [0, 0, 0], ...at })) root.addChild(doc.createNode(id + '_at_' + k).setTranslation(p));
  await doc.transform(quantize({ quantizePosition: 14 })); doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const b = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }).writeBinary(doc); writeFileSync(`public/assets/weapons/${id}.glb`, b); rows.push([id, v, ...T.map(Math.round), Object.keys(P).length, (b.length / 1024 | 0) + ' KB']);
}
console.log('gun, vertices, triangles by level, materials, file'); for (const r of rows) console.log(r.join('  '));
