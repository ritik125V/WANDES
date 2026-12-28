// A character's own way of being, laid over whatever clip is playing: one Behaviour per body (the player, someone in the
// story). It adds posture, breath, weight going from foot to foot, a walk of its own, feeling and gestures to the pose the
// mixer has written, on the skeleton everyone shares (Bip01), and never touches how fast or where the body goes.
//   each frame:  before() ... mixer.update ... apply(dt, state) ... whatever holds hands and feet to the world
//   (the player's BodyLayer restores the bones itself: there, before() is not called)
// level: 0 close by: all of it. 1: no feet and hands (no solvers). 2: posture only. 3: nothing.
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';
import { solveLeg } from '../world/humanIK.js';
import { spring } from '../player/motion.js';
import { profileOf } from './profiles.js';
import { moodOf, faceOf, REACTIONS } from './moods.js';
import { GESTURES } from './gestures.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _a = V(), _b = V(), _c = V(), _f = V(), _n = V(), _s = V(), _q = Q(), _r = Q(), _t = Q(), _m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
const FIST = new THREE.Vector3(0, 0, -1);   // (as contact.js closes a grip)
const KEYS = ['chest', 'neck', 'shoulders', 'open', 'arms', 'elbow', 'sink', 'tilt', 'turn', 'rock', 'swing'];
const ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const between = ([a, b]) => a + Math.random() * (b - a);
export const STATS = { on: true, n: 0, near: 1 };
export const levelAt = d => { d /= STATS.near; return d < 12 ? 0 : d < 26 ? 1 : d < 55 ? 2 : 3; };   // (near: all of it kept closer in on Low and Lowest, set by the preset)   // (on: false for comparing with and without)

export class Behaviour {
  constructor(root, profile) {
    this.root = root; this.p = profileOf(profile); const by = {}; root.traverse(o => { if (o.isBone || /^Bip01/.test(o.name)) by[o.name.replace(/ /g, '_')] ??= o; });
    const B = n => by['Bip01' + (n ? '_' + n : '')] || null, side = n => ({ L: B('L_' + n), R: B('R_' + n) });
    Object.assign(this, { hip: B(''), s1: B('Spine1'), s2: B('Spine2') || B('Spine1'), neck: B('Neck'), head: B('Head'), clav: side('Clavicle'), arm: side('UpperArm'), fore: side('Forearm'), hand: side('Hand'), thigh: side('Thigh'), calf: side('Calf'), foot: side('Foot'), f1: side('Finger1'), f4: side('Finger4') });
    this.ok = !!(this.p && this.hip && this.s1 && this.head && this.arm.L && this.arm.R && this.foot.L && this.foot.R && this.thigh.L && this.thigh.R); if (!this.ok) return;
    // each bone's parents up to the root, so that a turn in the body's own space needs no world matrices
    this.up = new Map(); for (const b of [this.hip, this.s1, this.s2, this.neck, this.head, ...['L', 'R'].flatMap(s => [this.clav[s], this.arm[s], this.fore[s], this.foot[s]])]) if (b) { const c = []; for (let p = b.parent; p && p !== root; p = p.parent) c.push(p); this.up.set(b, c); }
    this.fing = { L: [], R: [] }; for (const s of ['L', 'R']) for (const n of [1, 2, 3, 4]) for (const j of ['', '1', '2']) { const b = by[`Bip01_${s}_Finger${n}${j}`]; if (b) this.fing[s].push([b, n, j === '' ? 0 : +j]); }
    this.touched = [...this.fing.L.map(f => f[0]), ...this.fing.R.map(f => f[0]), this.hip, this.s1, this.s2, this.neck, this.head, ...['L', 'R'].flatMap(s => [this.clav[s], this.arm[s], this.fore[s], this.hand[s], this.thigh[s], this.calf[s], this.foot[s]])].filter(Boolean); this.was = this.touched.map(b => b.quaternion.clone()); this.hipWas = this.hip.position.clone(); this.held = false;
    root.updateMatrixWorld(true); this.foot.L.getWorldPosition(_a); this.hip.getWorldPosition(_b); const s = root.getWorldScale(_s).y || 1; this.leg = Math.max(0.3, (_b.y - _a.y) / s); this.k = this.leg / 0.82;   // (sizes are given for an adult)
    this.armLen = (this.arm.L.getWorldPosition(_a).distanceTo(this.fore.L.getWorldPosition(_b)) + _b.distanceTo(this.hand.L.getWorldPosition(_c))) / s;
    this.cur = Object.fromEntries(KEYS.map(k => [k, 0])); this.pace = 1; this.deep = 1; this.shake = 0; this.mood = 'calm'; this.t = Math.random() * 60; this.br = 0; this.breath = 0;
    this.side = Math.random() < 0.5 ? 1 : -1; this.shiftT = 1 + Math.random() * 4; this.sh = { x: 0, v: 0 }; this.idleW = 1; this.walkW = 0; this.stance = 0; this.sw = 0; this.lookT = 2; this.lk = { x: 0, v: 0 }; this.lkTo = 0; this.fidT = between(this.p.idle.every);
    this.g = null; this.re = null; this.faceOut = {}; this.hw = { L: 0, R: 0 };
  }
  before() { if (!this.held) return; this.held = false; this.touched.forEach((b, i) => b.quaternion.copy(this.was[i])); this.hip.position.copy(this.hipWas); }

  /** a feeling, by its name in moods.js; it is eased into */
  feel(mood) { this.mood = mood || 'calm'; }
  /** something sudden: 'startle', 'flinch', 'nod', 'sigh', 'laugh', 'shakeHead'; k: how strongly */
  react(name, k = 1) { const R = REACTIONS[name]; if (!R || !this.ok) return false; this.re = { R, t: 0, k: k * (name === 'nod' || name === 'shakeHead' ? 1 : this.p.react) }; if (/startle|flinch/.test(name)) this.g = null; return true; }
  /** a gesture by its name in gestures.js; hand 'L' or 'R' (left out: either) */
  gesture(name, hand = Math.random() < 0.7 ? 'R' : 'L') { const G = GESTURES[name]; if (!G || !this.ok) return 0; this.g = { G, name, t: 0, s: G.only || hand, T: G.T * (0.9 + Math.random() * 0.25) }; return this.g.T; }
  /** one that goes with what is being said */
  gestureFor(mood = this.mood) { const L = this.p.gestures, m = { smile: 'warm', happy: 'warm', angry: 'hard', distressed: 'sad' }[mood] || mood, a = (L[m] || L.any).filter(g => !GESTURES[g].quiet); return this.gesture(a[Math.random() * a.length | 0]); }
  /** how the face should be now: weights for face.js */
  face(rich) {
    const o = this.faceOut; for (const k in o) delete o[k]; faceOf(this.mood, rich, this.p.face, o);
    if (this.re) { const k = this.reK || 0; for (const s in this.re.R.face) o[s] = Math.max(o[s] || 0, this.re.R.face[s] * k); }
    if (this.context?.rain > 0.2) o.squint = Math.max(o.squint || 0, 0.5 * this.context.rain); return o;
  }

  // a bone turned by a small turn (x, y, z: about the body's own axes; x across to its left, y up, z forward)
  turn(b, x, y, z) {
    if (!b) return; const a = Math.sqrt(x * x + y * y + z * z); if (a < 1e-4) return;
    _q.identity(); const c = this.up.get(b); for (let i = 0; i < c.length; i++) _q.premultiply(c[i].quaternion);
    _a.set(x / a, y / a, z / a).applyQuaternion(_q.invert()); b.quaternion.premultiply(_r.setFromAxisAngle(_a, a));
  }
  // where a bone is, in the body's own space
  at(b, out) { out.copy(b.position); for (const p of this.up.get(b)) out.multiply(p.scale).applyQuaternion(p.quaternion).add(p.position); return out; }

  /** s: { speed (m/s), ground, seated, busy (hands not free, 0..1), talk, still (a clip of its own: no idling), context: { rain, cold }, level } ; w: how much of it all */
  apply(dt, s, w = 1) {
    if (!this.ok || !STATS.on || s.level >= 3 || w < 0.01) return;
    STATS.n++; const P = this.p, lv = s.level || 0, C = this.cur, M = moodOf(this.mood), soft = 1 - Math.exp(-3.2 * dt), k = this.k; this.t += dt; this.context = s.context;
    this.touched.forEach((b, i) => this.was[i].copy(b.quaternion)); this.hipWas.copy(this.hip.position); this.held = true;
    // the gesture and the reaction going on
    let gw = 0; const g = this.g; if (g) { g.t += dt; gw = ease(g.t / 0.45) * ease((g.T - g.t) / 0.55); if (g.t >= g.T || (s.speed > 2.2 && g.G.hand)) { if (g.t < g.T - 0.5) g.t = g.T - 0.5; if (g.t >= g.T) this.g = null; } }
    let rw = 0; const re = this.re; if (re) { re.t += dt; const x = re.t / re.R.T; rw = re.k * (x < 0.16 ? ease(x / 0.16) : 1 - ease((x - 0.16) / 0.84)); if (x >= 1) this.re = null; } this.reK = rw;
    // the posture: the profile's own, the feeling's, the weather's
    const mk = P.mood, rain = s.context?.rain || 0, cold = s.context?.cold || 0, gp = g?.G.pose, rp = re?.R;
    for (const q of KEYS) { const want = (P.posture[q] || 0) + (M[q] || 0) * mk + (q === 'neck' ? 0.1 * rain : q === 'shoulders' ? 0.06 * rain + 0.08 * cold : q === 'arms' ? -0.04 * cold : q === 'elbow' ? 0.2 * cold : 0); C[q] += (want - C[q]) * soft; }
    const now = q => C[q] + (gp?.[q] || 0) * gw + (rp?.[q] || 0) * rw;
    this.pace += ((M.pace || 1) * (1 + (s.effort || 0) * 1.6) - this.pace) * soft; this.deep += ((M.deep || 1) * (1 + (s.effort || 0) * 1.3) - this.deep) * soft; this.shake += ((M.shake || 0) + (rp?.shake || 0) * rw - this.shake) * soft;
    // breath: in quicker than out
    this.br = (this.br + dt * P.idle.breath[1] / 60 * this.pace) % 1; const b = this.br < 0.42 ? ease(this.br / 0.42) : 1 - ease((this.br - 0.42) / 0.5), br = (this.breath = b) * P.idle.breath[0] * this.deep, sob = this.shake * 0.012 * Math.sin(this.t * 17) * (0.5 + 0.5 * Math.sin(this.t * 2.3));
    // standing or walking
    const walking = s.speed > 0.25 && !s.seated && s.ground !== false; this.walkW += ((walking ? 1 : 0) - this.walkW) * (1 - Math.exp(-7 * dt)); this.idleW += ((!walking && !s.seated && !s.still && s.ground !== false ? 1 : 0) - this.idleW) * (1 - Math.exp(-3 * dt));
    const G = P.gait, run = clamp((s.speed - 2.2) / 2, 0, 1), W = this.walkW * w, I = this.idleW * w, Lf = _b, Rf = _c; let sw = 0, st = 0;
    if (lv < 2 && W > 0.02) { this.at(this.foot.L, Lf); this.at(this.foot.R, Rf); sw = clamp((Lf.z - Rf.z) / (this.leg * 0.95), -1, 1); st = clamp((Rf.y - Lf.y) / (0.09 * k), -1, 1); }   // (which foot is ahead, and which the weight is on: from the clip itself, whichever it is)
    this.sw += (sw - this.sw) * (1 - Math.exp(-24 * dt)); this.stance += (st - this.stance) * (1 - Math.exp(-11 * dt));
    // standing: the weight goes over to one foot, after a while to the other
    this.shiftT -= dt; if (this.shiftT <= 0) { this.side = -this.side * (Math.random() < 0.2 ? 0.2 : 1); if (Math.abs(this.side) < 0.5 && Math.random() < 0.6) this.side = Math.sign(this.side); this.shiftT = between(P.idle.shift.slice(1)); }
    spring(this.sh, this.side, 2.1, dt); const sh = this.sh.x * I, over = sh * P.idle.shift[0] * k + this.stance * G.sway * W * k * (1 - 0.6 * run), tip = sh * P.idle.shift[0] * 1.6 + this.stance * G.roll * W * (1 - 0.5 * run);
    // the head: a look about now and then, in no one's direction
    this.lookT -= dt; if (this.lookT <= 0) { this.lkTo = Math.random() < 0.4 ? 0 : (Math.random() - 0.5) * 0.8; this.lookT = (1.6 + Math.random() * 4) / P.idle.look; } spring(this.lk, this.lkTo, 3.4, dt); const free = I * (s.watch ? 0.12 : 1) * (1 - (s.talk || 0) * 0.7);
    this.fidT -= dt * (I > 0.9 && !s.talk && !this.g ? 1 : 0); if (this.fidT <= 0) { this.fidT = between(P.idle.every); if (lv === 0 && !(s.busy > 0.1)) this.gesture(P.idle.fidget[Math.random() * P.idle.fidget.length | 0]); }
    const beat = s.talk ? Math.sin(this.t * 5.1) * Math.sin(this.t * 1.7) * 0.025 * s.talk : 0;

    // from the hips up
    if (lv === 0 && s.ground !== false && !s.seated && !s.noFeet) this.hips(dt, over, tip, (now('sink') + 0.012 * now('rock') * (0.5 + 0.5 * Math.sin(this.t * 5))) * k * (1 - run), 1 + (G.width - 1) * W * (1 - run), G.bounce * k * W * (1 - run), w);
    const chest = now('chest') * w, tw = (G.twist * this.sw * W);
    this.turn(this.s1, -chest * 0.55 - br * 0.4 * w, tw * 0.4, tip * 0.55);
    if (this.s2 !== this.s1) this.turn(this.s2, -chest * 0.45 - br * w + sob * w, tw * 0.6, tip * 0.4);
    const sho = now('shoulders') * w + br * 0.9 * w + sob * 0.6 * w, open = now('open') * w;
    this.turn(this.clav.L, 0, -open, sho); this.turn(this.clav.R, 0, open, -sho);
    // the arms: hung a little nearer or further, swinging more or less; not where the hands are held to something
    const aw = w * (1 - (s.busy || 0)), arms = now('arms') * aw * (1 - 0.6 * run), el = now('elbow') * aw * (1 - 0.8 * run), sa = G.arms * this.sw * W * (1 - 0.5 * run) * (1 - (s.busy || 0)), play = now('swing') * Math.sin(this.t * 4.6) * 0.32 * aw;
    const hl = this.hw.L, hr = this.hw.R; if (lv < 2) {
      this.turn(this.arm.L, (sa + play) * (1 - hl) + el * 0.25, 0, arms); this.turn(this.arm.R, (-sa - play) * (1 - hr) + el * 0.25, 0, -arms);
      this.turn(this.fore.L, -el, 0, 0); this.turn(this.fore.R, -el, 0, 0);
    }
    // the head: steady over what the chest does
    const nk = now('neck') * w + beat * w + chest * 0.35 + G.nod * Math.abs(this.sw) * W, tl = now('tilt') * w - tip * 0.6, ty = this.lk.x * free + now('turn') * Math.sin(this.t * 9) - tw * 0.6;
    this.turn(this.neck, nk * 0.45, ty * 0.35, tl * 0.5); this.turn(this.head, nk * 0.55, ty * 0.65, tl * 0.5);
    if (lv === 0) { this.hands(dt, g, gw * aw); this.relax(aw, run, g, gw); } else this.hw.L = this.hw.R = 0;
  }

  // the fingers of a hand that holds nothing: easy and a little bent, the small one most, never quite still; half shut in a run,
  // opened when the hand says something
  relax(w, run, g, gw) {
    if (w < 0.05) return; for (const s of ['L', 'R']) {
      const shows = g?.G.hand && (s === g.s || g.G.both) ? gw * 0.75 : 0, k = w * (0.3 + 0.55 * run) * (1 - shows), sg = s === 'L' ? 0 : 1.7;
      for (const [b, n, j] of this.fing[s]) b.quaternion.multiply(_r.setFromAxisAngle(FIST, k * (0.62 + 0.17 * n + 0.13 * Math.sin(this.t * 0.7 + n * 0.8 + sg)) * (j === 0 ? 0.8 : j === 1 ? 1.15 : 0.7)));
    }
  }

  // the hips moved, tipped and lowered, the feet left where they are (or set down nearer the middle line)
  hips(dt, over, tip, sink, width, bounce, w) {
    const up = bounce * (1 - Math.abs(this.sw)) * 2 - Math.max(0, sink); if (Math.abs(over) + Math.abs(tip) * 0.1 + Math.abs(up) < 0.0015 && Math.abs(width - 1) < 0.02) return;
    const R = this.root, F = this.F ||= { L: { p: V(), q: Q() }, R: { p: V(), q: Q() } }; R.updateMatrixWorld(true); R.getWorldQuaternion(_t); const sc = R.getWorldScale(_s).x;
    for (const s of ['L', 'R']) { const f = this.foot[s]; f.getWorldPosition(F[s].p); f.getWorldQuaternion(F[s].q); if (width !== 1) { R.worldToLocal(_a.copy(F[s].p)); _n.set(_a.x * (width - 1) * w * sc, 0, 0).applyQuaternion(_t); F[s].p.add(_n); } }
    this.turn(this.hip, 0, 0, -tip);
    // (the hips' own node hangs under one that may be turned: the shift is put into its terms)
    _q.identity(); for (const p of this.up.get(this.hip)) _q.premultiply(p.quaternion); this.hip.position.add(_a.set(over, up, 0).multiplyScalar(w).applyQuaternion(_q.invert()));
    this.hip.updateMatrixWorld(true); _n.set(-1, 0, 0).applyQuaternion(_t); const across = this.across ||= V(); across.copy(_n);
    for (const s of ['L', 'R']) {
      const [a, b, f] = [this.thigh[s], this.calf[s], this.foot[s]]; a.getWorldPosition(_s); b.getWorldPosition(_f); const len = _s.distanceTo(_f) + _f.distanceTo(f.getWorldPosition(_n)); const T = F[s].p, d = _s.distanceTo(T);
      if (d > len * 0.995) T.lerp(_s, 1 - len * 0.995 / d);   // (never pulled out straight)
      solveLeg(a, b, f, T, across); f.parent.getWorldQuaternion(_q); f.quaternion.copy(_q.invert().multiply(F[s].q)); f.updateMatrixWorld(true);
    }
  }

  // the hands to where the gesture has them
  hands(dt, g, gw) {
    const G = g?.G, R = this.root; let any = false;
    for (const s of ['L', 'R']) { const mine = G?.hand && (s === g.s || G.both), to = mine ? gw : 0; this.hw[s] = to; if (to > 0.01) any = true; } if (!any) return;
    R.updateMatrixWorld(true); R.getWorldQuaternion(_t); const sc = R.getWorldScale(_s).x, L = this.armLen;
    for (const s of ['L', 'R']) {
      const w = this.hw[s]; if (w < 0.01) continue; const sg = s === 'L' ? 1 : -1, place = s === g.s ? G.hand : G.both, up = this.arm[s], lo = this.fore[s], ha = this.hand[s];
      // the place, from the middle of the shoulders
      this.arm.L.getWorldPosition(_a); this.arm.R.getWorldPosition(_b); const mid = _a.add(_b).multiplyScalar(0.5), bob = (G.beat || 0) * Math.sin(g.t * 7.5);
      const goal = this.goal ||= V(); goal.set(sg * place[0], place[1] + bob, place[2]).multiplyScalar(L * sc).applyQuaternion(_t).add(mid);
      up.getWorldPosition(_a); const reach = L * sc * 0.97; if (goal.distanceTo(_a) > reach) goal.sub(_a).setLength(reach).add(_a);
      const q0 = (this.q0 ||= Q()).copy(up.quaternion), q1 = (this.q1 ||= Q()).copy(lo.quaternion), q2 = (this.q2 ||= Q()).copy(ha.quaternion);
      // (an arm hanging straight has no bend to read: given one, forward)
      this.turn(lo, -0.5, 0, 0); lo.updateMatrixWorld(true); solveLeg(up, lo, ha, goal);
      // the elbow down and a little out: the arm swung about the line from shoulder to hand
      up.getWorldPosition(_a); lo.getWorldPosition(_b); ha.getWorldPosition(_c); const axis = _n.subVectors(_c, _a).normalize(), have = _b.sub(_a).addScaledVector(axis, -_b.dot(axis)), want = _f.set(sg * 0.55, -1, -0.25).applyQuaternion(_t); want.addScaledVector(axis, -want.dot(axis));
      if (have.lengthSq() > 1e-6 && want.lengthSq() > 1e-6) { have.normalize(); want.normalize(); const ang = Math.atan2(_c.crossVectors(have, want).dot(axis), have.dot(want)); _r.setFromAxisAngle(axis, ang); up.parent.getWorldQuaternion(_q); up.quaternion.premultiply(_q.clone().invert().multiply(_r).multiply(_q)); up.updateMatrixWorld(true); }
      // the palm: turned with the forearm as far as that goes, the rest at the wrist
      if (this.f1[s] && this.f4[s]) {
        const F = _f.set(sg * G.fingers[0], G.fingers[1], G.fingers[2]).applyQuaternion(_t).normalize(), N = _n.set(sg * G.palm[0], G.palm[1], G.palm[2]).applyQuaternion(_t); N.addScaledVector(F, -N.dot(F)).normalize();
        ha.getWorldPosition(_a); this.f1[s].getWorldPosition(_b); this.f4[s].getWorldPosition(_c); const fx = _b.clone().add(_c).multiplyScalar(0.5).sub(_a).normalize(), ac = _b.sub(_c).normalize(), pn = _c.crossVectors(ac, fx).multiplyScalar(-sg).normalize();   // (the palm's own side: checked by the lab)
        const hx = _s.crossVectors(fx, pn).normalize(); _m.makeBasis(fx, pn, hx); const from = _q.setFromRotationMatrix(_m).clone(); _m.makeBasis(F, N, _s.crossVectors(F, N).normalize()); const turn = _r.setFromRotationMatrix(_m).multiply(from.invert()).clone();
        lo.getWorldPosition(_a); ha.getWorldPosition(_b); const fa = _b.sub(_a).normalize(), dot = turn.x * fa.x + turn.y * fa.y + turn.z * fa.z; let tw = 2 * Math.atan2(dot, turn.w); tw = Math.atan2(Math.sin(tw), Math.cos(tw));
        const hq = ha.getWorldQuaternion(new THREE.Quaternion()); hq.premultiply(turn); _r.setFromAxisAngle(fa, tw * 0.7); lo.parent.getWorldQuaternion(_q); lo.quaternion.premultiply(_q.clone().invert().multiply(_r).multiply(_q)); lo.updateMatrixWorld(true);
        lo.getWorldQuaternion(_q); const hl = _q.invert().multiply(hq), bent = hl.angleTo(q2); ha.quaternion.copy(bent > 1.15 ? q2.clone().slerp(hl, 1.15 / bent) : hl);   // (a wrist goes so far)
      }
      up.quaternion.slerpQuaternions(q0, _q.copy(up.quaternion), w); lo.quaternion.slerpQuaternions(q1, _q.copy(lo.quaternion), w); ha.quaternion.slerpQuaternions(q2, _q.copy(ha.quaternion), w); up.updateMatrixWorld(true);
    }
  }
}
