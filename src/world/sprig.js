// A tuft of leaves (or petals): n small folded leaves on a ball of radius r, turned outward, each lit as part of the tuft.
// For climbers, flower boxes, pots and beds; two triangles a leaf, so a tuft costs less than the ball it stands in for.
import * as THREE from 'three';
export function sprig(R, r, n = 9, size = 0.8) {
  const pos = [], nor = [], uv = [], N = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), O = new THREE.Vector3(), M = new THREE.Vector3(), put = (v, m) => { pos.push(v.x, v.y, v.z); nor.push(m.x, m.y, m.z); uv.push(0.5, 0.5); };
  for (let k = 0; k < n; k++) {
    const y = 1 - 2 * (k + 0.5) / n, a = k * 2.4 + R() * 0.9, q = Math.sqrt(1 - y * y); N.set(q * Math.cos(a), y, q * Math.sin(a)); O.copy(N).multiplyScalar(r * (0.45 + R() * 0.45));
    // along the leaf: hanging a little; across it: square to that and to the way it faces
    A.set(R() - 0.5, -0.5 - R() * 0.5, R() - 0.5).addScaledVector(N, 0.5); A.addScaledVector(N, -A.dot(N) * 0.6).normalize(); B.crossVectors(A, N).normalize(); const L = r * size * (0.75 + R() * 0.5), w = L * 0.36;
    const base = O.clone().addScaledVector(A, -L / 2), tip = O.clone().addScaledVector(A, L / 2), l = O.clone().addScaledVector(B, w).addScaledVector(N, L * 0.12), t = O.clone().addScaledVector(B, -w).addScaledVector(N, L * 0.12);
    for (const [side, tri] of [[1, [base, tip, l]], [-1, [base, t, tip]]]) { M.copy(N).addScaledVector(B, -side * 0.35).normalize(); for (const v of tri) put(v, M); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  // the winding must agree with the way it faces
  const p = g.attributes.position; for (let i = 0; i < p.count; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); O.fromBufferAttribute(p, i + 2).sub(A); if (B.cross(O).dot(N.fromBufferAttribute(g.attributes.normal, i)) < 0) { const b = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)]; p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, ...b); } }
  return g;
}
