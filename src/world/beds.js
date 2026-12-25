// Planted flower beds: real scanned flowers (Poly Haven gazania, CC0) in the orange and yellow of marigolds.
// The town fills BEDS with [x, y, z, n] as it lays out its squares; plantBeds draws them all, a draw call per plant shape.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { plainGeo } from '../core/geo.js';
export const BEDS = [];
export async function plantBeds(scene, csm) {
  if (!BEDS.length) return;
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(import.meta.env.BASE_URL + 'assets/rocks/flower_gazania.glb');
  g.scene.updateMatrixWorld(true); const parts = []; g.scene.traverse(o => { if (o.isMesh) parts.push(o); });
  const o3 = new THREE.Object3D(), c = new THREE.Color();
  parts.forEach((o, i) => {
    const geo = plainGeo(o.geometry, o.matrixWorld); geo.computeBoundingBox(); const b = geo.boundingBox; geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    const mat = o.material; mat.side = THREE.DoubleSide; if (i === 0) csm?.setupMaterial(mat);
    // (one draw for the beds of each 96 m, so those behind you or in another town are not drawn)
    const near = new Map(); for (const q of BEDS) if (q[3] % parts.length === i) { const k = Math.floor(q[0] / 96) + ',' + Math.floor(q[2] / 96); if (!near.has(k)) near.set(k, []); near.get(k).push(q); }
    for (const mine of near.values()) {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, mine.length)); m.count = mine.length;
    mine.forEach(([x, y, z, n], k) => { o3.position.set(x, y, z); o3.rotation.y = n * 2.4; o3.scale.setScalar(1.35 + (n * 0.37 % 1) * 0.5); o3.updateMatrix(); m.setMatrixAt(k, o3.matrix); m.setColorAt(k, c.set(n % 3 ? '#ffd9a8' : '#fff0a8')); });
    m.name = 'beds'; m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m);
    }
  });
}
