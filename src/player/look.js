// The wanderer's look, put together from the Rocketbox people: the outfit (a body) of one, the face and
// hair (a head) of another of the same sex, bound to the outfit's bones. On top of that: the outfit's
// top, trousers and shoes recoloured (folds and stitching kept), the hair recoloured, the skin of the
// hands and any bare arms or legs matched to the face, a hat, a backpack, a scarf and sunglasses.
//
// look = { g, outfit, face, top, legs, shoes, hair, hat, hatCol, pack, scarf, glasses }
//   colours are '#rrggbb', or null for the outfit's own; pack and scarf null for none.
import { person } from '../world/names.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadBody, cloneBody, findBone } from '../world/folk.js';
import { candleLit } from '../world/houses.js';
import { patchMaterial } from '../world/textures.js';
import { humanShade } from '../world/humanShade.js';
import { smoothSkin } from '../core/smooth.js';
import { buildLead } from './leads.js';
import { LEADS } from './leadData.js';

// [avatar id, name, bare (arms, legs or feet show: skin is looked for more widely)] — every adult in the game can lend an outfit; faces only from those without headwear
export const OUTFITS = {
  m: [['Male_Adult_04', 'Hooded jacket'], ['Male_Adult_17', 'Windcheater'], ['Male_Adult_10', 'Track jacket'], ['Male_Adult_20', 'Pullover hoodie'],
    ['Male_Adult_18', 'Hood up'], ['Male_Adult_14', 'Shirt & chinos'], ['Wood_Male_01', 'Denim shirt'], ['Male_Adult_15', 'Kurta pyjama', true],
    ['Male_Adult_07', 'Blazer'], ['Male_Adult_03', 'Tweed jacket'], ['Male_Adult_06', 'Red pullover'], ['Male_Adult_12', 'Denim jacket'], ['Male_Adult_09', 'T-shirt & jeans', true], ['Male_Adult_01', 'Polo & shorts', true]],
  f: [['Female_Adult_04', 'Leather jacket'], ['Female_Adult_12', 'Hoodie & shorts', true], ['Female_Adult_07', 'Belted jacket'], ['Female_Adult_09', 'Long cardigan'],
    ['Female_Adult_14', 'Wrap cardigan'], ['Female_Adult_15', 'Blouse & skirt', true], ['Female_Adult_11', 'Knit dress', true], ['Female_Adult_05', 'Pink jacket'], ['Female_Adult_02', 'Cardigan & skirt', true]],
};
export const FACES = {
  m: ['Male_Adult_10', 'Male_Adult_04', 'Male_Adult_17', 'Male_Adult_20', 'Male_Adult_14', 'Male_Adult_07', 'Male_Adult_03', 'Male_Adult_06', 'Male_Adult_09', 'Male_Adult_01', 'Male_Adult_12'],
  f: ['Female_Adult_04', 'Female_Adult_12', 'Female_Adult_07', 'Female_Adult_09', 'Female_Adult_11', 'Female_Adult_14', 'Female_Adult_15', 'Female_Adult_05', 'Female_Adult_02'],
};
export const HATS = [['none', 'None'], ['topi', 'Pahadi topi'], ['beanie', 'Woollen beanie'], ['cap', 'Cap'], ['sunhat', 'Sun hat'], ['bucket', 'Bucket hat']];
// swatches offered for each colour (null: as made)
export const PALETTE = {
  cloth: ['#1f2a36', '#2e4a6b', '#3f6fa0', '#2f5d4a', '#56703a', '#7a6a3a', '#b58a4c', '#8c3b2e', '#b8452f', '#d98a2b', '#6b3f63', '#3a3a3c', '#8e9196', '#e8e4da'],
  hair: ['#151110', '#2b1d14', '#4a2f1d', '#6e4628', '#8a5a2b', '#b07a3e', '#d8b26a', '#7a2e1e', '#a33a22', '#9a9a98', '#e4e0d8'],
  hat: ['#5d6b56', '#3a3a3c', '#1f2a36', '#2e4a6b', '#8c3b2e', '#b8452f', '#d98a2b', '#c7b48c', '#e8e4da', '#6b3f63'],
};
export const DEFAULT_LOOK = { g: 'm', outfit: 'Male_Adult_17', face: 'Male_Adult_10', top: '#2f5d4a', legs: null, shoes: null, hair: null, hat: 'topi', hatCol: '#5d6b56', pack: '#b8452f', scarf: null, glasses: false };
// the six hikers of before, as starting points
export const PRESETS = [
  { name: person('Male_Adult_04'), g: 'm', outfit: 'Male_Adult_04', face: 'Male_Adult_04' }, { name: person('Male_Adult_17'), g: 'm', outfit: 'Male_Adult_17', face: 'Male_Adult_17' },
  { name: person('Male_Adult_10'), g: 'm', outfit: 'Male_Adult_10', face: 'Male_Adult_10' }, { name: person('Female_Adult_04'), g: 'f', outfit: 'Female_Adult_04', face: 'Female_Adult_04' },
  { name: person('Female_Adult_12'), g: 'f', outfit: 'Female_Adult_12', face: 'Female_Adult_12' }, { name: person('Female_Adult_07'), g: 'f', outfit: 'Female_Adult_07', face: 'Female_Adult_07' },
];
const HEX = /^#[0-9a-f]{6}$/i;
// a look from anywhere (storage, a preset): every field valid, face and outfit of the same sex
export function cleanLook(l) {
  const o = Object.assign({}, DEFAULT_LOOK, l || {});
  // (a lead, made whole by scripts/leads: nothing of it is put together here)
  if (o.lead && LEADS[o.lead]) o.g = LEADS[o.lead].g; else delete o.lead;
  if (!OUTFITS[o.g]) o.g = 'm';
  if (!OUTFITS[o.g].some(x => x[0] === o.outfit)) o.outfit = OUTFITS[o.g][0][0];
  if (!FACES[o.g].includes(o.face)) o.face = FACES[o.g][0];
  for (const k of ['top', 'legs', 'shoes', 'hair', 'pack', 'scarf']) if (o[k] != null && !HEX.test(o[k])) o[k] = null;
  if (!HEX.test(o.hatCol || '')) o.hatCol = DEFAULT_LOOK.hatCol;
  if (!HATS.some(h => h[0] === o.hat)) o.hat = 'none';
  o.glasses = !!o.glasses;
  return o;
}
// which changes need a new body (the rest are colours, changed in place)
export const SHAPE_KEYS = ['lead', 'role', 'g', 'outfit', 'face', 'hat', 'hatCol', 'pack', 'scarf', 'glasses'];

/* ---------- reading the avatars once: which part of the outfit is what, the colours of skin and hair ---------- */
const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const toLin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const LIN = Float32Array.from({ length: 256 }, (_, i) => toLin(i));
const pixCache = new WeakMap();
function pixels(tex, S = 256) {   // the texture, small, as linear colour (glTF: no flip, u right, v down)
  if (pixCache.has(tex)) return pixCache.get(tex);
  const img = tex.image, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0, S, S);
  const d = cx.getImageData(0, 0, S, S).data, out = { S, d };
  out.at = (u, v) => { const x = Math.min(S - 1, Math.max(0, (u - Math.floor(u)) * S | 0)), y = Math.min(S - 1, Math.max(0, (v - Math.floor(v)) * S | 0)), i = (y * S + x) * 4; return [LIN[d[i]], LIN[d[i + 1]], LIN[d[i + 2]], d[i + 3] / 255]; };
  pixCache.set(tex, out); return out;
}
const chroma = c => { const s = c[0] + c[1] + c[2] || 1e-4; return [c[0] / s, c[1] / s]; };
function isSkin(c, ref) {   // the same test the shader makes
  const a = chroma(c), b = chroma(ref), Lr = lum(ref), L = lum(c);
  return Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.045 && L > 0.35 * Lr && L < 2.5 * Lr;
}
const median = arr => { if (!arr.length) return null; const m = [0, 1, 2].map(k => arr.map(c => c[k]).sort((a, b) => a - b)[arr.length >> 1]); return m; };
// positions of a skinned mesh in the rest pose, in the body's space
function restPositions(mesh) {
  const n = mesh.geometry.attributes.position.count, out = new Float32Array(n * 3), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { mesh.getVertexPosition(i, v); v.applyMatrix4(mesh.matrixWorld); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; }
  return out;
}
// triangles joined by shared vertices: in a glTF mesh the vertices are split at UV seams, so these are the UV islands
function islands(geo) {
  const n = geo.attributes.position.count, par = Int32Array.from({ length: n }, (_, i) => i), idx = geo.index.array;
  const find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  for (let i = 0; i < idx.length; i += 3) { const a = find(idx[i]); par[find(idx[i + 1])] = a; par[find(idx[i + 2])] = a; }
  const of = new Int32Array(n); for (let i = 0; i < n; i++) of[i] = find(i);
  return of;
}

// the outfit: each vertex is skin (0, the hands), top (1), legs (2) or shoes (3), by the bones that move it,
// decided per UV island (one piece of cloth); the mean brightness of each part; the colour of its skin
const bodyCache = new Map();
function readBody(id, mesh) {
  if (bodyCache.has(id)) return bodyCache.get(id);
  const g = mesh.geometry, n = g.attributes.position.count, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, uv = g.attributes.uv;
  const bones = mesh.skeleton.bones.map(b => b.name), P = restPositions(mesh);
  const pelvisY = (() => { const b = mesh.skeleton.bones.find(b => /Pelvis$/.test(b.name)); const v = new THREE.Vector3(); b.getWorldPosition(v); return v.y; })();
  const cls = name => /Hand|Finger/.test(name) ? 0 : /Foot|Toe/.test(name) ? 3 : /Thigh|Calf/.test(name) ? 2 : /Pelvis|Bip01$/.test(name) ? -1 : 1;
  const vcls = new Int8Array(n);
  for (let i = 0; i < n; i++) { let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } } vcls[i] = cls(bones[best] || ''); }
  const isl = islands(g), votes = new Map();
  for (let i = 0; i < n; i++) { const v = votes.get(isl[i]) || [0, 0, 0, 0, 0, 0]; if (vcls[i] >= 0) v[vcls[i]]++; else v[4]++; v[5] += P[i * 3 + 1]; votes.set(isl[i], v); }
  const region = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = votes.get(isl[i]), tot = v[0] + v[1] + v[2] + v[3];
    let best = 1; for (let k = 0; k < 4; k++) if (v[k] > v[best]) best = k;
    if (tot && v[best] >= 0.6 * tot) region[i] = best;
    else if (vcls[i] >= 0) region[i] = vcls[i];
    else region[i] = P[i * 3 + 1] < pelvisY - 0.04 ? 2 : 1;
  }
  const tex = pixels(mesh.material.map);
  const hands = []; for (let i = 0; i < n; i++) if (region[i] === 0) hands.push(tex.at(uv.getX(i), uv.getY(i)));
  const skin = median(hands) || [0.45, 0.3, 0.22];
  const sums = [0, 0, 0, 0], cnt = [0, 0, 0, 0];
  for (let i = 0; i < n; i++) { const r = region[i]; if (!r) continue; const c = tex.at(uv.getX(i), uv.getY(i)); if (isSkin(c, skin)) continue; sums[r] += lum(c); cnt[r]++; }
  const lavg = [1, 2, 3].map(r => cnt[r] ? Math.max(0.01, sums[r] / cnt[r]) : 0.2);
  const out = { region, skin, lavg }; bodyCache.set(id, out); return out;
}
// the face: the colour of its skin (the cheeks), which vertices are scalp, the hair's mean brightness, and the
// hair cards split into lashes/brows (always on), hair on top (hidden under a hat) and hair that hangs
const faceCache = new Map();
function readFace(id, head, hair) {
  if (faceCache.has(id)) return faceCache.get(id);
  const g = head.geometry, n = g.attributes.position.count, uv = g.attributes.uv, P = restPositions(head);
  let top = -1e9, bot = 1e9, cz = 0; for (let i = 0; i < n; i++) { top = Math.max(top, P[i * 3 + 1]); bot = Math.min(bot, P[i * 3 + 1]); cz += P[i * 3 + 2]; } cz /= n;
  const tex = pixels(head.material.map), cheeks = [];
  for (let i = 0; i < n; i++) { const y = top - P[i * 3 + 1]; if (y > 0.11 && y < 0.17 && P[i * 3 + 2] > cz + 0.04) cheeks.push(tex.at(uv.getX(i), uv.getY(i))); }
  const skin = median(cheeks) || [0.45, 0.3, 0.22];
  const scalp = new Float32Array(n); let hs = 0, hc = 0;
  for (let i = 0; i < n; i++) {
    const d = top - P[i * 3 + 1], z = P[i * 3 + 2] - cz;
    const s = d < 0.1 || (z < 0.0 && d < 0.2) || (z < 0.04 && d < 0.13) ? 1 : 0; scalp[i] = s;
    if (s) { const c = tex.at(uv.getX(i), uv.getY(i)); if (!isSkin(c, skin)) { hs += lum(c); hc++; } }
  }
  let cards = null, cardL = 0.15;
  if (hair) {   // group the cards: lashes (tiny), top (above the hat's band) and hanging
    const hg = hair.geometry, hn = hg.attributes.position.count, HP = restPositions(hair), isl = islands(hg), box = new Map();
    for (let i = 0; i < hn; i++) { const b = box.get(isl[i]) || [1e9, -1e9, 1e9, -1e9, 1e9, -1e9, 0]; for (let a = 0; a < 3; a++) { b[a * 2] = Math.min(b[a * 2], HP[i * 3 + a]); b[a * 2 + 1] = Math.max(b[a * 2 + 1], HP[i * 3 + a]); } box.set(isl[i], b); }
    const kind = new Map(); for (const [r, b] of box) { const ext = Math.max(b[1] - b[0], b[3] - b[2], b[5] - b[4]); kind.set(r, ext < 0.05 ? 0 : b[3] > top - 0.11 ? 1 : 2); }
    const tri = hg.index.array, lists = [[], [], []];
    for (let i = 0; i < tri.length; i += 3) lists[kind.get(isl[tri[i]])].push(tri[i], tri[i + 1], tri[i + 2]);
    cards = lists;
    const ct = pixels(hair.material.map); let s = 0, c = 0; const huv = hg.attributes.uv;
    for (let i = 0; i < hn; i++) { if (kind.get(isl[i]) === 0) continue; const p = ct.at(huv.getX(i), huv.getY(i)); if (p[3] > 0.5) { s += lum(p); c++; } }
    if (c) cardL = Math.max(0.01, s / c);
  }
  const out = { skin, scalp, hairL: hc ? Math.max(0.01, hs / hc) : 0.08, cardL, cards }; faceCache.set(id, out); return out;
}

// the head as it sits on this body, measured for the hats: its top, its centre and half-widths in the band the hat sits on
function headFit(head) {
  const P = restPositions(head), n = P.length / 3; let top = -1e9;
  for (let i = 0; i < n; i++) top = Math.max(top, P[i * 3 + 1]);
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < n; i++) { if (top - P[i * 3 + 1] > 0.1) continue; const x = P[i * 3], z = P[i * 3 + 2]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { top, x: (x0 + x1) / 2, z: (z0 + z1) / 2, rx: (x1 - x0) / 2, rz: (z1 - z0) / 2 };
}

/* ---------- the shaders: recolour in place ---------- */
const SKIN_GLSL = `
float skinMask(vec3 c, vec3 ref) {
  vec2 a = c.rg / max(c.r + c.g + c.b, 1e-4), b = ref.rg / max(ref.r + ref.g + ref.b, 1e-4);
  float Lr = dot(ref, vec3(.2126, .7152, .0722)), L = dot(c, vec3(.2126, .7152, .0722));
  return (1.0 - smoothstep(0.03, 0.06, length(a - b))) * smoothstep(0.25 * Lr, 0.4 * Lr, L) * (1.0 - smoothstep(2.0 * Lr, 3.0 * Lr, L));
}
float bareMask(vec3 c, vec3 ref) {   // looser: skin in other light (the legs are lit unlike the hands)
  vec2 a = c.rg / max(c.r + c.g + c.b, 1e-4), b = ref.rg / max(ref.r + ref.g + ref.b, 1e-4);
  float Lr = dot(ref, vec3(.2126, .7152, .0722)), L = dot(c, vec3(.2126, .7152, .0722));
  return (1.0 - smoothstep(0.1, 0.14, length(a - b))) * smoothstep(0.25 * Lr, 0.35 * Lr, L) * (1.0 - smoothstep(1.3 * Lr, 1.6 * Lr, L));
}
float hairLike(vec3 c, vec3 ref, float hairL) {   // nearer the hair's brightness than the skin's (pale and creased foreheads were dyed too)
  float Lr = dot(ref, vec3(.2126, .7152, .0722)), L = dot(c, vec3(.2126, .7152, .0722)), d = Lr - hairL;
  return d < 0.15 * Lr ? 1.0 : smoothstep(0.35, 0.65, (Lr - L) / d);
}
vec3 tintTo(vec3 c, vec3 t, float lavg) { float L = dot(c, vec3(.2126, .7152, .0722)); return t * clamp(L / lavg, 0.25, 2.2); }
`;
function vary(s, attr) {
  s.vertexShader = `attribute float ${attr}; varying float v_${attr};\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n v_${attr} = ${attr};`);
  s.fragmentShader = `varying float v_${attr};\n` + SKIN_GLSL + s.fragmentShader;
}
function bodyMaterial(src, info) {
  const m = src.clone(); candleLit(m); m.userData.lit = true;
  const u = { uTint: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color()] }, uOn: { value: [0, 0, 0] }, uLavg: { value: info.lavg },
    uSkinRef: { value: new THREE.Vector3(...info.skin) }, uSkinMul: { value: new THREE.Vector3(1, 1, 1) }, uBare: { value: info.bare ? 1 : 0 } };
  m.userData.u = u;
  patchMaterial(m, 'wearBody', s => {
    Object.assign(s.uniforms, u); vary(s, 'aRegion');
    s.fragmentShader = 'uniform vec3 uTint[3]; uniform float uOn[3]; uniform float uLavg[3]; uniform vec3 uSkinRef; uniform vec3 uSkinMul; uniform float uBare;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      {
        vec3 c = diffuseColor.rgb;
        float sk = max(max(skinMask(c, uSkinRef), uBare * bareMask(c, uSkinRef)), 1.0 - clamp(abs(v_aRegion), 0.0, 1.0));
        for (int k = 0; k < 3; k++) {
          float w = (1.0 - clamp(abs(v_aRegion - float(k + 1)), 0.0, 1.0)) * uOn[k] * (1.0 - sk);
          c = mix(c, tintTo(c, uTint[k], uLavg[k]), w);
        }
        diffuseColor.rgb = mix(c, c * uSkinMul, sk);
      }`);
  });
  humanShade(m, 'body');   // (after the wear patches: it shades the colours they make)
  return m;
}
function headMaterial(src, info) {
  const m = src.clone(); candleLit(m); m.userData.lit = true;
  const u = { uHair: { value: new THREE.Color() }, uHairOn: { value: 0 }, uHairL: { value: info.hairL }, uSkinRef: { value: new THREE.Vector3(...info.skin) } };
  m.userData.u = u;
  patchMaterial(m, 'wearHead2', s => {
    Object.assign(s.uniforms, u); vary(s, 'aScalp');
    s.fragmentShader = 'uniform vec3 uHair; uniform float uHairOn; uniform float uHairL; uniform vec3 uSkinRef;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, tintTo(diffuseColor.rgb, uHair, uHairL), uHairOn * v_aScalp * (1.0 - skinMask(diffuseColor.rgb, uSkinRef)) * hairLike(diffuseColor.rgb, uSkinRef, uHairL));`);
  });
  humanShade(m, 'head');   // (after the wear patches: it shades the colours they make)
  return m;
}
function cardMaterial(src, info) {
  const m = src.clone(); candleLit(m); m.userData.lit = true;
  const u = { uHair: { value: new THREE.Color() }, uHairOn: { value: 0 }, uHairL: { value: info.cardL } };
  m.userData.u = u;
  patchMaterial(m, 'wearCards', s => {
    Object.assign(s.uniforms, u); s.fragmentShader = 'uniform vec3 uHair; uniform float uHairOn; uniform float uHairL;\n' + SKIN_GLSL + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, tintTo(diffuseColor.rgb, uHair, uHairL), uHairOn);`);
  });
  humanShade(m, 'hair');   // (after the wear patches: it shades the colours they make)
  return m;
}

/* ---------- the things worn: built in the body's space at rest, then fixed to a bone ---------- */
const VC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
// spectacles: dark glass you can just see the eyes through, with the sky in it; a polished frame
const LENS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, transparent: true, opacity: 0.8, depthWrite: false });
const FRAME = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 });
const RIM = new THREE.TorusGeometry(1, 0.075, 8, 32);
candleLit(VC);
const _m = new THREE.Matrix4(), _pm = new THREE.Matrix4(), _c = new THREE.Color();
function bake(bone, parts, root, shadow = true, mat = VC) {
  if (!bone || !parts.length) return null;
  root.updateMatrixWorld(true);
  _m.copy(bone.matrixWorld).invert().multiply(root.matrixWorld);
  const geos = parts.map(([geo, col, mat]) => {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(_pm.multiplyMatrices(_m, mat));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
    _c.set(col); const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
  });
  const mesh = new THREE.Mesh(mergeGeometries(geos), mat); geos.forEach(g => g.dispose());
  mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.worn = true;
  bone.add(mesh); return mesh;
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const at = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
const G = {
  cyl: new THREE.CylinderGeometry(1, 1, 1, 28), tube: new THREE.CylinderGeometry(1, 1, 1, 28, 1, true), box: new THREE.BoxGeometry(1, 1, 1),
  dome: new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), ball: new THREE.SphereGeometry(1, 12, 8),
  torus: new THREE.TorusGeometry(1, 0.42, 10, 28), disc: new THREE.CylinderGeometry(1, 1, 1, 16),
};
const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
const TOPI_BAND = ['#c0392b', '#e8b923', '#1f7a4d', '#2a5fa8', '#e8e4da', '#c0392b', '#e8b923', '#1f7a4d', '#2a5fa8'];
function hatParts(kind, col, f) {
  const r = Math.max(f.rx, f.rz), sx = f.rx / r, sz = f.rz / r, x = f.x, z = f.z, T = f.top, P = [];
  const ring = (k, y, h, c, open = false) => P.push([open ? G.tube : G.cyl, c, at(x, y + h / 2, z, r * sx * k, h, r * sz * k)]);
  if (kind === 'topi') {   // the Kullu cap: a low flat-topped wool cylinder, the patterned band in front
    const y = T - 0.075, h = 0.082;
    ring(1.04, y, h, col);
    const seg = 2.6 / TOPI_BAND.length;
    for (let i = 0; i < TOPI_BAND.length; i++) {
      const g = new THREE.CylinderGeometry(1, 1, 1, 4, 1, true, -1.3 + i * seg, seg);
      P.push([g, TOPI_BAND[i], at(x, y + 0.026, z, r * sx * 1.055, 0.036, r * sz * 1.055)]);
    }
    ring(1.06, y, 0.008, shade(col, 0.6), true); ring(1.06, y + 0.044, 0.005, shade(col, 0.6), true);
  } else if (kind === 'beanie') {   // knitted, a turned-up cuff and a bobble
    const y = T - 0.085;
    P.push([G.dome, col, at(x, y, z - 0.005, r * sx * 1.06, 0.105, r * sz * 1.06)]);
    ring(1.09, y - 0.012, 0.045, shade(col, 0.82));
    P.push([G.ball, shade(col, 1.15), at(x, y + 0.108, z - 0.01, 0.03, 0.026, 0.03)]);
  } else if (kind === 'cap') {   // a cap and its peak
    const y = T - 0.075;
    P.push([G.dome, col, at(x, y, z, r * sx * 1.05, 0.085, r * sz * 1.05)]);
    P.push([G.disc, col, at(x, y + 0.004, z + r * sz * 0.98, r * 0.78, 0.007, 0.068, 0.14)]);
    P.push([G.ball, shade(col, 0.7), at(x, y + 0.085, z, 0.011, 0.007, 0.011)]);
  } else if (kind === 'sunhat') {   // a wide brim, a crown and a band
    const y = T - 0.075;
    ring(1.05, y, 0.085, col); P.push([G.dome, col, at(x, y + 0.085, z, r * sx * 1.05, 0.02, r * sz * 1.05)]);
    ring(1.065, y + 0.004, 0.022, shade(col, 0.45), true);
    P.push([G.disc, col, at(x, y, z, r * 1.75, 0.006, r * 1.75)]);
  } else if (kind === 'bucket') {   // soft cotton, the brim turned down
    const y = T - 0.08;
    P.push([new THREE.CylinderGeometry(0.92, 1.06, 1, 28), col, at(x, y + 0.04, z, r * sx, 0.08, r * sz)]);
    P.push([G.dome, col, at(x, y + 0.08, z, r * sx * 0.92, 0.018, r * sz * 0.92)]);
    P.push([new THREE.CylinderGeometry(1.06, 1.5, 1, 28, 1, true), col, at(x, y - 0.018, z, r * sx, 0.036, r * sz)]);
  }
  return P;
}

/* ---------- sharp textures: the wanderer is looked at all day, so on High and up it wears the full-size scans ---------- */
export const HERO = { hd: false };
const hdCache = new Map();
function hdMap(mat, id, kind) {
  if (!HERO.hd || !mat.map) return;
  const key = id + '_' + kind, old = mat.map;
  if (!hdCache.has(key)) hdCache.set(key, new THREE.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'assets/people/hd/' + key + '.webp').then(t => {
    t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = old.wrapS; t.wrapT = old.wrapT; t.anisotropy = 8; return t;
  }).catch(() => null));   // (missing: the everyday one stays)
  hdCache.get(key).then(t => { if (t) mat.map = t; });
  while (hdCache.size > 8) { const k = hdCache.keys().next().value; hdCache.delete(k); }
}

/* ---------- putting a wanderer together ---------- */
const kindOf = name => /opacity/.test(name) ? 'hair' : /head/.test(name) ? 'head' : 'body';
function parts(root) { const o = {}; root.traverse(m => { if (m.isSkinnedMesh) o[kindOf(m.material.name)] = m; }); return o; }

/** Builds the body for a look. Returns { root, body (the outfit's: clips and hips), apply(look) for colours }. */
export async function buildLook(look) {
  const L = cleanLook(look); if (L.lead) return buildLead(L);
  const [ob, fb] = await Promise.all([loadBody(L.outfit), loadBody(L.face)]);
  const root = cloneBody(ob), own = parts(root);
  root.updateMatrixWorld(true);
  let { head, hair } = own;
  if (L.face !== L.outfit) {   // the other's head and hair, moved by this body's bones
    head?.parent.remove(head); hair?.parent.remove(hair);
    const other = parts(cloneBody(fb)), byName = {}; root.traverse(o => { if (o.isBone) byName[o.name] = o; });
    head = other.head; hair = other.hair;
    for (const m of [head, hair]) if (m) { own.body.parent.add(m); m.bind(new THREE.Skeleton(m.skeleton.bones.map(b => byName[b.name] || b), m.skeleton.boneInverses), own.body.bindMatrix); }
    root.updateMatrixWorld(true);
  }
  for (const m of [own.body, head, hair]) m?.skeleton.update();
  const bi = { ...readBody(L.outfit, own.body), bare: !!OUTFITS[L.g].find(o => o[0] === L.outfit)?.[2] }, fi = head ? readFace(L.face, head, hair) : null;
  // own copies of what is changed (the people about share the originals)
  own.body.geometry = own.body.geometry.clone(); own.body.geometry.setAttribute('aRegion', new THREE.BufferAttribute(bi.region, 1));
  own.body.material = bodyMaterial(own.body.material, bi); hdMap(own.body.material, L.outfit, 'body');
  if (head) { head.geometry = head.geometry.clone(); head.geometry.setAttribute('aScalp', new THREE.BufferAttribute(fi.scalp, 1)); head.material = headMaterial(head.material, fi); hdMap(head.material, L.face, 'head'); }
  let cardMats = null;
  if (hair) {
    const cm = cardMaterial(hair.material, fi); hdMap(cm, L.face, 'hair'); hair.geometry = hair.geometry.clone();
    if (fi.cards) {   // three groups: lashes, top, hanging; the top goes under a hat
      const all = [...fi.cards[0], ...fi.cards[1], ...fi.cards[2]]; hair.geometry.setIndex(all);
      hair.geometry.clearGroups(); let s = 0; fi.cards.forEach((l, i) => { hair.geometry.addGroup(s, l.length, i); s += l.length; });
      const hidden = new THREE.MeshBasicMaterial({ visible: false });
      cardMats = [cm, L.hat === 'none' ? cm : hidden, cm]; hair.material = cardMats;
    } else hair.material = cm;
  }
  if (HERO.hd) for (const m of [own.body, head]) if (m) { const g = m.geometry; m.geometry = smoothSkin(g); g.dispose(); }   // rounder outlines
  // what is worn
  const headBone = findBone(root, /Head$/), neck = findBone(root, /Neck$/), spine = findBone(root, /Spine2$/) || findBone(root, /Spine1$/);
  if (L.hat !== 'none' && head) bake(headBone, hatParts(L.hat, L.hatCol, headFit(head)), root, false);
  const wp = b => b.getWorldPosition(new THREE.Vector3());
  if (L.glasses && headBone) {   // round dark lenses before the eyes, a thin frame
    const le = findBone(root, /LEye$/), re = findBone(root, /REye$/);
    if (le && re) {
      const a = wp(le), b = wp(re), y = (a.y + b.y) / 2, zf = Math.max(a.z, b.z) + 0.022, w = Math.abs(a.x - b.x);
      const lens = [a, b].map(e => [G.dome, '#17130f', at(e.x, y, zf - 0.001, 0.0215, 0.004, 0.0185, Math.PI / 2)]);
      const P = [a, b].map(e => [RIM, '#1b1512', at(e.x, y, zf, 0.0218, 0.0188, 0.02)]);
      P.push([G.box, '#1b1512', at((a.x + b.x) / 2, y + 0.006, zf, Math.max(0.008, w - 0.042), 0.0028, 0.003)]);
      for (const e of [a, b]) { const s = Math.sign(e.x - (a.x + b.x) / 2); P.push([G.box, '#1b1512', at(e.x + s * 0.0225, y + 0.006, zf - 0.045, 0.0024, 0.0034, 0.09)]); }
      bake(headBone, P, root, false, FRAME); bake(headBone, lens, root, false, LENS);
    }
  }
  if (L.scarf && neck) {   // a muffler round the neck, its end hanging in front
    const n = wp(neck), c = L.scarf;
    bake(neck, [[G.torus, c, at(n.x, n.y - 0.04, n.z + 0.008, 0.078, 0.078, 0.07, Math.PI / 2 - 0.2)],
      [G.box, shade(c, 0.9), at(n.x + 0.035, n.y - 0.13, n.z + 0.075, 0.06, 0.2, 0.025, -0.1, 0, 0.08)]], root, true);
  }
  if (L.pack && spine) {   // the rucksack: bag, lid, pocket, a rolled mat beneath
    const c = wp(spine), col = L.pack;
    bake(spine, [[G.box, col, at(c.x, c.y - 0.07, c.z - 0.17, 0.28, 0.42, 0.16)], [G.box, col, at(c.x, c.y + 0.15, c.z - 0.165, 0.26, 0.06, 0.15, 0.12)],
      [G.box, '#1c1c1e', at(c.x, c.y - 0.14, c.z - 0.255, 0.19, 0.17, 0.03)], [G.cyl, '#3f8f8c', at(c.x, c.y - 0.32, c.z - 0.17, 0.055, 0.32, 0.055, 0, 0, Math.PI / 2)]], root, true);
  }
  root.traverse(o => { if (o.isMesh) { o.castShadow = o.userData.worn ? o.castShadow : !o.userData.noShadow; o.receiveShadow = true; o.frustumCulled = false; if (o.material && !Array.isArray(o.material)) o.material.envMapIntensity = 0.8; } });

  const skinMul = fi ? fi.skin.map((v, k) => THREE.MathUtils.clamp(v / Math.max(1e-3, bi.skin[k]), 0.45, 2.2)) : [1, 1, 1];
  const apply = l => {
    const bu = own.body.material.userData.u;
    ['top', 'legs', 'shoes'].forEach((k, i) => { bu.uOn.value[i] = l[k] ? 1 : 0; if (l[k]) bu.uTint.value[i].set(l[k]); });
    bu.uSkinMul.value.set(...skinMul);
    for (const m of [head?.material, ...(cardMats || [hair?.material])]) {
      const u = m?.userData?.u; if (!u) continue; u.uHairOn.value = l.hair ? 1 : 0; if (l.hair) u.uHair.value.set(l.hair);
    }
  };
  apply(L);
  return { root, body: ob, look: L, apply };
}
// free what buildLook made for one wanderer (the avatars themselves stay loaded: the people use them)
export function disposeLook(root) {
  if (root.userData.lead) { root.userData.lead.free(); return; }
  root.traverse(o => {
    if (!o.isMesh) return;
    if (o.isSkinnedMesh) { o.geometry.dispose(); for (const m of [].concat(o.material)) m.dispose(); }
    else if (o.userData.worn) o.geometry.dispose();
  });
}
