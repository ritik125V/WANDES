// Levels of detail inside one mesh: the shorter lists of triangles sit after the full one, over the same points (made by
// scripts/people/lods.mjs; extras.lods = [[start, count], ...]). A level is only which part of the list is drawn, so a
// change costs nothing and the points, weights and pictures are on the graphics chip once.
import * as THREE from 'three';
const KNOWN = new WeakMap();   // geometry -> { all: every level's triangles, lods }
/** after loading: the mesh's own index becomes the full level alone, so code that knows nothing of levels draws it right */
export function takeLods(mesh) {
  const g = mesh.geometry, lods = mesh.userData.lods || g.userData?.lods; if (!lods || KNOWN.has(g)) return;
  const all = g.index; KNOWN.set(g, { all, lods }); g.setIndex(new THREE.BufferAttribute(all.array.slice(0, lods[0][1]), 1));
}
/** a geometry made from another over the same points (another colour) keeps its levels */
export function shareLods(from, to) { const k = KNOWN.get(from); if (k) KNOWN.set(to, k); return to; }
/** gives the mesh a geometry of its own (the same buffers) and returns setLod(n), or null if it has no levels */
export function ownLods(mesh) {
  const g0 = mesh.geometry, k = KNOWN.get(g0); if (!k) return null; const g = new THREE.BufferGeometry(); g.setIndex(k.all); for (const a in g0.attributes) g.setAttribute(a, g0.attributes[a]);
  g.morphAttributes = g0.morphAttributes; g.morphTargetsRelative = g0.morphTargetsRelative; g.boundingSphere = g0.boundingSphere; g.boundingBox = g0.boundingBox; mesh.geometry = g; mesh.userData.ownGeo = true; let level = -1;
  const set = n => { n = Math.min(n, k.lods.length - 1); if (n !== level) g.setDrawRange(...k.lods[level = n]); }; set(0); return set;
}
