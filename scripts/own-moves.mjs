// Moves of our own, posed here key by key on Mixamo's skeleton, for retarget-mixamo.mjs to put on our bodies as if they had
// been downloaded. (The vault: Mixamo's "Vault Over Box" is a parkour spin, 340 degrees round: over a bench it looked broken.)
//
// A key says where things point in the world: x to his left, y up, z the way he goes. The knee and the elbow bend the way
// they can; between the keys everything runs on a smooth curve.
import * as THREE from 'three';
const V = a => new THREE.Vector3(...a);

// A side vault ("speed vault"): off the left foot, the right leg swung up and past the side, the left hand down on the top
// beside him, the left leg folded after it, chest forward all the way, down on the right foot and running.
// hip: height (m, a 0.95 m hip; the top at 0.82); z: metres gone
const HIP = 0.95;
export const OWN = {
  vault: { len: 0.92, top: 0.82, keys: [
    { t: 0, hip: 0.86, z: 0, pitch: 0.3, roll: 0, twist: 0.1, RT: [-0.05, -0.55, 0.8], RS: [-0.05, -0.8, -0.6], LT: [0.02, -0.92, -0.38], LS: [0.02, -0.74, -0.68], LA: [0.2, -0.75, 0.6], LF: [0.05, -0.35, 0.93], RA: [-0.3, -0.75, -0.6], RF: [-0.15, -0.6, 0.75], plant: 0 },
    { t: 0.16, hip: 1.0, z: 0.55, pitch: 0.52, roll: 0.22, twist: 0.05, RT: [-0.35, 0.05, 0.93], RS: [-0.4, -0.25, 0.88], LT: [-0.02, -0.93, -0.3], LS: [-0.05, -0.6, -0.8], LA: [0.22, -0.72, 0.66], LF: [0.14, -0.8, 0.58], RA: [-0.6, -0.55, -0.55], RF: [-0.6, -0.5, 0.2], plant: 0.8 },
    { t: 0.32, hip: 1.13, z: 1.1, pitch: 0.55, roll: 0.55, twist: 0, RT: [-0.55, 0.12, 0.82], RS: [-0.42, -0.02, 0.9], LT: [-0.4, -0.12, 0.88], LS: [-0.6, -0.2, -0.77], LA: [0.3, -0.92, 0.25], LF: [0.18, -0.96, 0.2], RA: [-0.88, 0.05, -0.2], RF: [-0.8, 0.25, 0.45], plant: 1 },
    { t: 0.46, hip: 1.12, z: 1.6, pitch: 0.42, roll: 0.48, twist: -0.05, RT: [-0.42, -0.25, 0.88], RS: [-0.25, -0.55, 0.8], LT: [-0.4, 0.05, 0.92], LS: [-0.4, -0.5, -0.75], LA: [0.3, -0.92, -0.25], LF: [0.2, -0.95, -0.2], RA: [-0.9, 0.0, 0.1], RF: [-0.6, 0.3, 0.7], plant: 1 },
    { t: 0.6, hip: 1.02, z: 2.08, pitch: 0.28, roll: 0.2, twist: -0.08, RT: [-0.14, -0.78, 0.6], RS: [-0.08, -0.93, 0.32], LT: [-0.18, -0.2, 0.95], LS: [-0.15, -0.88, -0.45], LA: [0.38, -0.7, -0.6], LF: [0.3, -0.8, -0.1], RA: [-0.55, -0.55, 0.45], RF: [-0.2, 0.05, 0.95], plant: 0.3 },
    { t: 0.74, hip: 0.89, z: 2.55, pitch: 0.24, roll: 0.02, twist: -0.1, RT: [-0.03, -0.9, 0.42], RS: [-0.02, -0.98, -0.18], LT: [0, -0.72, 0.68], LS: [0, -0.55, -0.83], LA: [0.3, -0.75, -0.6], LF: [0.12, -0.6, 0.75], RA: [-0.22, -0.78, 0.55], RF: [0.05, 0.05, 1], plant: 0 },
    { t: 0.92, hip: 0.91, z: 3.15, pitch: 0.2, roll: 0, twist: 0, RT: [-0.02, -0.94, -0.33], RS: [-0.02, -0.8, -0.6], LT: [0.02, -0.5, 0.86], LS: [0.02, -0.97, -0.2], LA: [0.25, -0.8, -0.5], LF: [0.1, -0.5, 0.85], RA: [-0.2, -0.85, 0.3], RF: [0.02, -0.1, 1], plant: 0 },
  ] },
  // A running jump: off the left foot, right knee driven up, the legs open over the top, arms against the legs, chest up;
  // down on the right foot and the left knee comes through into the run. (Mixamo's "Jump" bent him double with both arms behind.)
  jumpRun: { len: 0.84, keys: [
    { t: 0, hip: 0.88, z: 0, pitch: 0.2, roll: 0, twist: 0.12, RT: [-0.03, -0.62, 0.78], RS: [-0.03, -0.72, -0.7], LT: [0.02, -0.9, -0.44], LS: [0.02, -0.76, -0.65], LA: [0.24, -0.75, 0.55], LF: [0.0, -0.05, 1], RA: [-0.28, -0.72, -0.62], RF: [-0.18, -0.65, 0.6], plant: 0 },
    { t: 0.14, hip: 1.12, z: 0.5, pitch: 0.14, roll: 0, twist: 0.16, RT: [-0.04, -0.2, 0.98], RS: [-0.03, -0.98, 0.05], LT: [0.02, -0.84, -0.54], LS: [0.02, -0.66, -0.75], LA: [0.28, -0.4, 0.86], LF: [0.02, 0.2, 0.98], RA: [-0.35, -0.6, -0.7], RF: [-0.3, -0.7, 0.3], plant: 0 },
    { t: 0.32, hip: 1.32, z: 1.13, pitch: 0.16, roll: 0, twist: 0.14, RT: [-0.04, -0.3, 0.95], RS: [-0.03, -0.88, 0.45], LT: [0.03, -0.74, -0.66], LS: [0.03, -0.35, -0.94], LA: [0.36, -0.42, 0.8], LF: [0.1, 0.05, 1], RA: [-0.45, -0.58, -0.65], RF: [-0.42, -0.6, 0.25], plant: 0 },
    { t: 0.5, hip: 1.12, z: 1.76, pitch: 0.2, roll: 0, twist: 0.04, RT: [-0.03, -0.72, 0.69], RS: [-0.03, -0.94, 0.33], LT: [0.02, -0.92, -0.35], LS: [0.02, -0.3, -0.95], LA: [0.34, -0.7, 0.5], LF: [0.12, -0.15, 0.95], RA: [-0.4, -0.75, -0.4], RF: [-0.3, -0.5, 0.6], plant: 0 },
    { t: 0.64, hip: 0.87, z: 2.25, pitch: 0.24, roll: 0, twist: -0.06, RT: [-0.02, -0.88, 0.48], RS: [-0.02, -0.97, -0.24], LT: [0.02, -0.96, 0.25], LS: [0.02, -0.4, -0.91], LA: [0.28, -0.82, -0.1], LF: [0.12, -0.45, 0.85], RA: [-0.27, -0.85, 0.12], RF: [-0.08, -0.25, 0.95], plant: 0 },
    { t: 0.84, hip: 0.9, z: 2.95, pitch: 0.2, roll: 0, twist: -0.1, RT: [-0.02, -0.93, -0.36], RS: [-0.02, -0.78, -0.62], LT: [0.02, -0.52, 0.85], LS: [0.02, -0.95, -0.25], LA: [0.25, -0.75, -0.55], LF: [0.12, -0.55, 0.8], RA: [-0.22, -0.8, 0.45], RF: [0.02, -0.05, 1], plant: 0 },
  ] },
};
// a turn that takes (a, b) to (c, d): a to c exactly, b as near d as can be
function turn(a, b, c, d) {
  const M = (p, q) => { const x = p.clone().normalize(), z = new THREE.Vector3().crossVectors(x, q).normalize(), y = new THREE.Vector3().crossVectors(z, x); return new THREE.Matrix4().makeBasis(x, y, z); };
  return new THREE.Quaternion().setFromRotationMatrix(M(c, d).multiply(M(a, b).transpose()));
}
// the value of key field f at time t, on a curve through the keys (Catmull-Rom, by time)
function curve(K, f, t) {
  let i = 0; while (i < K.length - 2 && K[i + 1].t <= t) i++;
  const g = k => { const v = K[Math.max(0, Math.min(K.length - 1, k))][f]; return Array.isArray(v) ? v : [v]; }, T = k => K[Math.max(0, Math.min(K.length - 1, k))].t;
  const a = g(i), b = g(i + 1), h = T(i + 1) - T(i), u = (t - T(i)) / h, p = g(i - 1), n = g(i + 2);
  return a.map((x, k) => { const m0 = i > 0 ? (b[k] - p[k]) / (T(i + 1) - T(i - 1)) : (b[k] - x) / h, m1 = i < K.length - 2 ? (n[k] - x) / (T(i + 2) - T(i)) : (b[k] - x) / h; const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * x + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * b[k] + (u3 - u2) * h * m1; });
}
// bones: Mixamo's skeleton (skeleton()), rest: its world in the T pose. Returns the local turns and the hips' place at t
export function ownPose(name, t, bones, rest) {
  const K = OWN[name].keys, n = f => curve(K, f, t), v = f => V(n(f)).normalize(), one = f => n(f)[0], u = rest.get('Hips').p.y / HIP;
  const body = k => new THREE.Quaternion().setFromEuler(new THREE.Euler(one('pitch') * k, one('twist') * k, -one('roll') * k, 'YXZ'));
  const W = new Map(), set = (b, q) => { if (rest.has(b)) W.set(b, q.multiply(rest.get(b).q)); };
  set('Hips', body(0.6)); set('Spine', body(0.75)); set('Spine1', body(0.9)); set('Spine2', body(1)); set('Neck', body(0.55)); set('Head', body(0.2));   // (the head stays up, looking where he goes)
  const Y = V([0, 1, 0]), Z = V([0, 0, 1]);
  // two bones and a hinge: which way the joint bows out (bow), from the two directions; nearly straight, as given
  const bowOf = (a, b, other) => { const w = b.clone().addScaledVector(a, -a.dot(b)).negate(), l = w.length(), o = other.clone().addScaledVector(a, -a.dot(other)).normalize(); return o.lerp(l > 1e-3 ? w.divideScalar(l) : o, Math.min(1, l * 2.5)).normalize(); };
  for (const [side, S] of [['Left', 'L'], ['Right', 'R']]) {
    const th = v(S + 'T'), sh = v(S + 'S'), knee = bowOf(th, sh, Z), hinge = new THREE.Vector3().crossVectors(th, knee), kneeS = new THREE.Vector3().crossVectors(hinge, sh);
    const down = V([0, -1, 0]);
    set(side + 'UpLeg', turn(down, Z, th, knee)); const qs = turn(down, Z, sh, kneeS); set(side + 'Leg', qs.clone());
    const air = Math.max(0, Math.min(1, (one('hip') - 0.9) / 0.12)), qf = qs.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V([1, 0, 0]), 0.45 * air)); set(side + 'Foot', qf.clone()); set(side + 'ToeBase', qf.clone());
    const out = V([S === 'L' ? 1 : -1, 0, 0]), ua = v(S + 'A'), fa = v(S + 'F'), back = V([S === 'L' ? 0.25 : -0.25, 0.1, -1]), elbow = bowOf(ua, fa, back), hg = new THREE.Vector3().crossVectors(ua, elbow), elbowF = new THREE.Vector3().crossVectors(hg, fa), nz = V([0, 0, -1]);
    set(side + 'Shoulder', body(1)); set(side + 'Arm', turn(out, nz, ua, elbow)); const qa = turn(out, nz, fa, elbowF); set(side + 'ForeArm', qa.clone());
    // the hand along the arm; planted, flat on the top, fingers the way he goes
    const flat = turn(out, V([0, -1, 0]), V([S === 'L' ? 0.35 : -0.35, -0.12, 0.93]), V([0, -1, 0])), qh = qa.clone().slerp(flat, S === 'L' ? Math.max(0, Math.min(1, one('plant'))) : 0);
    for (const b of bones.keys()) if (b.startsWith(side + 'Hand')) set(b, qh.clone());
  }
  const local = new Map(); for (const [b, q] of W) { const p = bones.get(b).parent, pq = p ? (W.get(p) || rest.get(p).q) : new THREE.Quaternion(); local.set(b, pq.clone().invert().multiply(q)); }
  // the hips' place, in the skeleton's own units under its parent
  const P = bones.get('Hips').parent, pw = P ? rest.get(P) : null, at = new THREE.Vector3(0, one('hip') * u, one('z') * u); if (pw) at.sub(pw.p).applyQuaternion(pw.q.clone().invert()).divide(pw.sc);
  local.set('Hips#t', at); return local;
}
