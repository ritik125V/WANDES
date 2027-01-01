// Trees (EZ-Tree, MIT) with distant impostors, scanned Poly Haven rocks (CC0), and colliders.
import { STRIPS, onStrip } from './strips.js';
import { onBank } from './bankSite.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Tree } from '@dgreenheck/ez-tree';
import { MeshoptSimplifier } from 'meshoptimizer';
import { rng, clamp, sm, fbm } from '../core/math.js';
import { onFarRoad } from './farRoads.js';
import { onRail } from './rail.js';
import { world, hAt, mask, waterAt, lakeDist, beyond } from './data.js';
import { EDGE, kept } from './outerLand.js';
import { pathAt, gardenAt, fieldAt, land } from './landscape.js';
import { HALF } from './layout.js';
import { patchMaterial, matte } from './textures.js';
import { gate, none } from '../core/shadowGate.js';
import { skyUniforms } from './sky.js';
import { windShared, GLSL_WIND } from './wind.js';
import { bakeImpostors, impostorMesh, fillImpostors } from './impostors.js';
import { plainGeo } from '../core/geo.js';
import { VIEW } from '../core/viewdist.js';

// detail levels: full tree mesh, simplified mesh, then multi-angle impostor (world/impostors.js).
// Band limits in metres by the tree detail setting, Low .. Ultra.
const NEAR = [20, 30, 35, 50], MID = [90, 110, 120, 150];
let LOD0 = 35, LOD1 = 120;
const ROCK_FAR = 380, MAX0 = 260, MAX1 = 1400;
const colliders = new Map();
const addCollider = (x, z, r) => { const k = Math.floor(x / 10) + ',' + Math.floor(z / 10); if (!colliders.has(k)) colliders.set(k, []); colliders.get(k).push([x, z, r]); };
/* ---- rocks as things to walk on and against: a dome over each rock's footprint (radius r, highest point top).
   Where its surface is no more than a step above the feet, you stand on it; where it is higher, it stops you,
   sliding round it as round a trunk. ---- */
const rockGrid = new Map(), RG = 8;
function addRock(x, z, r, top) {
  for (let a = Math.floor((x - r) / RG); a <= Math.floor((x + r) / RG); a++) for (let b = Math.floor((z - r) / RG); b <= Math.floor((z + r) / RG); b++) {
    const k = a + ',' + b; if (!rockGrid.has(k)) rockGrid.set(k, []); rockGrid.get(k).push([x, z, r, top]);
  }
}
// (one scanned rock or fallen trunk put down on flat ground, solid as placeRocks makes them: the animation lab)
export async function addScan(scene, id, kind, x, z, s, ry = 0) {
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(import.meta.env.BASE_URL + 'assets/rocks/' + id + '.glb'); g.scene.updateMatrixWorld(true);
  let src = null; g.scene.traverse(o => { if (!src && o.isMesh) src = o; });
  const geo = plainGeo(src.geometry, src.matrixWorld); geo.computeBoundingBox(); const b = geo.boundingBox, size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), w = Math.max(size.x, size.z), hr = size.y / w;
  geo.translate(-c.x, -b.min.y, -c.z); geo.scale(1 / w, 1 / w, 1 / w);
  const m = new THREE.Mesh(geo, src.material), log = kind === 'trunk', sy = log ? s : s * (0.7 + hr * 0.6), y = hAt(x, z) - (log ? 0.08 : s * 0.12);
  m.position.set(x, y, z); m.rotation.y = ry; m.scale.set(s, sy, s); m.castShadow = m.receiveShadow = true; scene.add(m);
  if (log) for (let k = -2; k <= 2; k++) addRock(x + Math.cos(ry) * s * 0.2 * k, z - Math.sin(ry) * s * 0.2 * k, s * 0.13, y + s * hr * 0.75); else addRock(x, z, s * 0.46, y + sy * hr);
  return { mesh: m, top: y + sy * hr, r: log ? s * 0.13 : s * 0.46 };
}
// the rock surface at (x, z), or null: a dome from the ground at its edge to its top over its middle
function rockSurf(o, x, z) {
  const d = Math.hypot(x - o[0], z - o[1]); if (d >= o[2]) return null;
  const g = hAt(x, z); return g + (o[3] - g) * Math.sqrt(1 - (d / o[2]) ** 2);
}
// the highest rock surface under the feet at (x, z) that is no more than `step` above y (null: no rock there)
export function rockFloor(x, z, y, step = 0.5) {
  const l = rockGrid.get(Math.floor(x / RG) + ',' + Math.floor(z / RG)); if (!l) return null;
  let best = null;
  for (const o of l) { const s = rockSurf(o, x, z); if (s != null && s <= y + step && (best == null || s > best)) best = s; }
  return best;
}
// pushed out of any rock that stands higher than a step over the feet at p.y (body radius pr)
export function rockCollide(p, pr, step = 0.5) {
  const l = rockGrid.get(Math.floor(p.x / RG) + ',' + Math.floor(p.z / RG)); if (!l) return;
  for (const o of l) {
    if (o[3] <= p.y + step) continue;
    const dx = p.x - o[0], dz = p.z - o[1], d = Math.hypot(dx, dz);
    // (the body meets the dome where its surface is a step over the feet, not at the rock's full footprint)
    const g = hAt(o[0], o[1]), k = clamp((p.y + step - g) / Math.max(0.05, o[3] - g), 0, 0.98), rr = o[2] * Math.sqrt(1 - k * k), m = rr + pr * 0.6;
    if (d < m && d > 1e-3) { p.x = o[0] + dx / d * m; p.z = o[1] + dz / d * m; }
  }
}
// for a climb: the first rock straight ahead within reach whose top is over the knee. { top, enter, exit, stand }
export function rockClimbScan(x, z, y, dx, dz, reach = 1.6) {
  let best = null;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const l = rockGrid.get((Math.floor(x / RG) + a) + ',' + (Math.floor(z / RG) + b)); if (!l) continue;
    for (const o of l) {
      if (o[3] < y + 0.3) continue;
      const ox = o[0] - x, oz = o[1] - z, along = ox * dx + oz * dz, side = Math.abs(ox * dz - oz * dx);
      if (along <= 0 || side > o[2] * 0.7) continue;
      const half = Math.sqrt(o[2] * o[2] - side * side), enter = along - half;
      if (enter > reach || enter < -0.2) continue;
      if (!best || enter < best.enter) best = { top: o[3], enter: Math.max(0.05, enter), exit: along + half, stand: true, rock: true, cx: o[0], cz: o[1] };
    }
  }
  return best;
}
export function treeColliders(p, pr) {
  const cx = Math.floor(p.x / 10), cz = Math.floor(p.z / 10);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const l = colliders.get((cx + a) + ',' + (cz + b)); if (!l) continue;
    for (const [tx, tz, r] of l) { const dx = p.x - tx, dz = p.z - tz, d = Math.hypot(dx, dz), m = r + pr; if (d < m && d > 1e-3) { p.x = tx + dx / d * m; p.z = tz + dz / d * m; } }
  }
}
/** the trunks and the rocks within r of a place: fn(x, z, radius, top) */
export function trunksNear(x, z, r, fn) { for (let a = Math.floor((x - r) / 10); a <= Math.floor((x + r) / 10); a++) for (let b = Math.floor((z - r) / 10); b <= Math.floor((z + r) / 10); b++) { const l = colliders.get(a + ',' + b); if (l) for (const [tx, tz, tr] of l) if (Math.hypot(tx - x, tz - z) < r + tr) fn(tx, tz, tr, 1e3); } }
export function rocksNear(x, z, y, step, fn) { const l = rockGrid.get(Math.floor(x / RG) + ',' + Math.floor(z / RG)); if (l) for (const o of l) { if (o[3] <= y + step) continue; const g = hAt(o[0], o[1]), k = clamp((y + step - g) / Math.max(0.05, o[3] - g), 0, 0.98); fn(o[0], o[1], o[2] * Math.sqrt(1 - k * k), o[3]); } }
/** the top of some tree between r0 and r1 metres off, for a bird to sit in; null where there is none */
export function perch(p, r0, r1) { for (let k = 0; k < 14; k++) { const a = Math.random() * 6.283, r = r0 + Math.random() * (r1 - r0), l = colliders.get(Math.floor((p.x + Math.cos(a) * r) / 10) + ',' + Math.floor((p.z + Math.sin(a) * r) / 10)); if (!l?.length) continue; const [x, z] = l[Math.random() * l.length | 0]; return { x, y: hAt(x, z) + 7 + Math.random() * 5, z }; } return null; }
export function treesNear(x, z) { let n = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const l = colliders.get((Math.floor(x / 10) + a) + ',' + (Math.floor(z / 10) + b)); if (l) n += l.length; } return n; }

const WIND = /* glsl */`
  #ifdef USE_INSTANCING
  vec2 ip=vec2(instanceMatrix[3][0],instanceMatrix[3][2]);
  #else
  vec2 ip=vec2(0.0);
  #endif
  float hgt=max(position.y,0.0);
  float sway=hgt*hgt*0.012*uWind;
  float ph=uTime*0.9+ip.x*0.07+ip.y*0.05;
  // the shared wind: a lean downwind that grows as a gust passes, and a smaller sway about it
  // (instances are placed in world space: their own frame's x and z are the world's, give or take their turn)
  float gst=windGust(ip,uTime);
  vec2 wl=uWindDir*(0.35+1.1*gst)*sway;
  transformed.x+=wl.x+sin(ph)*sway*0.45+sin(ph*2.3)*sway*0.15;
  transformed.z+=wl.y+cos(ph*0.8)*sway*0.3;
`;
const LEAF_FLUTTER = /* glsl */`
  transformed+=normal*sin(uTime*5.0+position.x*3.0+position.z*2.0+ip.x)*0.0025*uWind*uv.y;
`;
export const windU = { uTime: { value: 0 }, uWind: { value: 1 } };

const flora = { variants: [], rocks: [], trees: [], rockList: [] };

// Fewer triangles, same silhouette (meshoptimizer keeps the shape within targetError of the mesh size).
function simplifyGeo(g, ratio, err = 0.01) {
  const idx = g.index ? new Uint32Array(g.index.array) : new Uint32Array(g.attributes.position.count).map((_, i) => i);
  const P = g.attributes.position, pos = new Float32Array(P.count * 3);   // accessor read: handles quantized and interleaved buffers
  for (let i = 0; i < P.count; i++) { pos[i * 3] = P.getX(i); pos[i * 3 + 1] = P.getY(i); pos[i * 3 + 2] = P.getZ(i); }
  const target = Math.max(3, Math.floor(idx.length * ratio / 3) * 3);
  const [out] = MeshoptSimplifier.simplify(idx, pos, 3, target, err, ['LockBorder']);
  const ng = g.clone(); ng.setIndex(new THREE.BufferAttribute(out, 1)); return ng;
}
// Keeps one leaf card in `keep`, enlarged so the crown stays as full from a distance.
function thinLeaves(g, vertsPerLeaf, keep, grow) {
  const P = g.attributes.position, Nn = g.attributes.normal, UV = g.attributes.uv, leaves = P.count / vertsPerLeaf;
  const pos = [], nor = [], uv = [], idx = [];
  for (let l = 0; l < leaves; l += keep) {
    let cx = 0, cy = 0, cz = 0; const b = l * vertsPerLeaf;
    for (let k = 0; k < vertsPerLeaf; k++) { cx += P.getX(b + k); cy += P.getY(b + k); cz += P.getZ(b + k); }
    cx /= vertsPerLeaf; cy /= vertsPerLeaf; cz /= vertsPerLeaf;
    const base = pos.length / 3;
    for (let k = 0; k < vertsPerLeaf; k++) {
      pos.push(cx + (P.getX(b + k) - cx) * grow, cy + (P.getY(b + k) - cy) * grow, cz + (P.getZ(b + k) - cz) * grow);
      nor.push(Nn.getX(b + k), Nn.getY(b + k), Nn.getZ(b + k)); uv.push(UV.getX(b + k), UV.getY(b + k));
    }
    for (let q = 0; q < vertsPerLeaf / 4; q++) { const i = base + q * 4; idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  }
  const ng = new THREE.BufferGeometry();
  ng.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ng.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); ng.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  ng.setIndex(idx); return ng;
}

function treeMaterials(tree, csm) {
  const bm = tree.branchesMesh.material, lm = tree.leavesMesh.material;
  const bark = new THREE.MeshStandardMaterial({ map: bm.map, normalMap: bm.normalMap, roughnessMap: bm.roughnessMap, aoMap: bm.aoMap, color: bm.color, roughness: 1 });
  const leaf = new THREE.MeshStandardMaterial({ map: lm.map, color: lm.color, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.75, metalness: 0 });
  for (const [m, leafy] of [[bark, false], [leaf, true]]) {
    csm?.setupMaterial(m);
    patchMaterial(m, leafy ? 'leaf' : 'bark', s => {
      matte(s);
      Object.assign(s.uniforms, windU, windShared, { sunDir: skyUniforms.sunDir, sunCol: skyUniforms.sunCol });
      s.vertexShader = 'uniform float uTime; uniform float uWind;\n' + GLSL_WIND + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + WIND + (leafy ? LEAF_FLUTTER : ''));
      if (leafy) {
        // light passing through leaves when looking toward the sun
        s.fragmentShader = 'uniform vec3 sunDir; uniform vec3 sunCol;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          vec3 Vw=normalize(vViewPosition); vec3 Sv=normalize((viewMatrix*vec4(sunDir,0.0)).xyz);
          totalEmissiveRadiance+=diffuseColor.rgb*sunCol*pow(max(dot(Vw,Sv),0.0),6.0)*1.4;`);
      }
    });
  }
  return { bark, leaf };
}

// The trees of the Kumaon / Garhwal hills, by height (a map height of 0 is ~1340 m, 300 is ~1640 m,
// squeezed: the real bands run from ~1000 m to the tree line at ~3300 m):
//   chir pine on the low, sunny, south-facing slopes: tall, sparse, long pale needles, red-brown bark
//   banj oak and red-flowering rhododendron in the middle band
//   deodar (blue-grey, dense, drooping) and dark fir higher up
//   birch near the tree line
const VARIANTS = [
  { preset: 'Pine Large', h: [20, 30], kind: 'chir', seed: 23, tweak: o => { o.leaves.count = 11; o.leaves.size = 3.3; o.leaves.tint = 0xd2dd96; o.bark.tint = 0xe0b48e; o.branch.start[1] = 0.5; } },
  { preset: 'Pine Medium', h: [18, 28], kind: 'deodar', seed: 11, tweak: o => { o.leaves.count = 24; o.leaves.size = 2.3; o.leaves.tint = 0x86a39a; o.branch.angle[1] = 138; o.bark.tint = 0x9a8a80; } },
  { preset: 'Pine Small', h: [9, 15], kind: 'fir', seed: 37, tweak: o => { o.leaves.tint = 0x7a9478; } },
  { preset: 'Oak Medium', h: [9, 14], kind: 'oak', seed: 13, tweak: o => { o.leaves.tint = 0xa4b494; o.bark.tint = 0xb0aaa0; } },
  { preset: 'Ash Small', h: [5, 8], kind: 'rhodo', seed: 29, tweak: o => { o.leaves.tint = 0xe05a48; o.leaves.size = 1.6; o.leaves.count = Math.round(o.leaves.count * 1.4); o.bark.tint = 0x9a7a66; } },
  { preset: 'Aspen Medium', h: [10, 15], kind: 'birch', seed: 5, leaves: { count: 30, size: 2.2 }, tweak: o => { o.bark.type = 'birch'; o.leaves.tint = 0xd8e4a0; } },
  { preset: 'Ash Medium', h: [10, 15], kind: 'ash', seed: 9 },
];
// which tree grows here: by height, and by which way the slope faces (chir likes the sunny south side)
function treeKind(h, south, R) {
  const r = R();
  if (h < 55) return south > 0.15 || r < 0.55 ? 'chir' : r < 0.8 ? 'oak' : 'rhodo';
  if (h < 85) return r < 0.3 && south > 0 ? 'chir' : r < 0.72 ? 'oak' : 'rhodo';
  if (h < 125) return r < 0.35 ? 'oak' : r < 0.5 ? 'rhodo' : r < 0.85 ? 'deodar' : 'fir';
  if (h < 165) return r < 0.6 ? 'deodar' : r < 0.9 ? 'fir' : 'birch';
  return r < 0.55 ? 'birch' : 'fir';
}

export async function buildFlora(scene, renderer, csm, onProgress, level = 2) {
  // (by what is seen of them, not by how far the view goes: at 140 m a full tree's 15,000 triangles were a dot each, and on Cinematic they went that far)
  LOD0 = NEAR[level] * Math.min(VIEW.k, 1.2); LOD1 = MID[level] * Math.min(VIEW.k, 1.4);
  await MeshoptSimplifier.ready;
  // tree variants
  for (const [vi, v] of VARIANTS.entries()) {
    const t = new Tree(); t.loadPreset(v.preset); t.options.seed = v.seed; if (v.leaves) Object.assign(t.options.leaves, v.leaves); v.tweak?.(t.options); t.generate();
    await waitTextures([t.branchesMesh.material.map, t.leavesMesh.material.map]);
    const box = new THREE.Box3().setFromObject(t), hh = box.max.y - box.min.y, k = 1 / hh;
    const bg = t.branchesMesh.geometry.clone().scale(k, k, k), lg = t.leavesMesh.geometry.clone().scale(k, k, k);
    // EZ-Tree leaf normals point any way; bend them up/outward for soft canopy lighting
    const ln = lg.attributes.normal, lp = lg.attributes.position;
    for (let i = 0; i < ln.count; i++) { const x = lp.getX(i), y = lp.getY(i) - 0.6, z = lp.getZ(i), l = Math.hypot(x, y, z) || 1; ln.setXYZ(i, x / l * 0.7 + 0, y / l * 0.7 + 0.5, z / l * 0.7); }
    const mats = treeMaterials(t, csm);
    const width = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * k;
    const grp = new THREE.Group(); grp.add(new THREE.Mesh(bg, mats.bark), new THREE.Mesh(lg, mats.leaf));
    const vpl = t.options.leaves.billboard === 'double' ? 8 : 4;
    // the simplified tree keeps one leaf card in four, enlarged: less overdraw at mid distance
    const bg1 = simplifyGeo(bg, 0.22, 0.004), lg1 = thinLeaves(lg, vpl, 4, 1.75);
    // the trunk's real thickness, for its collider: its lowest rings (the bottom 10% of a tree of height 1; the
    // rings are metres apart), near the middle (not a low branch). Before, every trunk was a guess, 0.35 m + 1.2% of the height, and with the body's
    // own width you stopped up to a metre short of the bark
    const bp = bg.attributes.position; let y0 = Infinity, tr = 0;
    for (let i = 0; i < bp.count; i++) y0 = Math.min(y0, bp.getY(i));
    for (let i = 0; i < bp.count; i++) { const y = bp.getY(i) - y0, r = Math.hypot(bp.getX(i), bp.getZ(i)); if (y < 0.1 && r < 0.04) tr = Math.max(tr, r); }
    flora.variants.push({ ...v, vi, bg, lg, bg1, lg1, mats, width, grp, trunk: tr || 0.02, c0: [], c1: [] });
    onProgress?.((vi + 1) / (VARIANTS.length + 2));
  }
  // photograph every tree type from 64 directions for the far impostors
  const baked = bakeImpostors(renderer, flora.variants.map(v => ({ group: v.grp, barkMap: v.mats.bark.map, barkColor: v.mats.bark.color, leafMap: v.mats.leaf.map, leafColor: v.mats.leaf.color })));
  placeTrees(level);
  const total = flora.variants.reduce((a, v) => a + v.list.length, 0);
  flora.imp = impostorMesh(baked, total, csm); flora.imp.name = 'trees-far'; flora.imp.renderOrder = 0.6; scene.add(flora.imp);
  // mid-distance trees cast their shadows as impostor cards instead of thousands of leaf cards
  flora.impShadow = impostorMesh(baked, total, csm, { shadowOnly: true }); flora.impShadow.name = 'trees-mid'; scene.add(flora.impShadow);
  gate(flora.impShadow, csm, { view: none, near: m => skyUniforms.sunDir.value.y > 0.3 ? m.userData.mid : m.userData.n, wide: m => m.userData.n });   // (a shadow only: drawn in the view it wrote nothing, and the driver refused it each frame)
  // (far trees: only those near enough for the shadow maps to reach; the sharp map near you only at a low sun, when shadows are long)
  // (they too throw it by the mesh above: the pictures themselves are only those before you)
  flora.imp.castShadow = false; flora.csm = csm;
  flora.far = []; flora.farther = []; flora.mid = []; flora.ahead = [];
  for (const v of flora.variants) {
    v.bark0 = new THREE.InstancedMesh(v.bg, v.mats.bark, MAX0); v.leaf0 = new THREE.InstancedMesh(v.lg, v.mats.leaf, MAX0);
    v.bark1 = new THREE.InstancedMesh(v.bg1, v.mats.bark, MAX1); v.leaf1 = new THREE.InstancedMesh(v.lg1, v.mats.leaf, MAX1);
    for (const m of [v.bark0, v.leaf0, v.bark1, v.leaf1]) { const near = m === v.bark0 || m === v.leaf0; m.name = near ? 'trees-near' : 'trees-mid'; m.count = 0; m.castShadow = near; m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
    // near trees: every leaf in the sharp shadow map; in the wide ones, whose dots are 10 cm and more, a quarter of the
    // leaves, larger (the shape the mid-distance trees have). It shares leaf0's places.
    if (csm) {
      const w = v.leafW = new THREE.InstancedMesh(v.lg1, v.mats.leaf, 1); w.instanceMatrix = v.leaf0.instanceMatrix; w.name = 'trees-near'; w.count = 0; w.castShadow = true; w.frustumCulled = false; scene.add(w);
      gate(v.leaf0, csm, { wide: none }); gate(w, csm, { view: none, near: none, wide: m => m.userData.n });
      const b = v.barkW = new THREE.InstancedMesh(v.bg1, v.mats.bark, 1); b.instanceMatrix = v.bark0.instanceMatrix; b.name = 'trees-near'; b.count = 0; b.castShadow = true; b.frustumCulled = false; scene.add(b);   // (and the simpler trunk)
      gate(v.bark0, csm, { wide: none }); gate(b, csm, { view: none, near: none, wide: m => m.userData.n });
    }
  }
  // rocks
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), base = import.meta.env.BASE_URL + 'assets/rocks/';
  // (crag: a slab of cliff for steep ground, its open back turned into the hill; trunk and stump: the forest floor)
  const SCANS = [['rock_07'], ['rock_09'], ['boulder_01'], ['rock_moss_set_02'], ['namaqualand_boulder_02'], ['rock_moss_set_01'],
    ['rock_face_01', 'crag'], ['rock_face_02', 'crag'], ['namaqualand_cliff_01', 'crag'], ['dead_tree_trunk_02', 'trunk'], ['tree_stump_01', 'stump']];
  const files = await Promise.all(SCANS.map(([id]) => loader.loadAsync(base + id + '.glb')));
  for (const [si, g] of files.entries()) {
    const kind = SCANS[si][1] || 'stone';
    g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      const geo = plainGeo(o.geometry, o.matrixWorld); geo.computeBoundingBox();
      const b = geo.boundingBox, size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      geo.translate(-c.x, -b.min.y, -c.z); const s = 1 / Math.max(size.x, size.z); geo.scale(s, s, s);
      const tris = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
      if (tris > 6000) { const sg = simplifyGeo(geo, 5000 / tris, 0.05); geo.setIndex(sg.index); }
      const mat = o.material; mat.envMapIntensity = 1; csm?.setupMaterial(mat);
      // which way an open-backed slab faces: the sum of its triangles' areas times normals
      let face = 0;
      if (kind === 'crag') {
        const P = geo.attributes.position, ix = geo.index.array, a = new THREE.Vector3(), b2 = new THREE.Vector3(), c2 = new THREE.Vector3(), sum = new THREE.Vector3();
        for (let k = 0; k < ix.length; k += 3) { a.fromBufferAttribute(P, ix[k]); b2.fromBufferAttribute(P, ix[k + 1]).sub(a); c2.fromBufferAttribute(P, ix[k + 2]).sub(a); sum.add(b2.cross(c2)); }
        face = Math.atan2(sum.x, sum.z);
      }
      // farther off: the same shape in a tenth of the triangles
      const n1 = geo.index.count / 3, geo1 = n1 > 700 ? simplifyGeo(geo, 500 / n1, 0.2) : geo;
      flora.rocks.push({ geo, geo1, mat, kind, face, depth: size.z / Math.max(size.x, size.z), hRatio: size.y / Math.max(size.x, size.z) });
    });
  }
  onProgress?.(1);
  placeRocks(scene);
}

function waitTextures(list) {
  return Promise.all(list.filter(Boolean).map(t => new Promise(r => { if (t.image && (t.image.complete || t.image.width)) r(); else { const i = setInterval(() => { if (t.image && (t.image.complete || t.image.width)) { clearInterval(i); r(); } }, 30); setTimeout(() => { clearInterval(i); r(); }, 8000); } })));
}

const _o = new THREE.Object3D();
// trees are only turned about the vertical axis: the impostor shader relies on it
function treeRec(x, y, z, s, ry, v) {
  _o.position.set(x, y, z); _o.rotation.set(0, ry, 0); _o.scale.setScalar(s); _o.updateMatrix();
  return { x, y, z, s, v, m: Float32Array.from(_o.matrix.elements) };
}
const trunkR = (v, sc) => Math.max(0.1, v.trunk * sc + 0.03);   // (the bark as drawn, and a little for its roughness)
const OUTER_TREES = [7000, 16000, 28000, 38000], SEEN = 2300;   // (by the tree setting; and how far off any tree is drawn at all)
function placeTrees(level = 2) {
  const R = rng(2024), byKind = k => flora.variants.filter(v => v.kind === k);
  const pines = [...byKind('chir'), ...byKind('deodar')], leafy = [...byKind('oak'), ...byKind('ash'), ...byKind('rhodo')];
  const KIND = {}; for (const v of flora.variants) (KIND[v.kind] ||= []).push(v);
  const southOf = (x, z) => { const gz = hAt(x, z + 4) - hAt(x, z - 4), gx = hAt(x + 4, z) - hAt(x - 4, z), l = Math.hypot(gx, gz); return l < 0.4 ? 0 : -gz / l; };   // +1 when the slope faces south (+z)
  for (const v of flora.variants) v.list = [];
  let count = 0;
  // the benches at the viewpoints: a tree beside some, and nothing growing across the view
  const benches = land.hills?.benches || [];
  const inView = (x, z) => benches.some(b => { const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz); return d < 3 || (d < 55 && (dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw)) / d > 0.75); });
  for (const b of benches) if (b.tree) {
    const [x, z] = b.tree, h = hAt(x, z), set = h > 70 ? pines : leafy.length ? leafy : pines;
    const v = set[Math.floor(R() * set.length)], sc = v.h[0] + (v.h[1] - v.h[0]) * (0.45 + R() * 0.3);
    v.list.push(treeRec(x, h - 0.15, z, sc, R() * 6.283, v.vi)); addCollider(x, z, trunkR(v, sc)); count++;
  }
  for (let t = 0; t < 140000 && count < 5200; t++) {
    const x = (R() * 2 - 1) * (HALF - 40), z = (R() * 2 - 1) * (HALF - 40), h = hAt(x, z);
    const forest = mask(x, z, 5) / 255, slope = mask(x, z, 7) / 100, flower = mask(x, z, 1) / 255, bank = mask(x, z, 2) / 255;
    if (pathAt(x, z) > 0.15 || fieldAt(x, z) > 0.1 || inView(x, z) || h < 6 || h > 200 || slope > 0.95 || flower > 0.15 || bank > 0.05 || waterAt(x, z) > -100 || mask(x, z, 6) < 9 || mask(x, z, 3) > 60) continue;
    const want = forest > 0.25 ? 0.9 * forest : h > 25 ? 0.05 : 0.008;
    if (R() > want) continue;
    const set = KIND[treeKind(h, southOf(x, z), R)] || pines, v = set[Math.floor(R() * set.length)], sc = (v.h[0] + R() * (v.h[1] - v.h[0])) * (h > 150 ? 0.8 : 1);
    if (STRIPS.some(S => onStrip(S, x, z, 4)) || onBank(x, z, 3)) continue;   // (none through an aeroplane. Tested last, so that every other tree stands where it stood)
    v.list.push(treeRec(x, hAt(x, z) - 0.15, z, sc, R() * 6.283, v.vi)); addCollider(x, z, trunkR(v, sc)); count++;
  }
  for (let t = 0; t < 80000 && count < 6000; t++) {
    const x = (R() * 2 - 1) * 520, z = (R() * 2 - 1) * 520, h = hAt(x, z), rd = mask(x, z, 6), fl = mask(x, z, 1) / 255;
    if (pathAt(x, z) > 0.15 || fieldAt(x, z) > 0.1 || inView(x, z) || gardenAt(x, z) > 0.1 || h > 70 || mask(x, z, 7) > 50 || fl > 0.35 || mask(x, z, 2) > 25 || waterAt(x, z) > -100) continue;
    if (!((rd > 11 && rd < 40 && R() < 0.4) || (fl < 0.08 && R() < 0.05))) continue;
    const k = h > 40 && R() < 0.35 ? 'rhodo' : R() < 0.5 ? 'oak' : 'ash', set = KIND[k] || leafy, v = set[Math.floor(R() * set.length)], sc = v.h[0] + R() * (v.h[1] - v.h[0]);
    if (STRIPS.some(S => onStrip(S, x, z, 4)) || onBank(x, z, 3)) continue;   // (none through an aeroplane. Tested last, so that every other tree stands where it stood)
    v.list.push(treeRec(x, hAt(x, z) - 0.1, z, sc, R() * 6.283, v.vi)); addCollider(x, z, trunkR(v, sc)); count++;
  }
  // the country beyond the old map: its woods as they stand on its picture (outer.js), single trees in the open
  const R3 = rng(5150), OUT = Math.round(OUTER_TREES[level]); let far = 0;
  for (let t = 0; t < 500000 && far < OUT; t++) {
    const x = (R3() * 2 - 1) * (EDGE + 60), z = (R3() * 2 - 1) * (EDGE + 60); if (!beyond(x, z)) continue; const f = mask(x, z, 5) / 255; if (R3() > (f > 0.2 ? f : 0.006 + 0.42 * sm(0.13, 0.34, fbm(x * 0.0085 + 17, z * 0.0085 - 5, 3)))) continue;   // (in the open they stand together, in groves with an edge, and few alone)
    const h = hAt(x, z), s = mask(x, z, 7) / 100; if (h > 300 || s > 0.95 || waterAt(x, z) > -100 || lakeDist(x, z) < 8 || kept(x, z, 8) || onFarRoad(x, z, 3.5) || onRail(x, z, 2)) continue; const set = KIND[treeKind(Math.max(10, h - 95), southOf(x, z), R3)] || pines, v = set[Math.floor(R3() * set.length)], sc = v.h[0] + R3() * (v.h[1] - v.h[0]);
    v.list.push(treeRec(x, h - 0.25 - s * 0.5, z, sc, R3() * 6.283, v.vi)); addCollider(x, z, trunkR(v, sc)); far++;
  }
  flora.treeCount = count + far;
}

function placeRocks(scene) {
  const R = rng(77), per = flora.rocks.map(() => []), of = k => flora.rocks.map((r, i) => i).filter(i => flora.rocks[i].kind === k), stones = of('stone');
  // open ground: no path, road, field, garden or water within r of (x, z)
  const seats = land.hills?.benches || [], clear = (x, z, r) => !seats.some(b => { const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz); return d < r + 2.5 || (d < 25 && (dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw)) / d > 0.75); });   // (nor on a bench, nor across its view)
  const free = (x, z, r) => { if (!clear(x, z, r) || onBank(x, z, r)) return false; for (let a = 0; a < 9; a++) { const q = a ? r : 0, u = x + Math.cos(a * 0.785) * q, v = z + Math.sin(a * 0.785) * q; if (pathAt(u, v) > 0.05 || fieldAt(u, v) > 0.05 || gardenAt(u, v) > 0.05 || waterAt(u, v) > -100) return false; } return true; };
  // crags: where the hill is steep the living rock breaks out, facing downhill, its foot under the ground
  const R2 = rng(4177), crags = of('crag'); let n = 0;
  for (let t = 0; t < 60000 && n < 300 && crags.length; t++) {
    const x = (R2() * 2 - 1) * (HALF - 40), z = (R2() * 2 - 1) * (HALF - 40), slope = mask(x, z, 7) / 100; if (slope < 0.55 || slope > 1.1) continue;
    const s = 3.5 + R2() * R2() * 7; if (!free(x, z, s * 0.75 + 1.5)) continue;
    const vi = crags[Math.floor(R2() * crags.length)], r = flora.rocks[vi], gx = hAt(x + 3, z) - hAt(x - 3, z), gz = hAt(x, z + 3) - hAt(x, z - 3), l = Math.hypot(gx, gz) || 1, dx = -gx / l, dz = -gz / l;
    // the slab leans back: its top edge meets the hill behind it, its foot goes into the ground in front, its middle stands out
    const e = s * r.depth * 0.5, y = hAt(x - dx * e, z - dz * e) + s * 0.04 - s * r.hRatio; if (y > hAt(x + dx * e, z + dz * e) - 0.1 || slope > r.hRatio / r.depth) continue;
    per[vi].push({ x, z, y, s, ry: Math.atan2(dx, dz) - r.face + (R2() - 0.5) * 0.5, tx: 0, tz: 0, vi });
    addRock(x, z, s * 0.42, Math.max(hAt(x, z) + 0.1, y + s * r.hRatio * 0.65)); n++;
  }
  // the forest floor: fallen trunks, and stumps of felled trees
  const trunks = of('trunk'), stumps = of('stump'); let nt = 0, ns = 0;
  for (let t = 0; t < 40000 && (nt < 90 || ns < 150); t++) {
    const x = (R2() * 2 - 1) * (HALF - 40), z = (R2() * 2 - 1) * (HALF - 40), log = R2() < 0.4, ry = R2() * 6.283, s = log ? 3.4 + R2() * 1.6 : 1 + R2() * 0.6;
    if (mask(x, z, 5) < 90 || mask(x, z, 7) > 45 || (log ? nt >= 90 : ns >= 150) || !free(x, z, log ? s * 0.6 : 1.4)) continue;
    const vi = log ? trunks[0] : stumps[0]; if (vi == null) break; const r = flora.rocks[vi], y0 = hAt(x, z);
    if (log) {   // lying along the ground: tilted to the height of its two ends, a row of low domes to step over or climb
      const ax = Math.cos(ry), az = -Math.sin(ry), h0 = hAt(x - ax * s * 0.4, z - az * s * 0.4), h1 = hAt(x + ax * s * 0.4, z + az * s * 0.4), y = (h0 + h1) / 2 - 0.08;
      per[vi].push({ x, z, y, s, ry, tx: 0, tz: Math.atan2(h1 - h0, s * 0.8), vi }); nt++;
      for (let k = -2; k <= 2; k++) { const u = x + ax * s * 0.2 * k, v = z + az * s * 0.2 * k; addRock(u, v, s * 0.13, y + (h1 - h0) * 0.25 * k + s * r.hRatio * 0.75); }
    } else { per[vi].push({ x, z, y: y0 - 0.06, s, ry, tx: 0, tz: 0, vi }); addRock(x, z, s * 0.33, y0 - 0.06 + s * r.hRatio * 0.85); ns++; }
  }
  flora.extras = { crags: n, trunks: nt, stumps: ns };
  for (let t = 0; t < 60000 && stones.reduce((a, i) => a + per[i].length, 0) < 1600; t++) {
    const x = (R() * 2 - 1) * (HALF - 30), z = (R() * 2 - 1) * (HALF - 30), h = hAt(x, z), slope = mask(x, z, 7) / 100, rd = mask(x, z, 6);
    const p = slope > 0.45 ? 0.5 : rd < 14 ? 0.45 : h > 90 ? 0.25 : mask(x, z, 1) > 60 ? 0.01 : 0.03;
    if (R() > p || onBank(x, z, 0.5) || waterAt(x, z) > h + 1.0 || pathAt(x, z) > 0.1 || gardenAt(x, z) > 0.2) continue;
    const big = R() < 0.12, sc = big ? 2.5 + R() * 4 : 0.35 + R() * 1.3, vi = stones[Math.floor(R() * stones.length)];
    per[vi].push({ x, z, y: hAt(x, z) - sc * 0.12, s: sc, ry: R() * 6.283, tx: (R() - 0.5) * 0.3, tz: (R() - 0.5) * 0.3, vi });
    // (its body for walking: low ones are stepped onto, high ones stop you, big ones can be climbed; flora.rocks
    // is filled before this, so the shape's height is known)
    const hr = flora.rocks[vi].hRatio, hgt = sc * (0.7 + hr * 0.6) * hr;
    addRock(x, z, sc * 0.46, hAt(x, z) - sc * 0.12 + hgt);
  }
  // the country beyond: crags on its steep sides, boulders on the high ground and in the rivers' beds, none on a road or in a village
  const R4 = rng(8231), openTo = (x, z, r) => beyond(x, z) && !kept(x, z, 12) && !onFarRoad(x, z, r + 2) && !onRail(x, z, r + 1) && waterAt(x, z) < -100 && lakeDist(x, z) > 3; let fc = 0, fs = 0;
  for (let t = 0; t < 90000 && (fc < 700 || fs < 2200); t++) {
    const x = (R4() * 2 - 1) * EDGE, z = (R4() * 2 - 1) * EDGE, slope = mask(x, z, 7) / 100; if (slope > 0.62 && slope < 1.15 && fc < 700 && crags.length) {
      const s = 4 + R4() * R4() * 11; if (!openTo(x, z, s)) continue; const vi = crags[Math.floor(R4() * crags.length)], r = flora.rocks[vi], gx = hAt(x + 4, z) - hAt(x - 4, z), gz = hAt(x, z + 4) - hAt(x, z - 4), l = Math.hypot(gx, gz) || 1, dx = -gx / l, dz = -gz / l, e = s * r.depth * 0.5, y = hAt(x - dx * e, z - dz * e) + s * 0.04 - s * r.hRatio; if (y > hAt(x + dx * e, z + dz * e) - 0.1) continue;
      per[vi].push({ x, z, y, s, ry: Math.atan2(dx, dz) - r.face + (R4() - 0.5) * 0.5, tx: 0, tz: 0, vi }); addRock(x, z, s * 0.42, Math.max(hAt(x, z) + 0.1, y + s * r.hRatio * 0.65)); fc++; continue; }
    if (fs >= 2200 || R4() > (slope > 0.4 ? 0.5 : hAt(x, z) > 170 ? 0.3 : 0.06) || !openTo(x, z, 3)) continue; const n = R4() < 0.35 ? 3 : 1;   // (often a few together)
    for (let q = 0; q < n; q++) { const u = x + (q ? (R4() - 0.5) * 9 : 0), v = z + (q ? (R4() - 0.5) * 9 : 0), sc = !q && R4() < 0.2 ? 2.5 + R4() * 4.5 : 0.4 + R4() * 1.5, vi = stones[Math.floor(R4() * stones.length)], hr = flora.rocks[vi].hRatio; if (!openTo(u, v, sc)) continue; per[vi].push({ x: u, z: v, y: hAt(u, v) - sc * 0.14, s: sc, ry: R4() * 6.283, tx: (R4() - 0.5) * 0.3, tz: (R4() - 0.5) * 0.3, vi }); addRock(u, v, sc * 0.46, hAt(u, v) - sc * 0.14 + sc * (0.7 + hr * 0.6) * hr); fs++; }
  }
  flora.rocks.forEach((r, i) => {
    r.list = per[i];
    for (const o of r.list) { _o.position.set(o.x, o.y, o.z); _o.rotation.set(o.tx, o.ry, o.tz, r.kind === 'trunk' ? 'YXZ' : 'XYZ'); _o.scale.set(o.s, r.kind === 'stone' ? o.s * (0.7 + r.hRatio * 0.6) : o.s, o.s); _o.updateMatrix(); o.m = Float32Array.from(_o.matrix.elements); }
    r.cand = [];
    const mk = g => { const m = new THREE.InstancedMesh(g, r.mat, Math.max(1, r.list.length)); m.name = 'rocks'; m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
    r.mesh = mk(r.geo); r.mesh1 = mk(r.geo1); _o.rotation.order = 'XYZ';
  });
}

let floraT = 0;
const _frus = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sph = new THREE.Sphere();
// Visible, or close enough to the view that its shadow can fall into it.
function inView(x, y, z, r) { _sph.center.set(x, y, z); _sph.radius = r; return _frus.intersectsSphere(_sph); }
// (only the part of the list in use is sent to the chip, not room for every tree there is)
function up(mesh, n) { const m = mesh.instanceMatrix; m.clearUpdateRanges(); m.addUpdateRange(0, n * 16); m.needsUpdate = true; }
function fill(mesh, list, h) {
  const a = mesh.instanceMatrix.array, max = mesh.instanceMatrix.count; let n = 0;
  for (const t of list) { if (n >= max) break; const hh = t.s * h; if (!inView(t.x, t.y + hh * 0.5, t.z, hh * 1.3 + 6)) continue; a.set(t.m, n * 16); n++; }
  mesh.count = n; if (mesh.visible = n > 0) up(mesh, n); return n;
}
// The far trees' pictures: only those ahead of you, the nearest first, so that what they hide is not painted at all (fifteen thousand were
// drawn each frame, those behind you too, in the order they were planted). Again when you have turned a little; the edge is wide enough for it.
const _look = new THREE.Vector3(), ahead = { x: 0, z: 1, all: true }, RINGS = 48, rings = Array.from({ length: RINGS }, () => []);
function farAhead(p, camera, fresh) {
  let x = 0, z = 1, all = true, wide = 0;
  if (camera) { camera.getWorldDirection(_look); const l = Math.hypot(_look.x, _look.z); all = l < 0.75; if (!all) { x = _look.x / l; z = _look.z / l; wide = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect / l) + 0.16; all = wide > 2.6; } }
  if (!fresh && all === ahead.all && (all || x * ahead.x + z * ahead.z > 0.9966)) return;   // (4.7 degrees)
  ahead.x = x; ahead.z = z; ahead.all = all; for (const r of rings) r.length = 0; const c = Math.cos(wide);
  for (const t of flora.farther) { const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz); if (all || dx * x + dz * z > d * c - 12) rings[Math.min(RINGS - 1, d / 60 | 0)].push(t); }
  const A = flora.ahead; A.length = 0; for (const r of rings) for (const t of r) A.push(t); fillImpostors(flora.imp, A);
}
export function updateFlora(dt, camPos, force, camera) {
  windU.uTime.value += dt;
  // every 0.25 s: sort trees into detail bands by distance (cards are filled here; they are cheap and not culled)
  floraT -= dt;
  if (floraT <= 0 || force) {
    floraT = 0.25;
    const a0 = LOD0 * LOD0, a1 = LOD1 * LOD1;
    flora.far.length = 0; flora.farther.length = 0; flora.mid.length = 0; const reach = ((flora.csm?.maxFar || 0) + 60) ** 2;
    for (const v of flora.variants) {
      v.c0.length = 0; v.c1.length = 0;
      for (const t of v.list) {
        const dx = t.x - camPos.x, dz = t.z - camPos.z, d = dx * dx + dz * dz; if (d > SEEN * SEEN) continue;
        // (Part C, F6: a tree keeps its detail level until it is 8% past the line, so one at the boundary does not
        // switch back and forth as the camera sways)
        const b = t.b | 0, h0 = b === 0 ? a0 * 1.17 : a0, h1 = b <= 1 ? a1 * 1.17 : a1;
        if (d < h0) { v.c0.push(t); t.b = 0; } else if (d < h1) { v.c1.push(t); flora.mid.push(t); t.b = 1; } else { (d < reach ? flora.far : flora.farther).push(t); t.b = 2; }
      }
    }
    flora.impShadow.userData.mid = flora.mid.length; for (const t of flora.far) { flora.mid.push(t); flora.farther.push(t); }
    fillImpostors(flora.impShadow, flora.mid); farAhead(camPos, camera, true);
    const r2 = ROCK_FAR * ROCK_FAR;
    for (const r of flora.rocks) {
      r.cand.length = 0;
      for (const o of r.list) { const dx = o.x - camPos.x, dz = o.z - camPos.z; const d = dx * dx + dz * dz; if (d < r2 * (o.s > 2 ? 2.5 : o.s < 0.8 ? 0.12 : 0.6)) { const l = 14 + o.s * 14; o.far = d > l * l * (o.far ? 0.85 : 1); r.cand.push(o); } }
    }
  }
  // every frame: only what the camera can see goes to the GPU
  if (!camera) return; farAhead(camPos, camera, false);
  _frus.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const v of flora.variants) {
    fill(v.bark0, v.c0, 1); v.leaf0.count = v.bark0.count; if (v.leaf0.visible = v.bark0.count > 0) { v.leaf0.instanceMatrix.array.set(v.bark0.instanceMatrix.array.subarray(0, v.bark0.count * 16)); up(v.leaf0, v.leaf0.count); }
    if (v.leafW) { v.leafW.count = v.barkW.count = v.bark0.count; v.leafW.visible = v.barkW.visible = v.leaf0.visible; }
    fill(v.bark1, v.c1, 1); v.leaf1.count = v.bark1.count; if (v.leaf1.visible = v.bark1.count > 0) { v.leaf1.instanceMatrix.array.set(v.bark1.instanceMatrix.array.subarray(0, v.bark1.count * 16)); up(v.leaf1, v.leaf1.count); }
  }
  for (const r of flora.rocks) {
    const a = r.mesh.instanceMatrix.array, a1 = r.mesh1.instanceMatrix.array; let n = 0, n1 = 0;
    for (const o of r.cand) { if (inView(o.x, o.y, o.z, o.s * 1.2 + 2)) { if (o.far) a1.set(o.m, n1++ * 16); else a.set(o.m, n++ * 16); } }
    r.mesh.count = n; if (r.mesh.visible = n > 0) up(r.mesh, n); r.mesh1.count = n1; if (r.mesh1.visible = n1 > 0) up(r.mesh1, n1);
  }
}
// the bench view: full-detail and mid trees out further while the wanderer sits still
let lodSaved = null;
export function treeBoost(on) {
  if (on && !lodSaved) { lodSaved = [LOD0, LOD1]; LOD0 = Math.max(LOD0, NEAR[3]); LOD1 = Math.max(LOD1, MID[3] * 1.15); floraT = 0; }
  else if (!on && lodSaved) { [LOD0, LOD1] = lodSaved; lodSaved = null; floraT = 0; }
}
export const floraInfo = () => ({ trees: flora.treeCount, variants: flora.variants.length, rocks: flora.rocks.reduce((a, r) => a + r.list.length, 0), ...flora.extras, at: kind => flora.rocks.filter(r => r.kind === kind).flatMap(r => r.list.map(o => [o.x, o.z, o.s, o.ry + r.face])) });
