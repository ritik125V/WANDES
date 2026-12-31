// Out of it while it goes. F at the wheel of something that moves: you are thrown on the road, roll as far as your speed takes you, and it costs you for it, the more
// the faster it went. F in the air: out of the aeroplane, falling; F again (or Space) and the parachute opens. player.thrown holds it while it lasts; how the body
// lies in the air is in player.js (thrownPose). The canopy is a round one of the time: twenty-four gores of thin cloth, a hole at the top, a cord from every seam.
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';
import { hAt, waterAt } from '../world/data.js';
import { gAt } from '../world/bridges.js';
import { houseFloor, houseCollide } from '../world/houses.js';
import { townFloor, townCollide } from '../world/town.js';
import { treeColliders } from '../world/flora.js';
import { skyUniforms } from '../world/sky.js';
import { planeCollide } from '../world/planes.js';
import { patchMaterial } from '../world/textures.js';
import { feel } from '../pad/feel.js';
import { bodyFall, airRush, whump } from '../audio/airRush.js';

export const bailout = { onHurt: null, onToast: null, onLand: null, puff: null, scene: null, told: false };
/** what being thrown out at v m/s costs, of a hundred: a few at 20 km/h, a third at 75, nearly all at 150 */
export const throwHurt = v => v < 3 ? 0 : Math.min(92, 0.9 * Math.pow(v - 2.5, 1.25));
/** what it costs to come down at v m/s: nothing under a parachute, all of it without */
export const fallHurt = (v, wet = false) => wet ? Math.max(0, (v - 16) * 3.2) : Math.max(0, (v - 8) * 6);
const floorAt = (x, z, y) => { let g = gAt(x, z); const a = houseFloor(x, z, y), b = townFloor(x, z, y); if (a != null) g = Math.max(g, a); if (b != null) g = Math.max(g, b); return g; };
/** out of a car (or an aeroplane still on its wheels): v the way it went, side: a unit vector away from it */
export function throwOut(player, v, side) { const s = v.length(); player.thrown = { kind: 'roll', v: v.clone().multiplyScalar(0.86).addScaledVector(side, 1.6 + s * 0.05).setY(1.5 + s * 0.045), t: 0, a: 0, hit: false, v0: s, side: Math.sign(side.x * v.z - side.z * v.x) || 1, on: 0 }; player.ground = false; player.riseT = 0; player.speed = 0; }
/** out into the air */
export function jumpOut(player, v, jet) { player.thrown = { kind: 'sky', v: v.clone().add(new THREE.Vector3(0, jet ? 13 : 3.5, 0)), t: 0, pitch: 0.4, roll: 0, spin: jet ? 5 : 2.6, turn: 0, k: 0, chute: null, sx: 0, sz: 0, vx: 0, vz: 0, flare: 1, dive: 0 }; player.ground = false; player.riseT = 0; player.speed = 0; if (!bailout.told) { bailout.told = true; bailout.onToast?.('You are out. W dives, S slows, A and D turn. F or Space opens the parachute', 6000); } }
/** F, or Space, meanwhile */
export function thrownKey(player) { const T = player.thrown; if (!T || T.kind !== 'sky' || T.chute || T.t < 0.35) return false; T.chute = new Canopy(bailout.scene); T.open = 0; whump(0.35); return true; }
export const thrownPrompt = p => p.thrown?.kind === 'sky' && !p.thrown.chute && p.thrown.t > 0.35 ? 'Open the parachute' : '';
const _d = new THREE.Vector3(), _o = new THREE.Vector3(), _w = new THREE.Vector3();
/** one frame of it. f, s: the keys; camYaw: where you look. true while it lasts */
export function thrownStep(dt, player, f, s, camYaw) {
  const T = player.thrown, P = player.pos; T.t += dt;
  if (T.kind === 'roll') return rolling(dt, player, T);
  const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; let hit = null;
  if (T.chute) {
    T.open += dt; const k = T.k = clamp((T.open - 0.45) / 1.35, 0, 1), full = k * k * (3 - 2 * k); if (T.open > 1.0 && !T.boomed) { T.boomed = true; whump(1); feel('bump', 0.8); }
    const slow = f < -0.1 && T.flare > 0; T.flare = clamp(T.flare + (slow ? -dt / 2.4 : dt / 8), 0, 1); T.dive = lerp(T.dive, Math.max(0, f), 1 - Math.exp(-2 * dt)); T.pull = lerp(T.pull || 0, slow ? 1 : 0, 1 - Math.exp(-4 * dt)); T.turn = lerp(T.turn, -s * 0.75 * full, 1 - Math.exp(-1.8 * dt)); player.yaw += T.turn * dt;
    const go = lerp(4.6, 8.2, T.dive) * (1 - 0.6 * T.pull) * full, c = 9.81 / ((5.0 + 2.2 * T.dive - 2.4 * T.pull) ** 2) * full * full; _w.set(Math.sin(player.yaw) * go, 0, Math.cos(player.yaw) * go); const was = _o.copy(T.v);
    for (let i = 0; i < n; i++) { _d.copy(T.v).sub(_w); const sp = _d.length(), dec = Math.min(42, c * sp * sp + (1 - full) * 0.0034 * sp * sp); T.v.y -= 9.81 * h; if (sp > 0.01) T.v.addScaledVector(_d, -Math.min(dec * h, sp) / sp); P.addScaledVector(T.v, h); }
    // (you hang under it like the weight of a clock: pulled about by every change, and slowly still again)
    const ax = clamp((T.v.x - was.x) / dt, -30, 30), az = clamp((T.v.z - was.z) / dt, -30, 30), c1 = Math.cos(player.yaw), s1 = Math.sin(player.yaw), side = ax * c1 - az * s1, on = ax * s1 + az * c1; T.vx += (-1.9 * T.sx - 0.55 * T.vx + on * 0.055 + 0.05 * Math.sin(T.t * 0.9)) * dt; T.vz += (-1.9 * T.sz - 0.55 * T.vz + side * 0.055 - T.turn * 0.75) * dt; T.sx = clamp(T.sx + T.vx * dt, -0.7, 0.7); T.sz = clamp(T.sz + T.vz * dt, -0.7, 0.7);
  } else {
    T.dive = lerp(T.dive, f, 1 - Math.exp(-2.2 * dt)); T.turn = lerp(T.turn, -s, 1 - Math.exp(-2.5 * dt)); player.yaw += T.turn * 0.9 * dt; T.spin *= Math.exp(-1.1 * dt); T.pitch = lerp(T.pitch, 1.4 + 0.75 * Math.max(0, T.dive) - 0.3 * Math.max(0, -T.dive), 1 - Math.exp(-1.6 * dt)); T.roll = lerp(T.roll, T.turn * -0.4, 1 - Math.exp(-3 * dt));
    const top = lerp(52, 76, Math.max(0, T.dive)) - 7 * Math.max(0, -T.dive), track = 9 + 9 * Math.max(0, T.dive); _w.set(Math.sin(player.yaw) * track, 0, Math.cos(player.yaw) * track);
    for (let i = 0; i < n; i++) { const vy = T.v.y; T.v.y += (-9.81 + 9.81 * vy * vy / (top * top) * (vy < 0 ? 1 : -1)) * h; const e = 1 - Math.exp(-0.32 * h); T.v.x += (_w.x - T.v.x) * e; T.v.z += (_w.z - T.v.z) * e; P.addScaledVector(T.v, h); }
  }
  airRush(T.v.length() / 55 * (T.chute ? 1 - 0.45 * T.k : 1)); player.speed = 0; player.vy = 0; player.ground = false; player.dir.set(Math.sin(player.yaw), Math.cos(player.yaw));
  { const x = P.x, z = P.z; if (P.y - hAt(P.x, P.z) < 25) { townCollide(P, 0.3); houseCollide(P, 0.3); if (P.y - hAt(P.x, P.z) < 9) treeColliders(P, 0.3); } if (Math.hypot(P.x - x, P.z - z) > 0.01) { T.v.x *= 0.5; T.v.z *= 0.5; } }
  if (T.chute) T.chute.fly(dt, P, player.yaw, T);
  const wl = waterAt(P.x, P.z), g = floorAt(P.x, P.z, P.y + 1.2), wet = wl - g > 1.3; if (P.y <= (wet ? wl - 0.9 : g)) hit = { v: -T.v.y, wet };
  if (!hit) return true;
  P.y = wet ? wl - 1.35 : g; if (T.chute) T.chute.drop(T.v); const run = Math.hypot(T.v.x, T.v.z); T.chute = null; end(player); player.speed = wet ? 0 : Math.min(run, 2.4); if (!wet) bodyFall(clamp(hit.v / 14, 0.15, 1)); bailout.onLand?.(hit.v, wet, P); const d = fallHurt(hit.v, wet); if (d > 0) bailout.onHurt?.(d); return false;
}
/** the end of it, wherever it is (moved to another place, blacked out) */
export function endThrown(player) { if (player.thrown) end(player); }
function end(player) { const T = player.thrown; T?.chute?.drop(T.v); player.thrown = null; player.vy = 0; player.ground = true; airRush(0); }
function rolling(dt, player, T) {
  const P = player.pos, n = Math.max(1, Math.ceil(Math.hypot(T.v.x, T.v.z) * dt / 0.15)), h = dt / n; let g = 0;
  for (let i = 0; i < n; i++) {
    T.v.y -= 15 * h; P.addScaledVector(T.v, h); const x = P.x, z = P.z; treeColliders(P, 0.3); houseCollide(P, 0.3); townCollide(P, 0.3); if (T.t > 0.3) planeCollide(P, 0.3); const ox = P.x - x, oz = P.z - z, o = Math.hypot(ox, oz);
    if (o > 0.004) { const nx = ox / o, nz = oz / o, into = -(T.v.x * nx + T.v.z * nz); if (into > 0) { T.v.x += nx * into * 1.25; T.v.z += nz * into * 1.25; if (into > 4) { bodyFall(0.7); bailout.onHurt?.(throwHurt(into) * 0.6); } } }
    g = floorAt(P.x, P.z, P.y + 0.5); if (P.y <= g) { P.y = g; const down = -T.v.y; if (!T.hit) { T.hit = true; bodyFall(clamp(T.v0 / 16, 0.3, 1)); feel('crash', clamp(T.v0 / 20, 0.3, 1)); const d = throwHurt(T.v0); if (d > 0) bailout.onHurt?.(d); } else if (down > 1.5) bodyFall(0.25); T.v.y = down > 1.2 ? down * 0.3 : 0; T.down = true; }
    if (T.down && T.v.y <= 0.01) { const v = Math.hypot(T.v.x, T.v.z), q = Math.max(0, v - 7.5 * h) / (v || 1); T.v.x *= q; T.v.z *= q; }
  }
  const v = Math.hypot(T.v.x, T.v.z); T.lie = Math.min(1, (T.lie || 0) + dt * 4.5); T.a += clamp(v / 0.34, 0, 13) * dt; if (T.rest > 0) { const face = Math.round((T.a + 1.571) / 6.2832) * 6.2832 - 1.571; T.a = lerp(T.a, face, 1 - Math.exp(-9 * dt)); } T.way = Math.atan2(T.v.x, T.v.z); if (T.down && v > 2.5 && Math.random() < dt * 22) bailout.puff?.(P.x, P.y, P.z, v); player.ground = false; player.speed = 0;
  const wet = waterAt(P.x, P.z) - g > 1.0; if (T.down && v < 0.7 || wet || T.t > 9) { T.rest = (T.rest || 0) + dt; T.v.x *= 0.8; T.v.z *= 0.8; if (T.rest > (player.knockedOut ? 99 : 0.45) || wet) { player.yaw = T.way - Math.PI / 2; end(player); player.rose = !wet; return false; } } return true;
}
/* ---------- how the body lies in it (yours, and a friend's as you see them) ---------- */
const _y = new THREE.Vector3(0, 1, 0), _p1 = new THREE.Quaternion(), _p2 = new THREE.Quaternion(), _pe = new THREE.Euler();
/** where the body is, and which way up. turn: how the model is turned in itself */
export function lieAs(T, model, p, yaw, turn = 0) {
  let mid = 0.95, y = 0.95; if (T.kind === 'roll') { const k = T.lie || 0; _p1.setFromAxisAngle(_y, yaw); _p2.setFromEuler(_pe.set(T.a, T.way || 0, -Math.PI / 2, 'YXZ')); _p1.slerp(_p2, k); y = lerp(0.95, 0.24 + 0.05 * Math.abs(Math.sin(T.a)), k); }
  else if (T.chute) _p1.setFromEuler(_pe.set(lerp(T.pitch, T.sx + 0.08, T.k), yaw, lerp(T.roll, T.sz, T.k), 'YXZ')); else _p1.setFromEuler(_pe.set(T.pitch, yaw, T.roll, 'YXZ')).multiply(_p2.setFromAxisAngle(_X, T.spin * Math.exp(-0.4 * T.t) * Math.sin(T.t * 2) * 0.25));
  const top = T.chute ? T.k : 0; mid = lerp(mid, 1.38, top); y = lerp(y, 1.38, top); model.quaternion.copy(_p1); model.position.set(p.x, p.y + y, p.z).sub(_d.set(0, mid, 0).applyQuaternion(_p1)); if (turn) model.quaternion.multiply(_p2.setFromAxisAngle(_y, turn));
}
const _X = new THREE.Vector3(1, 0, 0);
/** its arms and legs. bend: folk.js; legs, arms: { L: [upper, lower], R: [...] } */
export function limbsAs(T, model, bend, legs, arms, spine, head) {
  const t = T.t, k = T.chute ? T.k : 0, dive = clamp(T.dive || 0, 0, 1) * (1 - k), roll = T.kind === 'roll' ? T.lie || 0 : 0;
  for (const [s, sg, ph] of [['L', 1, 0], ['R', -1, 1.7]]) {
    const [th, ca] = legs?.[s] || [], [ua, la] = arms?.[s] || [], fl = Math.sin(t * 11 + ph * 2) * 0.03 + Math.sin(t * 7.3 + ph) * 0.03; let P;
    if (roll) P = { th: -0.75 + 0.35 * Math.sin(T.a + ph), sp: 0.1, kn: 1.0 + 0.3 * Math.sin(T.a * 0.9 + ph), up: -1.0 + 0.3 * Math.sin(T.a + ph * 2), out: 0.15, lo: -1.7 }; else {
      const a = { th: lerp(-0.12, 0.1, dive) + fl, sp: lerp(0.34, 0.08, dive), kn: lerp(0.85, 0.2, dive) + fl * 2, up: lerp(0.15, 0.35, dive), out: lerp(1.35, 0.3, dive) + fl, lo: lerp(-0.95, -0.1, dive) + fl }, b = { th: -0.3 + 0.1 * Math.sin(t * 1.1 + ph), sp: 0.07, kn: 0.42 + 0.08 * Math.sin(t * 0.9 + ph), up: -2.75 + 0.35 * (T.pull || 0) + sg * (T.turn || 0) * 0.25, out: 0.12, lo: -0.5 - 0.9 * (T.pull || 0) - Math.max(0, sg * (T.turn || 0)) * 0.7 }; P = {}; for (const q in a) P[q] = lerp(a[q], b[q], k); }
    const w = roll || (T.kind === 'roll' ? 0 : Math.min(1, T.t * 4)); if (th) { bend(th, model, 1, 0, 0, P.th * w); bend(th, model, 0, 0, 1, sg * P.sp * w); } if (ca) bend(ca, model, 1, 0, 0, P.kn * w); if (ua) { bend(ua, model, 1, 0, 0, P.up * w); bend(ua, model, 0, 0, 1, sg * P.out * w); } if (la) bend(la, model, 1, 0, 0, P.lo * w);
  }
  if (spine) bend(spine, model, 1, 0, 0, roll ? 0.45 * roll : -0.22 * (1 - k)); if (head) bend(head, model, 1, 0, 0, roll ? 0.4 * roll : -0.45 * (1 - k) * (1 - dive) + 0.12 * k);
}
/** a friend out in the air: ch 0 no parachute, over it how far open; the same canopy, over them */
export class FriendFall { constructor(scene) { this.scene = scene; this.T = { kind: 'sky', t: 1, pitch: 1.4, roll: 0, spin: 0, dive: 0, turn: 0, sx: 0, sz: 0, k: 0, chute: null, v: new THREE.Vector3(0, -5, 0) }; }
  step(dt, kind, ch, pos, yaw, body, legs, arms, bnd) { const T = this.T; T.t += dt; T.kind = kind; if (kind === 'roll') { T.lie = 1; T.a = (T.a || 0) + 9 * dt; T.way = yaw; } T.k = clamp(ch - 1, 0, 1); if (ch > 0 && !T.chute) T.chute = new Canopy(this.scene); lieAs(T, body, pos, yaw); limbsAs(T, body, bnd, legs, arms); T.chute?.fly(dt, pos, yaw, T); }
  end() { this.T.chute?.drop(this.T.v); this.T.chute = null; } }

/* ---------- the canopy ---------- */
const GORES = 24, SEG = 4, ROWS = 13, R = 3.7, H = 2.75, CORD = 6.1; let cloth = null, cord = null; const lying = [];
function clothMat() {
  if (cloth) return cloth; cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide });
  bailout.csm?.setupMaterial(cloth);   // (one of the sun's lights at each distance, not all of them at once)
  patchMaterial(cloth, 'parachute', s => { s.uniforms.sunDir = skyUniforms.sunDir; s.uniforms.sunCol = skyUniforms.sunCol; s.vertexShader = 'varying vec2 vC;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=uv;');
    // (thin: the sun comes through it, and its seams and hems, two and four thicknesses of it, stay dark against the light)
    s.fragmentShader = 'varying vec2 vC; uniform vec3 sunDir; uniform vec3 sunCol;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float gw=fract(vC.x), e=min(gw,1.0-gw)*(0.15+vC.y), seam=1.0-smoothstep(0.012,0.022,e), hem=smoothstep(0.972,0.98,vC.y)+1.0-smoothstep(0.075,0.09,vC.y), row=1.0-smoothstep(0.0,0.012,abs(fract(vC.y*4.0+gw*0.35)-0.5)*0.25); float thick=clamp(seam+hem+row*0.5,0.0,1.0); diffuseColor.rgb*=1.0-0.22*thick; diffuseColor.rgb*=0.97+0.03*sin(vC.y*900.0)*sin(vC.x*160.0);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 L=normalize((viewMatrix*vec4(sunDir,0.0)).xyz); float th=max(-dot(normal,L),0.0); reflectedLight.directDiffuse+=diffuseColor.rgb*diffuseColor.rgb*sunCol*0.52*th*(1.0-0.6*thick); reflectedLight.indirectDiffuse*=1.12; }`); });
  cord = new THREE.LineBasicMaterial({ color: '#d9d3c0', transparent: true, opacity: 0.8 }); return cloth;
}
class Canopy {
  constructor(scene) {
    const m = clothMat(), W = GORES * (SEG + 1), N = W * ROWS, g = this.g = new THREE.BufferGeometry(), I = [], C = new Float32Array(N * 3), U = new Float32Array(N * 2), a = new THREE.Color('#e2dbc9'), b = new THREE.Color('#bd4c24');
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < W; c++) { const i = r * W + c, q = Math.floor(c / (SEG + 1)); (q % 4 === 0 ? b : a).toArray(C, i * 3); U[i * 2] = q + (c % (SEG + 1)) / SEG * 0.9999; U[i * 2 + 1] = r / (ROWS - 1); if (r < ROWS - 1 && c % (SEG + 1) < SEG) I.push(i, i + W, i + 1, i + 1, i + W, i + W + 1); }
    g.setIndex(I); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    this.root = new THREE.Group(); this.root.name = 'parachute'; this.m = new THREE.Mesh(g, m); this.m.castShadow = this.m.receiveShadow = true; this.m.frustumCulled = false; this.L = new THREE.BufferGeometry(); this.L.setAttribute('position', new THREE.BufferAttribute(new Float32Array((GORES + 2) * 6), 3).setUsage(THREE.DynamicDrawUsage)); this.lines = new THREE.LineSegments(this.L, cord); this.lines.frustumCulled = false; this.root.add(this.m, this.lines); scene.add(this.root); this.t = 0;
  }
  // k: how far it is open; soft: how limp
  shape(k, t, up = 1, spread = 1) {
    const P = this.g.attributes.position, W = GORES * (SEG + 1), pop = k >= 1 ? 1 + 0.07 * Math.exp(-(t - 1.8) * 1.6) * Math.sin((t - 1.8) * 7) : k, o = Math.pow(Math.max(0, pop), 0.8), y0 = CORD * lerp(0.62, 1, Math.min(1, t / 0.45)), breath = 1 + 0.018 * Math.sin(t * 2.2);
    for (let r = 0; r < ROWS; r++) { const u = 0.06 + 0.94 * r / (ROWS - 1), an = u * 1.68, sr = Math.sin(an) / Math.sin(1.571), cy = Math.cos(an);
      for (let c = 0; c < W; c++) { const q = Math.floor(c / (SEG + 1)), w = (c % (SEG + 1)) / SEG, a = (q + w) / GORES * Math.PI * 2, bulge = Math.sin(w * Math.PI), wave = Math.sin(t * 3.1 + a * 2) * 0.03 + Math.sin(t * 5.3 - a * 3) * 0.018, fold = (1 - o) * Math.sin(a * 6 + u * 4 + t * 9) * 0.22;
        const rad = spread * (lerp(0.16 + 0.12 * u, R * breath * sr * (1 - 0.045 + 0.075 * bulge * u), o) * (1 + fold) + wave * u * o), y = y0 + up * (lerp((1 - u) * 4.6, H * cy + 0.16 * bulge * Math.max(0, u - 0.75) * 4 * 0.6, o) + wave * u * u * 2);
        P.setXYZ(r * W + c, Math.sin(a) * rad, y, Math.cos(a) * rad); } }
    P.needsUpdate = true;
  }
  cords() { const L = this.L.attributes.position, P = this.g.attributes.position, W = GORES * (SEG + 1); for (let q = 0; q < GORES; q++) { const i = (ROWS - 1) * W + q * (SEG + 1), x = P.getX(i), side = Math.sin(q / GORES * Math.PI * 2 + 0.13) > 0 ? 1 : -1; L.setXYZ(q * 2, x, P.getY(i), P.getZ(i)); L.setXYZ(q * 2 + 1, side * 0.2, 0.55, 0); } for (const [n, s] of [[0, 1], [1, -1]]) { L.setXYZ((GORES + n) * 2, s * 0.2, 0.55, 0); L.setXYZ((GORES + n) * 2 + 1, s * 0.15, -0.02, -0.02); } L.needsUpdate = true; }
  fly(dt, p, yaw, T) { this.t += dt; const k = clamp((this.t - 0.45) / 1.35, 0, 1); this.shape(k, this.t); this.cords(); this.g.computeVertexNormals();
    // (while it streams out behind, it lies the way you fall; open, it stands over you)
    const v = T.v, l = v.length() || 1, q = _q.setFromUnitVectors(UP, _d.set(-v.x / l, -v.y / l, -v.z / l)), up = _q2.setFromEuler(_e.set(T.sx, yaw, T.sz, 'YXZ')); q.multiply(_q3.setFromAxisAngle(UP, yaw)); this.root.quaternion.copy(q).slerp(up, k * k); this.root.position.set(p.x, p.y + 1.38, p.z); }
  /** let go: it sinks over beside you, empties and lies on the ground */
  drop(v) { this.root.updateMatrixWorld(true); this.fallT = 0; this.v = v.clone(); this.yaw = Math.atan2(v.x || 0.1, v.z || 0.1); this.q0 = this.root.quaternion.clone(); this.p0 = this.root.position.clone(); this.lines.visible = true; lying.push(this); }
  sink(dt) { const t = this.fallT += dt; if (t > 90) return false; if (t > 5.2) return true; this.t += dt; this.odd = !this.odd; if (this.odd && t > 1) return true; const e = Math.min(1, t / 3.6), s = e * e * (3 - 2 * e); this.shape(1, 3 + this.t, 1 - 0.55 * s, 1 - 0.12 * s); this.root.quaternion.copy(this.q0).premultiply(_q.setFromAxisAngle(_d.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), 1.25 * Math.sin(Math.min(1, s * 1.15) * 2.4) / 1 * (1 - 0.6 * s))); this.root.position.copy(this.p0); this.root.position.x += Math.sin(this.yaw) * 4.6 * s; this.root.position.z += Math.cos(this.yaw) * 4.6 * s; this.root.updateMatrixWorld(true);
    // (what would be under the ground lies on it, in folds)
    const P = this.g.attributes.position, inv = _m.copy(this.root.matrixWorld).invert(); for (let i = 0; i < P.count; i++) { _w.fromBufferAttribute(P, i).applyMatrix4(this.root.matrixWorld); const g = Math.max(gAt(_w.x, _w.z), waterAt(_w.x, _w.z)) + 0.04 + 0.3 * Math.abs(Math.sin(_w.x * 1.9 + _w.z * 1.1 + Math.sin(_w.z * 1.3)) * Math.sin(_w.z * 1.7 - _w.x * 0.8)) + 0.07 * Math.sin(_w.x * 5.1 - _w.z * 4.3), y = lerp(_w.y, g, Math.max(0, s - 0.35) / 0.65); _w.y = Math.max(g, y); _w.applyMatrix4(inv); P.setXYZ(i, _w.x, _w.y, _w.z); } this.cords(); if (t > 1.6) this.lines.visible = false; this.g.computeVertexNormals(); return true; }
  gone() { this.root.removeFromParent(); this.g.dispose(); this.L.dispose(); }
}
const UP = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4();
/** each frame: the ones that were let go */
export function updateCanopies(dt) { for (let i = lying.length - 1; i >= 0; i--) if (!lying[i].sink(dt)) { lying[i].gone(); lying.splice(i, 1); } }
