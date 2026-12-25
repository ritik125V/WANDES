// The workshop of the two leads: reads a Rocketbox avatar (assets_src/rocketbox, MIT) into plain arrays standing in one
// space (metres, y up, facing +z, the rest pose), paints textures by where each texel lies on the body, builds clothes
// and hair as meshes bound to the same bones, thins them for distance, and writes one glb per lead.
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), RB = join(ROOT, 'assets_src/rocketbox'), FAB = join(ROOT, 'assets_src/p5/fabric');
export const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

/* ---------- small maths ---------- */
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mulP = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
export const mulD = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z];
export function mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
export function inv(m) {   // affine
  const [a, b, c, , d, e, f, , g, h, i, , x, y, z] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = 1 / (a * A + b * B + c * C);
  const r = [A * D, (c * h - b * i) * D, (b * f - c * e) * D, 0, B * D, (a * i - c * g) * D, (c * d - a * f) * D, 0, C * D, (b * g - a * h) * D, (a * e - b * d) * D, 0, 0, 0, 0, 1];
  const t = mulD(r, x, y, z); r[12] = -t[0]; r[13] = -t[1]; r[14] = -t[2]; return r;
}
export const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, sub = (a, b) => a.map((x, i) => x - b[i]), add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const H3 = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, z = 0) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z); const L = (a, b, t) => a + (b - a) * t; return L(L(L(H3(X, Y, Z), H3(X + 1, Y, Z), u), L(H3(X, Y + 1, Z), H3(X + 1, Y + 1, Z), u), v), L(L(H3(X, Y, Z + 1), H3(X + 1, Y, Z + 1), u), L(H3(X, Y + 1, Z + 1), H3(X + 1, Y + 1, Z + 1), u), v), w); }
export const fbm = (x, y, z = 0, o = 4) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); n += a; a *= 0.5; x = x * 2.03 + 17; y = y * 2.03 + 31; z = z * 2.03 + 7; } return s / n; };

/* ---------- pictures ---------- */
// a picture as floats 0..1 (colour as stored, not linear), n channels
export class Pic {
  constructor(w, h = w, n = 3) { this.w = w; this.h = h; this.n = n; this.d = new Float32Array(w * h * n); }
  static tga(file) {
    const b = readFileSync(file), w = b.readUInt16LE(12), h = b.readUInt16LE(14), k = b[16] / 8, o = 18 + b[0], up = !(b[17] & 32), p = new Pic(w, h, k); if (b[2] !== 2) throw Error('compressed tga ' + file);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = o + ((up ? h - 1 - y : y) * w + x) * k, t = (y * w + x) * k; p.d[t] = b[s + 2] / 255; p.d[t + 1] = b[s + 1] / 255; p.d[t + 2] = b[s] / 255; if (k === 4) p.d[t + 3] = b[s + 3] / 255; }
    return p;
  }
  static async file(f) { const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true }), p = new Pic(info.width, info.height, info.channels); for (let i = 0; i < data.length; i++) p.d[i] = data[i] / 255; return p; }
  // bilinear, wrapping
  at(u, v, out = [0, 0, 0]) {
    const { w, h, n, d } = this; let x = (u - Math.floor(u)) * w - 0.5, y = (v - Math.floor(v)) * h - 0.5; const x0 = Math.floor(x), y0 = Math.floor(y); x -= x0; y -= y0; const X0 = (x0 + w) % w, X1 = (x0 + 1) % w, Y0 = (y0 + h) % h * w, Y1 = (y0 + 1) % h * w;
    for (let k = 0; k < out.length; k++) out[k] = (d[(Y0 + X0) * n + k] * (1 - x) + d[(Y0 + X1) * n + k] * x) * (1 - y) + (d[(Y1 + X0) * n + k] * (1 - x) + d[(Y1 + X1) * n + k] * x) * y; return out;
  }
  mean() { const s = [0, 0, 0]; const m = this.w * this.h; for (let i = 0; i < m; i++) for (let k = 0; k < 3; k++) s[k] += this.d[i * this.n + k]; return s.map(x => x / m); }
  img() { const b = Buffer.alloc(this.d.length); for (let i = 0; i < b.length; i++) b[i] = Math.round(clamp(this.d[i]) * 255); return sharp(b, { raw: { width: this.w, height: this.h, channels: this.n } }); }
  webp(quality = 86, size = this.w) { return this.img().resize(size, Math.round(size * this.h / this.w), { kernel: 'lanczos3' }).webp({ quality, alphaQuality: 90, effort: 5 }).toBuffer(); }
  png(f) { return this.img().png().toFile(f); }
}
export const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
export const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);

// a height field -> a tangent-space relief (glTF: y up, texture v down)
export function reliefOf(hgt, w, h, k) {
  const p = new Pic(w, h, 3), at = (x, y) => hgt[clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = norm([(at(x - 1, y) - at(x + 1, y)) * k, (at(x, y + 1) - at(x, y - 1)) * k, 1]), i = (y * w + x) * 3; for (let c = 0; c < 3; c++) p.d[i + c] = n[c] * 0.5 + 0.5; }
  return p;
}
// two reliefs, one over the other
export function overRelief(a, b, k = 1) { const x = (a[0] - 0.5) * 2 + (b[0] - 0.5) * 2 * k, y = (a[1] - 0.5) * 2 + (b[1] - 0.5) * 2 * k, z = Math.max(0.2, (a[2] - 0.5) * 2), l = Math.hypot(x, y, z); return [x / l * 0.5 + 0.5, y / l * 0.5 + 0.5, z / l * 0.5 + 0.5]; }

/* ---------- a mesh: arrays that can be added to ---------- */
export class Part {
  constructor(name) { this.name = name; this.P = []; this.N = []; this.UV = []; this.J = []; this.W = []; this.I = []; this.T = null; }
  get count() { return this.P.length / 3; }
  // joints by name: [[name, weight], ...]
  v(p, uv, w, n = [0, 0, 0]) { this.P.push(...p); this.N.push(...n); this.UV.push(...uv); const s = [...w].filter(x => x[1] > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4), t = s.reduce((a, x) => a + x[1], 0) || 1; for (let k = 0; k < 4; k++) { this.J.push(s[k]?.[0] ?? s[0][0]); this.W.push(s[k] ? s[k][1] / t : 0); } return this.count - 1; }
  tri(a, b, c) { this.I.push(a, b, c); }
  quad(a, b, c, d) { this.I.push(a, b, c, a, c, d); }
  add(o, uvMap) { const n = this.count; for (const k of ['P', 'N', 'W', 'J']) for (const x of o[k]) this[k].push(x); for (let i = 0; i < o.UV.length; i += 2) { const q = uvMap ? uvMap(o.UV[i], o.UV[i + 1]) : [o.UV[i], o.UV[i + 1]]; this.UV.push(...q); } for (const i of o.I) this.I.push(i + n); return this; }
  // smooth normals; vertices at one place share them (key: what may be joined)
  smooth(split = null) {
    const n = this.count, m = new Map(), key = i => `${Math.round(this.P[i * 3] * 5e3)},${Math.round(this.P[i * 3 + 1] * 5e3)},${Math.round(this.P[i * 3 + 2] * 5e3)}${split ? '|' + split(i) : ''}`, ks = Array.from({ length: n }, (_, i) => key(i)), p = i => this.P.slice(i * 3, i * 3 + 3);
    for (let t = 0; t < this.I.length; t += 3) { const [a, b, c] = this.I.slice(t, t + 3), f = cross(sub(p(b), p(a)), sub(p(c), p(a))); for (const i of [a, b, c]) { const s = m.get(ks[i]) || [0, 0, 0]; m.set(ks[i], add(s, f)); } }
    for (let i = 0; i < n; i++) { const s = norm(m.get(ks[i]) || [0, 1, 0]); this.N[i * 3] = s[0]; this.N[i * 3 + 1] = s[1]; this.N[i * 3 + 2] = s[2]; } return this;
  }
  // only the triangles that pass
  keep(f) { const I = []; for (let t = 0; t < this.I.length; t += 3) { const [a, b, c] = this.I.slice(t, t + 3); if (f([a, b, c].map(i => this.P.slice(i * 3, i * 3 + 3)), [a, b, c])) I.push(a, b, c); } this.I = I; return this.trim(); }
  trim() {
    const n = this.count, m = new Int32Array(n).fill(-1); let k = 0; for (const i of this.I) if (m[i] < 0) m[i] = k++;
    const o = { P: new Array(k * 3), N: new Array(k * 3), UV: new Array(k * 2), J: new Array(k * 4), W: new Array(k * 4) };
    for (let i = 0; i < n; i++) if (m[i] >= 0) for (const [a, z] of [['P', 3], ['N', 3], ['UV', 2], ['J', 4], ['W', 4]]) for (let c = 0; c < z; c++) o[a][m[i] * z + c] = this[a][i * z + c];
    if (this.T) for (const key in this.T) { const s = this.T[key], d = new Float32Array(k * 3); for (let i = 0; i < n; i++) if (m[i] >= 0) for (let c = 0; c < 3; c++) d[m[i] * 3 + c] = s[i * 3 + c]; this.T[key] = d; }
    this.I = this.I.map(i => m[i]); return Object.assign(this, o);
  }
  // triangles joined by shared vertices: the pieces the texture is cut into
  islands() { const n = this.count, p = Int32Array.from({ length: n }, (_, i) => i), f = x => { while (p[x] !== x) x = p[x] = p[p[x]]; return x; }; for (let t = 0; t < this.I.length; t += 3) { const a = f(this.I[t]); p[f(this.I[t + 1])] = a; p[f(this.I[t + 2])] = a; } return Int32Array.from({ length: n }, (_, i) => f(i)); }
}

/* ---------- an avatar ---------- */
export const shapeNames = f => [...readFileSync(f).toString('latin1').matchAll(/([\w .]+)\x00\x01SubDeformerS/g)].map(m => m[1].split('.').pop());
export async function avatar(id) {
  const doc = await io.read(join(RB, id, 'raw_facial.glb')), r = doc.getRoot(), skin = r.listSkins()[0], joints = skin.listJoints(), names = joints.map(j => j.getName()), ibm = skin.getInverseBindMatrices().getArray();
  const world = Object.fromEntries(r.listNodes().map(n => [n.getName(), n.getWorldMatrix()])), shapes = shapeNames(join(RB, id, id + '_facial.fbx')), prims = {};
  for (const m of r.listMeshes()) for (const p of m.listPrimitives()) { const mn = p.getMaterial().getName(), kind = /opacity/.test(mn) ? 'hair' : /head/.test(mn) ? 'head' : 'body'; prims[kind] = { p, m }; }
  return { id, doc, names, ibm, world, prims, shapes };
}
// one of its meshes, standing in the rest pose of `on` (its own bones, or another's: a head on a new body)
export function restPart(a, kind, on = a, shapes = null) {
  const { p } = a.prims[kind], P = p.getAttribute('POSITION').getArray(), N = p.getAttribute('NORMAL').getArray(), UV = p.getAttribute('TEXCOORD_0').getArray(), J = p.getAttribute('JOINTS_0').getArray(), wa = p.getAttribute('WEIGHTS_0'), n = P.length / 3, o = new Part(kind), W4 = [0, 0, 0, 0];
  const M = a.names.map((nm, j) => mul(on.world[nm], a.ibm.slice(j * 16, j * 16 + 16))), mixes = shapes ? Object.entries(shapes).map(([k, mix]) => [k, Object.entries(mix).map(([s, w]) => { const i = a.shapes.indexOf(s); if (i < 0) throw Error(a.id + ' lacks ' + s); return [p.listTargets()[i].getAttribute('POSITION').getArray(), w]; })]) : [];
  o.T = Object.fromEntries(mixes.map(([k]) => [k, new Float32Array(n * 3)])); if (!mixes.length) o.T = null;
  for (let i = 0; i < n; i++) {
    wa.getElement(i, W4); const m = new Array(16).fill(0), w = []; for (let k = 0; k < 4; k++) if (W4[k] > 0) { const Mj = M[J[i * 4 + k]]; for (let c = 0; c < 16; c++) m[c] += Mj[c] * W4[k]; w.push([a.names[J[i * 4 + k]], W4[k]]); }
    o.v(mulP(m, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), [UV[i * 2], UV[i * 2 + 1]], w, norm(mulD(m, N[i * 3], N[i * 3 + 1], N[i * 3 + 2])));
    for (const [k, mix] of mixes) { let d = [0, 0, 0]; for (const [t, w] of mix) d = add(d, [t[i * 3], t[i * 3 + 1], t[i * 3 + 2]], w); d = mulD(m, ...d); o.T[k].set(d, i * 3); }
  }
  o.I = Array.from(p.getIndices().getArray()); return o;
}

/* ---------- painting by place: for every texel, where on the body it lies ---------- */
export function placeMap(part, size, pad = 6) {
  const n = size * size, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), hit = new Uint8Array(n), { P, N, UV, I } = part;
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t], I[t + 1], I[t + 2]], ax = UV[a * 2] * size, ay = UV[a * 2 + 1] * size, bx = UV[b * 2] * size, by = UV[b * 2 + 1] * size, cx = UV[c * 2] * size, cy = UV[c * 2 + 1] * size, D = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(D) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 1)), x1 = Math.min(size - 1, Math.ceil(Math.max(ax, bx, cx) + 1)), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy) - 1)), y1 = Math.min(size - 1, Math.ceil(Math.max(ay, by, cy) + 1));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = ((by - cy) * (x + 0.5 - cx) + (cx - bx) * (y + 0.5 - cy)) / D, v = ((cy - ay) * (x + 0.5 - cx) + (ax - cx) * (y + 0.5 - cy)) / D, w = 1 - u - v, e = -0.02; if (u < e || v < e || w < e) continue;
      const i = y * size + x; hit[i] = 1; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P[a * 3 + k] * u + P[b * 3 + k] * v + P[c * 3 + k] * w; nor[i * 3 + k] = N[a * 3 + k] * u + N[b * 3 + k] * v + N[c * 3 + k] * w; }
    }
  }
  // spread past the seams, so the small mips do not pick up the background
  let ring = hit; for (let r = 0; r < pad; r++) { const nx = ring.slice(); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = y * size + x; if (ring[i]) continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= size || Y >= size) continue; const j = Y * size + X; if (ring[j]) { nx[i] = 2; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = pos[j * 3 + k]; nor[i * 3 + k] = nor[j * 3 + k]; } break; } } } ring = nx; }
  return { size, pos, nor, hit: ring };
}

/* ---------- the figure to cut clothes on: how far the cloth lies from an axis, by height and direction ---------- */
// rays from the axis outwards against the triangles; returns r(y, angle), angle 0 = front (+z), + = the figure's left (+x)
export function girth(parts, axis = () => [0, 0], maxR = 0.4) {
  const tris = []; for (const p of parts) for (let t = 0; t < p.I.length; t += 3) tris.push([0, 1, 2].map(k => p.P.slice(p.I[t + k] * 3, p.I[t + k] * 3 + 3)));
  const cache = new Map();
  return (y, a, only = null) => {
    const key = y.toFixed(4); let near = cache.get(key); if (!near) { near = tris.filter(t => Math.min(t[0][1], t[1][1], t[2][1]) <= y && Math.max(t[0][1], t[1][1], t[2][1]) >= y); cache.set(key, near); }
    const [ox, oz] = axis(y), dx = Math.sin(a), dz = Math.cos(a); let best = 0;
    for (const t of near) { const s = []; for (let e = 0; e < 3; e++) { const p = t[e], q = t[(e + 1) % 3]; if ((p[1] - y) * (q[1] - y) <= 0 && p[1] !== q[1]) { const k = (y - p[1]) / (q[1] - p[1]); s.push([p[0] + (q[0] - p[0]) * k, p[2] + (q[2] - p[2]) * k]); } } if (s.length < 2) continue;
      const [A, B] = s, ex = B[0] - A[0], ez = B[1] - A[1], D = dx * ez - dz * ex; if (Math.abs(D) < 1e-12) continue; const wx = A[0] - ox, wz = A[1] - oz, r = (wx * ez - wz * ex) / D, k = (wx * dz - wz * dx) / D; if (k >= -1e-3 && k <= 1.001 && r > best && r < maxR && (!only || only(r))) best = r; }
    return best;
  };
}

/* ---------- rounder: every triangle becomes four, on the curve its normals describe (the game's own smoothing, src/core/smooth.js) ---------- */
export async function rounder(part) {
  const THREE = await import('three'), { smoothSkin } = await import('../../src/core/smooth.js'), names = [...new Set(part.J)], ix = Object.fromEntries(names.map((n, i) => [n, i])), g = new THREE.BufferGeometry(), at = (a, n) => new THREE.BufferAttribute(a, n);
  g.setAttribute('position', at(Float32Array.from(part.P), 3)); g.setAttribute('normal', at(Float32Array.from(part.N), 3)); g.setAttribute('uv', at(Float32Array.from(part.UV), 2)); g.setAttribute('skinIndex', at(Uint16Array.from(part.J, n => ix[n]), 4)); g.setAttribute('skinWeight', at(Float32Array.from(part.W), 4)); g.setIndex(at(Uint32Array.from(part.I), 1));
  const keys = part.T ? Object.keys(part.T) : []; if (keys.length) { g.morphAttributes.position = keys.map(k => at(part.T[k], 3)); g.morphTargetsRelative = true; }
  const o = smoothSkin(g), A = o.attributes, r = new Part(part.name), arr = (a, z) => { const out = []; for (let i = 0; i < a.count; i++) for (let k = 0; k < z; k++) out.push(a.getComponent(i, k)); return out; };
  r.P = arr(A.position, 3); r.N = arr(A.normal, 3); r.UV = arr(A.uv, 2); r.J = arr(A.skinIndex, 4).map(i => names[i]); r.W = arr(A.skinWeight, 4); r.I = Array.from(o.index.array); if (keys.length) r.T = Object.fromEntries(keys.map((k, i) => [k, Float32Array.from(arr(o.morphAttributes.position[i], 3))]));
  r.coarse = part.I.slice(); return r;   // (the old corners keep their numbers, so the unrounded triangles are still there: the next level)
}

/* ---------- writing ---------- */
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
// fewer triangles over the same vertices (so every level shares one set of vertices, bones' weights and face shapes)
export function thin(part, ratio, error = 0.02, lock = false) {
  const idx = Uint32Array.from(part.I), pos = Float32Array.from(part.P), attrs = new Float32Array(part.count * 5); for (let i = 0; i < part.count; i++) { for (let k = 0; k < 3; k++) attrs[i * 5 + k] = part.N[i * 3 + k]; attrs[i * 5 + 3] = part.UV[i * 2]; attrs[i * 5 + 4] = part.UV[i * 2 + 1]; }
  const [out] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, attrs, 5, [0.3, 0.3, 0.3, 0.6, 0.6], null, Math.floor(idx.length * ratio / 3) * 3, error, lock ? ['LockBorder'] : []); return out;
}
// the glb: the body's own bones and any new ones, each material's mesh with its levels
//   bones: [{ name, parent, at: [x,y,z] }] in body space; mats: { name: { map, normal, rough?, alpha? } } with webp buffers
//   meshes: [{ part, mat, lods: [ratio or index array] }]
export async function write(file, base, { bones = [], mats, meshes, extras = {} }) {
  const doc = base.doc, r = doc.getRoot(), buf = r.listBuffers()[0], old = r.listMeshes(); for (const a of r.listAnimations()) a.dispose();
  const node = r.listNodes().find(n => n.getMesh()); node.setMesh(null).setSkin(null); for (const m of old) { for (const p of m.listPrimitives()) { for (const t of p.listTargets()) t.dispose(); p.dispose(); } m.dispose(); } for (const s of r.listSkins()) s.dispose(); for (const m of r.listMaterials()) m.dispose(); for (const t of r.listTextures()) t.dispose();
  const byName = Object.fromEntries(r.listNodes().map(n => [n.getName(), n])), world = { ...base.world };
  for (const b of bones) { const pw = world[b.parent], l = mulP(inv(pw), ...b.at), n = doc.createNode(b.name).setTranslation(l); byName[b.parent].addChild(n); byName[b.name] = n; world[b.name] = n.getWorldMatrix(); }
  const used = [...base.names, ...bones.map(b => b.name)], ji = Object.fromEntries(used.map((n, i) => [n, i])), ib = new Float32Array(used.length * 16); used.forEach((n, i) => ib.set(inv(world[n]), i * 16));
  const skin = doc.createSkin('lead').setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(ib).setBuffer(buf)); for (const n of used) skin.addJoint(byName[n]);
  const M = {}; for (const [k, m] of Object.entries(mats)) {
    const t = (n, b, mt = 'image/webp') => doc.createTexture(k + n).setImage(new Uint8Array(b)).setMimeType(mt);
    M[k] = doc.createMaterial(k).setBaseColorTexture(t('', m.map)).setMetallicFactor(m.metal ? 1 : 0).setRoughnessFactor(m.rough ?? 0.85); if (m.normal) M[k].setNormalTexture(t('_normal', m.normal)); if (m.mr) { M[k].setMetallicRoughnessTexture(t('_mr', m.mr)).setRoughnessFactor(1).setMetallicFactor(1); }
    if (m.alpha) M[k].setAlphaMode('MASK').setAlphaCutoff(m.alpha); if (m.two || m.alpha) M[k].setDoubleSided(true);
  }
  const { EXTTextureWebP } = await import('@gltf-transform/extensions'); doc.createExtension(EXTTextureWebP).setRequired(true);
  const scene = r.listScenes()[0], acc = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf), rows = [];
  const lodIdx = [];
  for (const { part, mat, lods = [] } of meshes) {
    const J = Uint8Array.from(part.J, n => ji[n]), pr = doc.createPrimitive().setMaterial(M[mat]).setAttribute('POSITION', acc('VEC3', Float32Array.from(part.P))).setAttribute('NORMAL', acc('VEC3', Float32Array.from(part.N))).setAttribute('TEXCOORD_0', acc('VEC2', Float32Array.from(part.UV))).setAttribute('JOINTS_0', acc('VEC4', J)).setAttribute('WEIGHTS_0', acc('VEC4', Float32Array.from(part.W)));
    if (part.J.some(n => ji[n] == null)) throw Error('no bone ' + part.J.find(n => ji[n] == null));
    const levels = [Uint32Array.from(part.I), ...lods.map(l => typeof l === 'number' ? thin(part, l, 0.05) : Uint32Array.from(l))], all = new Uint16Array(levels.reduce((a, l) => a + l.length, 0)); let o = 0; const ranges = levels.map(l => { all.set(l, o); o += l.length; return [o - l.length, l.length]; });
    pr.setIndices(acc('SCALAR', all)); const me = doc.createMesh(part.name).addPrimitive(pr), ex = { lods: ranges }; if (part.T) { const keys = Object.keys(part.T); for (const k of keys) pr.addTarget(doc.createPrimitiveTarget(k).setAttribute('POSITION', acc('VEC3', part.T[k]))); me.setWeights(keys.map(() => 0)); ex.targetNames = keys; }
    me.setExtras(ex); scene.addChild(doc.createNode(part.name).setMesh(me).setSkin(skin).setExtras(ex)); rows.push([part.name, mat, part.count, ...ranges.map(r => r[1] / 3)]); lodIdx.push(ranges);
  }
  scene.setExtras(extras); console.log('mesh, material, vertices, triangles by level'); console.table(rows);
  // packed small, but in the order given: the levels are stretches of one list (the usual 'meshopt' step would shuffle them)
  const { prune, quantize } = await import('@gltf-transform/functions'), { EXTMeshoptCompression } = await import('@gltf-transform/extensions'); await doc.transform(prune({ keepLeaves: true, keepAttributes: true, keepExtras: true }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 13, quantizeWeight: 8 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(file, doc); return rows;
}
