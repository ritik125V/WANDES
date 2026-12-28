// The two leads as the game wears them: one file each (scripts/leads), three levels of detail over one set of vertices,
// four materials, bones that swing. Loaded when first wanted and freed when nobody wears it.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { LEADS } from './leadData.js';
import { Sway, SWAY } from './sway.js';
import { FOLK } from '../world/folk.js';
import { candleLit } from '../world/houses.js';
import { humanShade } from '../world/humanShade.js';
import { patchMaterial } from '../world/textures.js';

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
export const LEAD = { fine: true };   // (High and up: the finest level close by)
const cache = new Map();   // id -> { p: the file being read, users }
const kindOf = n => /_head$/.test(n) ? 'head' : /_opacity$/.test(n) ? 'hair' : /_gear$/.test(n) ? 'gear' : 'lead';
// Eyelids drawn shut stretch the dark paint of their fold over the whole eye, and from a few steps off that passes for an eye wide open.
// So a closed lid takes the colour of the cheek under it, all but the line of the lashes. (The first face shape is the blink.)
function lids(o) {
  const g = o.geometry, P = g.attributes.position, uv = g.attributes.uv, D = g.morphAttributes.position?.[0]; if (!D || !uv || !o.material.map) return; const n = P.count, d = new Float32Array(n); let max = 0;
  for (let i = 0; i < n; i++) max = Math.max(max, d[i] = Math.hypot(D.getX(i) - (g.morphTargetsRelative ? 0 : P.getX(i)), D.getY(i) - (g.morphTargetsRelative ? 0 : P.getY(i)), D.getZ(i) - (g.morphTargetsRelative ? 0 : P.getZ(i)))); if (max < 1e-6) return;
  const c = [0, 0, 0], lo = [1e9, 1e9], hi = [-1e9, -1e9]; let m = 0; for (let i = 0; i < n; i++) { d[i] /= max; if (d[i] > 0.5 && P.getX(i) > 0) { c[0] += P.getX(i); c[1] += P.getY(i); c[2] += P.getZ(i); m++; lo[0] = Math.min(lo[0], P.getX(i)); hi[0] = Math.max(hi[0], P.getX(i)); } } if (!m) return;
  // (and a little beyond the lid, over the paint of its crease)
  { const r = (hi[0] - lo[0]) * 0.3, lid = []; for (let i = 0; i < n; i++) if (d[i] > 0.12) lid.push(i); const own = d.slice(); for (let i = 0; i < n; i++) { if (own[i] > 0.3) continue; let q = 1e9; for (const j of lid) q = Math.min(q, Math.hypot(P.getX(i) - P.getX(j), P.getY(i) - P.getY(j), P.getZ(i) - P.getZ(j))); d[i] = Math.max(d[i], 0.36 * Math.max(0, 1 - q / r)); } }
  const w = hi[0] - lo[0], x = c[0] / m, y = c[1] / m - w * 1.1, z = c[2] / m; let best = 0, bd = 1e9; for (let i = 0; i < n; i++) { if (d[i] > 0.02) continue; const q = Math.hypot(P.getX(i) - x, P.getY(i) - y, P.getZ(i) - z); if (q < bd) { bd = q; best = i; } }
  const cheek = new THREE.Vector2(uv.getX(best), uv.getY(best)).applyMatrix3(o.material.map.matrix); g.setAttribute('aLid', new THREE.BufferAttribute(d, 1));
  patchMaterial(o.material, 'lids', s => {
    s.uniforms.uCheek = { value: cheek }; s.vertexShader = 'attribute float aLid; varying float vLid; varying float vShut;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLid = aLid; vShut = 0.0;\n#ifdef USE_MORPHTARGETS\n vShut = morphTargetInfluences[0];\n#endif');
    s.fragmentShader = 'uniform vec2 uCheek; varying float vLid; varying float vShut;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { float k = smoothstep(0.04, 0.26, vLid) * (1.0 - smoothstep(0.9, 0.99, vLid)) * smoothstep(0.5, 1.0, vShut); diffuseColor.rgb = mix(diffuseColor.rgb, textureLod(map, uCheek, 4.0).rgb * mix(0.8, 0.95, vLid), k * 0.85); }');
  });
}
function source(id) {
  if (!cache.has(id)) cache.set(id, { users: 0, p: loader.loadAsync(import.meta.env.BASE_URL + 'assets/people/leads/' + LEADS[id].file).then(g => {
    const s = g.scene; let hip = 0.9; s.traverse(o => {
      if (o.name === 'Bip01') hip = o.position.y; if (!o.isMesh) return; const m = o.material, k = kindOf(m.name); o.frustumCulled = false; m.envMapIntensity = 0.8;
      if (!FOLK.relief && m.normalMap) { m.normalMap.dispose(); m.normalMap = null; } for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 8;
      candleLit(m); m.userData.lit = true; if (k === 'hair') { m.side = THREE.DoubleSide; if (FOLK.softHair) { m.alphaHash = true; m.alphaTest = 0; } } humanShade(m, k === 'hair' ? 'strand' : k, LEADS[id].bare); if (k === 'head') lids(o);
    }); return { scene: s, hip, info: { id, g: LEADS[id].g } };
  }) });
  return cache.get(id);
}
function release(id) {
  const c = cache.get(id); if (!c || --c.users > 0) return; cache.delete(id);
  c.p.then(b => b.scene.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); const m = o.material; for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) m[k]?.dispose(); m.dispose(); })).catch(() => { });
}
/** One lead, ready to be posed: { root, body, look, apply, setLod(0..2), update(dt, simple), reset() } */
export async function buildLead(look) {
  const id = look.lead, src = source(id); src.users++; let body; try { body = await src.p; } catch (e) { cache.delete(id); throw e; }
  const root = SkeletonUtils.clone(body.scene), meshes = [];
  root.traverse(o => { if (!o.isMesh) return; const g = o.geometry, own = new THREE.BufferGeometry(); own.setIndex(g.index); for (const k in g.attributes) own.setAttribute(k, g.attributes[k]); own.morphAttributes = g.morphAttributes; own.morphTargetsRelative = g.morphTargetsRelative; own.boundingSphere = g.boundingSphere; own.boundingBox = g.boundingBox; o.geometry = own;
    const hair = kindOf(o.material.name) === 'hair'; o.castShadow = !hair; o.receiveShadow = true; o.frustumCulled = false; if (hair) o.userData.noShadow = true; meshes.push(o); });
  const sway = new Sway(root, LEADS[id]); let level = -1, gone = false;
  const setLod = n => { if (n === level) return; level = n; for (const m of meshes) { const L = m.userData.lods; if (L) m.geometry.setDrawRange(...L[Math.min(n, L.length - 1)]); } }; setLod(0);
  root.userData.lead = { id, sway, setLod, free() { if (!gone) { gone = true; for (const m of meshes) m.geometry.dispose(); release(id); } } };
  // seen from `d` metres: the level of detail, and how carefully the hanging things move (far off, only now and then)
  let skip = 0; const seen = (d, dt) => { setLod((LEAD.fine ? 0 : 1) + (d > 14 ? 1 : 0) + (d > 32 ? 1 : 0)); if (d > 45) return; if (d > 20 && (skip = (skip + 1) % 3)) return; sway.update(d > 20 ? dt * 3 : dt, !SWAY.full || d > 32); };
  root.userData.lead.seen = seen;
  return { root, body, look, apply() { }, setLod, update: (dt, simple) => sway.update(dt, simple), reset: () => sway.reset() };
}
