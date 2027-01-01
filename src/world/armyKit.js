// What the army has that was made elsewhere, from photographs and scans, and not built here out of boxes: the tank, two kinds of lorry, the 40 mm gun and the small
// things that stand about the fort (public/assets/army; scripts/army; who made them: CREDITS.txt there). Fetched when somebody first comes within sight of them;
// until then, and if they never come, what baseYard.js, fort.js and tankModel.js build stands in. Where each thing stands: STUFF in baseYard.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { BASE, baseAt } from './baseSite.js';
import { STUFF } from './baseYard.js';
import { dress } from './tankModel.js';

export const army = { tank: null, tanks: [], flaks: [], ready: false, group: null };
export const prime = new THREE.Color();
const TINT = { wooden_military_crate: '#8f9a78', old_military_compressor: '#9aa58a', portable_generator: '#8d9a7c', metal_tool_chest: '#7f8a78', barrel_03: '#8a9270' };   // (each in the army's green, more or less)
const NEAR = 1000, SEEN = { big: 620, small: 190 }; let scene = null, asked = false, T = 0; const near = [];
/** one named piece of a model, to be put where one likes; its own place goes into out */
export function piece(src, name, out) { const o = src.getObjectByName(name); if (!o) throw new Error('army: no ' + name); const c = o.clone(true); out?.copy(c.position); c.position.set(0, 0, 0); return c; }
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function scatter(src, kind, L, big) {
  const o = piece(src, kind); o.updateMatrixWorld(true); const at = L.map(([, u, v, a, h, s]) => { const [x, z] = baseAt(u, v); return _m.compose(_p.set(x, BASE.y + 0.02 + h, z), _q.setFromAxisAngle(UP, BASE.yaw + a), _s.setScalar(s)).clone(); });
  // (in lots by where they are: only those near you are drawn)
  const lots = new Map(); L.forEach((p, i) => { const k = big ? i : Math.round(p[1] / 60) + ',' + Math.round(p[2] / 60); if (!lots.has(k)) lots.set(k, []); lots.get(k).push(i); });
  for (const ids of lots.values()) { const g = new THREE.Group(), c = new THREE.Vector3(); for (const i of ids) c.add(_p.setFromMatrixPosition(at[i])); c.divideScalar(ids.length);
    o.traverse(q => { if (!q.isMesh) return; const m = new THREE.InstancedMesh(q.geometry, q.material, ids.length); ids.forEach((i, n) => m.setMatrixAt(n, _m.multiplyMatrices(at[i], q.matrixWorld))); m.castShadow = m.receiveShadow = true; m.name = 'army'; m.computeBoundingSphere(); g.add(m); });
    g.visible = false; army.group.add(g); near.push({ g, x: c.x, z: c.z, d: big ? SEEN.big : SEEN.small }); }
}
async function fetchAll() {
  const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), get = async n => { const s = (await L.loadAsync(import.meta.env.BASE_URL + 'assets/army/' + n + '.glb')).scene; s.traverse(o => { if (o.isMesh) { o.material.envMapIntensity = 0.75; if (o.material.map) o.material.map.anisotropy = 4; } }); return s; };
  const one = (n, fn) => get(n).then(fn).catch(e => console.warn('army', n, e)), of = k => STUFF.filter(p => p[0] === k);
  await Promise.all([one('tank', s => { army.tank = s; dress(); }),
    one('lorry', s => scatter(s, 'lorry', of('lorry'), true)), one('covered', s => scatter(s, 'covered', of('covered'), true)),
    one('things', s => { for (const k of new Set(STUFF.map(p => p[0]))) if (k !== 'lorry' && k !== 'covered') { s.getObjectByName(k).traverse(o => { if (o.isMesh && TINT[k]) o.material.color.set(TINT[k]); }); scatter(s, k, of(k), false); } }),
    one('flak', s => { s.traverse(o => { if (o.isMesh) { o.material.color.set('#c9d3b0'); o.castShadow = o.receiveShadow = true; o.name ||= 'army'; } });
      for (const { q, x, z } of army.flaks) { const at = new THREE.Vector3(), put = (k, to) => { const p = piece(s, k, at); to.add(p); return p; }; for (const o of [...q.turn.children]) if (o !== q.up) o.removeFromParent(); q.up.clear(); put('mount', q.turn); put('barrel', q.up); q.up.position.copy(at); const c = put('carriage', army.group); c.position.set(x, BASE.y + 0.05, z); c.rotateY(BASE.yaw); near.push({ g: c, x, z, d: SEEN.big }); } })]);
  army.ready = true;
}
export function buildArmy(sc) { scene = sc; army.group = new THREE.Group(); army.group.name = 'army'; scene.add(army.group); }
/** tanks: whoever's, wherever they have been driven to */
export function updateArmy(dt, p, tanks) {
  if (!army.group || (T -= dt) > 0) return; T = 0.4;
  if (!asked && (Math.hypot(p.x - BASE.x, p.z - BASE.z) < NEAR || tanks.some(j => j.tank && Math.hypot(j.pos.x - p.x, j.pos.z - p.z) < 350))) { asked = true; fetchAll(); }
  for (const n of near) n.g.visible = Math.hypot(n.x - p.x, n.z - p.z) < n.d;
}
