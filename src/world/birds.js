// Birds. A flock pecks about on open ground near you and goes up together when you come close or run, to settle again
// further off; two kites turn on the warm air above the valley by day. One draw; the wings beat in the shader.
import * as THREE from 'three';
import { hAt, lakeDist, nearestRiver, world } from './data.js';
import { townSolid } from './town.js';
import { sky } from './sky.js';
import { weather } from './weather.js';
import { wingClap } from '../audio/ambience.js';

const N = 13, KITES = 2, ALL = N + KITES, U = { uLight: { value: 1 } };
const B = Array.from({ length: ALL }, (_, i) => ({ x: 0, y: -999, z: 0, h: Math.random() * 6.28, st: 'peck', t: Math.random() * 2, u: Math.random(), ph: Math.random() * 6, flap: 0, bank: 0, ox: 0, oz: 0, fx: 0, fy: 0, fz: 0, tx: 0, ty: 0, tz: 0, i }));
const F = { x: 0, z: 0, ok: false, cool: 0 };
export const birds = { up: 0, live: 0 };
let mesh, a0, a1;
export function buildBirds(scene) {
  // the body, long and tapering to a tail (looking along +z); each wing two pieces; aW: how far out along the wing
  const P = [], W = [], I = [], v = (x, y, z, w) => { P.push(x, y, z); W.push(w); return P.length / 3 - 1; }, tri = (...q) => I.push(...q);
  const ring = [[0.5, 0.0, 0], [0.38, 0.07, 0], [0.1, 0.11, 0], [-0.25, 0.07, 0], [-0.6, 0.08, 0]].map(([z, r], k) => [v(-r, 0, z, 0), v(0, k === 4 ? 0.01 : r, z, 0), v(r, 0, z, 0), v(0, k === 4 ? -0.01 : -r * 0.9, z, 0)]);
  for (let k = 0; k < 4; k++) for (let q = 0; q < 4; q++) { const n = (q + 1) % 4; tri(ring[k][q], ring[k + 1][q], ring[k][n], ring[k][n], ring[k + 1][q], ring[k + 1][n]); }
  for (const s of [-1, 1]) { const a = v(s * 0.06, 0.04, 0.26, 0), b = v(s * 0.06, 0.04, -0.14, 0), c = v(s * 0.5, 0.04, 0.3, s * 0.5), d = v(s * 0.5, 0.04, -0.08, s * 0.5), e = v(s * 1.0, 0.04, 0.02, s), f = v(s * 0.86, 0.04, -0.12, s * 0.9); tri(a, b, c, c, b, d, c, d, e, e, d, f); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(W, 1)); g.setIndex(I); g.instanceCount = ALL;
  a0 = new THREE.InstancedBufferAttribute(new Float32Array(ALL * 4), 4); a1 = new THREE.InstancedBufferAttribute(new Float32Array(ALL * 4), 4); a0.setUsage(THREE.DynamicDrawUsage); a1.setUsage(THREE.DynamicDrawUsage); g.setAttribute('i0', a0); g.setAttribute('i1', a1);
  mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U,
    // i0: place, heading; i1: size, wing (angle; > 5: folded), pitch, bank
    vertexShader: `attribute float aW; attribute vec4 i0, i1; varying float vS; varying float vT;
      void main(){ vec3 p = position; float w = abs(aW), sd = sign(aW); vT = w;
        if (w > 0.0) { if (i1.y > 5.0) { p = vec3(sd * (0.09 - 0.05 * w), 0.05, position.z * 0.6 - w * 0.5); } else { float an = i1.y * (0.5 + 0.7 * w); p.x = sd * (0.06 + (abs(position.x) - 0.06) * cos(an)); p.y += (abs(position.x) - 0.06) * sin(an); } }
        float cb = cos(i1.w), sb = sin(i1.w); p.xy = mat2(cb, sb, -sb, cb) * p.xy; float cp = cos(i1.z), sp = sin(i1.z); p.yz = mat2(cp, -sp, sp, cp) * p.yz;
        float c = cos(i0.w), s = sin(i0.w); p = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s) * i1.x;
        vS = 0.75 + 1.6 * position.y; gl_Position = projectionMatrix * viewMatrix * vec4(i0.xyz + p, 1.0); }`,
    fragmentShader: `uniform float uLight; varying float vS, vT; void main(){ vec3 c = mix(vec3(0.085, 0.06, 0.045), vec3(0.05, 0.04, 0.035), vT); c += vec3(0.3) * smoothstep(0.45, 0.5, vT) * smoothstep(0.62, 0.57, vT); gl_FragColor = vec4(c * vS * uLight, 1.0); }` }));
  mesh.name = 'birds'; mesh.frustumCulled = false; mesh.layers.set(1); scene.add(mesh);
}
const dry = (x, z) => { if (lakeDist(x, z) < 3 || townSolid(x, z)) return false; const r = nearestRiver(x, z); return r.d > world.river.width[r.i] + 2 && Math.hypot(hAt(x + 1.5, z) - hAt(x - 1.5, z), hAt(x, z + 1.5) - hAt(x, z - 1.5)) < 1.1; };
function field(p, r0, r1, dir = null) { for (let k = 0; k < 14; k++) { const a = dir == null ? Math.random() * 6.283 : dir + (Math.random() - 0.5) * 1.6, r = r0 + Math.random() * (r1 - r0), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (dry(x, z)) return [x, z]; } return null; }
const spot = b => { b.ox = (Math.random() - 0.5) * 7; b.oz = (Math.random() - 0.5) * 7; };
export function updateBirds(dt, t, player) {
  if (!mesh) return; const p = player.pos, L = weather.l, out = sky.day > 0.3 && L.rain < 0.35 && L.storm < 0.2 && p.y < 170;
  U.uLight.value = 0.15 + 0.85 * sky.day; F.cool -= dt;
  const far = Math.hypot(F.x - p.x, F.z - p.z);
  if (F.ok && (far > 90 || (!out && far > 30))) F.ok = false;
  if (!F.ok && out && F.cool <= 0) { F.cool = 3; const s = field(p, 28, 55); if (s) { F.ok = true; F.x = s[0]; F.z = s[1]; for (const b of B.slice(0, N)) { spot(b); b.x = F.x + b.ox; b.z = F.z + b.oz; b.y = hAt(b.x, b.z); b.st = 'peck'; } } }
  // up, all together, each a moment after the last
  if (F.ok && F.cool <= 0 && far < (player.drive ? 24 : player.speed > 3 ? 13 : 7.5)) {
    const s = field({ x: F.x, z: F.z }, 26, 48, Math.atan2(F.x - p.x, F.z - p.z)) || field(p, 35, 60);
    if (s) { F.x = s[0]; F.z = s[1]; F.cool = 5; birds.up++; wingClap({ x: B[0].x, y: B[0].y + 1, z: B[0].z }, 0.5);
      for (const b of B.slice(0, N)) { spot(b); b.st = 'fly'; b.t = -Math.random() * 0.5; b.fx = b.x; b.fy = b.y; b.fz = b.z; b.tx = F.x + b.ox; b.tz = F.z + b.oz; b.ty = hAt(b.tx, b.tz); b.len = Math.hypot(b.tx - b.fx, b.tz - b.fz) / (8 + b.u * 2); } }
  }
  birds.live = F.ok ? N : 0;
  for (const b of B) {
    let size = 0.21, wing = 9, pitch = 0;
    if (b.i >= N) {   // a kite: wide slow circles, wings held, a beat now and then
      const a = t * (0.09 + b.u * 0.03) + b.i * 2.4, r = 55 + b.u * 30, cx = Math.round(p.x / 160) * 160, cz = Math.round(p.z / 160) * 160;
      b.tx ||= cx; b.tz ||= cz; b.tx += (cx - b.tx) * dt * 0.05; b.tz += (cz - b.tz) * dt * 0.05;
      b.x = b.tx + Math.sin(a) * r; b.z = b.tz + Math.cos(a) * r; b.h = a + Math.PI / 2; b.y = sky.day > 0.25 && L.rain < 0.3 ? Math.max(hAt(b.x, b.z), p.y) + 42 + b.u * 25 + Math.sin(t * 0.13 + b.ph) * 6 : -999;
      size = 0.75; b.bank = -0.32; wing = 0.12 + Math.max(0, Math.sin(t * 0.5 + b.ph) - 0.9) * 6 * Math.sin(t * 9);
    } else if (!F.ok) b.y = -999;
    else if (b.st === 'fly') {
      b.t += dt; const k = Math.max(0, Math.min(1, b.t / b.len)), e = k * k * (3 - 2 * k) * 0.35 + k * 0.65, x0 = b.x, z0 = b.z, y0 = b.y;
      const wob = Math.sin(k * Math.PI) * (2.5 * Math.sin(b.ph + t * 1.3));
      b.x = b.fx + (b.tx - b.fx) * e + wob; b.z = b.fz + (b.tz - b.fz) * e + wob * 0.6; b.y = Math.max(b.fy + (b.ty - b.fy) * e + Math.sin(Math.pow(k, 0.75) * Math.PI) * (6 + b.u * 4), hAt(b.x, b.z) + 0.02);
      if (k > 0) { b.h = Math.atan2(b.x - x0, b.z - z0); pitch = -Math.max(-0.6, Math.min(0.7, Math.atan2(b.y - y0, Math.hypot(b.x - x0, b.z - z0)))); wing = Math.sin(t * (24 + b.u * 6) + b.ph) * (k > 0.8 ? 0.6 : 0.95) + 0.1; }
      if (k >= 1) { b.st = 'peck'; b.t = Math.random(); b.y = b.ty; b.x = b.tx; b.z = b.tz; }
    } else {   // on the ground: a hop, a look, a peck
      b.t -= dt; if (b.t < -0.35) { b.t = 0.6 + Math.random() * 2.2; b.h += (Math.random() - 0.5) * 2; b.hop = Math.random() < 0.6 ? 0.25 : 0; }
      if (b.t > 0 && b.hop > 0) { const q = Math.min(b.hop, dt * 0.9); b.hop -= q; const x = b.x + Math.sin(b.h) * q, z = b.z + Math.cos(b.h) * q; if (!townSolid(x, z)) { b.x = x; b.z = z; } }
      b.y = hAt(b.x, b.z) + 0.03 + Math.max(0, Math.sin((b.hop || 0) * 25)) * 0.04; pitch = b.t < 0 ? 0.75 : -0.35;
    }
    a0.setXYZW(b.i, b.x, b.y, b.z, b.h); a1.setXYZW(b.i, size, wing, pitch, b.i >= N ? b.bank : 0);
  }
  a0.needsUpdate = a1.needsUpdate = true;
}
