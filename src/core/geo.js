// Compressed models keep positions and normals as whole numbers that can only stand for -1 .. 1. Moving or scaling such a
// geometry in place flattens whatever falls outside against the sides of a box: turn them into plain numbers first.
import * as THREE from 'three';
export function plainGeo(geometry, matrix) {
  const g = geometry.clone();
  for (const [name, a] of Object.entries(g.attributes)) {
    if (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute) continue;
    const n = a.itemSize, o = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) o[i * n + k] = a.getComponent(i, k);
    g.setAttribute(name, new THREE.BufferAttribute(o, n));
  }
  return matrix ? g.applyMatrix4(matrix) : g;
}
