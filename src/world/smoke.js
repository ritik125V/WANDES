// Fire, smoke, dust and thrown earth, all of it in one draw: billboards that are moved on the graphics chip from the moment each was born, and
// wear pictures of real fluid simulations (public/assets/world/fx, scripts/army/blast.mjs). A blast is put together in burst(): a flash, a fire
// that rolls and blackens, jets of earth, a skirt of dust along the ground, burning pieces that trail smoke, and a column that stands and leans with the wind.
import * as THREE from 'three';
const U = { uT: { value: 0 }, uLight: { value: 1 }, tA: { value: null }, tB: { value: null }, tS: { value: null } };
/** the picture of smoke, for the great cloud too (mushroom.js) */
export const puffs = U.tS;
let N = 1500, cloud = null, ci = 0, until = -99, clock = 0, rich = 1;
export const FIRE = 0, SMOKE = 1, EARTH = 2, BLAST = 3, BLAST2 = 4, SPARK = 5, GLOW = 6;
/** one of them: where, how it goes, its colour and thickness, how big, how long, what, and how many seconds from now */
export function bit(p, v, c, size, life, kind, wait = 0) {
  const a = cloud.geometry.attributes, j = ci; ci = (ci + 1) % N; a.aP.setXYZW(j, p[0], p[1], p[2], clock + wait); a.aV.setXYZW(j, v[0], v[1], v[2], life); a.aC.setXYZW(j, c[0], c[1], c[2], c[3]); a.aK.setXYZW(j, size, kind, Math.random() * 6.283, Math.random());
  for (const q of [a.aP, a.aV, a.aC, a.aK]) { q.addUpdateRange(j * 4, 4); q.needsUpdate = true; } until = Math.max(until, clock + wait + life); cloud.visible = true;
}
export const ready = () => !!cloud;
const rnd = (a, b) => a + Math.random() * (b - a), round = r => { const a = Math.random() * 6.283, k = Math.sqrt(Math.random()) * r; return [Math.cos(a) * k, Math.sin(a) * k]; };
/** k: 1 for an aeroplane's bomb, less for a shell */
export function burst(x, y, z, k = 1) {
  const n = q => Math.ceil(q * rich * (0.5 + 0.5 * k)), E = () => { const g = rnd(0.55, 1.05); return [0.25 * g, 0.19 * g, 0.13 * g]; };
  bit([x, y + 2 * k, z], [0, 0, 0], [5, 3.9, 2.6, 1], 60 * k, 0.16, GLOW); bit([x, y + 1, z], [0, 1, 0], [1.5, 0.62, 0.2, 1], 46 * k, 0.9, GLOW);
  // the skirt of dust, pushed out along the ground by the blast
  for (let i = 0, m = n(30); i < m; i++) { const a = (i + Math.random()) / m * 6.283, v = rnd(13, 27) * k; bit([x + Math.cos(a) * 1.5, y + rnd(0.3, 1), z + Math.sin(a) * 1.5], [Math.cos(a) * v, rnd(0.2, 1.3), Math.sin(a) * v], [...E().map(q => q * 1.35), rnd(0.35, 0.6)], rnd(3, 5.5) * k, rnd(2.6, 5.5), SMOKE, 0.03); }
  // jets of earth: each a line of puffs, the front ones quickest
  for (let j = 0, m = n(13); j < m; j++) { const a = (j + Math.random()) / m * 6.283, s = rnd(0.16, 0.62), v = rnd(16, 34) * k ** 0.5, d = [Math.cos(a) * s, 1 - s * 0.45, Math.sin(a) * s]; for (let i = 0; i < 6; i++) { const q = v * (0.3 + 0.7 * i / 5), c = E(); bit([x + d[0] * i * 0.3, y + 0.3, z + d[2] * i * 0.3], [d[0] * q, d[1] * q, d[2] * q], [c[0] * 0.8, c[1] * 0.78, c[2] * 0.76, 0.85 - i * 0.09], (3.1 - i * 0.34) * k * rnd(0.85, 1.2), rnd(1.5, 3.2), SMOKE, 0.02); } }
  // the fire: one great ball, and smaller ones thrown out of it
  bit([x, y + 3.6 * k, z], [0, 3.6, 0], [1, 1, 1, 1], 19 * k, 2.7, BLAST); for (let i = 0, m = n(5); i < m; i++) { const [a, b] = round(3.4 * k); bit([x + a, y + rnd(1.2, 4) * k, z + b], [a * 1.6, rnd(2, 7), b * 1.6], [1, 1, 1, 1], rnd(8, 13) * k, rnd(1.3, 2.3), BLAST2, rnd(0, 0.16)); }
  // what stays: black at the foot, greyer as it climbs
  for (let i = 0, m = n(24); i < m; i++) { const f = i / m, [a, b] = round(2.6 * k), g = 0.06 + 0.16 * f + rnd(0, 0.05); bit([x + a, y + (1 + f * 5) * k, z + b], [a * 0.5, (2 + f * 9) * k, b * 0.5], [g, g * 0.96, g * 0.9, rnd(0.6, 0.85)], rnd(4.5, 7) * k, rnd(7, 15), SMOKE, 0.55 + f * 1.2); }
  // pieces on fire, each with the smoke it leaves behind it in the air
  for (let j = 0, m = n(7); j < m; j++) { const a = Math.random() * 6.283, h = rnd(5, 14) * k, v = [Math.cos(a) * h, rnd(11, 21) * k ** 0.5, Math.sin(a) * h]; bit([x, y + 1, z], v, [3.4, 1.5, 0.4, 1], 0.3, 2.2, SPARK); for (let i = 1; i < 13; i++) { const t = i * 0.1, yy = v[1] * t - 4.9 * t * t; if (yy < -1) break; const g = rnd(0.1, 0.2); bit([x + v[0] * t, y + 1 + yy, z + v[2] * t], [0, 0.4, 0], [g, g, g, 0.5], rnd(0.5, 0.9) * k, rnd(1, 2.2), SMOKE, t); } }
  for (let i = 0, m = n(70); i < m; i++) { const a = Math.random() * 6.283, h = rnd(2, 15), g = rnd(0.5, 1.1); bit([x, y + 0.3, z], [Math.cos(a) * h, rnd(7, 24), Math.sin(a) * h], [0.16 * g, 0.12 * g, 0.085 * g, 1], rnd(0.07, 0.34) * (0.6 + 0.4 * k), rnd(1.6, 3.6), EARTH); }
  for (let i = 0, m = n(44); i < m; i++) { const a = Math.random() * 6.283, h = rnd(8, 34), e = rnd(0.1, 1.2); bit([x, y + 1, z], [Math.cos(a) * h * Math.cos(e), Math.sin(e) * h, Math.sin(a) * h * Math.cos(e)], [4, rnd(1.5, 2.6), 0.6, 1], rnd(0.05, 0.1), rnd(0.35, 1.1), SPARK); }
}
/** water thrown up by it */
export function spout(x, y, z) {
  for (let i = 0; i < 26 * rich; i++) { const [a, b] = round(1.5), v = rnd(0.35, 1); bit([x + a, y, z + b], [a * 1.6, 26 * v, b * 1.6], [0.9, 0.97, 1, 0.8], rnd(2, 3.6), rnd(1.6, 3), SMOKE, rnd(0, 0.15)); }
  for (let i = 0; i < 60 * rich; i++) { const [a, b] = round(1.6); bit([x + a, y, z + b], [a * 3.2, rnd(7, 21), b * 3.2], [0.8, 0.88, 0.92, 0.7], rnd(0.1, 0.5), rnd(2, 3.8), EARTH); }
  for (let i = 0; i < 22 * rich; i++) { const a = i / 22 / rich * 6.283; bit([x + Math.cos(a) * 2, y + 0.3, z + Math.sin(a) * 2], [Math.cos(a) * rnd(7, 12), 0.5, Math.sin(a) * rnd(7, 12)], [0.85, 0.9, 0.94, 0.4], rnd(1.8, 3), rnd(1.4, 2.8), SMOKE); }
}
const picture = (n, mips) => { const t = new THREE.TextureLoader().load(import.meta.env.BASE_URL + 'assets/world/fx/' + n + '.webp'); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = mips; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; return t; };
export function buildSmoke(scene, low) {
  rich = low ? 0.5 : 1; N = low ? 800 : 1500; ci = 0; U.tA.value ||= picture('blast_a', false); U.tB.value ||= picture('blast_b', false); U.tS.value ||= picture('smoke', true);
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = N; for (const n of ['aP', 'aV', 'aC', 'aK']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); if (n === 'aP') a.array.fill(-999); g.setAttribute(n, a); }
  cloud = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 aP, aV, aC, aK; uniform float uT; varying vec4 vC; varying vec2 vP, vQ; varying float vF; flat varying float vK, vS;
      void main(){ float t = uT - aP.w, f = t / aV.w, k = aK.y; vP = uv * 2.0 - 1.0; vQ = uv; vK = k; vS = aK.w; vF = f; if (f < 0.0 || f > 1.0) { gl_Position = vec4(0., 0., 2., 1.); return; }
        bool falls = (k > 1.5 && k < 2.5) || (k > 4.5 && k < 5.5); float drag = k > 2.5 ? 1.3 : 2.1, go = (1.0 - exp(-drag * t)) / drag;
        vec3 p = aP.xyz + (falls ? vec3(aV.x * t, aV.y * t - 4.9 * t * t, aV.z * t) : aV.xyz * go + (k > 0.5 && k < 1.5 ? vec3(0.5, 0.75, 0.3) * t : vec3(0.0)));
        float s = aK.x; if (k < 0.5) s *= 1.0 + 0.5 * sqrt(f); else if (k < 1.5) s *= 0.55 + 1.75 * sqrt(f);
        vec4 mv = viewMatrix * vec4(p, 1.0); vec2 o = position.xy;
        if (k > 4.5 && k < 5.5) { vec3 w = (viewMatrix * vec4(aV.x, aV.y - 9.8 * t, aV.z, 0.0)).xyz; float l = length(w.xy); vec2 d = l > 0.01 ? w.xy / l : vec2(0., 1.); o = d * o.y * (s + l * 0.045) + vec2(d.y, -d.x) * o.x * s; }
        else { if (aK.w > 0.5) vQ.x = 1.0 - vQ.x; float a = k > 1.5 && k < 2.5 ? aK.z + t * 5.0 : (aK.z - 3.14) * (k < 1.5 ? 0.22 : 0.07) + (k > 0.5 && k < 1.5 ? t * 0.04 * (aK.z - 3.14) : 0.0); o = mat2(cos(a), sin(a), -sin(a), cos(a)) * o * s; }
        mv.xy += o;
        // (drawn a little nearer than it is, and no bigger for it: or the ground would cut it off in a straight line)
        if (!falls) { float l = length(mv.xyz); mv.xyz *= max(0.25, 1.0 - 0.42 * s / l); }
        gl_Position = projectionMatrix * mv; float al = aC.a; if (k > 0.5 && k < 1.5) al *= (1.0 - smoothstep(0.35, 1.0, f)) * smoothstep(0.0, 0.12, t); else if (k < 0.5) al *= 1.0 - smoothstep(0.6, 1.0, f); else if (falls) al *= 1.0 - smoothstep(0.7, 1.0, f); vC = vec4(aC.rgb, al); }`,
    fragmentShader: `uniform float uLight; uniform sampler2D tA, tB, tS; varying vec4 vC; varying vec2 vP, vQ; varying float vF; flat varying float vK, vS;
      vec4 frame(sampler2D t, float f){ f = clamp(f, 0.0, 23.99); float i = floor(f); vec2 q = clamp(vQ, 0.01, 0.99); vec2 a = vec2(mod(i, 5.0), 4.0 - floor(i / 5.0)), b = vec2(mod(i + 1.0, 5.0), 4.0 - floor((i + 1.0) / 5.0)); return mix(texture2D(t, (a + q) / 5.0), texture2D(t, (b + q) / 5.0), f - i); }
      void main(){
        if (vK > 0.5 && vK < 1.5) { float i = floor(vS * 15.99); vec4 s = texture2D(tS, (vec2(mod(i, 4.0), floor(i / 4.0)) + clamp(vQ, 0.01, 0.99)) / 4.0); float a = s.a * vC.a; if (a < 0.008) discard; gl_FragColor = vec4(vC.rgb * uLight * (0.25 + 3.4 * s.g) * a, a); return; }
        if (vK > 1.5 && vK < 2.5) { float w = atan(vP.y, vP.x), r = length(vP) * (1.15 + 0.22 * sin(w * 3.0 + vS * 40.0) + 0.14 * sin(w * 5.0 + vS * 90.0)); float a = vC.a * smoothstep(1.0, 0.8, r); if (a < 0.02) discard; gl_FragColor = vec4(vC.rgb * uLight * (0.8 + 0.35 * vP.y) * a, a); return; }
        if (vK > 4.5) { float r = vK > 5.5 ? length(vP) : length(vec2(vP.x, vP.y * 0.9)), a = pow(max(0.0, 1.0 - r), vK > 5.5 ? 2.6 : 1.2) * vC.a * (1.0 - vF) * (vK > 5.5 ? 0.55 : 1.6); if (a < 0.003) discard; gl_FragColor = vec4(vC.rgb * a, 0.0); return; }
        // (the picture is fast at first, when it is all light, and slow when it is smoke)
        vec4 c = vK < 0.5 ? frame(tB, 3.0 + vF * 12.0) : vK < 3.5 ? frame(tA, 24.0 * pow(vF, 0.72)) : frame(tB, 24.0 * pow(vF, 0.75)); float a = c.a * vC.a * (vK < 0.5 ? 1.0 : 1.0 - smoothstep(0.72, 1.0, vF)); if (a < 0.008) discard;
        float hot = smoothstep(0.03, 0.25, c.r - c.b * 0.8) + smoothstep(0.55, 0.9, c.g); gl_FragColor = vec4(mix(c.rgb * uLight * 1.5, c.rgb * vec3(3.6, 2.9, 2.2), min(1.0, hot)) * a, a); }` }));
  cloud.frustumCulled = false; cloud.visible = false; cloud.renderOrder = 6; scene.add(cloud);
}
export function updateSmoke(dt, day) { clock += dt; U.uT.value = clock; U.uLight.value = 0.16 + 1.0 * day; if (cloud?.visible && clock > until + 0.1) cloud.visible = false; }
