// The ground answers: dust from a dry path, spray from the shallows, snow kicked up, footprints in snow and wet earth,
// and grass that stays pressed down a while where you walked. It hears of each step ('step', core/events.js) and does
// nothing between them: everything moves in the shaders, from the moment it was born. Two draws, and none when empty.
import * as THREE from 'three';
import { on } from '../core/events.js';
import { hAt } from './data.js';
import { weather } from './weather.js';
import { sky } from './sky.js';
import { vegU } from './vegetation.js';

const PN = 192, FN = 96, LIFE = 1.5, KEEP = 70;
const U = { uT: { value: 0 }, uLight: { value: 1 }, uPx: { value: 1 } };
let puffs, prints, pi = 0, fi = 0, ti = 0, lastPuff = -99, lastPrint = -99, now = 0;
const KIND = { dust: [0.42, 0.35, 0.26, 0.3], water: [0.8, 0.87, 0.9, 0.55], snow: [0.93, 0.95, 1, 0.6] };

export function puff(kind, x, y, z, n, k = 1, dx = 0, dz = 0) {
  if (!puffs) return; const g = puffs.geometry.attributes, c = KIND[kind];
  for (let i = 0; i < n; i++) {
    const j = pi; pi = (pi + 1) % PN; const a = Math.random() * 6.283, r = Math.random(), up = kind === 'water' ? 1.1 + Math.random() * 1.3 : kind === 'snow' ? 0.5 + Math.random() * 0.7 : 0.2 + Math.random() * 0.35;
    g.position.setXYZ(j, x + Math.cos(a) * r * 0.1, y + 0.03, z + Math.sin(a) * r * 0.1);
    g.aV.setXYZW(j, (Math.cos(a) * (0.25 + r * 0.6) + dx) * k, up * k, (Math.sin(a) * (0.25 + r * 0.6) + dz) * k, kind === 'dust' ? 0 : 1);
    g.aC.setXYZW(j, ...c); g.aB.setXY(j, now, (kind === 'dust' ? 0.16 : 0.035) * (0.7 + Math.random() * 0.6) * k);
    for (const q of [g.position, g.aV, g.aC, g.aB]) { q.addUpdateRange(j * q.itemSize, q.itemSize); q.needsUpdate = true; }
  }
  lastPuff = now; puffs.visible = true;
}
const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
function print(x, z, yaw, side, deep) {
  const e = 0.25; _y.set(hAt(x - e, z) - hAt(x + e, z), 2 * e, hAt(x, z - e) - hAt(x, z + e)).normalize();
  _z.set(Math.sin(yaw), 0, Math.cos(yaw)); _x.crossVectors(_y, _z).normalize(); _z.crossVectors(_x, _y);
  _m.makeBasis(_x.multiplyScalar(side), _y, _z); _m.setPosition(x, hAt(x, z) + 0.012, z);
  prints.setMatrixAt(fi, _m); const b = prints.geometry.attributes.aB; b.setXY(fi, now, deep);
  prints.instanceMatrix.addUpdateRange(fi * 16, 16); prints.instanceMatrix.needsUpdate = true; b.addUpdateRange(fi * 2, 2); b.needsUpdate = true;
  fi = (fi + 1) % FN; lastPrint = now; prints.visible = true;
}
// s: { x, y, z, yaw, side, surface, k (how hard), hoof }
function step(s) {
  const soft = s.surface === 'snow', damp = weather.wet, on = Math.abs(s.y - hAt(s.x, s.z)) < 0.35;   // (on the ground itself, not a floor above it)
  if (s.surface === 'water') puff('water', s.x, s.y, s.z, 5 + 7 * s.k | 0, 0.7 + 0.4 * s.k);
  else if (soft) puff('snow', s.x, s.y, s.z, 2 + 4 * s.k | 0, 0.8);
  else if (s.surface === 'gravel' && damp < 0.25 && s.k > 0.75) puff('dust', s.x, s.y, s.z, 1 + 2 * s.k | 0, 0.8 + 0.4 * s.k);
  if (!s.hoof && on && (soft || (damp > 0.3 && (s.surface === 'gravel' || s.surface === 'grass')))) print(s.x, s.z, s.yaw, s.side, soft ? 0.5 : 0.3 * damp);
  if (on && (soft || s.surface === 'grass' || s.hoof)) { vegU.uTrail.value[ti].set(s.x, s.z, now, s.hoof ? 0.6 : 0.36); ti = (ti + 1) % vegU.uTrail.value.length; }
}
export function buildGround(scene) {
  const g = new THREE.BufferGeometry(), at = (n, k, N, inst) => { const a = new (inst ? THREE.InstancedBufferAttribute : THREE.BufferAttribute)(new Float32Array(N * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
  g.setAttribute('position', at(0, 3, PN)); g.setAttribute('aV', at(0, 4, PN)); g.setAttribute('aC', at(0, 4, PN)); g.setAttribute('aB', at(0, 2, PN)); g.attributes.aB.array.fill(-99);
  puffs = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U,
    vertexShader: `attribute vec4 aV, aC; attribute vec2 aB; uniform float uT, uPx; varying vec4 vC; varying vec3 vS;
      void main(){ float t = uT - aB.x, f = t / ${LIFE}; if (f < 0.0 || f > 1.0) { gl_Position = vec4(0., 0., 2., 1.); gl_PointSize = 0.; return; }
        float drag = (1.0 - exp(-3.0 * t)) / 3.0; vec3 p = position + mix(aV.xyz * drag, vec3(aV.x * t, aV.y * t - 4.5 * t * t, aV.z * t), aV.w);
        vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; float grow = mix(1.0 + 4.2 * sqrt(f), 1.0, aV.w); vS = vec3(fract(aB.x * 7.31 + position.x * 3.7), f, aV.w);
        gl_PointSize = clamp(aB.y * grow * uPx / max(-mv.z, 0.3), 1.0, 150.0); vC = vec4(aC.rgb, aC.a * (1.0 - f) * smoothstep(0.0, 0.04, f) * (1.0 - smoothstep(18.0, 28.0, -mv.z))); }`,
    fragmentShader: `uniform float uLight; varying vec4 vC; varying vec3 vS;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.0), f.x), f.y); }
      void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p) * 2.0, a = smoothstep(1.0, 0.2, d);
        if (vS.z < 0.5) { float c = cos(vS.x * 6.28), s = sin(vS.x * 6.28); vec2 q = mat2(c, -s, s, c) * p * vec2(1.0, 1.35) + vS.x * 31.0; float n = ns(q * 5.0 + vS.y) * 0.55 + ns(q * 11.0 - vS.y) * 0.3 + ns(q * 23.0) * 0.15; a = smoothstep(1.0, 0.0, d + (n - 0.5) * 1.1) * smoothstep(0.28 + 0.22 * vS.y, 0.78, n) * 0.85; }   // (earth in the air: torn and thin, not a ball)
        if (a * vC.a < 0.004) discard; gl_FragColor = vec4(vC.rgb * uLight, vC.a * a); }` }));
  // a boot's sole, the left one (the right is its mirror): ball, heel and the gap at the arch
  const q = new THREE.PlaneGeometry(0.13, 0.31).rotateX(-Math.PI / 2); q.setAttribute('aB', at(0, 2, FN, true)); q.attributes.aB.array.fill(-999);
  prints = new THREE.InstancedMesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide, uniforms: U,
    vertexShader: `attribute vec2 aB; uniform float uT; varying vec2 vUv; varying float vA; void main(){ vUv = uv; vA = aB.y * (1.0 - smoothstep(${KEEP * 0.5}., ${KEEP}., uT - aB.x)); gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; varying float vA; void main(){ vec2 p = vec2(vUv.x - 0.5, 0.5 - vUv.y) * vec2(0.13, 0.31);
      float ball = length((p - vec2(0.004, 0.055)) / vec2(0.047, 0.088)), heel = length((p - vec2(0.0, -0.095)) / vec2(0.036, 0.046)), arch = length((p - vec2(0.012, -0.03)) / vec2(0.024, 0.06));
      float m = 1.0 - smoothstep(0.8, 1.05, min(min(ball, heel), arch)); m *= 0.78 + 0.22 * step(0.35, fract(p.y * 70.0)); if (m * vA < 0.01) discard; gl_FragColor = vec4(0.02, 0.02, 0.025, m * vA); }` }), FN);
  for (const o of [puffs, prints]) { o.name = 'ground'; o.frustumCulled = false; o.layers.set(1); o.visible = false; scene.add(o); }
  on('step', step);
}
let wheelT = 0;
export function updateGround(dt, t, camera, jeep) {
  now = t; U.uT.value = t; U.uLight.value = 0.06 + 0.8 * sky.day; vegU.uTime.value = t;
  U.uPx.value = camera.projectionMatrix.elements[5] * innerHeight * 0.5 * devicePixelRatio;
  if (puffs.visible && now - lastPuff > LIFE) puffs.visible = false;
  if (prints.visible && now - lastPrint > KEEP) prints.visible = false;
  // behind the back wheels of a jeep on a dry road
  if (jeep && Math.abs(jeep.speed) > 5 && weather.wet < 0.25) {
    wheelT -= dt; if (wheelT <= 0) { wheelT = 0.09; const c = Math.cos(jeep.yaw), s = Math.sin(jeep.yaw), b = -Math.sign(jeep.speed) * 1.3; for (const u of [-0.7, 0.7]) puff('dust', jeep.pos.x + u * c + b * s, jeep.pos.y, jeep.pos.z - u * s + b * c, 1, Math.min(3, 1 + Math.abs(jeep.speed) / 7)); }
  }
}
