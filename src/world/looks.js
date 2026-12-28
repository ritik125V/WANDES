// A face and a build of one's own. There are twenty-eight scanned heads and many times that number of people; so that two
// with the same head are not twins, everybody has, by their number and always the same: another nose, jaw, chin, cheeks and
// ears (the points of the head are moved, once, when a body is taken into use), another skin, the hair and the beard of
// their age and colour, lines, freckles, spectacles, and are taller or shorter, thinner or stouter.
// All the scans share one layout of the picture (humanShade.js), so a place on a face is a place on the picture.
import * as THREE from 'three';
import { patchMaterial } from './textures.js';
import { candleLit } from './houses.js';
import { humanShade, shadeKind } from './humanShade.js';

export { lookOf } from './lookOf.js';

/* ---------- the points of the head ---------- */
const G = (u, v, a, b, x, y) => { const p = (u - a) / x, q = (v - b) / y; return Math.exp(-(p * p + q * q)); }, sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// how much beard at a place of the picture (as in the shader below)
export const beardAt = (u, v, kind) => { const s = Math.abs(u - 0.5); if (v > 0.6) return 0; const lash = sm(0.365, 0.378, v) * (1 - sm(0.392, 0.402, v)) * (1 - sm(0.055, 0.075, s)); if (kind === 2) return lash;
  const top = 0.4 - 0.085 * sm(0.07, 0.2, s), low = 0.525 - 0.02 * sm(0.1, 0.2, s), lip = 1 - sm(0.8, 1.15, Math.hypot(s / 0.062, (v - 0.406) / 0.023)); return Math.max(lash, sm(top - 0.008, top + 0.014, v) * (1 - sm(low - 0.02, low, v)) * (1 - sm(0.2, 0.225, s)) * (1 - lip)); };
const kept = new WeakMap(), _v = new THREE.Vector3(), _m = new THREE.Matrix4();
/** the head's points for a look, given in the mesh's own space */
function shapeHead(h, root, L) {
  let K = h.userData.own; if (!K) {
    const g0 = h.geometry, p0 = g0.attributes.position; let B = kept.get(p0);
    if (!B) {   // once for each scan: how a millimetre across, up and forward is written in this mesh (the head is stiff: one bone tells it)
      root.updateMatrixWorld(true); h.skeleton.update(); const b = Math.max(0, h.skeleton.bones.findIndex(o => /Head$/.test(o.name)));
      _m.copy(root.matrixWorld).invert().multiply(h.matrixWorld).multiply(h.bindMatrixInverse).multiply(h.skeleton.bones[b].matrixWorld).multiply(h.skeleton.boneInverses[b]).multiply(h.bindMatrix).invert(); const o = new THREE.Vector3().applyMatrix4(_m);
      B = { ax: [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(a => new THREE.Vector3(...a).applyMatrix4(_m).sub(o).multiplyScalar(0.001).toArray()) }; kept.set(p0, B);
    }
    if (!h.userData.ownGeo) { const g = new THREE.BufferGeometry(); g.setIndex(g0.index); for (const a in g0.attributes) g.setAttribute(a, g0.attributes[a]); g.morphAttributes = g0.morphAttributes; g.morphTargetsRelative = g0.morphTargetsRelative; g.boundingSphere = g0.boundingSphere; g.boundingBox = g0.boundingBox; h.geometry = g; }   // (with levels of detail it has a geometry of its own already: lodmesh.js)
    h.userData.own = K = { B, p0, p: new THREE.BufferAttribute(new Float32Array(p0.count * 3), 3) };
  }
  const { p0, p, B: { ax } } = K, uv = h.geometry.attributes.uv, n = h.geometry.attributes.normal, S = L.shape, thick = [0, 0, 2.2, 2.6, 7][L.beard];
  for (let i = 0; i < p0.count; i++) {
    let x = p0.getX(i), y = p0.getY(i), z = p0.getZ(i); const u = uv.getX(i), v = uv.getY(i);
    if (v < 0.56 && !(u < 0.2 && v > 0.55)) {
      const e = Math.sign(u - 0.5) || 0, s = Math.abs(u - 0.5), eye = 1 - G(s, v, 0.095, 0.28, 0.045, 0.028) * 0.95; let dx = 0, dy = 0, dz = 0;
      const tip = G(s, v, 0, 0.342, 0.032, 0.032); dz += S.nose * tip; dy -= Math.max(0, S.nose) * 0.35 * tip; dz += S.hook * G(s, v, 0, 0.3, 0.02, 0.022); dx += e * S.wide * G(s, v, 0.032, 0.345, 0.022, 0.022);
      dx += e * S.jaw * G(s, v, 0.17, 0.45, 0.07, 0.05); const ch = G(s, v, 0, 0.465, 0.07, 0.035); dz += S.chin * ch; dy -= S.down * G(s, v, 0, 0.475, 0.12, 0.045);
      const ck = G(s, v, 0.12, 0.33, 0.05, 0.035); dx += e * S.cheek * ck * 0.7; dz += S.cheek * ck * 0.6; const f = G(s, v, 0.13, 0.41, 0.075, 0.06); dx += e * S.full * f; dz += S.full * f * 0.35; dz += S.lips * G(s, v, 0, 0.405, 0.045, 0.02);
      if (s > 0.2 && s < 0.31) dx += e * S.ears * G(s, v, 0.27, 0.35, 0.03, 0.05);
      dx *= eye; dy *= eye; dz *= eye;
      x += ax[0][0] * dx + ax[1][0] * dy + ax[2][0] * dz; y += ax[0][1] * dx + ax[1][1] * dy + ax[2][1] * dz; z += ax[0][2] * dx + ax[1][2] * dy + ax[2][2] * dz;
      if (thick) { const t = beardAt(u, v, L.beard) * thick * (1 + 0.8 * G(s, v, 0, 0.48, 0.08, 0.05)) * Math.hypot(...ax[0]); x += n.getX(i) * t; y += n.getY(i) * t; z += n.getZ(i) * t; }
    }
    p.setXYZ(i, x, y, z);
  }
  p.needsUpdate = true; if (h.geometry.attributes.position !== p) h.geometry.setAttribute('position', p);
}

/* ---------- skin, hair, beard, lines ---------- */
const FACE = /* glsl */`
uniform vec3 uTone, uDye, uBeardC; uniform vec4 uLook, uLook2;   // dyed, beard's kind, lines, freckles | brows
float fHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fHash(i), fHash(i + vec2(1, 0)), f.x), mix(fHash(i + vec2(0, 1)), fHash(i + vec2(1, 1)), f.x), f.y); }
float fOval(vec2 p, vec2 c, vec2 r) { return 1.0 - smoothstep(0.55, 1.0, length((p - c) / r)); }
float fLine(vec2 p, vec2 a, vec2 b, float w) { vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return exp(-pow(length(p - a - d * t) / w, 2.0)) * sin(3.14 * clamp(t, 0.06, 0.94)); }
vec3 fDye(vec3 c, sampler2D t, vec2 uv) { vec4 b = textureLod(t, uv, 4.0); float k = clamp(dot(c, LUMA) / max(dot(b.rgb, LUMA) / mix(0.3, 1.0, b.a), 0.0012), 0.5, 1.6); return uDye * k * 1.15; }
`;
const HEAD = /* glsl */`
  { vec2 q = vMapUv; float s = abs(q.x - 0.5); vec3 c0 = diffuseColor.rgb;
    if (q.y < 0.86 && !(q.x < 0.2 && q.y > 0.6)) {
      float sk = humanSkin(c0), face = fOval(q, vec2(0.5, 0.36), vec2(0.23, 0.26)), hair = (1.0 - sk) * step(q.y, 0.56) * (1.0 - face);
      vec3 c = c0 * mix(vec3(1.0), uTone, 1.0 - hair); vec2 p = vec2(s, q.y);
      if (uLook.x > 0.5) c = mix(c, fDye(c0, map, q), hair);
      float st = fNoise(vec2(q.x * 520.0, q.y * 130.0)), st2 = fNoise(vec2(q.x * 260.0 + 7.0, q.y * 60.0));
      // lines: across the brow, by the eyes, from the nose to the mouth, under the eyes
      if (uLook.z > 0.01) { float wob = (st2 - 0.5) * 0.004, l = 0.0; for (int i = 0; i < 3; i++) l += exp(-pow((q.y - 0.168 - 0.019 * float(i) - wob - s * s * 0.25) / 0.0022, 2.0)) * (1.0 - smoothstep(0.06, 0.12, s)) * 0.6;
        l += fLine(p, vec2(0.036, 0.342), vec2(0.066, 0.41), 0.0042) * 1.1; for (int i = 0; i < 3; i++) l += fLine(p, vec2(0.142, 0.28 + 0.003 * float(i)), vec2(0.17, 0.266 + 0.013 * float(i)), 0.0018) * 0.7;
        l += fLine(p, vec2(0.045, 0.297), vec2(0.118, 0.303), 0.0035) * 0.7; c *= 1.0 - vec3(0.3, 0.4, 0.45) * clamp(l, 0.0, 1.0) * uLook.z * sk; }
      if (uLook.w > 0.01) { float f = smoothstep(0.74, 0.84, fNoise(q * 230.0)) * max(fOval(p, vec2(0.1, 0.335), vec2(0.09, 0.05)), fOval(p, vec2(0.0, 0.31), vec2(0.05, 0.04))); c *= 1.0 - vec3(0.18, 0.34, 0.42) * f * uLook.w; }
      c = mix(c, uBeardC * 1.3, uLook2.x * sk * smoothstep(0.35, 0.75, st) * (1.0 - smoothstep(0.5, 1.0, length((p - vec2(0.093, 0.247 + abs(s - 0.1) * 0.12)) / vec2(0.052, 0.012)))));
      if (uLook.y > 0.5) {   // the beard, in strands, thinner at its edge
        float lash = smoothstep(0.365, 0.378, q.y) * (1.0 - smoothstep(0.392, 0.402, q.y)) * (1.0 - smoothstep(0.055, 0.075, s)), b = lash;
        if (uLook.y < 1.5 || uLook.y > 2.5) { float top = 0.4 - 0.085 * smoothstep(0.07, 0.2, s), low = 0.525 - 0.02 * smoothstep(0.1, 0.2, s), lip = 1.0 - smoothstep(0.8, 1.15, length(vec2(s / 0.062, (q.y - 0.406) / 0.023)));
          b = max(lash, smoothstep(top - 0.014, top + 0.034, q.y) * (1.0 - smoothstep(low - 0.045, low, q.y)) * (1.0 - smoothstep(0.19, 0.228, s)) * (1.0 - lip)); }
        float grain = mix(st, st2, 0.35), full = uLook.y < 1.5 ? 0.42 * smoothstep(0.25, 0.8, grain) : smoothstep(0.98 - b, 1.5 - b, grain * 1.1 + 0.3);
        c = mix(c, mix(c0 * 0.35, uBeardC * 1.7, 0.8) * (0.4 + 1.2 * grain), uLook.y < 1.5 ? b * full : clamp(b * 1.7, 0.0, 1.0) * full * 0.92); }
      diffuseColor.rgb = c; } }`;
const HAIR = '\n if (uLook.x > 0.5) diffuseColor.rgb = fDye(diffuseColor.rgb, map, vMapUv);';
const white = new THREE.Color(1, 1, 1);
function faceMaterial(m0, kind, own) {
  const m = own ? m0 : m0.clone(); m.name = m0.name; const u = { uTone: { value: white.clone() }, uDye: { value: new THREE.Color() }, uBeardC: { value: new THREE.Color() }, uLook: { value: new THREE.Vector4() }, uLook2: { value: new THREE.Vector4() } }; if (!own) candleLit(m); m.userData = { ...m0.userData, lookU: u };
  patchMaterial(m, 'face1' + kind, s => { Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + (kind === 'hair' ? HAIR : HEAD)); const at = s.fragmentShader.indexOf('void main()'); s.fragmentShader = s.fragmentShader.slice(0, at) + FACE + s.fragmentShader.slice(at); });
  if (!own) humanShade(m, kind); return m;
}
/** gives a body (already dressed) the face, the hair and the build of `L`; again with another to change */
export function applyLook(root, L) {
  let F = root.userData.faces; if (!F) {
    F = root.userData.faces = []; root.traverse(h => { if (!h.isSkinnedMesh || h.name === 'worn') return; const kind = shadeKind(h.material.name); if (kind === 'body' || !h.geometry.attributes.uv) return; h.material = faceMaterial(h.material, kind, !!h.geometry.attributes.aRest); F.push({ h, kind }); });   // (aRest: its hat was taken off it, and the material is its own already)
  }
  for (const { h, kind } of F) { const u = h.material.userData.lookU; u.uTone.value.setRGB(...L.skin); u.uDye.value.set(L.dye || '#000'); u.uBeardC.value.set(L.beardCol); u.uLook.value.set(L.dye ? 1 : 0, L.beard, L.lines, L.freckles); u.uLook2.value.set(L.brows, 0, 0, 0); if (kind === 'head') shapeHead(h, root, L); }
  const d = root.userData.dress?.M.body.material.userData.dressU; if (d) d.uSkin.value.setRGB(...L.skin); root.scale.setScalar(L.tall);
}
