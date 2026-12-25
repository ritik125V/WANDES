// What we add to the bought horse. Its clips are the base (walk, trot, gallop, idle, graze, rear); over them, every frame:
//   hooves set on the ground under each one, the body leaning into a turn, neck and tail bending with it, the head held up
//   in braking and stretched in the gallop, eyes and ears on whoever comes near, ears flicking, breath after a gallop,
//   and three moves of our own with no clip at all: a jump, a shake of the head, a pawing foot.
// And its skin (horseSkin): star, blaze, socks, dapples, dust and sweat, drawn over the coat, different on every horse.
// Order each frame: restore(), the mixer, apply(). (A clip that holds a bone still does not write it again.)
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';
import { hAt } from './data.js';
import { turnWorld, solveLeg } from './humanIK.js';
import { patchMaterial } from './textures.js';

const V = () => new THREE.Vector3(), _p = V(), _l = V(), _s = V(), _u = V(), _f = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const st = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const NAMES = { spine: 'Spine', chest: 'Chest', neck: 'Neck', poll: 'Poll', head: 'Head', earL: 'Ear_L', earR: 'Ear_R', tail1: 'Tail1', tail2: 'Tail2', tail3: 'Tail3' };
const LEGS = [['Shoulder_L', 'Forearm_L', 'Knee_L', 'ForeHoof_L'], ['Shoulder_R', 'Forearm_R', 'Knee_R', 'ForeHoof_R'], ['Thigh_L', 'Stifle_L', 'Hock_L', 'HindHoof_L'], ['Thigh_R', 'Stifle_R', 'Hock_R', 'HindHoof_R']];

export class HorseLayer {
  constructor(root) {
    const find = n => { let b = null; root.traverse(o => { if (!b && o.isBone && (o.name === n || o.name.replace(/_\d+$/, '') === n)) b = o; }); if (!b) throw new Error('horse: no bone ' + n); return b; };
    this.root = root; this.b = {}; for (const k in NAMES) this.b[k] = find(NAMES[k]);
    this.legs = LEGS.map(l => l.map(find));
    this.all = [...Object.values(this.b), ...this.legs.flat()]; this.rest = new Map(this.all.map(b => [b, b.quaternion.clone()]));
    this.kept = this.all.map(b => b.quaternion.clone()); this.on = false;
    this.off = [0, 0, 0, 0]; this.drop = 0; this.turn = 0; this.acc = 0; this.v = 0; this.lean = 0; this.lookY = 0; this.lookP = 0; this.lookW = 0;
    this.breath = 0; this.blow = 0; this.tail = 0; this.up = 0; this.air = 0; this.ear = [0, 0]; this.earTo = [0, 0]; this.earT = [1, 2]; this.swish = 0; this.swishT = 3; this.act = null; this.actT = 6 + Math.random() * 8; this.t = Math.random() * 9;
  }
  restore() { if (this.on) { this.all.forEach((b, i) => b.quaternion.copy(this.kept[i])); this.on = false; } }
  // the whole body, before the bones: how far it leans into a turn (the root's roll; + to its left)
  body(a, dt, dyaw) {
    const k = r => 1 - Math.exp(-r * dt);
    this.turn += (clamp(dyaw / Math.max(dt, 1e-3), -3, 3) - this.turn) * k(5);
    this.acc += (clamp((a.speed - this.v) / Math.max(dt, 1e-3), -8, 8) - this.acc) * k(4); this.v = a.speed;
    this.lean += (clamp(this.turn * a.speed * 0.028, -0.2, 0.2) * (a.hop > 0 ? 0.4 : 1) - this.lean) * k(4);
    return -this.lean;
  }
  // look: a place to look at (world), or null; still: 1 when it only stands, free to shake its head or paw
  apply(a, dt, look, still) {
    const { b, root } = this, k = r => 1 - Math.exp(-r * dt), turn = (bone, ax, ang) => { if (Math.abs(ang) > 1e-4) turnWorld(bone, _q.setFromAxisAngle(ax, ang)); };
    this.all.forEach((o, i) => this.kept[i].copy(o.quaternion)); this.on = true; this.t += dt;
    root.updateMatrixWorld(true); root.getWorldQuaternion(_q2); _s.set(1, 0, 0).applyQuaternion(_q2); _u.set(0, 1, 0).applyQuaternion(_q2); _f.set(0, 0, 1).applyQuaternion(_q2);
    const sp = a.speed, gal = st(5, 8, sp), air = this.air = a.hop > 0 ? Math.min(1, this.air + dt * 7) : Math.max(0, this.air - dt * 6);

    // in the air: forelegs folded under it going up and over, hind legs trailing, then gathered, forelegs out to land
    if (air > 0) {
      const vy = a.vy || 0, rise = st(-1.5, 2.5, vy), fall = 1 - st(-3.2, -0.6, vy), w = air * air * (3 - 2 * air);
      this.legs.forEach((L, i) => {
        for (const o of L) o.quaternion.slerp(this.rest.get(o), w * 0.9); L[0].updateMatrixWorld(true);
        const near = i % 2 ? 0.88 : 1.06;   // (never quite together)
        if (i < 2) { const fold = 1 - fall; turn(L[0], _s, w * near * (-0.35 * fold - 0.3 * fall)); turn(L[1], _s, w * near * (-0.75 * fold - 0.25 * fall)); turn(L[2], _s, w * near * (1.75 * fold + 0.15 * fall)); turn(L[3], _s, w * (0.7 * fold)); }
        else { const back = rise, tuck = 1 - rise; turn(L[0], _s, w * near * (0.5 * back - 0.3 * tuck)); turn(L[1], _s, w * near * (0.1 * back + 0.75 * tuck)); turn(L[2], _s, w * near * (-0.05 * back - 0.5 * tuck)); turn(L[3], _s, w * (0.5 * back + 0.35 * tuck)); }
      });
      turn(b.neck, _s, w * (0.22 * (1 - rise) + 0.16));
    }

    // the neck: into the turn; up when it brakes, out in the gallop; breath
    this.blow = clamp(this.blow + dt * (gal > 0.5 ? 0.12 : -0.05), 0, 1); this.breath += dt * lerp(1.5, 6.5, this.blow);
    const calm = 1 - st(0.3, 2, sp), up = clamp(-this.acc * 0.045, -0.06, 0.2) * (1 - air); this.up += (up - this.up) * k(6);
    const br = Math.sin(this.breath) * (0.006 + 0.02 * this.blow) * calm;
    // eyes on someone: the turn shared by neck, poll and head
    let wy = 0, wp = 0, ww = 0;
    if (look && air < 0.05) {
      b.head.getWorldPosition(_p); _l.subVectors(look, _p); const y = Math.atan2(_l.dot(_s), _l.dot(_f)), d = Math.hypot(_l.x, _l.z);
      if (Math.abs(y) < 2.3) { ww = 1; wy = clamp(y, -1.15, 1.15); wp = clamp(Math.atan2(-_l.y, d) * 0.5, -0.25, 0.35); }
    }
    this.lookW += (ww - this.lookW) * k(2.2); this.lookY += (wy - this.lookY) * k(2.6); this.lookP += (wp - this.lookP) * k(2.6);
    const bendY = clamp(this.turn * 0.2, -0.34, 0.34) * (1 - 0.6 * this.lookW) + this.lookY;
    turn(b.neck, _u, bendY * 0.42); turn(b.poll, _u, bendY * 0.3); turn(b.head, _u, bendY * 0.28);
    turn(b.neck, _s, -this.up + br + 0.1 * gal * (1 - air)); turn(b.head, _s, this.up * 0.5 - br + this.lookP * 0.7);
    turn(b.spine, _u, clamp(this.turn * 0.05, -0.08, 0.08));

    // now and then, standing about: a shake of the head, or a forefoot scraping the ground
    if (!still) { this.actT = Math.max(this.actT, 2.5); if (this.act && sp > 0.4) this.act = null; }
    else if (!this.act && (this.actT -= dt) <= 0) { this.start(Math.random() < 0.5 ? 'shake' : 'paw'); }
    let pawing = -1;
    if (this.act) {
      const A = this.act; A.t += dt; const e = st(0, 0.25, A.t) * (1 - st(A.T - 0.35, A.T, A.t));
      if (A.name === 'shake') { b.head.getWorldPosition(_p); const s = Math.sin(A.t * 21) * e; turn(b.neck, _f, s * 0.12); turn(b.poll, _f, s * 0.2); turn(b.head, _f, Math.sin(A.t * 21 - 0.7) * e * 0.3); turn(b.neck, _s, e * 0.16); }
      else { const L = this.legs[A.side], c = A.t * 1.25 % 1, lift = st(0, 0.3, c) * (1 - st(0.42, 0.62, c)), reach = st(0.08, 0.42, c) * (1 - st(0.5, 0.95, c)); pawing = A.side; turn(L[1], _s, -e * (0.62 * reach + 0.3 * lift)); turn(L[2], _s, e * (1.0 * lift + 0.05)); turn(L[3], _s, e * 0.5 * lift); turn(b.neck, _s, e * 0.14); }
      if (A.t >= A.T) { this.act = null; this.actT = 9 + Math.random() * 16; }
    }

    // the ears: each its own way, both to what it looks at, laid back when it runs from something or goes up
    const back = a.flee > 0 || a.once ? 1 : 0.35 * gal;
    for (let i = 0; i < 2; i++) {
      if ((this.earT[i] -= dt) <= 0) { this.earT[i] = 0.5 + Math.random() * 3.5; this.earTo[i] = Math.random() < 0.45 ? 0 : (Math.random() - 0.3) * 1.3; }
      const want = lerp(this.earTo[i], 0, Math.max(this.lookW * 0.8, back)); this.ear[i] += (want - this.ear[i]) * k(13);
      const E = i ? b.earR : b.earL; b.head.getWorldQuaternion(_q2); turn(E, _u, (i ? -1 : 1) * this.ear[i]); turn(E, _s, -0.75 * back * (1 - air * 0.6));
    }
    // the tail: carried in the gallop, left behind in a turn, flicked at flies
    this.tail += (-this.turn * 0.3 - this.tail) * k(3); if ((this.swishT -= dt) <= 0) { this.swish = 1; this.swishT = 3 + Math.random() * 7; this.swishS = Math.random() < 0.5 ? -1 : 1; } this.swish = Math.max(0, this.swish - dt / 1.1);
    const flick = Math.sin((1 - this.swish) * Math.PI * 2) * this.swish * (this.swishS || 1) * (1 - gal), lift = 0.42 * gal + 0.25 * air;
    turn(b.tail1, _f, flick * 0.2 + this.tail * 0.3); turn(b.tail2, _f, flick * 0.4 + this.tail * 0.5); turn(b.tail3, _f, flick * 0.55 + this.tail * 0.5); turn(b.tail1, _s, lift); turn(b.tail2, _s, lift * 0.5);

    // each hoof on the ground under it (the body is pitched to the hill as a board; the ground is not a board)
    if (air < 0.5 && !a.once) {
      const w = 1 - air * 2; let lo = 0;
      this.legs.forEach((L, i) => {
        L[3].getWorldPosition(_p); _l.copy(_p); root.worldToLocal(_l);
        const board = _p.y - _l.y * root.scale.y * _u.y, d = clamp(hAt(_p.x, _p.z) - (board + this.drop), -0.32, 0.32); this.off[i] += (d - this.off[i]) * k(lerp(14, 26, gal)); lo = Math.min(lo, this.off[i]);
      });
      const dropTo = clamp(-lo * 0.85, 0, 0.22); this.drop += (dropTo - this.drop) * k(7);
      this.legs.forEach((L, i) => {
        const dy = this.off[i] * w; if (i === pawing || Math.abs(dy + this.drop * w) < 0.004) return;   // (the body was let down by drop already)
        L[3].getWorldPosition(_p); _p.y += dy + this.drop * w; L[3].getWorldQuaternion(_q2); const keep = _q2.clone();
        solveLeg(L[1], L[2], L[3], _p, i < 2 ? _l.copy(_s).negate() : _l.copy(_s)); L[3].quaternion.copy(L[3].parent.getWorldQuaternion(_q2).invert().multiply(keep)); L[3].updateMatrixWorld(true);
      });
    } else this.drop *= Math.exp(-8 * dt);
  }
  start(name) { this.act = { name, t: 0, T: name === 'shake' ? 1.3 : 2.5, side: Math.random() < 0.5 ? 0 : 1 }; }
}

/* ---------- its skin ---------- */
// geo gets `aRest`: where each vertex is on the standing horse, in metres (xyz), and how much it is the front of the face (w)
export function restOf(mesh) {
  const n = mesh.geometry.attributes.position.count, R = new Float32Array(n * 4), v = V(), front = {};
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(mesh.geometry.attributes.position, i); mesh.applyBoneTransform(i, v); v.applyMatrix4(mesh.matrixWorld); v.toArray(R, i * 4); if (v.z > 0.85 && v.y > 1.5 && Math.abs(v.x) < 0.06) { const k = Math.round(v.y * 25); front[k] = Math.max(front[k] ?? 0, v.z); } }
  for (let i = 0; i < n; i++) { const y = R[i * 4 + 1], z = R[i * 4 + 2], f = front[Math.round(y * 25)]; R[i * 4 + 3] = f && z > 0.85 ? st(f - 0.1, f - 0.04, z) : 0; }
  return new THREE.BufferAttribute(R, 4);
}
// each horse its own marks: how wide the blaze (0: none), how far down it runs, how high each sock, dapples; from a number
export function marksOf(coat, seed) {
  const r = i => { const x = Math.sin(seed * 127.1 + i * 311.7) * 43758.5; return x - Math.floor(x); }, black = coat === 'black' ? 0.5 : 1;
  const face = r(1) < 0.75 * black ? (r(2) < 0.4 ? [0.034, 1.98] : [0.022 + r(3) * 0.02, 1.62]) : [0, 9];
  return { face, socks: [4, 5, 6, 7].map(i => r(i) < 0.4 * black ? 0.2 + r(i + 9) * 0.26 : 0), dapple: coat === 'grey' ? 1 : coat === 'palomino' ? 0.35 : r(8) < 0.3 ? 0.4 : 0.12, seed: r(20) * 50 };
}
export function horseSkin(mat, M) {
  const m = mat.clone(), U = { uFace: { value: new THREE.Vector2(...M.face) }, uSock: { value: new THREE.Vector4(...M.socks) }, uDapple: { value: M.dapple }, uSeed: { value: M.seed }, uSweat: { value: 0 } };
  m.vertexColors = true; m.userData = { ...m.userData, sweat: U.uSweat };
  patchMaterial(m, 'horse-skin', s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRest; varying vec4 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vRest; uniform vec2 uFace; uniform vec4 uSock; uniform float uDapple, uSeed, uSweat; float hWet;
float hh(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float hn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y), mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 p = vRest.xyz + uSeed; float y = vRest.y, big = hn(p * 3.1), mid = hn(p * 17.), px = length(fwidth(vRest.xyz));
  float trunk = smoothstep(.75, 1.05, y) * (1. - smoothstep(.45, .75, vRest.z));
  diffuseColor.rgb *= .88 + .24 * big;
  diffuseColor.rgb *= 1. + (hn(p * vec3(190., 60., 90.)) - .5) * .34 * (1. - smoothstep(.002, .009, px));   // the lie of the hair, near
  diffuseColor.rgb *= 1. + uDapple * trunk * (smoothstep(.35, .75, hn(p * 13.)) - .45) * .75;
  float dust = (1. - smoothstep(.1, .75, y)) * (.25 + .5 * mid); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .15, .1), dust * .35);
  float edge = (mid - .5) * .07 + (hn(p * 60.) - .5) * .03, sk = vRest.z > 0. ? (vRest.x > 0. ? uSock.x : uSock.y) : (vRest.x > 0. ? uSock.z : uSock.w);
  float white = sk > 0. ? (1. - smoothstep(sk - .012, sk + .012, y + edge)) * smoothstep(.07, .09, y) : 0.;
  float w = uFace.x * (.75 + .6 * hn(vec3(1., y * 9., uSeed))) * (1. - .35 * smoothstep(1.98, 1.75, y));
  if (uFace.x > 0.) white = max(white, vRest.w * (1. - smoothstep(w - .006, w + .006, abs(vRest.x + (big - .5) * .02))) * smoothstep(uFace.y - .02, uFace.y + .03, y + edge) * (1. - smoothstep(2.04, 2.09, y + edge)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6, .56, .5) * (.85 + .25 * mid), white);
  hWet = uSweat * smoothstep(.9, 1.2, y) * smoothstep(.3, .62, big + mid * .3); diffuseColor.rgb *= 1. - .38 * hWet; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor - .24 * hWet + (hn(vRest.xyz * 30.) - .5) * .12, .25, 1.);');
  });
  return m;
}
