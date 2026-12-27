// A gun in someone's hands: where it is held (ready, or up to the eye), both hands on it, the shoulders turned to it, the
// kick, and its moving parts as it is cocked, opened and loaded. The gun is placed first and the hands are brought to it, so
// the barrel points where it should whatever the legs are doing. The same for the wanderer and for friends in a room.
import * as THREE from 'three';
import { clamp, lerp, sm as smooth } from '../core/math.js';
import { bend } from '../world/folk.js';
import { solveLeg, turnWorld } from '../world/humanIK.js';
import { carry } from './weapons.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _g = V(), _s = V(), _q = Q(), _q2 = Q(), _m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
const look = (d, up, out) => { _e.crossVectors(up, d).normalize(); _g.crossVectors(d, _e); return out.setFromRotationMatrix(_m.makeBasis(_e, _g, d)); };
// held ready, from the right shoulder: [ahead, up, to the right] and where the barrel points
const READY = { revolver: [[0.2, -0.43, 0.03], [1, -0.75, -0.12]], rifle: [[0.17, -0.37, -0.03], [0.72, -0.12, -0.72]], shotgun: [[0.17, -0.37, -0.03], [0.72, -0.12, -0.72]], smg: [[0.19, -0.35, -0.03], [0.78, -0.1, -0.62]] };
// the same as one sees it oneself: higher, further out, the barrel ahead
const OWN = { revolver: [[0.5, -0.06, -0.07], [1, 0.16, -0.12]], rifle: [[0.36, -0.13, -0.06], [1, 0.05, -0.2]], shotgun: [[0.36, -0.13, -0.06], [1, 0.05, -0.2]], smg: [[0.36, -0.12, -0.06], [1, 0.05, -0.2]] };
// opened to load
const OPEN = { revolver: [[0.33, -0.2, -0.1], [1, 0.12, -0.35]], rifle: [[0.2, -0.27, -0.06], [0.9, 0.12, -0.45]], shotgun: [[0.24, -0.29, -0.06], [0.88, 0.16, -0.5]], smg: [[0.26, -0.2, -0.06], [0.88, 0.3, -0.42]] };

export class Armed {
  constructor(layer, root) { this.layer = layer; this.root = root; this.gun = null; this.id = null; this.slot = null; this.w = 0; this.aim = 0; this.kick = 0; this.kv = 0; this.sh = null; this.spin = 0; this.rest = null; this.n = 0; }
  /** the gun `id` in a slot ('hand' | 'back' | 'holster'), or none */
  async wear(id, slot) {
    if (this.id === id && this.slot === slot) return; const n = ++this.n; this.id = id; this.slot = slot; if (!id) { this.gun?.remove(); this.gun = null; return; }
    // (hung as it lies on a body at rest: the bones put to rest for a moment, then back)
    const g = await carry(this.root, id, slot, () => atRest(this.root, this.rest ||= restOf(this.root))); if (n !== this.n) { g?.remove(); return; }
    this.gun?.remove(); this.gun = g; if (g) { g.obj.traverse(o => { o.frustumCulled = false; }); this.qL = g.obj.quaternion.clone(); this.pL = g.obj.position.clone(); }
  }
  /** once a frame, after the body is posed. want: 0..1 hands on it; aim 0..1; yaw, pitch: where to; load: 0..1 through a loading, or -1; cock: 0..1 the hammer or bolt */
  pose(dt, { want, aim, yaw, pitch, load = -1, cock = 0, sway = 0, own = false }) {
    const L = this.layer, G = this.gun; this.w += (want - this.w) * (1 - Math.exp(-(want > this.w ? 9 : 12) * dt)); if (this.w < 0.005) this.w = 0;
    // the kick: a spring, thrown by kicked()
    this.kv += (-this.kick * 260 - this.kv * 24) * dt; this.kick += this.kv * dt;
    if (!G || this.slot !== 'hand' || !L.ok) return; this.moving(load, cock); if (!this.w) return;
    const w = this.w, long = this.id !== 'revolver', a = smooth(0, 1, aim), root = this.root, twist = (long ? -0.5 : -0.12) * a - (long ? 0.12 : 0);
    if (L.spine) { bend(L.spine, root, 0, 1, 0, (twist + sway) * w); bend(L.spine, root, 1, 0, 0, (pitch * 0.45 * a + (long ? 0.06 : 0.02) * a) * w); }
    if (L.head) { bend(L.head, root, 0, 1, 0, -(twist + sway) * w); bend(L.head, root, 1, 0, 0, (pitch * 0.4 + (long ? 0.12 : 0)) * a * w); if (long) bend(L.head, root, 0, 0, 1, 0.16 * a * w); }
    root.updateMatrixWorld(true);
    const f = _a.set(Math.sin(yaw), 0, Math.cos(yaw)).clone(), r = new THREE.Vector3(-f.z, 0, f.x), cp = Math.cos(pitch), d = new THREE.Vector3(f.x * cp, -Math.sin(pitch), f.z * cp);
    // the shoulder, steadied: a walk shakes it, and the barrel should not follow every step
    const sh = L.arm.R[0].getWorldPosition(V()).sub(root.position); if (!this.sh) this.sh = sh.clone(); else this.sh.lerp(sh, 1 - Math.exp(-(14 - 4 * a) * dt)); sh.copy(this.sh).add(root.position);
    const place = ([p, t]) => ({ p: V().copy(sh).addScaledVector(f, p[0]).addScaledVector(UP, p[1]).addScaledVector(r, p[2]), d: V().addScaledVector(f, t[0]).addScaledVector(UP, t[1]).addScaledVector(r, t[2]).normalize() });
    const at = place((own ? OWN : READY)[this.id]), qG = look(at.d, UP, Q()), pG = at.p;
    if (load >= 0) { const o = place(OPEN[this.id]), k = smooth(0, 0.14, load) * (1 - smooth(0.88, 1, load)); pG.lerp(o.p, k); qG.slerp(look(o.d, UP, _q), k); }
    if (a > 0) {   // up to the eye: the sights on the line of sight, the butt in the shoulder
      const sight = G.at('sight').position, eye = L.head ? L.head.getWorldPosition(V()).addScaledVector(UP, 0.07).addScaledVector(f, 0.09) : V().copy(sh).addScaledVector(UP, 0.2).addScaledVector(r, -0.17), qA = look(d, UP, Q());
      const pA = eye.addScaledVector(d, long ? 0.2 : 0.47).addScaledVector(r, long ? 0.045 : 0.02).addScaledVector(_g.copy(UP).applyQuaternion(qA), -sight.y - (long ? 0.035 : 0));
      const k = load >= 0 ? a * (1 - smooth(0, 0.14, load) * (1 - smooth(0.88, 1, load))) : a; pG.lerp(pA, k); qG.slerp(qA, k);
    }
    const K = this.kick; if (Math.abs(K) > 1e-4) { _d.set(0, 0, 1).applyQuaternion(qG); pG.addScaledVector(_d, -0.07 * K).addScaledVector(UP, (long ? 0.01 : 0.03) * K); qG.multiply(_q.setFromAxisAngle(_b.set(1, 0, 0), -(long ? 0.07 : 0.3) * K)); }
    // the right hand to the grip, as the gun lies in it
    const hand = L.arm.R[2], scale = hand.getWorldScale(_s).x, qH = Q().copy(qG).multiply(_q.copy(this.qL).invert()), pH = V().copy(pG).sub(_c.copy(this.pL).multiplyScalar(scale).applyQuaternion(qH));
    this.arm('R', pH, qH, w, _d.copy(r).multiplyScalar(0.55).addScaledVector(UP, -1).addScaledVector(f, -0.2)); L.grip('R', 0.95 * w);
    // the left to the fore-end (or under the grip); while loading, at the breech, down to the pocket and back
    G.obj.updateWorldMatrix(true, true); G.obj.getWorldQuaternion(qG); G.obj.getWorldPosition(pG); const sup = G.at('support').getWorldPosition(V()), fw = V().set(0, 0, 1).applyQuaternion(qG), gu = V().set(0, 1, 0).applyQuaternion(qG), gr = V().crossVectors(fw, gu);
    let lw = w * (long ? 1 : Math.max(a, load >= 0 ? 1 : 0)), along = long ? V().copy(fw).multiplyScalar(0.62).addScaledVector(gr, 0.62).addScaledVector(gu, 0.1) : V().copy(fw).multiplyScalar(0.8).addScaledVector(gr, 0.5).addScaledVector(gu, 0.05), palm = long ? gu.clone() : V().copy(gr).addScaledVector(fw, -0.3), curl = long ? 0.6 : 0.8;
    if (load >= 0) {
      const breech = V().copy(pG).addScaledVector(fw, 0.03).addScaledVector(gu, 0.06), pocket = L.leg.L[0].getWorldPosition(V()).addScaledVector(f, 0.14).addScaledVector(r, -0.03), trips = this.id === 'rifle' ? 3 : 2, u = clamp((load - 0.2) / 0.62, 0, 1) * trips, k = u > 0 && u < trips ? 0.5 - 0.5 * Math.cos((u % 1) * Math.PI * 2) : 0, on = smooth(0.14, 0.22, load) * (1 - smooth(0.8, 0.9, load));
      sup.lerp(breech, on).lerp(pocket, k * on); palm.lerp(V().copy(gr), on * 0.6); curl = lerp(curl, 0.5, on);
    }
    palm.addScaledVector(along.normalize(), -palm.dot(along)).normalize(); const F = this.left ||= palmOf(L, 'L');
    if (F) { const want3 = Q().setFromRotationMatrix(_m.makeBasis(V().crossVectors(palm, along), palm, along)), qh = want3.multiply(_q.copy(F).invert()); const wrist = sup.addScaledVector(along, -0.085).addScaledVector(palm, long ? -0.045 : -0.035); this.arm('L', wrist, qh, lw, _d.copy(r).multiplyScalar(-0.5).addScaledVector(UP, -1)); L.grip('L', curl * lw); }
  }
  // one arm: the wrist there, turned so, the elbow toward `pole`
  arm(s, at, q, w, pole) {
    const [up, low, hand] = this.layer.arm[s], P = pole.clone(), from = hand.getWorldPosition(V()), q0 = hand.getWorldQuaternion(Q()), goal = V().lerpVectors(from, at, w);
    up.updateWorldMatrix(true, true); solveLeg(up, low, hand, goal);
    const A = up.getWorldPosition(V()), C = hand.getWorldPosition(V()), ax = C.clone().sub(A).normalize(), B = low.getWorldPosition(V()).sub(A); B.addScaledVector(ax, -B.dot(ax)); P.addScaledVector(ax, -P.dot(ax));
    if (B.lengthSq() > 1e-6 && P.lengthSq() > 1e-6) { let an = B.angleTo(P); if (_c.crossVectors(B, P).dot(ax) < 0) an = -an; turnWorld(up, _q.setFromAxisAngle(ax, an * w)); }
    q0.slerp(q, w); hand.parent.getWorldQuaternion(_q2); hand.quaternion.copy(_q2.invert().multiply(q0)); hand.updateMatrixWorld(true);
  }
  kicked(k = 1) { this.kv += 21 * k; if (this.id === 'revolver') this.spin += Math.PI / 3; }
  moving(load, cock) {
    const P = this.gun.parts, open = load >= 0 ? smooth(0.12, 0.22, load) * (1 - smooth(0.82, 0.9, load)) : 0;
    if (P.barrel) P.barrel.rotation.x = open * (this.id === 'revolver' ? 0.95 : 0.6);
    if (P.cylinder) { P.cylinder.userData.a = lerp(P.cylinder.userData.a ?? this.spin, this.spin, 0.35); P.cylinder.rotation.z = P.cylinder.userData.a; }
    if (P.hammer) P.hammer.rotation.x = -0.75 * Math.max(cock, open); for (const [n, k] of [['hammerL', 0], ['hammerR', 1]]) if (P[n]) P[n].rotation.x = -0.6 * Math.max(open, cock > k * 0.01 ? Math.min(1, cock * 1.4) : 0);
    if (P.bolt) { const b = load >= 0 ? open : cock > 0 ? Math.sin(clamp(cock, 0, 1) * Math.PI) : 0, lift = Math.min(1, b * 3.2); P.bolt.rotation.z = -lift * 1.05; P.bolt.position.z = P.bolt.userData.home.z - Math.max(0, b * 1.45 - 0.45) * 0.09; }
    // (the submachine gun: its handle jumps back with every shot; the magazine is drawn out, and a full one pushed up)
    if (P.slide) P.slide.position.z = P.slide.userData.home.z - 0.055 * clamp(this.kick * 5, 0, 1); if (P.mag) { const o = load >= 0 ? smooth(0.12, 0.24, load) * (1 - smooth(0.62, 0.76, load)) : 0; P.mag.position.y = P.mag.userData.home.y - 0.2 * o; P.mag.visible = !(load > 0.3 && load < 0.54); }
    for (const n of ['trigger', 'triggerL', 'triggerR']) if (P[n]) P[n].rotation.x = this.kick > 0.15 ? 0.3 : 0;
  }
  muzzle(out) { return this.gun ? this.gun.at('muzzle').getWorldPosition(out) : null; }
  sight(out) { return this.gun ? this.gun.at('sight').getWorldPosition(out) : null; }
  dispose() { this.n++; this.gun?.remove(); this.gun = null; this.id = null; }
}
// the bones as they were modelled (their bind pose), whatever the clips have done since
function restOf(root) {
  const m = []; root.traverse(o => { if (o.isSkinnedMesh && !m.length) { const S = o.skeleton, inv = new Map(S.bones.map((b, i) => [b, S.boneInverses[i].clone().invert()])); for (const b of S.bones) { const par = inv.get(b.parent); if (!par) continue; const M = par.clone().invert().multiply(inv.get(b)), p = V(), q = Q(), s = V(); M.decompose(p, q, s); m.push([b, q]); } } }); return m;
}
function atRest(root, rest) { const was = rest.map(([b]) => b.quaternion.clone()); rest.forEach(([b, q]) => b.quaternion.copy(q)); root.updateMatrixWorld(true); return () => { rest.forEach(([b], i) => b.quaternion.copy(was[i])); root.updateMatrixWorld(true); }; }
// the left palm in the hand's own axes: columns across, palm, along (wrist to knuckles)
function palmOf(L, s) {
  const hand = L.arm[s][2], F = L.fingers[s], idx = F[0], mid = F[3], pk = F[9] || F[6]; if (!idx || !mid || !pk) return null;
  const h = hand.getWorldPosition(V()), inv = hand.getWorldQuaternion(Q()).invert(), al = mid.getWorldPosition(V()).sub(h).normalize(), ac = idx.getWorldPosition(V()).sub(pk.getWorldPosition(V())); ac.addScaledVector(al, -ac.dot(al)).normalize();
  const palm = V().crossVectors(al, ac); if (s === 'L') palm.negate();
  let th = null; hand.traverse(o => { if (!th && /_Finger0$/.test(o.name)) th = o; }); if (th && palm.dot(th.getWorldPosition(V()).sub(h)) < 0) palm.negate();
  const M = new THREE.Matrix4().makeBasis(V().crossVectors(palm, al), palm, al); return inv.multiply(Q().setFromRotationMatrix(M));
}
