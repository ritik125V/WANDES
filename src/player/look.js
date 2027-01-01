// The wanderer's look, put together from the Rocketbox people: the outfit (a body) of one, the face and
// hair (a head) of another of the same sex, bound to the outfit's bones. On top of that: the outfit's
// top, trousers and shoes recoloured (folds and stitching kept), the hair recoloured, the skin of the
// hands and any bare arms or legs matched to the face, a hat, a backpack, a scarf and sunglasses.
//
// look = { g, outfit, face, top, legs, shoes, hair, hat, hatCol, pack, scarf, glasses }
//   colours are '#rrggbb', or null for the outfit's own; pack and scarf null for none.
import { clamp } from '../core/math.js';
import { person } from '../world/names.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadBody, cloneBody, findBone } from '../world/folk.js';
import { candleLit } from '../world/houses.js';
import { patchMaterial } from '../world/textures.js';
import { humanShade } from '../world/humanShade.js';
import { wear, recolour } from '../world/clothes.js';
import { arms } from './arsenal.js';
import { smoothSkin } from '../core/smooth.js';
import { buildLead } from './leads.js';
import { LEADS } from './leadData.js';

// [avatar id (whose build it is), name, bare (its own arms or legs show: skin is looked for more widely), what is worn (world/clothes.js)]
const W = { tweed: '#6a5a46', olive: '#5b5a3f', slate: '#46505a', rust: '#7a4a3a', moss: '#56603f', char: '#3f3d3b', sand: '#a08c66', plum: '#5e4654' }, base = { shirt: '#d5cab2', legs: '#57523f', boots: '#4a3222', socks: '#8a8270' };
const coat = (outer, o = {}) => ({ ...base, over: 2, outer, tails: { col: outer, hem: o.long ? 'knee' : 'hip' }, ...o }), vest = (outer, o = {}) => ({ ...base, over: 1, outer, braces: true, ...o }), gown = (outer, skirt, o = {}) => ({ ...base, over: 3, outer, skirt: { col: skirt, long: 0.5, flare: 0.075, ...o.cut }, ...o });
export const OUTFITS = {
  m: [['Male_Adult_04', 'Walking tweeds', false, coat(W.tweed, { breeches: true, bootsHigh: true })], ['Male_Adult_17', 'Shepherd\u2019s coat', false, coat(W.moss, { long: true, bootsHigh: true })], ['Male_Adult_10', 'Waistcoat and shirt', false, vest(W.slate)], ['Male_Adult_20', 'Drover\u2019s jacket', false, coat(W.rust, { breeches: true, bootsHigh: true })],
    ['Male_Adult_18', 'Winter coat', false, coat(W.char, { long: true })], ['Male_Adult_14', 'Shirt and braces', false, { ...base, over: 0, outer: W.sand, braces: true }], ['Wood_Male_01', 'Woodman\u2019s waistcoat', false, vest(W.moss, { bootsHigh: true })], ['Male_Adult_15', 'Farm waistcoat', true, vest(W.tweed, { bootsHigh: true })],
    ['Male_Adult_07', 'Town coat', false, coat(W.olive, { long: true, bootsHigh: true })], ['Male_Adult_03', 'Sunday tweed', false, coat(W.sand)], ['Male_Adult_06', 'Russet waistcoat', false, vest(W.rust)], ['Male_Adult_12', 'Carter\u2019s jacket', false, coat(W.moss)], ['Male_Adult_09', 'Work shirt', true, { ...base, over: 0, outer: W.olive, braces: true, bootsHigh: true }], ['Male_Adult_01', 'Climbing breeches', true, vest(W.olive, { breeches: true, bootsHigh: true })]],
  f: [['Female_Adult_04', 'Walking coat and skirt', false, gown(W.tweed, W.char, { over: 2, tails: { col: W.tweed }, cut: { long: 0.36 }, bootsHigh: true })], ['Female_Adult_12', 'Climbing breeches', true, coat(W.moss, { breeches: true, bootsHigh: true })], ['Female_Adult_07', 'Wool dress', false, gown(W.plum, W.plum)], ['Female_Adult_09', 'Long winter coat', false, gown(W.char, W.slate, { over: 2, tails: { col: W.char, hem: 'knee' } })],
    ['Female_Adult_14', 'Shawl and long skirt', false, gown(W.slate, W.rust, { shawl: true, accent: '#7d7358', cut: { long: 0.72 } })], ['Female_Adult_15', 'Blouse and skirt', true, gown('#cdbf9f', W.moss)], ['Female_Adult_11', 'Country dress', true, gown('#7a4a40', '#7a4a40', { cut: { band: '#d9cfb8' } })], ['Female_Adult_05', 'Dress and apron', false, gown('#4f6266', '#4f6266', { apron: '#d9d0ba' })], ['Female_Adult_02', 'Cardigan and skirt', true, gown('#8a6f48', W.char)]],
};
export const FACES = {
  m: ['Male_Adult_10', 'Male_Adult_04', 'Male_Adult_17', 'Male_Adult_20', 'Male_Adult_14', 'Male_Adult_07', 'Male_Adult_03', 'Male_Adult_06', 'Male_Adult_09', 'Male_Adult_01', 'Male_Adult_12'],
  f: ['Female_Adult_04', 'Female_Adult_12', 'Female_Adult_07', 'Female_Adult_09', 'Female_Adult_11', 'Female_Adult_14', 'Female_Adult_15', 'Female_Adult_05', 'Female_Adult_02'],
};
export const HATS = [['none', 'None'], ['topi', 'Flat cap'], ['beanie', 'Woollen hat'], ['cap', 'Headscarf'], ['sunhat', 'Straw hat'], ['bucket', 'Felt hat']];   // (the ids are older: they are in saved looks)
const HAT_KIND = { topi: 'flat', beanie: 'wool', cap: 'scarf', sunhat: 'straw', bucket: 'felt' };
// swatches offered for each colour (null: as made)
export const PALETTE = {
  cloth: ['#2b3138', '#46505a', '#5c7480', '#4a5f52', '#56603f', '#6a5a46', '#a08c66', '#7a3b2e', '#8a5540', '#b08a4c', '#5e4654', '#3f3d3b', '#8e8c84', '#ddd3bd'],
  hair: ['#151110', '#2b1d14', '#4a2f1d', '#6e4628', '#8a5a2b', '#b07a3e', '#d8b26a', '#7a2e1e', '#a33a22', '#9a9a98', '#e4e0d8'],
  hat: ['#5c5f50', '#3a3a38', '#2b3138', '#46505a', '#7a3b2e', '#8a5540', '#b89c68', '#c4aa72', '#ddd3bd', '#5e4654'],
};
export const DEFAULT_LOOK = { g: 'm', outfit: 'Male_Adult_07', face: 'Male_Adult_10', top: null, legs: null, shoes: null, hair: null, hat: 'topi', hatCol: '#5c5f50', pack: '#8a7f5e', scarf: null, glasses: false };
// the six hikers of before, as starting points
export const PRESETS = [
  { name: person('Male_Adult_04'), g: 'm', outfit: 'Male_Adult_04', face: 'Male_Adult_04' }, { name: person('Male_Adult_17'), g: 'm', outfit: 'Male_Adult_17', face: 'Male_Adult_17' },
  { name: person('Male_Adult_10'), g: 'm', outfit: 'Male_Adult_10', face: 'Male_Adult_10' }, { name: person('Female_Adult_04'), g: 'f', outfit: 'Female_Adult_04', face: 'Female_Adult_04' },
  { name: person('Female_Adult_12'), g: 'f', outfit: 'Female_Adult_12', face: 'Female_Adult_12' }, { name: person('Female_Adult_07'), g: 'f', outfit: 'Female_Adult_07', face: 'Female_Adult_07' },
];
const HEX = /^#[0-9a-f]{6}$/i;
// a look from anywhere (storage, a preset): every field valid, face and outfit of the same sex
export function cleanLook(l) {
  if (l && !l.lead && l.outfit === 'Male_Adult_17' && l.face === 'Male_Adult_10' && !l.top && !l.legs && !l.shoes && !l.hair && l.hat === 'topi' && l.pack === '#8a7f5e' && !l.scarf && !l.glasses) l = null;   // (the look everyone was given before, never changed: the new one)
  const o = Object.assign({}, DEFAULT_LOOK, l || {});
  // (a lead, made whole by scripts/leads: nothing of it is put together here)
  if (o.lead && LEADS[o.lead]) o.g = LEADS[o.lead].g; else delete o.lead;
  if (!OUTFITS[o.g]) o.g = 'm';
  if (!OUTFITS[o.g].some(x => x[0] === o.outfit)) o.outfit = OUTFITS[o.g][0][0];
  if (!FACES[o.g].includes(o.face)) o.face = FACES[o.g][0];
  for (const k of ['top', 'legs', 'shoes', 'hair', 'pack', 'scarf']) if (o[k] != null && !HEX.test(o[k])) o[k] = null;
  if (!HEX.test(o.hatCol || '')) o.hatCol = DEFAULT_LOOK.hatCol;
  if (!HATS.some(h => h[0] === o.hat)) o.hat = 'none';
  o.glasses = !!o.glasses; if (!CUTS[o.cut]) delete o.cut;   // (at the barber's: what hangs is taken off, or nearly all of it)
  return o;
}
// the hair that is modelled on the head itself, taken in: towards the middle of the head, what stands out furthest the most
// or let out: how far (m) the hair stands off, by where it is on the head: x to the side, y up, z to the front.
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const CUTS = {
  short: { off: () => -0.011, cap: 1.1 }, crop: { off: () => -0.021, cap: 1.0 },
  sides: { off: (x, y) => -0.022 + 0.026 * ss(0.45, 0.8, y), cap: 1.16 },                                     // (close at the sides and the back, left on top)
  back: { off: (x, y, z) => -0.012 + 0.016 * ss(0.1, -0.7, z) - 0.006 * ss(0.3, 0.8, z), cap: 1.14 },           // (combed straight back)
  part: { off: (x, y, z) => -0.010 + (0.026 * ss(0.30, 0.02, x) - 0.012 * Math.exp(-(((x - 0.36) / 0.07) ** 2))) * ss(0.4, 0.75, y), cap: 1.2 },
  quiff: { off: (x, y, z) => -0.019 + ss(0.4, 0.75, y) * (0.020 + 0.026 * ss(0.0, 0.55, z)), cap: 1.5 },
  full: { off: (x, y) => 0.010 + 0.008 * ss(-0.2, 0.6, y), cap: 1.5 },
  lifted: { off: (x, y, z) => -0.004 + 0.024 * ss(0.15, 0.85, y) * ss(0.45, -0.15, z), cap: 1.7 },
};
// smooth normals as floats, vertices at one place (the seams of the picture) counted as one
function smooth(geo) {
  const G = geo.attributes.position, n = G.count, X = geo.index, at = new Map(), id = new Int32Array(n), P = new Float32Array(n * 3), S = new Float32Array(n * 3), out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const x = P[i * 3] = G.getX(i), y = P[i * 3 + 1] = G.getY(i), z = P[i * 3 + 2] = G.getZ(i), k = x + ',' + y + ',' + z; let j = at.get(k); if (j === undefined) at.set(k, j = i); id[i] = j; }
  for (let t = 0, m = X ? X.count : n; t < m; t += 3) { const a = X ? X.getX(t) : t, b = X ? X.getX(t + 1) : t + 1, c = X ? X.getX(t + 2) : t + 2, A = a * 3, B = b * 3, D = c * 3, ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[D] - P[A], vy = P[D + 1] - P[A + 1], vz = P[D + 2] - P[A + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const q of [a, b, c]) { const j = id[q] * 3; S[j] += nx; S[j + 1] += ny; S[j + 2] += nz; } }
  for (let i = 0; i < n; i++) { const j = id[i] * 3, l = Math.hypot(S[j], S[j + 1], S[j + 2]) || 1; for (let a = 0; a < 3; a++) out[i * 3 + a] = S[j + a] / l; } return out;
}
// the vertices as one net (those at one place counted as one), and a value on it evened out r times
function net(geo) {
  const G = geo.attributes.position, n = G.count, X = geo.index, at = new Map(), id = new Int32Array(n), E = []; for (let i = 0; i < n; i++) { const k = G.getX(i) + ',' + G.getY(i) + ',' + G.getZ(i); let j = at.get(k); if (j === undefined) at.set(k, j = i); id[i] = j; }
  for (let t = 0, m = X ? X.count : n; t < m; t += 3) { const q = [0, 1, 2].map(o => id[X ? X.getX(t + o) : t + o]); E.push(q[0], q[1], q[1], q[2], q[2], q[0]); } return { id, E, n };
}
function even({ id, E, n }, of, r, cap) {
  let v = new Float32Array(n).fill(9); for (let i = 0; i < n; i++) v[id[i]] = Math.min(v[id[i]], of[i]);
  for (; r > 0; r--) { const w = v.slice(), c = new Float32Array(n).fill(1); for (let e = 0; e < E.length; e += 2) { const a = E[e], b = E[e + 1]; w[a] += v[b]; c[a]++; w[b] += v[a]; c[b]++; } for (let i = 0; i < n; i++) { w[i] /= c[i]; if (cap) w[i] = Math.min(v[i], w[i]); } v = w; }
  return Float32Array.from(id, j => v[j]);
}
function shear(geo, fi, cut) {
  // (deep: how far inside the hair, 0 at the hairline to 1: what is let out rises from there, evenly, or a coarse head shows notches)
  const C = CUTS[cut], G = geo.attributes.position, n = G.count, before = smooth(geo), web = fi.web ||= net(geo), deep = fi.deep ||= even(web, fi.full, 9, true).map(v => ss(0.25, 0.9, v)), D = new Float32Array(n);
  for (let i = 0; i < n; i++) { const r = fi.far[i], to = Math.max(0.075, Math.min(r + C.off(fi.dir[i * 3], fi.dir[i * 3 + 1], fi.dir[i * 3 + 2]), Math.max(fi.usual * C.cap, C.cap > 1.15 ? r : 0))); D[i] = to > r ? (to - r) * deep[i] : (to - r) * fi.full[i]; }
  const L = C.cap > 1.15 ? even(web, D, 3) : D; for (let i = 0; i < n; i++) { if (fi.full[i] < 0.02) continue; const f = 1 + (L[i] > 0 ? L[i] * Math.min(1, fi.full[i] * 1.5) : L[i]) / fi.far[i]; for (let a = 0; a < 3; a++) G.setComponent(i, a, fi.raw[a] + (G.getComponent(i, a) - fi.raw[a]) * f); }
  G.needsUpdate = true;
  // (the light follows the new shape: by how much the smooth normals turned. Not computeVertexNormals: they are kept as small whole numbers, and it adds up to nought)
  const N = geo.attributes.normal; if (!N) return; const after = smooth(geo), v = new THREE.Vector3(); for (let i = 0; i < G.count; i++) { if (fi.full[i] < 0.02) continue; v.fromBufferAttribute(N, i); v.x += after[i * 3] - before[i * 3]; v.y += after[i * 3 + 1] - before[i * 3 + 1]; v.z += after[i * 3 + 2] - before[i * 3 + 2]; if (v.lengthSq() < 1e-4) continue; v.normalize(); for (let a = 0; a < 3; a++) N.setComponent(i, a, v.getComponent(a)); } N.needsUpdate = true;
}
// which changes need a new body (the rest are colours, changed in place)
export const SHAPE_KEYS = ['lead', 'role', 'g', 'outfit', 'face', 'hat', 'hatCol', 'pack', 'scarf', 'glasses', 'top', 'cut'];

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
  // (for the barber: how much each point of the head is hair, soft at its edges; and the middle of the head)
  const full = new Float32Array(n), mid = [0, 0, 0], raw = [0, 0, 0], G = g.attributes.position; let mn = 0;
  for (let i = 0; i < n; i++) { if (scalp[i]) full[i] = isSkin(tex.at(uv.getX(i), uv.getY(i)), skin) ? 0 : 1; if (top - P[i * 3 + 1] < 0.2) { mn++; for (let a = 0; a < 3; a++) { mid[a] += P[i * 3 + a]; raw[a] += G.getComponent(i, a); } } } for (let a = 0; a < 3; a++) { mid[a] /= mn; raw[a] /= mn; }
  { const at = new Map(), same = new Int32Array(n); for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 5e3)},${Math.round(P[i * 3 + 1] * 5e3)},${Math.round(P[i * 3 + 2] * 5e3)}`; if (!at.has(k)) at.set(k, i); same[i] = at.get(k); full[same[i]] = Math.max(full[same[i]], full[i]); }
    const ix = g.index?.array; if (ix) for (let r = 0; r < 4; r++) { const s = new Float32Array(n), c = new Float32Array(n); for (let i = 0; i < ix.length; i += 3) for (let q = 0; q < 3; q++) { const a = same[ix[i + q]], b = same[ix[i + (q + 1) % 3]]; s[a] += full[b]; c[a]++; s[b] += full[a]; c[b]++; } for (let i = 0; i < n; i++) if (c[i]) full[i] = full[i] * 0.4 + s[i] / c[i] * 0.6; } for (let i = 0; i < n; i++) full[i] = full[same[i]] * (1 - clamp((P[i * 3 + 2] - cz - 0.02) / 0.03, 0, 1) * clamp((top - P[i * 3 + 1] - 0.05) / 0.025, 0, 1)); }   // (never the brow)
  const far = new Float32Array(n); for (let i = 0; i < n; i++) far[i] = Math.hypot(P[i * 3] - mid[0], P[i * 3 + 1] - mid[1], P[i * 3 + 2] - mid[2]); const R0 = [...far].filter((r, i) => full[i] > 0.7).sort((a, b) => a - b); const usual = R0[R0.length >> 1] || 0.11;
  let cards = null, cardL = 0.15;
  if (hair) {   // group the cards: lashes (tiny), top (above the hat's band) and hanging
    const hg = hair.geometry, hn = hg.attributes.position.count, HP = restPositions(hair), isl = islands(hg), box = new Map();
    for (let i = 0; i < hn; i++) { const b = box.get(isl[i]) || [1e9, -1e9, 1e9, -1e9, 1e9, -1e9, 0]; for (let a = 0; a < 3; a++) { b[a * 2] = Math.min(b[a * 2], HP[i * 3 + a]); b[a * 2 + 1] = Math.max(b[a * 2 + 1], HP[i * 3 + a]); } box.set(isl[i], b); }
    const kind = new Map(); for (const [r, b] of box) { const ext = Math.max(b[1] - b[0], b[3] - b[2], b[5] - b[4]); kind.set(r, ext < 0.05 && b[3] < top - 0.06 ? 0 : b[3] > top - 0.11 ? 1 : 2); }
    const tri = hg.index.array, lists = [[], [], []];
    for (let i = 0; i < tri.length; i += 3) lists[kind.get(isl[tri[i]])].push(tri[i], tri[i + 1], tri[i + 2]);
    cards = lists;
    const ct = pixels(hair.material.map); let s = 0, c = 0; const huv = hg.attributes.uv;
    for (let i = 0; i < hn; i++) { if (kind.get(isl[i]) === 0) continue; const p = ct.at(huv.getX(i), huv.getY(i)); if (p[3] > 0.5) { s += lum(p); c++; } }
    if (c) cardL = Math.max(0.01, s / c);
  }
  const dir = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) dir[i * 3 + a] = (P[i * 3 + a] - mid[a]) / (far[i] || 1);
  const out = { full, far, raw, usual, dir, skin, scalp, hairL: hc ? Math.max(0.01, hs / hc) : 0.08, cardL, cards }; faceCache.set(id, out); return out;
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
  m.userData.inPlace = true; return m;   // (clothes.js draws the garments over this, and the shading after them)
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
  box: new THREE.BoxGeometry(1, 1, 1),
  dome: new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2),
};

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
  if (head) { head.geometry = head.geometry.clone(); if (L.cut) shear(head.geometry, fi, L.cut); head.geometry.setAttribute('aScalp', new THREE.BufferAttribute(fi.scalp, 1)); head.material = headMaterial(head.material, fi); hdMap(head.material, L.face, 'head'); }
  let cardMats = null;
  if (hair) {
    const cm = cardMaterial(hair.material, fi); hdMap(cm, L.face, 'hair'); hair.geometry = hair.geometry.clone();
    if (fi.cards) {   // three groups: lashes, top, hanging; the top goes under a hat
      const all = [...fi.cards[0], ...fi.cards[1], ...fi.cards[2]]; hair.geometry.setIndex(all);
      hair.geometry.clearGroups(); let s = 0; fi.cards.forEach((l, i) => { hair.geometry.addGroup(s, l.length, i); s += l.length; });
      const hidden = new THREE.MeshBasicMaterial({ visible: false });
      cardMats = [cm, L.hat === 'none' && !L.cut ? cm : hidden, L.cut ? hidden : cm]; hair.material = cardMats;
    } else hair.material = cm;
  }
  if (HERO.hd) for (const m of [own.body, head]) if (m) { const g = m.geometry; m.geometry = smoothSkin(g); g.dispose(); }   // rounder outlines
  // what is worn
  const headBone = findBone(root, /Head$/);
  const cut = OUTFITS[L.g].find(o => o[0] === L.outfit)?.[3] || OUTFITS[L.g][0][3];
  const F = root.userData.lookF = { ...cut, fine: true, outer: L.top || cut.outer, ...(L.top && cut.tails ? { tails: { ...cut.tails, col: L.top } } : {}), ...(L.top && cut.skirt && cut.skirt.col === cut.outer ? { skirt: { ...cut.skirt, col: L.top } } : {}), hat: L.hat !== 'none' && head ? { kind: HAT_KIND[L.hat], col: L.hatCol } : null, scarf: !!L.scarf, accent: L.scarf || cut.accent, pack: L.pack }; wear(root, { ...F, vest: arms.vest > 0 });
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
  root.traverse(o => { if (o.isMesh) { o.castShadow = o.userData.worn ? o.castShadow : !o.userData.noShadow; o.receiveShadow = true; o.frustumCulled = false; if (o.material && !Array.isArray(o.material)) o.material.envMapIntensity = 0.8; } });

  const skinMul = fi ? fi.skin.map((v, k) => THREE.MathUtils.clamp(v / Math.max(1e-3, bi.skin[k]), 0.45, 2.2)) : [1, 1, 1];
  const apply = l => {
    const bu = own.body.material.userData.u;
    recolour(root, { outer: l.top || cut.outer, legs: l.legs || cut.legs, boots: l.shoes || cut.boots });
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
    if (o.name === 'worn') { o.geometry.dispose(); o.skeleton.dispose(); return; }   // (its cloth is everyone's)
    if (o.isSkinnedMesh) { o.geometry.dispose(); for (const m of [].concat(o.material)) m.dispose(); }
    else if (o.userData.worn) o.geometry.dispose();
  });
}

/** the steel vest on, or off again when it is used up */
export function wearVest(root) { const F = root?.userData.lookF; if (!F) return false; wear(root, { ...F, vest: arms.vest > 0 }); root.traverse(o => { if (o.userData.worn) o.frustumCulled = false; }); return true; }
