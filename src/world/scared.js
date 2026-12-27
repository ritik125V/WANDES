// Hands up: the arms raised, elbows bent, open hands by the head, shaking a little; laid over whatever the legs are doing.
import * as THREE from 'three';
import { turnWorld } from './humanIK.js';
import { bend } from './folk.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _i = new THREE.Quaternion();
export function armsOf(root) {
  const f = re => { let b = null; root.traverse(o => { if (!b && o.isBone && re.test(o.name)) b = o; }); return b; }, fingers = [];
  root.traverse(o => { if (o.isBone && /_[LR]_Finger[1-4]/.test(o.name)) fingers.push([o, o.quaternion.clone()]); });
  return { L: [f(/_L_UpperArm$/), f(/_L_Forearm$/), f(/_L_Hand$/)], R: [f(/_R_UpperArm$/), f(/_R_Forearm$/), f(/_R_Hand$/)], spine: f(/_Spine1$/), head: f(/_Head$/), fingers };
}
// a bone turned so that it points (to its child) along a direction given in the body's own axes
export function point(bone, child, x, y, z, root, w) { bone.getWorldPosition(_a); child.getWorldPosition(_b); _b.sub(_a).normalize(); _d.set(x, y, z).normalize().applyQuaternion(root.quaternion); _q.setFromUnitVectors(_b, _d); turnWorld(bone, _i.identity().slerp(_q, w)); }
/** w: 0..1 how far up; t: seconds, for the shaking; k: this one's own number, so no two hold them alike */
export function handsUp(A, root, w, t, k = 0) {
  if (!A.L[2] || !A.R[2] || w < 0.01) return; root.updateMatrixWorld(true);
  const sh = 0.02 * Math.sin(t * 23 + k) + 0.012 * Math.sin(t * 37 + k * 2), v = (k % 7) / 7 * 0.25;
  if (A.spine) bend(A.spine, root, 1, 0, 0, -0.07 * w);
  for (const [s, g] of [['L', 1], ['R', -1]]) { point(A[s][0], A[s][1], g * (0.86 - v * 0.4), 0.1 + v * 0.7 + sh, 0.36, root, w); point(A[s][1], A[s][2], g * (0.2 + v * 0.3) + sh, 1, 0.16, root, w); }
  if (A.head) bend(A.head, root, 1, 0, 0, 0.1 * w);
}
