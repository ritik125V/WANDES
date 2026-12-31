// What people wear, about 1970 in the hill country: garments put over any Rocketbox body, whatever it came dressed in.
// Two parts, so a person costs one more draw at most:
//   drawn on    the body's own mesh, by where each point of it lies in the rest pose: shirt and collar, waistcoat with its
//               lapels and buttons, coat, braces, belt, trousers, breeches and wool socks, boots, shawl, scarf. The scan's
//               folds are kept, its colours and prints are not; a coat or a shawl also stands off the body a little.
//   made        one skinned mesh of vertex colours: skirt or coat tails, apron, hat or headscarf, a canvas rucksack, a staff,
//               a sack. Measured from the body it goes on, so it fits a child as well.
// A person's clothes are a plain record (`outfitFor` makes one from trade, age, sex, seed, weather and place) and can be
// changed at any time with `wear`. The skeletons, clips, schedules and everything else about them stay as they are.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patchMaterial } from './textures.js';
import { candleLit } from './houses.js';
import { humanShade, shadeKind } from './humanShade.js';

/* ---------- cloth, leather, felt ---------- */
const WOOL = ['#5a4a3a', '#4a4f48', '#6a5a46', '#3f4650', '#6b4a3a', '#57523f', '#4b3d38', '#70684f'], SHIRT = ['#d9cfb8', '#c9bfa6', '#b8b59f', '#a9b0ae', '#cbb99a', '#ddd6c6'], LEATHER = ['#4a3222', '#3a2a20', '#5a3c26', '#2e2620'], PLAIN = ['#7a4a40', '#4f6266', '#66704e', '#8a6f48', '#5b4a5e', '#6e3f3a', '#46566a', '#7d7358'], FELT = ['#4a4238', '#3a3a38', '#6a5a44', '#54483e', '#5c5f50'], SOCK = ['#8a8270', '#6a3f38', '#4d5a4c', '#a59a80'];

/* ---------- the measure of a body: every point of it in the rest pose, and which limb it belongs to ---------- */
const measured = new WeakMap(), _v = new THREE.Vector3(), _inv = new THREE.Matrix4();
const limb = n => /Thigh|Calf/.test(n) ? 2 : /Foot|Toe/.test(n) ? 3 : /UpperArm|Forearm/.test(n) ? 1 : /Hand|Finger/.test(n) ? 4 : /Pelvis|Spine|Clavicle/.test(n) || n === 'Bip01' ? 0 : 5;
const findB = (root, re) => { let b = null; root.traverse(o => { if (!b && o.isBone && re.test(o.name)) b = o; }); return b; };
function restOf(mesh, root) {
  root.updateMatrixWorld(true); mesh.skeleton.update(); _inv.copy(root.matrixWorld).invert().multiply(mesh.matrixWorld); const p = mesh.geometry.attributes.position, out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i); mesh.applyBoneTransform(i, _v); _v.applyMatrix4(_inv).toArray(out, i * 3); } return out;
}
const limbsOf = m => { const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, n = si.count, W = new Float32Array(n * 4), L = m.skeleton.bones.map(b => limb(b.name)); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const l = L[si.getComponent(i, k)]; if (l < 4) W[i * 4 + l] += sw.getComponent(i, k); } return W; };
/** (root: a body standing in its rest pose, as loaded) */
function measure(root) {
  let body = null, head = null; const more = []; root.traverse(m => { if (!m.isSkinnedMesh || m.name === 'worn') return; const k = shadeKind(m.material.name); if (k === 'body') { if (body) more.push(m); else body = m; } else if (k === 'head') head ||= m; }); if (!body) return null;
  for (const m of more) if (!m.geometry.attributes.aRest) { const R = restOf(m, root); m.geometry.setAttribute('aRest', new THREE.BufferAttribute(R, 3)); m.geometry.setAttribute('aLimb', new THREE.BufferAttribute(limbsOf(m), 4)); }   // (a body in several pieces)
  const own = body.geometry.attributes.position, put = m => { body.geometry.setAttribute('aRest', m.rest); body.geometry.setAttribute('aLimb', m.limbs); return { ...m, body, head, more }; }; if (measured.has(own)) return put(measured.get(own));   // (copies of a body share its points)
  const R = restOf(body, root), n = R.length / 3, W = limbsOf(body);
  const at = re => { const b = findB(root, re); return b ? b.getWorldPosition(new THREE.Vector3()).applyMatrix4(_inv.copy(root.matrixWorld).invert()) : null; };
  const neck = at(/Neck$/), pelvis = at(/Pelvis$/), calf = at(/L_Calf$/), foot = at(/L_Foot$/), hand = at(/L_Hand$/), arm = at(/L_UpperArm$/), sp2 = at(/Spine2$|Spine1$/), h = at(/Head$/);
  // the girth at any height of the trunk and the legs, front and back apart
  const lo = 0, hi = neck.y, N = 40, G = Array.from({ length: N }, () => [0, 0, 0]);
  for (let i = 0; i < n; i++) { if (W[i * 4 + 1] > 0.3 || W[i * 4] + W[i * 4 + 2] < 0.5) continue; const y = R[i * 3 + 1], k = Math.floor((y - lo) / (hi - lo) * N); if (k < 0 || k >= N) continue; const g = G[k]; g[0] = Math.max(g[0], Math.abs(R[i * 3] - pelvis.x)); g[1] = Math.max(g[1], R[i * 3 + 2] - pelvis.z); g[2] = Math.max(g[2], pelvis.z - R[i * 3 + 2]); }
  for (let k = 1; k < N; k++) for (let j = 0; j < 3; j++) if (!G[k][j]) G[k][j] = G[k - 1][j];
  const girth = y => { const f = Math.max(0, Math.min(N - 1.001, (y - lo) / (hi - lo) * N - 0.5)), k = Math.floor(f), t = f - k; return G[k].map((v, j) => v * (1 - t) + G[Math.min(N - 1, k + 1)][j] * t); };
  const fit = { top: 0, x: 0, z: 0, rx: 0.08, rz: 0.1, chin: h.y - 0.02 };
  if (head) { const P = restOf(head, root); let top = -1e9; for (let i = 1; i < P.length; i += 3) top = Math.max(top, P[i]); let x0 = 9, x1 = -9, z0 = 9, z1 = -9; for (let i = 0; i < P.length; i += 3) { if (top - P[i + 1] > 0.1) continue; x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]); } Object.assign(fit, { top, x: (x0 + x1) / 2, z: (z0 + z1) / 2, rx: (x1 - x0) / 2, rz: (z1 - z0) / 2 }); }
  body.geometry.computeBoundingSphere?.(); const a = _v.fromBufferAttribute(body.geometry.attributes.position, 0).clone(), b = new THREE.Vector3(); let unit = 1;
  { // metres to the mesh's own units (the scans are not all in metres)
    let q = 0, w = 0; for (let i = 1; i < Math.min(n, 400); i++) { b.fromBufferAttribute(body.geometry.attributes.position, i); const dr = Math.hypot(R[i * 3] - R[0], R[i * 3 + 1] - R[1], R[i * 3 + 2] - R[2]); if (dr > 0.05) { q += b.distanceTo(a) / dr; w++; } } if (w) unit = q / w; }
  const m = { R, W, girth, fit, unit, neckY: neck.y, neckZ: neck.z, waistY: pelvis.y + (sp2.y - pelvis.y) * 0.22, hipY: pelvis.y - 0.06, kneeY: calf.y, ankleY: foot.y, wristX: Math.abs(hand.x - pelvis.x), shoulderX: Math.abs(arm.x - pelvis.x), midX: pelvis.x, midZ: pelvis.z, chestY: sp2.y, tall: fit.top || h.y + 0.2, hand: at(/R_Hand$/), eyes: [at(/LEye$/), at(/REye$/)].every(Boolean) ? [at(/LEye$/), at(/REye$/)] : null, back: sp2 };
  m.rest = new THREE.BufferAttribute(R, 3); m.limbs = new THREE.BufferAttribute(W, 4); measured.set(own, m); return put(m);
}

/* ---------- garments drawn on the body ---------- */
const COMMON = /* glsl */`
uniform float uB; uniform vec3 uSkin; uniform vec4 uM, uM2, uE, uE2, uPat;   // neck, waist, knee, ankle heights; middle x, middle z, shoulder, wrist | outer kind, V's foot, hem, trousers' kind | shawl, scarf, braces, boots' top
varying vec3 vRest; varying vec4 vLimb;
float shawlAt(vec3 r, vec4 w) { float ax = abs(r.x - uM2.x), k = ax / uM2.z; return uE2.x * max(step(0.5, w.x) * step(uM.x - 0.17 - 0.2 * max(0.0, 1.0 - k), r.y), step(0.5, w.y) * step(ax, uM2.z + 0.15)); }
`;
const VERT = /* glsl */`
  { vRest = aRest; vLimb = aLimb; float sh = shawlAt(aRest, aLimb), out_ = uE.x > 1.5 ? 0.013 : uE.x > 0.5 ? 0.006 * aLimb.x : 0.002;
    float b = out_ * (aLimb.x + aLimb.y) * step(aRest.y, uM.x + 0.02) + sh * 0.015 + aLimb.z * (uE.w > 0.5 ? 0.012 * smoothstep(uM.z - 0.06, uM.z + 0.05, aRest.y) : 0.006) + aLimb.w * 0.004 + step(aRest.y, uE2.w) * aLimb.z * 0.008;
    float nk = uE2.y * (1.0 - step(0.5, aLimb.x + aLimb.y + aLimb.z + aLimb.w)) * step(abs(aRest.x - uM2.x), 0.13) * smoothstep(uM.x + 0.075, uM.x + 0.05, aRest.y); b += nk * 0.014;
    if (uPat.w > 0.0) { float bh = exp(-pow((aRest.y - uM.y - 0.07) / 0.17, 2.0)), fr = smoothstep(-0.12, 0.1, aRest.z - uM2.y); b += uPat.w * (aLimb.x * bh * (0.45 + 0.55 * fr) + 0.22 * (aLimb.y * step(abs(aRest.x - uM2.x), uM2.z + 0.2) + aLimb.z * step(uM.z, aRest.y))); }   // (a stout one)
    transformed += normalize(objectNormal) * b * uUnit; }`;
const FRAG = /* glsl */`
  float dressSkin = 0.0, dressRough = 0.93;
  { vec3 r = vRest; vec4 w = vLimb; if (uE.w > 1.5 && w.x + w.z > 0.5 && r.y < uM.y - 0.03 && r.y > uB) discard;   // (what the skirt hides is not drawn: it could only poke through)
    float ax = abs(r.x - uM2.x), front = step(uM2.y, r.z), L0 = dot(diffuseColor.rgb, LUMA), av = dot(textureLod(map, vMapUv, 3.6).rgb, LUMA);
    float fold = mix(1.0, clamp(L0 / max(av, 0.012), 0.6, 1.35), 0.75), sk = humanSkin(diffuseColor.rgb), cloth = w.x + w.y + w.z + w.w; vec3 c; float dk = 1.0;
    float gx = fwidth(r.x) + 1e-5, gy = fwidth(r.y) + 1e-5, near = clamp(1.6 - gy * 260.0, 0.0, 1.0);
    if (cloth < 0.5) {   // hands, neck: skin as it is; a collar, or a scarf, round the neck
      if (uE2.y > 0.5 && ax < 0.13 && r.y < uM.x + 0.062) { c = uC[4] * (0.88 + 0.12 * sin(r.y * 420.0 + r.x * 60.0)); }
      else if (ax < 0.16 && r.y > uM.y && (sk < 0.35 || r.y < uM.x - 0.005)) c = uC[0]; else { c = diffuseColor.rgb; fold = 1.0; dressSkin = sk; if (sk < 0.3 && ax > uM2.w - 0.02 && L0 > 0.03 && diffuseColor.g > diffuseColor.r * 0.99) { c = uC[3] * 1.5 * clamp(L0 / max(av, 0.012), 0.6, 1.35); dressRough = 0.7; } }   // (scanned in work gloves: of leather)
    } else {
      float legs = step(max(w.x, w.y), max(w.z, w.w)), arm = step(max(w.x, w.z), w.y) * (1.0 - legs), body = 1.0 - legs;
      vec2 q = arm > 0.5 ? vec2(r.x, r.y + r.z) : vec2(r.x + r.z, r.y); 
      float tweed = 0.93 + 0.07 * sin((q.y + abs(fract(q.x * 38.0) - 0.5) * 0.05) * 560.0) * near, rib = 0.9 + 0.1 * sin(q.x * 700.0) * near;
      if (legs > 0.5 || r.y < uM.y) {   // from the waist down
        c = patAt(uC[2] * mix(1.0, tweed, 0.8), uC[2] * 0.62, uPat.z, q, near); if (uE.w > 1.5) c = uC[5] * 0.95;                                     // (under a skirt: stockings)
        if (r.y < uM.z - 0.03 && legs > 0.5 && uE.w > 0.5) { c = uC[5] * rib; }                                 // breeches: wool socks from the knee
        if (legs > 0.5 && (w.w > 0.5 || r.y < uE2.w)) { c = uC[3] * mix(1.0, 0.62, step(r.y, 0.022)) * (1.0 - 0.35 * smoothstep(0.004, 0.0, abs(r.y - uE2.w + 0.012))); dressRough = 0.55; fold = mix(1.0, fold, 0.6); }
        else if (uE.w < 0.5) dk *= 1.0 - 0.18 * smoothstep(0.004, 0.0, abs(r.z - uM2.y));                       // the side seam
        if (uE.w < 1.5 && body > 0.5 && abs(r.y - uM.y + 0.018) < 0.017) { c = uC[3]; dressRough = 0.6; if (ax < 0.022 && front > 0.5) c = vec3(0.32, 0.25, 0.12); }   // the belt
      } else {
        c = patAt(uC[0] * (0.97 + 0.03 * sin(q.x * 900.0) * near), uC[4], uPat.y, q, near); float btn = 0.0;
        if (arm < 0.5 && front > 0.5) { dk *= 1.0 - 0.25 * smoothstep(0.0035, 0.001, abs(ax - 0.016)); btn = smoothstep(0.0062, 0.0045, length(vec2(r.x - uM2.x, (fract((uM.x - r.y) / 0.085) - 0.5) * 0.085))); }
        if (uE2.z > 0.5 && arm < 0.5 && uE.x < 0.5) { float br = smoothstep(0.0165, 0.0145, abs(ax - 0.075 - 0.02 * (uM.x - r.y))); c = mix(c, uC[4] * 0.8, br); btn *= 1.0 - br; }
        if (arm > 0.5 && ax > uM2.w - 0.045) dk *= 1.0 - 0.3 * smoothstep(0.003, 0.0, abs(ax - uM2.w + 0.044));   // the cuff
        c = mix(c, vec3(0.5, 0.45, 0.36), btn * 0.8);
      }
      if (uE.x > 0.5 && r.y > uE.z) {   // what goes over: 1 waistcoat, 2 coat, 3 bodice
        float v = max(0.0, (r.y - uE.y) * (uE.x > 2.5 ? 0.62 : 0.36)), inV = front * step(ax, v) * step(uE.y, r.y) * body * (1.0 - arm), on = uE.x < 1.5 ? step(0.5, w.x) : body + legs * step(uE.x, 2.5);
        if (uE.x > 1.5 && arm > 0.5 && ax > uM2.w - (uE.x > 2.5 ? 0.02 : 0.028)) on = 0.0;
        if (inV < 0.5 && on > 0.5) {
          c = patAt(uC[1] * (uE.x > 2.5 ? 1.0 : tweed), uPat.x > 4.5 && uPat.x < 5.5 ? uC[1] : uC[4], uPat.x, q, near); dk = 1.0; dressRough = 0.95; float bd = 1.0;
          if (front > 0.5 && arm < 0.5) { float lap = ax - v; if (uE.x < 2.5 && r.y > uE.y) { bd = 1.0 - 0.45 * smoothstep(0.004, 0.0, abs(lap - 0.034)); c *= 1.0 + 0.1 * step(lap, 0.034); } bd *= 1.0 - 0.4 * smoothstep(0.005, 0.0, lap) * step(uE.y - 0.01, r.y);
            if (r.y < uE.y) { bd *= 1.0 - 0.45 * smoothstep(0.003, 0.0005, abs(r.x - uM2.x - 0.014)); c = mix(c, uC[3] * 0.9, smoothstep(0.0095, 0.0075, length(vec2(r.x - uM2.x, (fract((uE.y - r.y) / 0.095) - 0.35) * 0.095)))); }
            if (uE.x < 2.5) bd *= 1.0 - 0.4 * smoothstep(0.004, 0.0, abs(r.y - uM.y - 0.03)) * step(0.05, ax) * step(ax, 0.12); }
          if (arm < 0.5 && uE.x < 1.5) bd *= 1.0 - 0.35 * smoothstep(0.62, 0.5, w.x);   // the armhole
          c *= bd;
        }
      }
      if (shawlAt(r, w) > 0.5) { vec2 s = vec2(r.x * 0.8 + r.y, r.x * 0.8 - r.y) * 22.0; float ck = smoothstep(0.42, 0.46, abs(fract(s.x) - 0.5)) + smoothstep(0.42, 0.46, abs(fract(s.y) - 0.5)); c = uC[4] * (1.0 - 0.28 * ck) * (0.95 + 0.05 * sin(r.y * 700.0) * near); dk = 1.0; dressRough = 1.0; float e = r.y - (uM.x - 0.17 - 0.2 * max(0.0, 1.0 - ax / uM2.z)); if (arm < 0.5 && e < 0.02) c *= 0.72 + 0.28 * step(0.45, fract(r.x * 90.0)); if (arm < 0.5 && front > 0.5) dk *= 1.0 - 0.4 * smoothstep(0.006, 0.0, abs(r.x - uM2.x + (uM.x - r.y) * 0.25)); }
    }
    diffuseColor.rgb = c * fold * dk * mix(vec3(1.0), uSkin, dressSkin); }`;
const PAT = /* glsl */`
vec3 patAt(vec3 c, vec3 k, float kind, vec2 q, float near) {   // woven in: 1 stripes, 2 checks, 3 a pane of thin lines, 4 sprigs, 5 herringbone, 6 broad bands knitted in
  float a = clamp(near + 0.35, 0.0, 1.0); if (kind < 0.5) return c;
  if (kind < 1.5) return mix(c, k, 0.4 * a * smoothstep(0.3, 0.36, abs(fract(q.x * 42.0) - 0.5)));
  if (kind < 2.5) { float s = step(0.5, fract(q.x * 21.0)) + step(0.5, fract(q.y * 21.0)); return mix(c, k, 0.24 * s * a); }
  if (kind < 3.5) { vec2 g = abs(fract(q * 13.0) - 0.5); return mix(c, k, 0.34 * a * max(smoothstep(0.455, 0.475, g.x), smoothstep(0.455, 0.475, g.y))); }
  if (kind < 4.5) { vec2 g = q * 24.0; g.x += 0.5 * step(1.0, mod(g.y, 2.0)); vec2 f = fract(g) - 0.5; float r = length(f), an = atan(f.y, f.x); return mix(mix(c, k, a * (1.0 - smoothstep(0.2, 0.25, r * (1.0 + 0.35 * cos(an * 5.0))))), vec3(0.75, 0.6, 0.25), a * (1.0 - smoothstep(0.05, 0.08, r))); }
  if (kind < 5.5) return c * (1.0 - 0.3 * a * step(0.5, fract((q.y + abs(fract(q.x * 20.0) - 0.5) * 0.09) * 90.0)));
  float w = fract(q.y * 7.0); return mix(c, k, a * (step(0.62, w) * 0.8 + step(0.2, w) * step(w, 0.28) * 0.7)) * (0.92 + 0.08 * sin(q.x * 620.0) * near);
}
`;
function dressMaterial(src, unit) {
  const own = src.userData.inPlace, m = own ? src : src.clone(), skin = m.userData.u; m.name = src.name;   // (the wanderer's: already their own, with the skin matched to the face) m.userData = { ...src.userData, dressed: true }; m.envMapIntensity = src.envMapIntensity; if (m.normalMap) m.normalScale = src.normalScale.clone().multiplyScalar(0.7);
  const u = { uC: { value: Array.from({ length: 6 }, () => new THREE.Color()) }, uM: { value: new THREE.Vector4() }, uM2: { value: new THREE.Vector4() }, uE: { value: new THREE.Vector4() }, uE2: { value: new THREE.Vector4() }, uUnit: { value: unit }, uB: { value: 0 }, uSkin: { value: new THREE.Color(1, 1, 1) }, uPat: { value: new THREE.Vector4() } };
  if (own) m.userData.u = skin; m.userData.dressU = u; if (!own) candleLit(m);
  patchMaterial(m, 'dress7', s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec3 aRest; attribute vec4 aLimb; uniform float uUnit;\n' + COMMON + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT);
    s.fragmentShader = 'uniform vec3 uC[6];\n' + COMMON + PAT + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + FRAG);
  });
  humanShade(m, 'dressed'); return m;
}

/* ---------- garments made: one skinned mesh ---------- */
let vcMat = null; const clothMat = () => { if (!vcMat) { vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, side: THREE.DoubleSide, name: 'worn_gear' }); vcMat.envMapIntensity = 0.7; candleLit(vcMat); humanShade(vcMat, 'gear'); } return vcMat; };
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function made(M, F, root) {
  const bones = {}, list = [], geos = []; const bone = k => { if (!(k in bones)) { const b = findB(root, new RegExp('^Bip01_?' + k + '$')) || findB(root, new RegExp(k + '$')); bones[k] = list.push(b) - 1; } return bones[k]; };
  // a piece: geometry in the rest pose, its colour (or colour by point), and the bones that carry it: a name, or weights by point
  const add = (g, col, w) => {
    if (!g.attributes.normal) g.computeVertexNormals(); if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); const p = g.attributes.position, n = p.count, C = new Float32Array(n * 3), I = new Uint16Array(n * 4), W = new Float32Array(n * 4), c = new THREE.Color(col?.isColor ? col : typeof col === 'function' ? '#fff' : col);
    for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (typeof col === 'function') col(c, x, y, z); C.set([c.r, c.g, c.b], i * 3); const e = typeof w === 'string' ? [[w, 1]] : w(x, y, z).filter(a => a[1] > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4); const sum = e.reduce((a, b) => a + b[1], 0); e.forEach(([k, v], j) => { I[i * 4 + j] = bone(k); W[i * 4 + j] = v / sum; }); }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); geos.push(g);
  };
  const place = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)), box = (w, h, d, ...a) => place(new THREE.BoxGeometry(w, h, d), ...a), mul = (c, k) => new THREE.Color(c).multiplyScalar(k);
  // cloth hanging from the waist goes with the hips above and with the leg on its side below; past the knee, a little with the shin
  const hang = (x, y) => { const t = sm(M.waistY, M.kneeY, y), leg = t * 0.86, s = sm(-0.1, 0.1, x - M.midX), k = sm(M.kneeY + 0.12, M.ankleY, y) * 0.5; return [['Pelvis', 1 - leg], ['L_Thigh', leg * s * (1 - k)], ['R_Thigh', leg * (1 - s) * (1 - k)], ['L_Calf', leg * s * k], ['R_Calf', leg * (1 - s) * k]]; };
  // a tube of cloth round the body from y0 down to y1; flare widens it, a0..a1 is how much of the way round it goes (0 in front)
  // a coat's tails lie on the thigh: they go with it from just below the hip, or a knee that comes up in running goes through them
  const over = (x, y) => { const t = sm(M.waistY - 0.02, M.hipY - 0.14, y), leg = t * 0.97, s = sm(-0.07, 0.07, x - M.midX), k = sm(M.kneeY + 0.06, M.ankleY, y) * 0.35; return [['Pelvis', 1 - leg], ['L_Thigh', leg * s * (1 - k)], ['R_Thigh', leg * (1 - s) * (1 - k)], ['L_Calf', leg * s * k], ['R_Calf', leg * (1 - s) * k]]; };
  const tube = (y0, y1, off, flare, col, { a0 = -Math.PI, a1 = Math.PI, folds = 9, deep = 0.012, rows = 9, segs = 30, by = hang } = {}) => {
    const P = [], ix = []; let r0 = [0, 0, 0]; for (let j = 0; j <= rows; j++) { const f = j / rows, y = y0 + (y1 - y0) * f, g = M.girth(Math.max(y, M.hipY - 0.12)); r0 = r0.map((v, k) => Math.max(v, g[k])); for (let i = 0; i <= segs; i++) { const a = a0 + (a1 - a0) * i / segs, s = Math.sin(a), c = Math.cos(a), o = off + flare * f + Math.sin(a * folds) * deep * f; P.push(M.midX + s * (r0[0] + o), y + (j === rows ? Math.sin(a * folds) * 0.006 : 0), M.midZ + c * ((c > 0 ? r0[1] : r0[2]) + o)); } }
    for (let j = 0; j < rows; j++) for (let i = 0; i < segs; i++) { const a = j * (segs + 1) + i, b = a + segs + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); add(g, col, by);
  };
  const H = M.fit, kid = M.tall < 1.4;
  if (F.glasses && M.eyes) for (const [i, e] of M.eyes.entries()) {   // spectacles, round or square, of wire or horn
    const s = i ? 1 : -1, z = e.z + 0.0225, r = 0.0205, sq = F.glasses === '#2a2420', y = e.y - 0.002; add(place(new THREE.TorusGeometry(r, sq ? 0.0021 : 0.0012, 5, sq ? 8 : 20).applyMatrix4(new THREE.Matrix4().makeRotationZ(sq ? Math.PI / 8 : 0)).scale(1.06, 0.92, 1), e.x, y, z), F.glasses, 'Head');
    const side = Math.sign(e.x - H.x) || s, ex = e.x + side * r, hx = H.x + side * (H.rx * 1.0), len = 0.095; add(place(new THREE.BoxGeometry(0.0022, 0.0026, Math.hypot(len, hx - ex)), (ex + hx) / 2, y + 0.004, z - len / 2, 0, Math.atan2(ex - hx, len)), F.glasses, 'Head'); if (!i) add(box(Math.max(0.006, Math.abs(M.eyes[1].x - e.x) - r * 2), 0.0022, 0.0022, (e.x + M.eyes[1].x) / 2, y + 0.004, z + 0.001), F.glasses, 'Head');
  }
  if (F.skirt) { const hem = M.kneeY + (M.ankleY - M.kneeY) * F.skirt.long, c = new THREE.Color(F.skirt.col), b = new THREE.Color(F.skirt.band || F.skirt.col).multiplyScalar(F.skirt.band ? 1 : 0.8); tube(M.waistY + 0.035, hem, 0.021, F.skirt.flare ?? 0.075, (o, x, y) => o.copy(y < hem + 0.045 && y > hem + 0.012 ? b : c), { folds: 11 }); }
  if (F.tails) { const c = new THREE.Color(F.tails.col), y0 = M.waistY + 0.035, y1 = F.tails.hem === 'knee' ? M.kneeY + 0.03 : M.hipY - 0.17, k = F.skirt ? (y0 - y1) / (y0 - (M.kneeY + (M.ankleY - M.kneeY) * F.skirt.long)) : 0; tube(y0, y1, F.skirt ? 0.033 : 0.028, k ? (F.skirt.flare ?? 0.075) * k + 0.01 : 0.035, c, { a0: 0.07, a1: Math.PI * 2 - 0.07, folds: k ? 11 : 5, deep: k ? 0.012 * k : 0.006, rows: 7, by: F.skirt ? hang : over }); }   // (over a skirt it falls as the skirt does, a little further out)
  if (F.apron) { const c = new THREE.Color(F.apron), d = mul(F.apron, 0.8), top = M.waistY + 0.03, hem = F.skirt ? M.kneeY - 0.08 : M.kneeY + 0.02; tube(top, hem, 0.034 + (F.tails ? 0.02 : 0), (F.skirt ? (F.skirt.flare ?? 0.075) * 1.02 + 0.012 : 0.04), (o, x, y) => o.copy(y > top - 0.03 ? d : c), { a0: -1.15, a1: 1.15, folds: 11, rows: 7, segs: 16 }); tube(top + 0.012, top - 0.03, 0.022, 0, d, { rows: 1, deep: 0 }); }
  // on the head
  if (F.hat) {
    const { x, z } = H, rx = F.crown ? 0.08 : H.rx, rz = F.crown ? 0.1 : H.rz, top = H.top - (F.crown?.[1] || 0), c = F.hat.col, S = (r, h, d, ...a) => place(new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(r, h, d), ...a), disc = (r0, r1, h, ...a) => place(new THREE.CylinderGeometry(1, 1, h, 26).scale(r0, 1, r1), ...a), kx = rx * 1.17, kz = rz * 1.15, y = top - 0.072; let hw = 'Head';
    if (F.hat.kind === 'felt' || F.hat.kind === 'straw') { const wide = F.hat.kind === 'straw' ? 1.95 : 1.62; const lp = [[1.03, 0], [1.0, 0.055], [0.93, 0.1], [0.72, 0.122], [0.35, 0.112], [0, 0.104]].map(p => new THREE.Vector2(p[0], p[1])); add(place(new THREE.LatheGeometry(lp, 24).scale(kx, 1, kz), x, y, z), c, hw); const br = new THREE.LatheGeometry([[0.98, 0.004], [1.3, 0.0], [wide, 0.016], [wide, 0.024], [1.3, 0.01], [0.98, 0.014]].map(p => new THREE.Vector2(...p)), 28).scale(kx, 1, kz), q = br.attributes.position; for (let i = 0; i < q.count; i++) { const s = q.getX(i) / (kx * wide); q.setY(i, q.getY(i) + s * s * 0.022 - Math.max(0, q.getZ(i) / (kz * wide)) * 0.016); } add(place(br, x, y, z), c, hw); add(disc(kx * 1.045, kz * 1.045, 0.024, x, y + 0.02, z), F.hat.band || mul(c, 0.45), hw); }
    else if (F.hat.kind === 'flat') { add(S(kx * 1.13, 0.062, kz * 1.17, x, y + 0.02, z + 0.008, 0.13), c, hw); add(disc(kx * 1.06, kz * 1.08, 0.03, x, y + 0.012, z), mul(c, 0.85), hw); add(place(new THREE.CylinderGeometry(1, 1, 0.009, 20, 1, false, -1.05, 2.1).scale(kx * 1.08, 1, kz * 0.62), x, y + 0.014, z + kz * 0.72, 0.2), mul(c, 0.8), hw); add(place(new THREE.SphereGeometry(0.009, 6, 4), x, y + 0.084, z + 0.004), c, hw); }
    else if (F.hat.kind === 'bowler') { add(S(kx * 1.03, 0.108, kz * 1.03, x, y + 0.004, z), c, hw); const br = new THREE.LatheGeometry([[0.98, 0], [1.34, 0.004], [1.42, 0.018], [1.38, 0.02], [0.98, 0.01]].map(p => new THREE.Vector2(...p)), 26).scale(kx, 1, kz); add(place(br, x, y, z), c, hw); add(disc(kx * 1.045, kz * 1.045, 0.022, x, y + 0.02, z), F.hat.band || mul(c, 0.5), hw); }
    else if (F.hat.kind === 'beret') { const q = F.hat.small ? 0.86 : 1; add(S(kx * 1.3 * q, 0.05, kz * 1.25 * q, x + 0.018, y + 0.03, z - 0.012, 0, 0, -0.16), c, hw); add(place(new THREE.SphereGeometry(1, 18, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(kx * 1.3 * q, 0.022, kz * 1.25 * q), x + 0.018, y + 0.03, z - 0.012, 0, 0, -0.16), mul(c, 0.8), hw); add(disc(kx * 1.04, kz * 1.05, 0.02, x, y + 0.012, z), mul(c, 0.7), hw); }
    else if (F.hat.kind === 'wool') { add(S(kx * 1.02, 0.1, kz * 1.03, x, y + 0.012, z - 0.004), c, hw); add(disc(kx * 1.05, kz * 1.05, 0.042, x, y + 0.008, z - 0.004), mul(c, 0.8), hw); add(place(new THREE.IcosahedronGeometry(0.02, 1), x, y + 0.118, z - 0.004), F.hat.band || mul(c, 1.3), hw); }
    else if (F.hat.kind === 'scarf') {   // a headscarf: over the crown, down behind the ears, knotted under the chin
      const rows = 12, segs = 26, P = [], ix = [], yB = top - 0.055, yE = H.top - 0.255; for (let j = 0; j <= rows; j++) { const f = j / rows; let yy, r, open; if (f < 0.5) { const t = f / 0.5 * Math.PI / 2; yy = top + 0.022 - (1 - Math.cos(t)) * (top + 0.022 - yB) * 1.0; r = Math.sin(t) * 1.17; open = sm(0.36, 0.5, f) * 0.55; } else { const t = (f - 0.5) / 0.5; yy = yB + (yE - yB) * t; r = 1.17 - 0.14 * t + 0.05 * Math.sin(t * 3); open = 0.55 + 0.62 * sm(0, 0.35, t) - 0.75 * sm(0.72, 1, t); } for (let i = 0; i <= segs; i++) { const a = open + (Math.PI * 2 - 2 * open) * i / segs; P.push(x + Math.sin(a) * rx * r, yy, z + Math.cos(a) * rz * r - (f > 0.5 ? (f - 0.5) * 0.02 : 0)); } }
      for (let j = 0; j < rows; j++) for (let i = 0; i < segs; i++) { const a = j * (segs + 1) + i, b = a + segs + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); const c1 = new THREE.Color(c), c2 = new THREE.Color(F.hat.band || c).multiplyScalar(F.hat.band ? 1 : 1.25); add(g, (o, px, py) => o.copy((Math.floor(px * 34 + 90) + Math.floor(py * 34)) % 4 === 0 ? c2 : c1), hw); add(box(0.034, 0.022, 0.02, x, yE + 0.008, z + rz * 0.98), mul(c, 0.85), hw); for (const e of [-1, 1]) add(box(0.018, 0.05, 0.008, x + e * 0.012, yE - 0.018, z + rz * 0.98, 0.2, 0, e * 0.3), c, hw); }
  }
  // on the back, in the hand
  const B = M.back; if (F.pack) { const c = F.pack, d = '#4a3222', zz = B.z - M.girth(B.y)[2] - 0.045; add(roundBox(0.29, 0.36, 0.15, B.x, B.y - 0.08, zz), c, 'Spine2'); add(roundBox(0.3, 0.09, 0.17, B.x, B.y + 0.1, zz, 0.12), mul(c, 0.85), 'Spine2'); for (const e of [-1, 1]) { add(roundBox(0.09, 0.15, 0.06, B.x + e * 0.075, B.y - 0.13, zz - 0.09), mul(c, 0.92), 'Spine2'); add(box(0.018, 0.27, 0.006, B.x + e * 0.075, B.y - 0.06, zz - 0.122), d, 'Spine2'); add(box(0.03, 0.34, 0.008, B.x + e * 0.1, B.y + 0.0, B.z + M.girth(B.y)[1] * 0.92 + 0.016, 0.12, 0, e * -0.08), d, 'Spine2'); add(box(0.03, 0.008, 0.2, B.x + e * 0.095, B.y + 0.165, B.z + 0.0, 0.1), d, 'Spine2'); } add(place(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 10), B.x, B.y + 0.175, zz, 0, 0, Math.PI / 2), F.roll || '#7a6a50', 'Spine2'); for (const e of [-0.1, 0.1]) add(place(new THREE.CylinderGeometry(0.052, 0.052, 0.018, 10), B.x + e, B.y + 0.175, zz, 0, 0, Math.PI / 2), d, 'Spine2'); }
  if (F.sack) { const zz = B.z - M.girth(B.y)[2] - 0.13; const g = new THREE.SphereGeometry(1, 14, 10).scale(0.25, 0.32, 0.17), q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setX(i, q.getX(i) * (1 + 0.12 * Math.sin(q.getY(i) * 22))); add(place(g, B.x, B.y - 0.02, zz), F.sack, 'Spine2'); add(place(new THREE.CylinderGeometry(0.05, 0.085, 0.1, 9), B.x + 0.05, B.y + 0.31, zz + 0.04, 0.4), mul(F.sack, 0.9), 'Spine2'); for (const y of [-0.12, 0.1]) add(place(new THREE.TorusGeometry(1, 0.03, 4, 20).scale(0.262, 0.178, 0.25), B.x, B.y + y, zz, Math.PI / 2), '#5a4630', 'Spine2'); }
  if (F.basket) { const zz = B.z - M.girth(B.y)[2] - 0.13; add(place(new THREE.CylinderGeometry(0.2, 0.13, 0.42, 14, 5, true), B.x, B.y - 0.05, zz), (o, x, y) => o.set('#8a6a42').multiplyScalar(0.8 + 0.3 * ((Math.floor(x * 40 + 90) + Math.floor(y * 28 + 40)) % 2)), 'Spine2'); add(place(new THREE.SphereGeometry(0.185, 10, 6).scale(1, 0.45, 1), B.x, B.y + 0.13, zz), F.basket, 'Spine2'); for (const e of [-1, 1]) add(box(0.03, 0.3, 0.008, B.x + e * 0.1, B.y, B.z + M.girth(B.y)[1] * 0.92 + 0.014, 0.12), '#5a4630', 'Spine2'); }
  if (F.staff && M.hand) { const h = M.hand, d = new THREE.Vector3(h.x < 0 ? -0.82 : 0.82, 0, 0.57).normalize(), g = new THREE.CylinderGeometry(0.013, 0.017, 1.15, 7); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); add(place(g, h.x + d.x * 0.44, h.y - 0.02, h.z + 0.04 + d.z * 0.44), '#7a5c3e', 'R_Hand'); }
  if (!geos.length) return null; const g = mergeGeometries(geos); geos.forEach(a => a.dispose()); g.userData.bones = Object.keys(bones); return g;
}
function roundBox(w, h, d, x, y, z, rx = 0) { const g = new THREE.BoxGeometry(w, h, d, 4, 4, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) / w * 2, b = p.getY(i) / h * 2, c = p.getZ(i) / d * 2, k = 1 - 0.1 * (a * a * b * b + b * b * c * c + a * a * c * c); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k + (c < 0 ? (a * a + b * b) * d * 0.09 : 0)); } return g.applyMatrix4(new THREE.Matrix4().makeRotationX(rx).setPosition(x, y, z)); }

/* ---------- putting it on ---------- */
// a head scanned with a hat of today on: that hat is taken off it, and one of ours covers where it was
const lids = new WeakMap();
function takeHat(root, M, brow) {
  root.traverse(h => {
    if (!h.isSkinnedMesh || h === M.body || M.more.includes(h) || h.name === 'worn') return; const own = h.geometry.attributes.position, hair = shadeKind(h.material.name) === 'hair';
    if (!lids.has(own)) lids.set(own, new THREE.BufferAttribute(restOf(h, root), 3)); h.geometry.setAttribute('aRest', lids.get(own));
    const m = h.material = h.material.clone(), y = { value: M.fit.top - brow }; candleLit(m);
    patchMaterial(m, 'lid', s => { s.uniforms.uLid = y; s.vertexShader = 'attribute vec3 aRest; varying float vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vUp = aRest.y;'); s.fragmentShader = 'uniform float uLid; varying float vUp;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n if (vUp > uLid && ' + (hair ? 'true' : 'humanSkin(diffuseColor.rgb) < 0.3') + ') discard;'); });
    m.customProgramCacheKey = (k => () => k() + (hair ? 'h' : 's'))(m.customProgramCacheKey); humanShade(m, hair ? 'hair' : 'head');
  });
}
/** Dresses `root` (a copy of a body, still in its rest pose the first time) in F. Call again with another F to change. */
export function wear(root, F, { shadow = true } = {}) {
  let D = root.userData.dress; if (D === undefined) { const M = measure(root); D = root.userData.dress = M ? { M, inv: {}, geo: null, mesh: null, key: '' } : null; if (D) { D.root0 = root.matrixWorld.clone(); root.traverse(b => { if (b.isBone) D.inv[b.name] = b.matrixWorld.clone().invert().multiply(D.root0); }); const src = M.body.material; M.body.material = dressMaterial(src, M.unit); for (const m of M.more) if (m.material === src) m.material = M.body.material; if (F.crown) takeHat(root, M, F.crown[0]); } }
  if (!D) return false; const key = JSON.stringify(F); if (D.key === key) return true; D.key = key; const { M } = D, u = M.body.material.userData.dressU;
  [F.shirt, F.outer, F.legs, F.boots, F.accent || F.outer, F.socks || '#8a8270'].forEach((c, i) => u.uC.value[i].set(c || '#777777'));
  const V = F.over === 1 ? M.chestY - 0.02 : F.over === 3 ? M.neckY - 0.12 : M.chestY + 0.02;
  if (F.skirt) u.uB.value = M.kneeY + (M.ankleY - M.kneeY) * F.skirt.long + 0.07;
  u.uM.value.set(M.neckY, M.waistY, M.kneeY, M.ankleY); u.uM2.value.set(M.midX, M.midZ, M.shoulderX, M.wristX);
  u.uE.value.set(F.over || 0, V, F.over === 1 ? M.waistY - 0.05 : F.over === 3 ? M.waistY : M.hipY - 0.1, F.skirt ? 2 : F.breeches ? 1 : 0); u.uE2.value.set(F.shawl ? 1 : 0, F.scarf ? 1 : 0, F.braces ? 1 : 0, M.ankleY + (F.bootsHigh ? 0.2 : 0.075));
  u.uPat.value.set(F.pat?.[0] || 0, F.pat?.[1] || 0, F.pat?.[2] || 0, F.stout || 0);
  if (D.mesh) { root.remove(D.mesh); D.mesh.geometry.dispose(); D.mesh.skeleton.dispose(); D.mesh = null; }
  const g = made(F.stout ? { ...M, girth: y => { const g = M.girth(y), b = F.stout * Math.exp(-(((y - M.waistY - 0.07) / 0.17) ** 2)); return [g[0] + b * 0.75, g[1] + b, g[2] + b * 0.5]; } } : M, F, root);
  if (g) {
    const bones = g.userData.bones.map(k => findB(root, new RegExp('^Bip01_?' + k + '$')) || findB(root, new RegExp(k + '$'))), mesh = new THREE.SkinnedMesh(g, clothMat()); mesh.name = 'worn'; mesh.bind(new THREE.Skeleton(bones, bones.map(b => D.inv[b.name])), new THREE.Matrix4());
    mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.7); mesh.userData.worn = true; root.add(mesh); D.mesh = mesh;
  }
  return true;
}
/** the clothes' colours only, in place (the wardrobe) */
export function recolour(root, c) { const u = root.userData.dress?.M.body.material.userData.dressU; if (u) Object.entries(c).forEach(([k, v]) => { const i = ['shirt', 'outer', 'legs', 'boots', 'accent', 'socks'].indexOf(k); if (i >= 0 && v) u.uC.value[i].set(v); }); }

/* ---------- who wears what ---------- */
/** @param o { g, role, seed, where, job } @param env { cold 0..1, wet 0..1, sun 0..1 } */
export function outfitFor({ lid = null, ...who }, env = {}) { const F = vary(dressFor(who, env), who); if (lid) { F.crown = lid; if (F.hat?.kind !== 'felt') F.hat = { kind: 'felt', col: FELT[(who.seed || 0) % FELT.length] }; } return F; }
// (cloth with something woven or printed in it, and hats beside the two everyone had)
const GAY = ['#9b594a', '#b18d58', '#45625d', '#5c6f84', '#815562', '#6a754a', '#c8c1b2', '#364451'], FROCK = ['#844f4b', '#495e70', '#aa8b5d', '#50624d', '#70586a', '#b4a88e', '#607576', '#986c54'];
function vary(F, { g = 'm', role = 'town', seed = 0, job = null }) {
  let i = 0; const r = () => { const v = Math.sin(seed * 39.3468 + ++i * 11.135) * 24634.6345; return v - Math.floor(v); }, pick = a => a[r() * a.length | 0], pat = [0, 0, 0];
  if (g === 'f' && F.over === 3) { const a = r(); if (r() < 0.55) { const c = pick(FROCK); if (F.skirt?.col === F.outer) F.skirt = { ...F.skirt, col: c }; F.outer = c; } if (a < 0.6) pat[0] = a < 0.24 ? 4 : a < 0.38 ? 2 : a < 0.5 ? 1 : 6; F.accent = pick(GAY); if (role === 'town' && !F.hat && r() < 0.16) F.hat = { kind: 'beret', col: pick(FROCK) }; }
  else { const a = r(), b = r(), c = r(); if (F.over === 2) pat[0] = a < 0.4 ? 5 : 0; else if (F.over === 1) pat[0] = a < 0.2 ? 5 : a < 0.36 ? 1 : a < 0.52 ? 3 : a < 0.7 ? 6 : 0; if (F.over < 2) pat[1] = b < 0.24 ? 1 : b < 0.44 ? 2 : b < 0.54 ? 3 : 0; else pat[1] = b < 0.2 ? 1 : 0; pat[2] = c < 0.2 ? 5 : c < 0.3 ? 1 : 0; F.accent = pick(GAY); if (F.over === 1 && r() < 0.35) F.outer = pick(FROCK);
    if (g === 'm' && role === 'town' && !job && F.hat) { const h = r(); if (h < 0.2) F.hat = { kind: 'bowler', col: pick(['#1c1a19', '#2e251e', '#3d3a36']) }; else if (h < 0.32) F.hat = { kind: 'beret', col: pick(['#22242c', '#4a2420', '#2b3a30']) }; } }
  F.pat = pat; return F;
}
function dressFor({ g = 'm', role = 'town', seed = 0, job = null }, { cold = 0, wet = 0, sun = 0.5 } = {}) {
  let i = 0; const r = () => { const v = Math.sin(seed * 12.9898 + ++i * 78.233) * 43758.5453; return v - Math.floor(v); }, pick = a => a[r() * a.length | 0], out = { shirt: pick(SHIRT), outer: pick(WOOL), legs: pick(WOOL), boots: pick(LEATHER), socks: pick(SOCK), accent: pick(PLAIN) }, bad = Math.max(cold, wet), old = r() < 0.35;
  if (role === 'child') {
    if (g === 'f') { const c = pick(['#7f94a0', '#a86a58', '#8a9468', '#b8925a', '#8a6a80']); Object.assign(out, { over: 3, outer: c, skirt: { col: c, long: 0.22, flare: 0.1, band: '#d9cfb8' }, socks: '#d2c8b0', apron: r() < 0.5 ? '#ddd3bc' : null, hat: bad > 0.4 ? { kind: 'wool', col: pick(PLAIN) } : r() < 0.35 ? { kind: 'scarf', col: pick(PLAIN), band: '#d9cfb8' } : null, scarf: bad > 0.4 }); }
    else Object.assign(out, { over: bad > 0.3 ? 2 : r() < 0.5 ? 1 : 0, breeches: true, braces: true, hat: r() < 0.6 ? { kind: bad > 0.4 ? 'wool' : 'flat', col: pick(WOOL) } : null, scarf: bad > 0.3 });
    return out;
  }
  if (g === 'f') {
    const c = pick(PLAIN), work = role === 'village' || job; Object.assign(out, { over: 3, outer: c, skirt: { col: r() < 0.45 ? c : pick(WOOL), long: work ? 0.62 : 0.5 + r() * 0.3, flare: 0.06 + r() * 0.04, band: r() < 0.4 ? pick(PLAIN) : null }, socks: '#6a6054' });
    if (role === 'hiker') { const w = pick(WOOL); Object.assign(out, { over: 2, outer: w, skirt: { col: pick(WOOL), long: 0.38, flare: 0.07 }, tails: { col: w }, bootsHigh: true, pack: pick(['#8a7f5e', '#7a7458', '#6f6a4e']), hat: r() < 0.6 ? { kind: 'felt', col: pick(FELT) } : { kind: 'scarf', col: pick(PLAIN), band: '#d9cfb8' }, scarf: bad > 0.3 }); return out; }
    if (job === 'shop') { out.apron = '#d9d0ba'; return out; }
    if (bad > 0.45 && r() < 0.5) { const w = pick(WOOL); Object.assign(out, { over: 2, outer: w, tails: { col: w, hem: 'knee' }, scarf: true }); } else out.shawl = r() < 0.35 + bad * 0.6 || old;
    if (work && r() < 0.6) out.apron = pick(['#d9d0ba', '#8d8f86', '#a59a80']); if (role === 'village' || bad > 0.4 ? r() < 0.75 : r() < 0.3) out.hat = { kind: 'scarf', col: pick(PLAIN), band: r() < 0.5 ? '#d9cfb8' : null }; else if (r() < 0.25) out.hat = { kind: sun > 0.6 && r() < 0.5 ? 'straw' : 'felt', col: sun > 0.6 ? '#c4aa72' : pick(FELT) };
    if (role === 'village' && r() < 0.3) out.basket = pick(['#7a8a4a', '#b08a4a', '#6a4a30']); return out;
  }
  if (role === 'hiker') { const w = pick(WOOL); return Object.assign(out, { over: 2, outer: w, tails: { col: w }, breeches: true, bootsHigh: true, legs: pick(WOOL), pack: pick(['#8a7f5e', '#7a7458', '#6f6a4e', '#85704e']), roll: pick(['#7a4a40', '#5a6a5a', '#8a7a58']), hat: { kind: bad > 0.5 ? 'wool' : r() < 0.6 ? 'felt' : 'flat', col: pick(bad > 0.5 ? PLAIN : FELT) }, staff: r() < 0.7, scarf: bad > 0.3 || r() < 0.25 }); }
  if (role === 'porter') return Object.assign(out, { over: bad > 0.6 ? 2 : 1, braces: true, bootsHigh: true, sack: pick(['#a5946c', '#94855f']), hat: { kind: bad > 0.4 ? 'wool' : 'flat', col: pick(WOOL) }, scarf: r() < 0.5 || bad > 0.3 });
  if (job === 'shop' || job === 'tea') return Object.assign(out, { over: 1, apron: job === 'tea' ? '#a89a7c' : pick(['#d9d0ba', '#6f7a72', '#8a7a5e']), hat: job === 'tea' ? { kind: 'wool', col: '#6a4a3a' } : null });
  if (role === 'village') { const coat = r() < 0.25 + bad * 0.7; return Object.assign(out, { over: coat ? 2 : r() < 0.75 ? 1 : 0, tails: coat ? { col: out.outer } : null, braces: true, bootsHigh: r() < 0.6, hat: r() < 0.85 ? { kind: sun > 0.7 && r() < 0.4 ? 'straw' : r() < 0.6 ? 'flat' : 'felt', col: sun > 0.7 ? '#b89c68' : pick(FELT) } : null, scarf: bad > 0.3 || r() < 0.3 }); }
  const coat = r() < 0.45 + bad * 0.6; return Object.assign(out, { over: coat ? 2 : 1, tails: coat ? { col: out.outer, hem: r() < 0.3 + bad * 0.5 ? 'knee' : 'hip' } : null, legs: r() < 0.3 ? out.outer : out.legs, hat: r() < 0.65 ? { kind: r() < 0.5 ? 'felt' : 'flat', col: pick(FELT) } : null, scarf: bad > 0.4 || r() < 0.15 });
}
