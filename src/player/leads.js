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

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
export const LEAD = { fine: true };   // (High and up: the finest level close by)
const cache = new Map();   // id -> { p: the file being read, users }
const kindOf = n => /_head$/.test(n) ? 'head' : /_opacity$/.test(n) ? 'hair' : /_gear$/.test(n) ? 'gear' : 'lead';
function source(id) {
  if (!cache.has(id)) cache.set(id, { users: 0, p: loader.loadAsync(import.meta.env.BASE_URL + 'assets/people/leads/' + LEADS[id].file).then(g => {
    const s = g.scene; let hip = 0.9; s.traverse(o => {
      if (o.name === 'Bip01') hip = o.position.y; if (!o.isMesh) return; const m = o.material, k = kindOf(m.name); o.frustumCulled = false; m.envMapIntensity = 0.8;
      if (!FOLK.relief && m.normalMap) { m.normalMap.dispose(); m.normalMap = null; } for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 8;
      candleLit(m); m.userData.lit = true; if (k === 'hair') { m.side = THREE.DoubleSide; if (FOLK.softHair) { m.alphaHash = true; m.alphaTest = 0; } } humanShade(m, k, LEADS[id].bare);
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
