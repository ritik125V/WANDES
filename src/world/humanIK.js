// Shared by the wanderer and the people of the hills: a two-bone leg solver, feet set on the ground under them, and
// a head that turns to look at something. Everything works on the pose the animation mixer has just written, so
// call these after mixer.update; the bones they move are put back (restore) before the next mixer update, in case a
// clip does not key them.
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';

const _pq = new THREE.Quaternion(), _pqi = new THREE.Quaternion(), _q = new THREE.Quaternion();
const _A = new THREE.Vector3(), _B = new THREE.Vector3(), _C = new THREE.Vector3(), _u = new THREE.Vector3(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _T = new THREE.Vector3();

// turn a bone by a rotation given in world space
export function turnWorld(bone, q) {
  bone.parent.getWorldQuaternion(_pq); _pqi.copy(_pq).invert();
  bone.quaternion.premultiply(_pqi.multiply(q).multiply(_pq)); bone.updateMatrixWorld(true);
}

// bend the knee and swing the thigh so the foot reaches target (world space)
// side: which way round the knee turns to bend (across the body, world); left out, as it is bent already (elbows)
export function solveLeg(up, low, foot, target, side = null) {
  up.getWorldPosition(_A); low.getWorldPosition(_B); foot.getWorldPosition(_C);
  const l1 = _A.distanceTo(_B), l2 = _B.distanceTo(_C), d = Math.min(Math.max(_A.distanceTo(target), Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-3);
  _u.subVectors(_A, _B).normalize(); _v.subVectors(_C, _B).normalize();
  const cur = Math.acos(clamp(_u.dot(_v), -1, 1)), want = Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
  _n.crossVectors(_u, _v); let turn = want - cur;
  if (side) {   // (a knee bends one way only. On an all but straight leg the way it bends cannot be read from the leg: it once folded backwards)
    const sn = _n.length(); if (sn < 0.06) { _n.copy(side).addScaledVector(_v, -side.dot(_v)); } else if (_n.dot(side) < 0) { _n.negate(); turn = want + cur; }
  }
  if (_n.lengthSq() < 1e-8) return; _n.normalize();
  turnWorld(low, _q.setFromAxisAngle(_n, turn));
  foot.getWorldPosition(_C);
  turnWorld(up, _q.setFromUnitVectors(_u.subVectors(_C, _A).normalize(), _v.subVectors(target, _A).normalize()));
}

// the bones these need, found once per body (Rocketbox "Bip01_*" names, or Mixamo's)
export function humanRig(root) {
  const bone = re => { let b = null; root.traverse(o => { if (!b && o.isBone && re.test(o.name)) b = o; }); return b; };
  const r = {
    legs: { L: [bone(/L_Thigh$|LeftUpLeg$/), bone(/L_Calf$|LeftLeg$/)], R: [bone(/R_Thigh$|RightUpLeg$/), bone(/R_Calf$|RightLeg$/)] },
    feet: [bone(/L_Foot$|LeftFoot$/), bone(/R_Foot$|RightFoot$/)],
    neck: bone(/_Neck$|[^e]Neck$|^(mixamorig:?)?Neck$/), head: bone(/_Head$|^(mixamorig:?)?Head$/),
  };
  r.ok = !!(r.legs.L[0] && r.legs.L[1] && r.legs.R[0] && r.legs.R[1] && r.feet[0] && r.feet[1]);
  r.saved = [];
  return r;
}
// put back the bones moved last frame (call before mixer.update)
export function restore(rig) { for (const [b, q] of rig.saved) b.quaternion.copy(q); rig.saved.length = 0; }
const save = (rig, b) => { if (!rig.saved.some(s => s[0] === b)) rig.saved.push([b, b.quaternion.clone()]); };

/**
 * Feet on the ground: the body drops for the lower foot, the higher foot is lifted to its ground, and planted feet
 * tilt with the slope. st keeps { drop, w } between frames. ground(x, z) gives the ground height under a point.
 * Returns the body's drop (already applied to root.position.y).
 */
export function plantFeet(rig, root, ground, on, dt, st) {
  if (!rig.ok) return 0;
  st.w = lerp(st.w || 0, on ? 1 : 0, 1 - Math.exp(-8 * dt));
  if (st.w < 0.01) { st.drop = 0; return 0; }
  const base = root.position.y, fp = [new THREE.Vector3(), new THREE.Vector3()], off = [0, 0];
  root.updateMatrixWorld(true);
  let lo = 0;
  for (let i = 0; i < 2; i++) { rig.feet[i].getWorldPosition(fp[i]); off[i] = clamp(ground(fp[i].x, fp[i].z) - base, -0.4, 0.4); lo = Math.min(lo, off[i]); }
  st.drop = lerp(st.drop || 0, lo * st.w, 1 - Math.exp(-12 * dt));
  root.position.y = base + st.drop; root.updateMatrixWorld(true);
  for (let i = 0; i < 2; i++) {
    const [up, low] = rig.legs[i ? 'R' : 'L'], foot = rig.feet[i];
    foot.getWorldPosition(fp[i]);
    const plant = 1 - clamp((fp[i].y - (base + st.drop) - 0.13) / 0.25, 0, 1);   // (a foot in the air is left to the clip)
    const dy = (off[i] - st.drop) * plant * st.w;
    if (Math.abs(dy) >= 0.005) { save(rig, up); save(rig, low); _T.copy(fp[i]); _T.y += dy; solveLeg(up, low, foot, _T.clone()); }
    const fx = fp[i].x, fz = fp[i].z, e = 0.25;
    _n.set(ground(fx - e, fz) - ground(fx + e, fz), 2 * e, ground(fx, fz - e) - ground(fx, fz + e)).normalize();
    const tilt = Math.min(Math.acos(clamp(_n.y, -1, 1)), 0.45) * plant * st.w;
    if (tilt > 0.01) { save(rig, foot); _u.set(_n.z, 0, -_n.x).normalize(); turnWorld(foot, _q.setFromAxisAngle(_u, tilt)); }
  }
  return st.drop;
}

/** Down behind something, k 0..1: the hips low, the feet where they stood, the back bent over the knees. */
export function crouch(rig, root, k, spine) {
  if (!rig.ok || k < 0.01) return; root.updateMatrixWorld(true); const at = rig.feet.map(f => f.getWorldPosition(new THREE.Vector3())), across = new THREE.Vector3(-1, 0, 0).applyQuaternion(root.quaternion);
  root.position.y -= 0.5 * k; root.position.x -= Math.sin(root.rotation.y) * 0.16 * k; root.position.z -= Math.cos(root.rotation.y) * 0.16 * k; root.updateMatrixWorld(true);
  for (let i = 0; i < 2; i++) { const [up, low] = rig.legs[i ? 'R' : 'L'], foot = rig.feet[i], q = foot.getWorldQuaternion(new THREE.Quaternion()); save(rig, up); save(rig, low); save(rig, foot); solveLeg(up, low, foot, at[i], across); foot.quaternion.copy(foot.parent.getWorldQuaternion(_pq).invert().multiply(q)); foot.updateMatrixWorld(true); }
  if (spine) { save(rig, spine); turnWorld(spine, _q.setFromAxisAngle(_n.copy(across).negate(), 0.62 * k)); }
}

// Sitting: the soles on the ground in front of the seat, whatever its height (the hips stay where they are)
export function seatFeet(rig, root, ground) {
  if (!rig.ok) return; root.updateMatrixWorld(true);
  for (let i = 0; i < 2; i++) {
    const [up, low] = rig.legs[i ? 'R' : 'L'], foot = rig.feet[i], p = foot.getWorldPosition(new THREE.Vector3()), dy = ground(p.x, p.z) + 0.1 - p.y;
    if (Math.abs(dy) > 0.005 && Math.abs(dy) < 0.35) { save(rig, up); save(rig, low); p.y += dy; solveLeg(up, low, foot, p); }
  }
}

/**
 * The head (and a little the neck) turns toward target, within what a neck can do: up to 70 degrees either side
 * and 30 up or down. w (0..1) is how much; yawFace is the way the body faces (radians, as root.rotation.y).
 */
export function lookToward(rig, root, target, w, yawFace) {
  if (!rig.head || w < 0.01) return;
  rig.head.getWorldPosition(_A);
  _v.subVectors(target, _A);
  let yaw = Math.atan2(_v.x, _v.z) - yawFace; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
  if (Math.abs(yaw) > 2.0) return;   // (behind them: they do not wring their neck round)
  yaw = clamp(yaw, -1.2, 1.2) * w;
  const pitch = clamp(Math.atan2(_v.y, Math.hypot(_v.x, _v.z)), -0.5, 0.5) * w;
  const parts = rig.neck ? [[rig.neck, 0.4], [rig.head, 0.6]] : [[rig.head, 1]];
  // pitch about the body's own right-hand axis (after the yaw), yaw about the world's up
  _u.set(Math.cos(yawFace + yaw), 0, -Math.sin(yawFace + yaw));
  for (const [b, k] of parts) {
    save(rig, b);
    turnWorld(b, _q.setFromAxisAngle(_n.set(0, 1, 0), yaw * k));
    turnWorld(b, _q.setFromAxisAngle(_u, -pitch * k));
  }
}
