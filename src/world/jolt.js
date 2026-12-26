// A body struck by a ball: the limb it hits is thrown the way the ball was going, shakes and comes back, and the rest of the body
// feels it a little. The same for one who is standing, sitting or lying dead: a pose laid over whatever the body is doing.
import * as THREE from 'three';
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _x = new THREE.Vector3(), _q = new THREE.Quaternion(), _w = new THREE.Quaternion(), _e = new THREE.Vector3(), _f = new THREE.Vector3();
const FINE = /finger|thumb|toe|eye|jaw|lip|brow|cheek|tongue|nub|_end|twist|hair|ear|index|middle|ring|pinky/i;
// the bones that matter, each with where it ends (the next one down the limb)
function bonesOf(body) {
  if (body.sticks) return body.sticks; const l = []; body.root.traverse(o => { if (o.isBone && !FINE.test(o.name)) for (const c of o.children) if (c.isBone && !FINE.test(c.name)) l.push({ b: o, c, r: /spine|pelvis|hips|chest|neck|clavicle|shoulder|body|torso/i.test(o.name) ? 0.17 : /thigh|upleg/i.test(o.name) ? 0.12 : 0.085 }); });
  const head = []; body.root.traverse(o => { if (o.isBone && /head$/i.test(o.name)) head.push(o); }); if (head[0]) l.push({ b: head[0], c: null, r: 0.15 }); return body.sticks = l;
}
const ends = s => { _a.setFromMatrixPosition(s.b.matrixWorld); if (s.c) _b.setFromMatrixPosition(s.c.matrixWorld); else _b.copy(_a).addScaledVector(_c.setFromMatrixColumn(s.b.matrixWorld, 0).normalize(), 0.12); };
/** how far along the line (o, d) it meets this body as it lies or falls: its bones, each as thick as its limb; null for a miss */
export function meetsBody(body, pos, o, d, wide = 1) {
  const t0 = _x.copy(pos).sub(o).dot(d); if (_x.addScaledVector(d, -t0).lengthSq() > 4.8 * wide * wide) return null; let best = null;
  for (const s of bonesOf(body)) {
    ends(s); _e.subVectors(_b, _a); _f.subVectors(_a, o); const l2 = _e.lengthSq(); if (l2 > 1.5 * wide * wide) continue; const de = d.dot(_e), df = d.dot(_f), ef = _e.dot(_f), D = l2 - de * de; let u = D > 1e-6 ? (de * df - ef) / D : 0; u = Math.min(1, Math.max(0, u));
    const t = df + de * u; if (t < 0) continue; _c.copy(_a).addScaledVector(_e, u).sub(o).addScaledVector(d, -t); if (_c.lengthSq() < s.r * s.r * wide * wide && (best == null || t < best)) best = t;
  }
  return best;
}
/** struck at a point by a ball going along d; k: how hard */
export function jolt(m, body, at, d, k = 1) {
  let best = null, bd = 1e9, u = 0; for (const s of bonesOf(body)) { ends(s); _e.subVectors(_b, _a); const l = _e.lengthSq() || 1, q = Math.min(1, Math.max(0, _c.subVectors(at, _a).dot(_e) / l)), D = _c.copy(_a).addScaledVector(_e, q).distanceTo(at) - s.r * 0.6; if (D < bd) { bd = D; best = s; u = q; } }
  if (!best) return; const J = m.jolts ||= [], add = (b, amp, w) => { if (!b?.isBone) return; _a.setFromMatrixPosition(b.matrixWorld); const ax = _c.subVectors(at, _a).cross(d); if (ax.lengthSq() < 1e-4) ax.set(d.z, 0, -d.x); J.push({ b, ax: ax.clone().normalize(), amp, w, t: 0 }); };
  const small = best.r < 0.12; add(best.b, (small ? 0.62 : 0.24) * k, small ? 24 : 30); if (small && best.b.parent) add(best.b.parent, 0.3 * k, 20); const mid = bonesOf(body).find(s => /spine1$|spine_?0?1|chest/i.test(s.b.name)) || bonesOf(body).find(s => /spine|torso/i.test(s.b.name)); if (mid && mid.b !== best.b) add(mid.b, 0.13 * k, 27); while (J.length > 9) J.shift();
  m.shove = { x: d.x * 0.05 * k, z: d.z * 0.05 * k, t: 0 }; m.jolted = (m.jolted || 0) + 1;
}
/** before the body's own movement is worked out: what was laid over it is taken off */
export function unjolt(m) { if (m.joltKept) { for (const [b, q] of m.joltKept) b.quaternion.copy(q); m.joltKept = null; } }
/** and after it */
export function joltPose(m, root, dt) {
  const J = m.jolts; if (m.shove) { const s = m.shove; s.t += dt; const e = Math.exp(-7 * s.t) * Math.sin(Math.min(1, s.t * 22) * Math.PI / 2); root.position.x += s.x * e; root.position.z += s.z * e; if (s.t > 0.8) m.shove = null; }
  if (!J?.length) return; root.updateMatrixWorld(true); const kept = m.joltKept = [];
  for (const j of J) { j.t += dt; const a = j.amp * Math.exp(-6.5 * j.t) * Math.sin(j.w * j.t); if (!kept.some(k => k[0] === j.b)) kept.push([j.b, j.b.quaternion.clone()]); _x.copy(j.ax).applyQuaternion(j.b.getWorldQuaternion(_w).invert()); j.b.quaternion.multiply(_q.setFromAxisAngle(_x.normalize(), a)); }
  m.jolts = J.filter(j => j.t < 0.75);
}
