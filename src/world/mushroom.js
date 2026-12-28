// The cloud of the great bomb, drawn as one lot of soft puffs that are moved on the graphics chip from the time since it went off: a ball of
// fire that goes up on a stem and rolls over at the top, a wall of dust running out along the ground, and the front of the blast itself.
// Nothing is worked out here from frame to frame but the clock. Two of them, as many as the bomber carries: a third begins the older one afresh.
import * as THREE from 'three';
import { sky } from './sky.js';
export const LASTS = 80; const clouds = [], light = { uLight: { value: 1 }, uSun: { value: new THREE.Vector3(0, 1, 0) } };
export function buildMushroom(scene, low = false) { clouds.length = 0; for (let i = 0; i < 2; i++) clouds.push(one(scene, low)); }
function one(scene, low) {
  let mesh, front; const U = { uT: { value: 0 }, ...light };
  const N = low ? 300 : 520, q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = N;
  const S = new Float32Array(N * 4), K = new Float32Array(N * 2); let s = 1717; const R = () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0, ((s ^ s >>> 14) >>> 0) / 4294967296);
  // (far ones first, near the middle last: there is no sorting) kind 0 dust along the ground, 1 the stem, 2 the head
  for (let i = 0; i < N; i++) { const f = i / N; K[i * 2] = f < 0.28 ? 0 : f < 0.5 ? 1 : 2; K[i * 2 + 1] = R(); for (let k = 0; k < 4; k++) S[i * 4 + k] = R(); }
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 4)); g.setAttribute('aK', new THREE.InstancedBufferAttribute(K, 2));
  mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 aS; attribute vec2 aK; uniform float uT; uniform vec3 uSun; varying vec2 vP; varying vec4 vC; varying float vS; flat varying vec2 vL;
      void main(){ float t = uT, li, a = aS.x * 6.2832, up = 1.0 - exp(-t / 9.0), H = 14.0 + 150.0 * up, big = 1.0 - exp(-t / 7.0); vec3 p, n; float s, al, hot; vP = uv * 2.0 - 1.0; vS = aK.y * 60.0;
        if (aK.x < 0.5) { float o = 1.0 - exp(-t / 2.6), r = (14.0 + 92.0 * o) * sqrt(mix(0.25, 1.0, aS.y)); n = vec3(cos(a), 0.35, sin(a)); p = vec3(cos(a) * r, 2.0 + aS.z * (3.0 + 11.0 * o) , sin(a) * r); s = 10.0 + 17.0 * o + aS.w * 8.0; al = 0.62 * smoothstep(0.0, 0.4, t) * (1.0 - smoothstep(14.0, 40.0, t + aS.w * 10.0)); hot = 1.6 * exp(-t / 1.3); }
        else if (aK.x < 1.5) { float f = fract(aS.y + t * 0.035), w = 7.0 + 13.0 * pow(1.0 - f, 3.0) + 7.0 * f * f; a += t * 0.22 + f * 5.0; n = vec3(cos(a), 0.0, sin(a)); p = vec3(cos(a) * w * (0.4 + 0.6 * aS.z), f * H, sin(a) * w * (0.4 + 0.6 * aS.z)); s = 15.0 + 9.0 * aS.w; al = 0.8 * smoothstep(0.4, 2.5, t); hot = 1.5 * exp(-t / 5.5) * (0.4 + f); }
        else { float R = 5.0 + 34.0 * big + t * 0.13, r = 9.0 + 19.0 * big, th = aS.y * 6.2832 - t * 0.55 * exp(-t / 40.0), w = 0.5 + 0.5 * sqrt(aS.z); n = vec3(cos(a) * cos(th), sin(th), sin(a) * cos(th)); float q = R + r * w * cos(th); p = vec3(cos(a) * q, H + r * 0.82 * w * sin(th), sin(a) * q); if (aS.w > 0.8) { p = vec3(cos(a) * R * aS.y, H + r * (0.3 + 0.55 * aS.z), sin(a) * R * aS.y); n = vec3(0.0, 1.0, 0.0); }
          s = 17.0 + 20.0 * big + 9.0 * aS.w; al = 0.85; hot = 2.2 * exp(-t / 6.0) * (1.15 - 0.55 * n.y); }
        al *= 1.0 - smoothstep(48.0, ${LASTS.toFixed(1)}, t + aK.y * 8.0); p += vec3(0.8, 0.0, 0.45) * t * (0.2 + p.y / 170.0); li = 0.5 + 0.5 * dot(normalize(n + 1e-3), uSun); vC = vec4(aK.x < 0.5 ? vec3(0.42, 0.35, 0.27) : vec3(0.36, 0.31, 0.28), al); vC.rgb *= 0.75 + 0.5 * aS.w; vP *= 1.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); float ro = aK.y * 6.28 + t * 0.05, c = cos(ro), z = sin(ro); mv.xy += mat2(c, z, -z, c) * position.xy * s; gl_Position = projectionMatrix * mv; vL = vec2(li, hot); }`,
    fragmentShader: `uniform float uLight, uT; varying vec2 vP; varying vec4 vC; varying float vS; flat varying vec2 vL; float h(vec2 p){ vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
      void main(){ float hot = vL.y, lit = vL.x, r = length(vP); if (r > 1.0 || vC.a < 0.01) discard; float e = n(vP * 1.9 + vS + uT * 0.05) * 0.6 + n(vP * 4.6 + vS) * 0.4, a = vC.a * smoothstep(1.0, 0.45, r + (e - 0.5) * 0.8) * smoothstep(1.0, 0.7, r); if (a < 0.01) discard;
        vec3 c = vC.rgb * uLight * (0.35 + 0.9 * lit) * (0.62 + 0.7 * e) + mix(vec3(1.0, 0.2, 0.03), vec3(1.0, 0.72, 0.36), clamp(hot - 0.6, 0.0, 1.0)) * hot * hot * smoothstep(0.75, 0.3, e) * 2.4; gl_FragColor = vec4(c * a, a); }` }));
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 7; scene.add(mesh);
  front = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 16, 0, 6.2832, 0, Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uA: { value: 0 } }, vertexShader: 'varying vec3 vN, vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }', fragmentShader: 'uniform float uA; varying vec3 vN, vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 3.0); gl_FragColor = vec4(vec3(1.0, 0.97, 0.9), f * uA); }' }));
  front.frustumCulled = false; front.visible = false; front.renderOrder = 8; scene.add(front); return { mesh, front, U, t: 1e9 };
}
export function rise(x, y, z) { const c = clouds.reduce((a, b) => b.t > a.t ? b : a, clouds[0]); if (!c) return; c.t = 0; for (const o of [c.mesh, c.front]) { o.position.set(x, y, z); o.visible = true; } }
export function updateMushroom(dt, day) {
  light.uLight.value = 0.1 + 1.05 * day; light.uSun.value.copy(sky.lightDir);
  for (const c of clouds) { if (!c.mesh.visible) continue; c.t += dt; c.U.uT.value = c.t; if (c.t > LASTS) c.mesh.visible = false; const r = c.t * 115; c.front.visible = r < 330; c.front.scale.setScalar(Math.max(1, r)); c.front.material.uniforms.uA.value = 0.75 * (1 - r / 330); }
}
export const cloudsUp = () => clouds.filter(c => c.mesh.visible).length;
