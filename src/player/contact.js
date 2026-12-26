// The body touching the world, laid over the motion capture. One BodyLayer per body (the wanderer, a friend's):
//   carry over  a change of what the body is doing (standing -> sitting, on foot -> on the horse) starts from the pose
//               it was really in and eases into the new one, so nothing snaps
//   reach       a hand put on a thing: the wheel, the reins, a wall's edge, a door, a dog's head
//   grip        the fingers closing
//   crouch      the hips lowered with the feet left where they are
//   lock        a planted foot stays on its spot of ground while the body passes over it
// Per frame:  before(dt) ... the clips and the shaped poses ... settle(dt)  and in between, any of the others.
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';
import { turnWorld, solveLeg } from '../world/humanIK.js';
import { bend } from '../world/folk.js';
import { spring } from './motion.js';

const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _q = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

// a gap x0 (closing at v0) brought to nothing over T: starts at the speed it had, ends at rest (a quintic)
export function fade(x0, v0, T, t) {
  if (t >= T) return 0; const T2 = T * T, a0 = Math.max(0, (-8 * v0 * T - 20 * x0) / T2);
  const A = -(a0 * T2 + 6 * v0 * T + 12 * x0) / (2 * T2 * T2 * T), B = (3 * a0 * T2 + 16 * v0 * T + 30 * x0) / (2 * T2 * T2), C = -(3 * a0 * T2 + 12 * v0 * T + 20 * x0) / (2 * T2 * T);
  return ((((A * t + B) * t + C) * t + a0 / 2) * t + v0) * t + x0;
}
const span = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));
const angleOf = q => 2 * Math.acos(Math.min(1, Math.abs(q.w)));

const _kn = new THREE.Vector3();
export class BodyLayer {
  constructor(root) {
    this.root = root; this.bones = []; this.hip = null;
    const find = re => { let b = null; root.traverse(o => { if (!b && re.test(o.name)) b = o; }); return b; };
    // (the face's bones are face.js's; the hips' own node carries their height too)
    root.traverse(o => { if (o.isBone && !/Eye|Mouth|Lip|Cheek|brow|Jaw|Tongue|Nose|Masseter|Caninus/i.test(o.name)) this.bones.push(o); });
    this.hip = find(/^Bip01$/); if (this.hip && !this.bones.includes(this.hip)) this.bones.push(this.hip);
    this.arm = {}; this.leg = {}; this.toe = {};
    for (const s of ['L', 'R']) {
      this.arm[s] = [find(new RegExp(`_${s}_UpperArm$`)), find(new RegExp(`_${s}_Forearm$`)), find(new RegExp(`_${s}_Hand$`))];
      this.leg[s] = [find(new RegExp(`_${s}_Thigh$`)), find(new RegExp(`_${s}_Calf$`)), find(new RegExp(`_${s}_Foot$`))]; this.toe[s] = find(new RegExp(`_${s}_Toe0$`));
    }
    this.fingers = { L: [], R: [] };
    for (const s of ['L', 'R']) for (const n of ['1', '2', '3', '4']) for (const j of ['', '1', '2']) { const b = find(new RegExp(`_${s}_Finger${n}${j}$`)); if (b) this.fingers[s].push(b); }
    this.ok = !!(this.arm.L[2] && this.arm.R[2] && this.leg.L[2] && this.leg.R[2]);
    const n = this.bones.length;
    this.raw = this.bones.map(b => b.quaternion.clone()); this.last = this.bones.map(b => b.quaternion.clone()); this.from = this.bones.map(b => b.quaternion.clone());
    this.hipRaw = this.hip ? this.hip.position.clone() : new THREE.Vector3(); this.hipLast = new THREE.Vector3(); this.hipFrom = new THREE.Vector3();
    this.pLast = new THREE.Vector3(); this.pFrom = new THREE.Vector3(); this.qLast = new THREE.Quaternion(); this.qFrom = new THREE.Quaternion();
    // (a change of pose with the body still moving: the gap between the old and the new is what fades, so the new movement
    // plays at its full pace from its first frame and the old one's own speed carries on into it)
    this.prev = this.bones.map(b => b.quaternion.clone()); this.gap = this.bones.map(() => ({ ax: new THREE.Vector3(1, 0, 0), x: 0, v: 0 })); this.hipPrev = new THREE.Vector3(); this.hipGap = { ax: new THREE.Vector3(), x: 0 };
    this.clean = this.bones.map(b => b.quaternion.clone());   // (last frame's pose before any gap was laid over it)
    this.gt = 1; this.gT = 0; this.gNew = false; this.dt = 1 / 60; this.stepWas = 0;
    this.main = this.bones.map((b, i) => /Spine|Thigh|Calf|UpperArm|Forearm|Pelvis/.test(b.name) ? i : -1).filter(i => i >= 0); this.isArm = this.bones.map(b => /Arm|Forearm/.test(b.name)); this.isLeg = this.bones.map(b => /Pelvis|Thigh|Calf|Foot|Toe|^Bip01$/.test(b.name)); this.gL = 1;
    this.under = new Map();   // (bones with something laid over them that is not theirs to carry on: the pose without it)
    this.spine = find(/_Spine1$/) || find(/_Spine$/); this.head = find(/_Head$/);
    this.footLast = { L: { p: new THREE.Vector3(), q: new THREE.Quaternion() }, R: { p: new THREE.Vector3(), q: new THREE.Quaternion() } }; this.footFrom = { L: { p: new THREE.Vector3(), q: new THREE.Quaternion() }, R: { p: new THREE.Vector3(), q: new THREE.Quaternion() } };
    this.t = 1; this.T = 0; this.arc = 0; this.path = null; this.has = false; this.n = n;
    this.w = { L: 0, R: 0 }; this.at = { L: new THREE.Vector3(), R: new THREE.Vector3() };
    this.foot = { L: { on: false, w: 0, p: new THREE.Vector3() }, R: { on: false, w: 0, p: new THREE.Vector3() } };
    if (this.ok) this.curl = this.measureCurl();
  }
  // which way a finger bends (skeletons differ): the turn that brings its tip nearest the wrist
  measureCurl() {
    const out = {};
    for (const s of ['L', 'R']) {
      const F = this.fingers[s], base = F[0], mid = F[1], tip = F[2], wrist = this.arm[s][2]; if (!tip) continue;
      const ax = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)], q0 = base.quaternion.clone(), q1 = mid.quaternion.clone(); let best = null, bd = 1e9;
      for (const a of ax) for (const sg of [1, -1]) {
        base.quaternion.copy(q0).multiply(_q.setFromAxisAngle(a, sg * 0.8)); mid.quaternion.copy(q1).multiply(_q); wrist.updateMatrixWorld(true);
        const d = tip.getWorldPosition(_a).distanceTo(wrist.getWorldPosition(_b)); if (d < bd) { bd = d; best = a.clone().multiplyScalar(sg); }
      }
      base.quaternion.copy(q0); mid.quaternion.copy(q1); wrist.updateMatrixWorld(true); out[s] = best;
    }
    return out;
  }
  // before the mixer: the bones as the clips left them (a clip only writes a bone whose value changed, so what was
  // laid over a still one would otherwise add up, frame after frame)
  before() { for (let i = 0; i < this.n; i++) this.bones[i].quaternion.copy(this.raw[i]); if (this.hip) this.hip.position.copy(this.hipRaw); }
  // straight after the mixer
  clipped() { for (let i = 0; i < this.n; i++) this.raw[i].copy(this.bones[i].quaternion); if (this.hip) this.hipRaw.copy(this.hip.position); }

  /** begin easing out of the pose on screen now, over T seconds; arc: how high the body lifts on the way (m) */
  carryOver(T, arc = 0, still = false, legs = 1) {   // (legs: how much longer the hips and legs take; still: only the pose; the body goes on moving as it was)
    if (!this.has) return;
    if (still) { if (this.t < this.T) return; this.gT = T; this.gL = legs; this.gt = 0; this.gNew = true; return; }
    this.gt = this.gT; this.gNew = false; this.path = null;
    for (const s of ['L', 'R']) { this.footFrom[s].p.copy(this.footLast[s].p); this.footFrom[s].q.copy(this.footLast[s].q); }
    for (let i = 0; i < this.n; i++) this.from[i].copy(this.last[i]);
    if (this.hip) this.hipFrom.copy(this.hipLast);
    this.pFrom.copy(this.pLast); this.qFrom.copy(this.qLast); this.t = 0; this.T = T; this.arc = arc; this.poseOnly = still; this.climb = 0;
  }
  /** no easing after all: the new pose at once */
  cut() { this.t = this.T; this.climb = 0; this.path = null; }
  get moving() { return this.t < this.T; }
  // the eased pose (after every shaped pose, before the hands)
  blend(dt) {
    this.dt = dt; if (this.t >= this.T) { this.closeGap(dt); return 1; }
    this.t += dt; const x = clamp(this.t / this.T, 0, 1), k = ease(x);
    if (this.pFrom.distanceTo(this.root.position) > 6) { this.t = this.T; return 1; }   // (travelled away: no gliding across the map)
    if (this.path) return this.along(x);
    for (let i = 0; i < this.n; i++) { _q.copy(this.bones[i].quaternion); this.bones[i].quaternion.slerpQuaternions(this.from[i], _q, k); }
    if (this.hip) { _a.copy(this.hip.position); this.hip.position.lerpVectors(this.hipFrom, _a, k); }
    if (this.poseOnly) { this.root.updateMatrixWorld(true); return k; }
    if (this.climb) {   // (into the saddle: up beside the horse first, then across; down again the other way round)
      const up = this.climb > 0, ky = up ? ease(clamp(x / 0.62, 0, 1)) : ease(clamp((x - 0.35) / 0.65, 0, 1)), kx = up ? ease(clamp((x - 0.38) / 0.62, 0, 1)) : ease(clamp(x / 0.7, 0, 1));
      _a.copy(this.root.position); this.root.position.set(lerp(this.pFrom.x, _a.x, kx), lerp(this.pFrom.y, _a.y, ky), lerp(this.pFrom.z, _a.z, kx));
      _q.copy(this.root.quaternion); this.root.quaternion.slerpQuaternions(this.qFrom, _q, kx); this.root.updateMatrixWorld(true);
      // the far leg: back and out, over the horse's rump
      const w = Math.sin(Math.PI * clamp(up ? (x - 0.3) / 0.62 : x / 0.7, 0, 1)), s = this.over, sg = s === 'L' ? 1 : -1;
      bend(this.leg[s][0], this.root, 1, 0, 0, 0.85 * w); bend(this.leg[s][0], this.root, 0, 0, 1, sg * 0.95 * w); this.root.updateMatrixWorld(true);
      return k;
    }
    _a.copy(this.root.position); this.root.position.lerpVectors(this.pFrom, _a, k); this.root.position.y += Math.sin(Math.PI * x) * this.arc;
    _q.copy(this.root.quaternion); this.root.quaternion.slerpQuaternions(this.qFrom, _q, k);
    this.root.updateMatrixWorld(true);
    return k;
  }
  // what is left of the gap between the last pose and this movement, laid over it
  closeGap(dt) {
    if (!this.has) return;
    // (nothing asked for it, but the pose would jump: the same treatment, whatever the cause)
    if (!this.gNew) {
      let step = 0; for (const i of this.main) { if (this.isArm[i] && (this.w.L > 0.05 || this.w.R > 0.05)) continue; const a = 2 * Math.acos(Math.min(1, Math.abs(this.bones[i].quaternion.dot(this.clean[i])))); step = Math.max(step, a * (this.isArm[i] ? 0.7 : 1)); }
      if (step > Math.max(0.2, 12 * dt) && step > 2.5 * this.stepWas) { this.gT = 0.24; this.gL = 1; this.gt = 0; this.gNew = true; this.caught = (this.caught || 0) + 1; } this.stepWas = step;
    }
    for (let i = 0; i < this.n; i++) this.clean[i].copy(this.bones[i].quaternion);
    if (this.gNew) {
      this.gNew = false; const h = Math.max(this.dtLast || dt, 1e-3);
      for (let i = 0; i < this.n; i++) {
        const g = this.gap[i]; _q1.copy(this.bones[i].quaternion).invert(); _q.copy(this.last[i]).multiply(_q1); if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
        const x = angleOf(_q), sn = Math.sin(x / 2); g.x = x; if (x < 1e-4) { g.x = 0; continue; } g.ax.set(_q.x / sn, _q.y / sn, _q.z / sn);
        _q2.copy(this.prev[i]).multiply(_q1); if (_q2.w < 0) _q2.set(-_q2.x, -_q2.y, -_q2.z, -_q2.w); const xp = 2 * Math.atan2(_q2.x * g.ax.x + _q2.y * g.ax.y + _q2.z * g.ax.z, _q2.w);
        g.v = clamp((x - xp) / h, -5 * x / this.gT, 4);
      }
      if (this.hip) { _a.subVectors(this.hipLast, this.hip.position); this.hipGap.x = _a.length(); if (this.hipGap.x > 1e-5) this.hipGap.ax.copy(_a).divideScalar(this.hipGap.x); }
    }
    const slow = this.gT * this.gL; if (this.gt >= Math.max(this.gT, slow)) return;
    this.gt += dt; for (let i = 0; i < this.n; i++) { const g = this.gap[i]; if (g.x) this.bones[i].quaternion.premultiply(_q.setFromAxisAngle(g.ax, fade(g.x, g.v, this.isLeg[i] ? slow : this.gT, this.gt))); }
    if (this.hip && this.hipGap.x > 1e-5) this.hip.position.addScaledVector(this.hipGap.ax, fade(this.hipGap.x, 0, slow, this.gt));
    this.root.updateMatrixWorld(true);
  }
  /**
   * Down on to something and up from it, as a body does it. path: { kind: 'sit' | 'board', back (the same, reversed), feet(s, out)
   * (where the feet rest at the far end; else where the clip has them), first (the leg that goes in first) }.
   * u runs 0 (standing) to 1 (seated), whichever way it is played.
   */
  along(x) {
    const p = this.path, u = p.back ? 1 - x : x, sit = p.kind === 'sit', S = {};
    this.root.updateMatrixWorld(true);
    for (const s of ['L', 'R']) {   // each foot's two ends
      const ft = this.leg[s][2], now = { p: ft.getWorldPosition(new THREE.Vector3()), q: ft.getWorldQuaternion(new THREE.Quaternion()) }, was = this.footFrom[s]; if (!p.back && p.feet) p.feet(s, now.p); if (sit && p.ground) now.p.y = p.ground(now.p);
      S[s] = p.back ? { a: now, b: was } : { a: was, b: now };
    }
    const to = w => p.back ? 1 - w : w;   // (how much of the pose being gone to)
    const kp = to(sit ? span(0.14, 0.95, u) : span(0.2, 0.86, u)), kx = to(sit ? span(0.05, 0.85, u) : span(0.2, 0.8, u)), ky = to(sit ? span(0.16, 0.97, u) : span(0.34, 0.86, u)), kr = to(sit ? span(0, 0.6, u) : span(0.15, 0.75, u));
    for (let i = 0; i < this.n; i++) { _q.copy(this.bones[i].quaternion); this.bones[i].quaternion.slerpQuaternions(this.from[i], _q, kp); }
    if (this.hip) { _a.copy(this.hip.position); this.hip.position.lerpVectors(this.hipFrom, _a, ky); }
    _a.copy(this.root.position); this.root.position.set(lerp(this.pFrom.x, _a.x, kx), lerp(this.pFrom.y, _a.y, ky), lerp(this.pFrom.z, _a.z, kx));
    _q.copy(this.root.quaternion); this.root.quaternion.slerpQuaternions(this.qFrom, _q, kr);
    // the weight kept over the feet: the chest goes forward as the hips go back and down
    const lean = Math.sin(Math.PI * clamp((u - 0.04) / 0.94, 0, 1)) * (sit ? 0.62 : 0.4); if (this.spine) bend(this.spine, this.root, 1, 0, 0, lean); if (this.head) bend(this.head, this.root, 1, 0, 0, -lean * 0.55);
    this.root.updateMatrixWorld(true);
    for (const s of ['L', 'R']) {
      const F = S[s], one = s === p.first, w = sit ? (one ? span(0.02, 0.26, u) : span(0.16, 0.42, u)) : (one ? span(0.03, 0.46, u) : span(0.46, 0.92, u)), lift = Math.sin(Math.PI * w);
      _c.lerpVectors(F.a.p, F.b.p, sit ? w : Math.max(0, w * w * (3 - 2 * w))); _c.y += lift * (sit ? Math.min(0.07, 0.5 * Math.hypot(F.a.p.x - F.b.p.x, F.a.p.z - F.b.p.z)) : 0.36);   // (into the jeep: over its side)
      const [up, low, ft] = this.leg[s], goal = _c.clone(); bend(up, this.root, 1, 0, 0, -0.12); bend(low, this.root, 1, 0, 0, 0.24); up.updateWorldMatrix(true, true); solveLeg(up, low, ft, goal, _kn.set(-1, 0, 0).applyQuaternion(this.root.quaternion));
      _q1.slerpQuaternions(F.a.q, F.b.q, w); ft.parent.getWorldQuaternion(_q2); ft.quaternion.copy(_q2.invert().multiply(_q1)); ft.updateMatrixWorld(true);
    }
    return kp;
  }
  /** the foot pointed along dir (world): the sole on a sloping pedal */
  aimFoot(s, dir, w = 1) {
    const ft = this.leg[s][2], toe = this.toe[s]; if (!toe) return; ft.updateWorldMatrix(true, true); ft.getWorldPosition(_a); toe.getWorldPosition(_b); _b.sub(_a).normalize();
    _q.setFromUnitVectors(_b, _c.copy(dir).normalize()); if (w < 1) _q.slerp(_q1.identity(), 1 - w); turnWorld(ft, _q.clone());
  }
  // the end of the frame: what is on screen, remembered (and the hips' height given back to the clip)
  settle() {
    for (let i = 0; i < this.n; i++) { this.prev[i].copy(this.last[i]); this.last[i].copy(this.under.get(this.bones[i]) || this.bones[i].quaternion); } this.under.clear(); this.dtLast = this.dt;
    if (this.ok) for (const s of ['L', 'R']) { const ft = this.leg[s][2]; ft.updateWorldMatrix(true, false); ft.getWorldPosition(this.footLast[s].p); ft.getWorldQuaternion(this.footLast[s].q); }
    if (this.hip) this.hipLast.copy(this.hip.position);
    this.pLast.copy(this.root.position); this.qLast.copy(this.root.quaternion); this.has = true;
  }

  /** a hand to a place in the world; want 0..1 is eased toward. Call every frame with want 0 to let go. */
  reach(s, target, want, dt, rate = 9) {
    if (!this.ok) return 0;
    const W = (this.ws ||= { L: {}, R: {} })[s]; W.x = this.w[s]; this.w[s] = clamp(spring(W, target ? want : 0, rate * 2, dt), 0, 1); const w = this.w[s];   // (sets off gently: motion.js)
    if (target) this.at[s].copy(target);
    if (w < 0.01) return 0;
    const [up, low, hand] = this.arm[s], q0 = up.quaternion.clone(), q1 = low.quaternion.clone();
    up.updateWorldMatrix(true, true);
    // (the palm goes there, not the wrist: the wrist stops short of it, on the arm's own side)
    up.getWorldPosition(_c); _d.subVectors(this.at[s], _c); const L = _d.length(); if (L > 0.1) _d.multiplyScalar(Math.max(0.05, L - 0.075) / L); _d.add(_c);
    const goal = _d.clone();
    solveLeg(up, low, hand, goal);
    // the elbow hangs down and a little out, never up or through the ribs
    up.getWorldPosition(_a); low.getWorldPosition(_b); hand.getWorldPosition(_c);
    const axis = _e.subVectors(_c, _a).normalize().clone(), el = _b.sub(_a); el.addScaledVector(axis, -el.dot(axis));
    const pole = new THREE.Vector3(s === 'L' ? 0.45 : -0.45, -1, -0.25).applyQuaternion(this.root.quaternion); pole.addScaledVector(axis, -pole.dot(axis));
    if (el.lengthSq() > 1e-5 && pole.lengthSq() > 1e-4) {
      el.normalize(); pole.normalize(); const ang = Math.atan2(_c.crossVectors(el, pole).dot(axis), el.dot(pole));
      turnWorld(up, _q.setFromAxisAngle(axis, ang));
    }
    if (w < 0.995) { _q1.copy(up.quaternion); _q2.copy(low.quaternion); up.quaternion.slerpQuaternions(q0, _q1, w); low.quaternion.slerpQuaternions(q1, _q2, w); up.updateMatrixWorld(true); }
    return w;
  }
  /** fingers closed by k (0 as the clip has them, 1 a fist) */
  grip(s, k) {
    const ax = this.curl?.[s]; if (!ax || k < 0.01) return;
    this.fingers[s].forEach((f, i) => f.quaternion.multiply(_q.setFromAxisAngle(ax, k * [0.75, 1.0, 0.7][i % 3])));
  }
  /** a foot to a place in the world (the ankle) */
  step(s, target, w = 1) {
    if (!this.ok || w < 0.01) return; const [up, low, foot] = this.leg[s]; up.updateWorldMatrix(true, true);
    foot.getWorldPosition(_a); solveLeg(up, low, foot, _b.lerpVectors(_a, target, w).clone(), _kn.set(-1, 0, 0).applyQuaternion(this.root.quaternion));
  }
  /** the toes no lower than y: the foot tipped up about the ankle */
  flat(s, y) {
    const foot = this.leg[s][2], toe = this.toe[s]; if (!this.ok || !toe) return;
    foot.updateWorldMatrix(true, true); foot.getWorldPosition(_a); toe.getWorldPosition(_b); if (_b.y >= y - 0.002) return;
    const f = _b.clone().sub(_a), len = f.length(), h = Math.hypot(f.x, f.z), dy = Math.max(-len * 0.98, Math.min(len * 0.98, y - _a.y)), k = Math.sqrt(len * len - dy * dy) / Math.max(h, 1e-4);
    const to = new THREE.Vector3(f.x * k, dy, f.z * k).normalize(), q = new THREE.Quaternion().setFromUnitVectors(f.normalize(), to);
    const w = foot.getWorldQuaternion(new THREE.Quaternion()).premultiply(q); foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(w)); foot.updateMatrixWorld(true);
  }
  /** the hips down by d metres (and forward by f), the feet where they were */
  crouch(d, f = 0) {
    if (!this.ok || d < 0.005) return;
    this.root.updateMatrixWorld(true); const F = ['L', 'R'].map(s => this.leg[s][2].getWorldPosition(new THREE.Vector3())), Q = ['L', 'R'].map(s => this.leg[s][2].getWorldQuaternion(new THREE.Quaternion()));
    // (straight legs have no knee to bend by: start them bent)
    for (const s of ['L', 'R']) { bend(this.leg[s][0], this.root, 1, 0, 0, -0.35); bend(this.leg[s][1], this.root, 1, 0, 0, 0.6); }
    this.root.position.y -= d; if (f) this.root.position.add(_a.set(0, 0, f).applyQuaternion(this.root.quaternion)); this.root.updateMatrixWorld(true);
    ['L', 'R'].forEach((s, i) => { this.step(s, F[i]); const ft = this.leg[s][2]; ft.parent.getWorldQuaternion(_q); ft.quaternion.copy(_q.invert().multiply(Q[i])); ft.updateMatrixWorld(true); });
  }
  /**
   * A foot on the ground stays there. low(s): how planted each foot is (0..1). The spot is let go when the foot lifts,
   * or when holding it would stretch the leg. Before the body's own drop and tilt to the ground.
   */
  lock(dt, planted, on, maxOff = 0.2) {
    if (!this.ok) return;
    for (const s of ['L', 'R']) {
      const F = this.foot[s], ft = this.leg[s][2]; ft.getWorldPosition(_a);
      const down = on && planted[s] > 0.75;
      if (down && !F.on) { F.on = true; F.p.copy(_a); }
      else if (!down) F.on = false;
      // (let go gently: at full speed at once, a leg stretched behind snapped forward at every step)
      F.go = F.on ? 0 : Math.min(1, (F.go || 0) + dt / 0.12);
      if (F.on) {
        // how far the clip has carried the foot from its spot: held fully up to maxOff, then dragged along behind
        _c.set(F.p.x - _a.x, 0, F.p.z - _a.z); const d = _c.length(); if (d > maxOff) { _c.multiplyScalar(maxOff / d); F.p.set(_a.x + _c.x, _a.y, _a.z + _c.z); }
        (F.off ||= new THREE.Vector3()).copy(_c);
      } else if (F.off) F.off.multiplyScalar(Math.exp(-(5 + 13 * F.go) * dt));   // (lifting: the rest of the way made up in the air)
      if (F.off && F.off.lengthSq() > 1e-6) {
        // (never so far that the leg is pulled dead straight: there the knee flips open and shut in a frame)
        const [up, low] = this.leg[s]; up.getWorldPosition(_b); low.getWorldPosition(_c); const L = (_b.distanceTo(_c) + _c.distanceTo(_a)) * 0.985, hip = _b.clone(), far = Math.max(L, hip.distanceTo(_a));
        for (let i = 0; i < 6 && _b.copy(_a).add(F.off).distanceTo(hip) > far; i++) F.off.multiplyScalar(0.8);
        if (F.on) { F.p.x = _a.x + F.off.x; F.p.z = _a.z + F.off.z; }
        this.step(s, _b.copy(_a).add(F.off).clone());
      }
    }
  }
  unlock() { for (const s of ['L', 'R']) { this.foot[s].on = false; this.foot[s].off = null; } }
}

/** in the air with nothing under the feet (a jump from standing, a step off a wall). w: how much of it; vy: up or
    down, m/s: arms thrown up on the way up and out for balance on the way down, knees drawn up, then legs reaching */
export function airPose(L, w, vy, near) {
  const root = L.root, up = clamp(vy / 4.5, -1, 1), rise = Math.max(0, up), reach = near * Math.max(0, -up);
  for (const [s, sg] of [['L', 1], ['R', -1]]) {
    const [th, ca, ft] = L.leg[s], one = sg > 0 ? 1.15 : 0.8, tuck = lerp(0.62, 0.32, Math.max(rise, reach)) * one;
    bend(th, root, 1, 0, 0, -w * tuck); bend(ca, root, 1, 0, 0, w * tuck * 1.6); bend(ft, root, 1, 0, 0, w * lerp(0.5 * rise, -0.1, reach));
  }
}

/** the arms of a jump from standing, laid over the clip (A: swingArms in motion.js) */
export function armsPose(L, A, w) {
  if (w < 0.01) return;
  for (const [s, sg] of [['L', 1], ['R', -1]]) { const [ua, la] = L.arm[s], a = A[s]; bend(ua, L.root, 1, 0, 0, w * a.s.x); bend(ua, L.root, 0, 0, 1, sg * w * Math.max(-0.1, a.o.x)); bend(la, L.root, 1, 0, 0, w * Math.min(0.15, a.e.x)); }
}

/* ---- swimming: a breaststroke, head up, the body long in the water; upright and treading when you stop ----
   a stroke is glide, pull, tuck, shoot: [when, arm forward (x), arm out (y), elbow, thigh, spread, knee] */
const STROKE = [
  [0.00, -2.75, 0.05, -0.10, 0.05, 0.06, 0.10],
  [0.24, -2.65, 0.15, -0.10, 0.05, 0.06, 0.10],
  [0.46, -1.75, 0.95, -0.55, -0.10, 0.10, 0.45],
  [0.62, -0.95, 0.35, -1.75, -0.75, 0.40, 1.75],
  [0.76, -1.70, 0.05, -1.25, -0.55, 0.65, 1.35],
  [0.90, -2.55, 0.02, -0.25, 0.00, 0.32, 0.30],
  [1.00, -2.75, 0.05, -0.10, 0.05, 0.06, 0.10],
];
const P = new Float32Array(6);
/** st: { ph, prone } kept between frames. surface: the water's height. Sets the body's place, tilt and limbs. */
export function swimPose(L, st, surface, yaw, speed, dt, spine, head) {
  const root = L.root, sm = k => 1 - Math.exp(-k * dt);
  st.prone = lerp(st.prone ?? 0, clamp((speed - 0.2) / 0.4, 0, 1), sm(2.5));
  st.ph = ((st.ph || 0) + dt * lerp(0.75, 0.5 + speed * 0.2, st.prone)) % 1; st.clock = (st.clock || 0) + dt;
  const p = st.ph, k = st.prone; let i = 0; while (STROKE[i + 1][0] < p) i++;
  const A = STROKE[i], B = STROKE[i + 1], u = ease((p - A[0]) / (B[0] - A[0])); for (let j = 0; j < 6; j++) P[j] = lerp(A[j + 1], B[j + 1], u);
  const rise = Math.sin(clamp((p - 0.3) / 0.45, 0, 1) * Math.PI), tilt = lerp(0.14, 1.28 - 0.3 * rise, k), h = 0.94, bob = Math.sin(st.clock * 1.7) * 0.025;
  // the hips: just under the surface when stretched out; deep enough to keep only the head out when upright
  const hipY = surface + bob + lerp(-0.64 + 0.03 * Math.sin(p * 4 * Math.PI), -0.27 + 0.05 * rise, k), back = -h * Math.sin(tilt) * k;
  root.position.x += Math.sin(yaw) * back; root.position.z += Math.cos(yaw) * back; root.position.y = hipY - h * Math.cos(tilt);
  root.rotation.set(tilt, yaw, 0, 'YXZ'); root.updateMatrixWorld(true);
  const c = p * 2 * Math.PI;
  for (const [s, sg] of [['L', 1], ['R', -1]]) {
    const [ua, la] = L.arm[s], [th, ca, ft] = L.leg[s], w = sg > 0 ? c : c + Math.PI;
    bend(ua, root, 1, 0, 0, lerp(-0.95 + 0.12 * Math.sin(2 * c), P[0], k)); bend(ua, root, 0, 1, 0, sg * lerp(0.55 + 0.35 * Math.sin(c), P[1], k)); bend(la, root, 1, 0, 0, lerp(-0.35, P[2], k));
    bend(th, root, 1, 0, 0, lerp(-0.65 + 0.35 * Math.sin(w), P[3], k)); bend(th, root, 0, 0, 1, sg * lerp(0.18, P[4], k)); bend(ca, root, 1, 0, 0, lerp(0.95 + 0.4 * Math.cos(w), P[5], k));
    bend(ft, root, 1, 0, 0, lerp(0.35, 0.9 - 0.7 * clamp(P[5], 0, 1), k));   // (toes pointed, drawn up for the kick)
  }
  if (spine) bend(spine, root, 1, 0, 0, -0.22 * k * (0.5 + rise));
  if (head) bend(head, root, 1, 0, 0, -lerp(0.1, 0.6, k));
}
