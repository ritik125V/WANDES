// Guns, as things that are carried: loaded the first time one is asked for, hung on a body at one of its places, or put in the
// hand. The foundation only (Phase 5): no aiming, firing, ammunition or damage, and nothing in the game calls it yet; the
// character studio (leads.html) and the test mode do. What the animations will need is listed in team/ART-DIRECTION.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { takeLods, ownLods } from '../core/lodmesh.js';

export const WEAPONS = { revolver: { name: 'Service revolver', slot: 'holster', hands: 1, file: 'revolver' }, rifle: { name: 'Hunting rifle with telescope', slot: 'back', hands: 2, file: 'rifle' }, shotgun: { name: 'Hammer shotgun', slot: 'back', hands: 2, file: 'shotgun' } };
// where each place is: the bone, and the gun's stow (or grip) point and its turn, in the body's own axes (y up, z ahead, metres) as it
// stands at rest: so a place fits any body on the Bip01 skeleton, whichever way its bones happen to lie
const PLACES = {
  holster: { bones: ['holster', 'R_Thigh'], from: 'holster', or: 'R_Thigh', at: [-0.003, 0.0, 0.002], point: 'stow', aim: [0, -1, -0.096], up: [0, 0, 1] },
  back: { bones: ['Spine2', 'Spine1'], from: 'Spine2', at: [0.03, 0.0, -0.205], point: 'stow', aim: [0.55, 0.83, 0.0], up: [0, 0, -1] },
  // (from the wrist to the knuckles; the barrel lies along the fingers' curl, across the palm)
  hand: { bones: ['R_Hand'], from: 'R_Hand', at: [0, 0, 0], point: 'grip', hand: true },
};
const cache = new Map(), load = id => { if (!cache.has(id)) cache.set(id, new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(import.meta.env.BASE_URL + 'assets/weapons/' + WEAPONS[id].file + '.glb').then(g => { g.scene.traverse(o => { if (o.isMesh) { takeLods(o); o.castShadow = o.receiveShadow = true; } }); return g.scene; }).catch(e => { cache.delete(id); throw e; })); return cache.get(id); };
const bone = (root, n) => { let b = null; root.traverse(o => { if (!b && o.isBone && (o.name === n || o.name === 'Bip01_' + n || o.name === 'Bip01 ' + n)) b = o; }); return b; };
/** hangs a gun on a body that stands in its rest pose: { obj, setLod, remove }. slot: 'holster' | 'back' | 'hand' */
export async function carry(root, id, slot = WEAPONS[id].slot) {
  const src = await load(id), P = PLACES[slot], obj = src.clone(true), sets = []; obj.traverse(o => { if (o.isMesh) { const s = ownLods(o); if (s) sets.push(s); } });
  const on = P.bones.map(n => bone(root, n)).find(Boolean), from = bone(root, P.from) || bone(root, P.or); if (!on || !from) return null; root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), rest = b => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv), M = new THREE.Matrix4(), z = new THREE.Vector3(), y = new THREE.Vector3(), at = rest(from);
  if (P.hand) { const mid = bone(root, 'R_Finger2') || from.children[0], th = bone(root, 'R_Finger0'), idx = bone(root, 'R_Finger1') || mid, pk = bone(root, 'R_Finger4') || bone(root, 'R_Finger3') || mid, along = rest(mid).sub(at).normalize(); y.copy(rest(idx)).sub(rest(pk)).normalize(); z.copy(along).addScaledVector(y, -along.dot(y)).normalize(); const palm = new THREE.Vector3().crossVectors(y, z); if (th && palm.dot(rest(th).sub(at)) < 0) palm.negate(); at.addScaledVector(along, 0.075).addScaledVector(palm, 0.028); }
  else { z.set(...P.aim).normalize(); y.set(...P.up); y.addScaledVector(z, -y.dot(z)).normalize(); at.add(new THREE.Vector3(...P.at)); }
  M.makeBasis(new THREE.Vector3().crossVectors(y, z), y, z); const p = src.getObjectByName(id + '_at_' + P.point)?.position || new THREE.Vector3(), q = new THREE.Quaternion().setFromRotationMatrix(M); at.sub(p.clone().applyQuaternion(q));
  M.compose(at, q, new THREE.Vector3(1, 1, 1)).premultiply(root.matrixWorld).premultiply(on.matrixWorld.clone().invert()); M.decompose(obj.position, obj.quaternion, obj.scale); on.add(obj);
  return { obj, setLod: n => sets.forEach(s => s(n)), remove() { obj.removeFromParent(); obj.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); } };
}
