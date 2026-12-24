// A rounder body from a coarse one: every triangle becomes four, the new corners pushed out along the curve that the
// normals describe (Phong tessellation), so the outline of a head or a shoulder is no longer a row of straight edges.
// Keeps the texture places, the bones' weights and the face shapes. For the one body that is looked at all day.
import * as THREE from 'three';

const read = (a, i, n, out) => { for (let k = 0; k < n; k++) out[k] = a.getComponent(i, k); return out; };
// (bulge 0.5 puts the new corner exactly on a circle through both ends)
export function smoothSkin(geo, bulge = 0.5) {
  const n = geo.attributes.position.count, src = geo.index.array, A = geo.attributes;
  // one normal per place (vertices are doubled at texture seams): both sides of a seam must move alike, or it opens
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), v = [0, 0, 0, 0], sums = new Map(), keyOf = new Array(n);
  let lo = 1e9, hi = -1e9;
  for (let i = 0; i < n; i++) { read(A.position, i, 3, v); P.set(v.slice(0, 3), i * 3); lo = Math.min(lo, v[1]); hi = Math.max(hi, v[1]); }
  const q = 20000 / Math.max(hi - lo, 1e-6);
  for (let i = 0; i < n; i++) {
    const key = keyOf[i] = Math.round(P[i * 3] * q) + ',' + Math.round(P[i * 3 + 1] * q) + ',' + Math.round(P[i * 3 + 2] * q);
    const s = sums.get(key) || [0, 0, 0]; read(A.normal, i, 3, v); s[0] += v[0]; s[1] += v[1]; s[2] += v[2]; sums.set(key, s);
  }
  for (let i = 0; i < n; i++) { const s = sums.get(keyOf[i]), l = Math.hypot(...s) || 1; for (let k = 0; k < 3; k++) N[i * 3 + k] = s[k] / l; }
  // an edge that belongs to one triangle only is a border (a cuff, the neck where head meets body): it stays straight
  const uses = new Map(), pk = (a, b) => keyOf[a] < keyOf[b] ? keyOf[a] + '|' + keyOf[b] : keyOf[b] + '|' + keyOf[a];
  for (let t = 0; t < src.length; t += 3) for (let e = 0; e < 3; e++) { const k = pk(src[t + e], src[t + (e + 1) % 3]); uses.set(k, (uses.get(k) || 0) + 1); }
  const mids = new Map(), pairs = [], mid = (a, b) => { const k = a < b ? a * n + b : b * n + a; let m = mids.get(k); if (m == null) { m = n + pairs.length; mids.set(k, m); pairs.push([a, b]); } return m; };
  const idx = new Uint32Array(src.length * 4); let w = 0;
  for (let t = 0; t < src.length; t += 3) {
    const a = src[t], b = src[t + 1], c = src[t + 2], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    for (const x of [a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca]) idx[w++] = x;
  }
  const total = n + pairs.length, out = new THREE.BufferGeometry(); out.setIndex(new THREE.BufferAttribute(idx, 1));
  const a4 = [0, 0, 0, 0], b4 = [0, 0, 0, 0];
  const blend = (at, unit) => {   // halfway between the two ends
    const s = at.itemSize, d = new Float32Array(total * s);
    for (let i = 0; i < n; i++) { read(at, i, s, a4); for (let k = 0; k < s; k++) d[i * s + k] = a4[k]; }
    pairs.forEach(([a, b], j) => { read(at, a, s, a4); read(at, b, s, b4); let l = 0; for (let k = 0; k < s; k++) { a4[k] = (a4[k] + b4[k]) / 2; l += a4[k] * a4[k]; } l = unit ? 1 / (Math.sqrt(l) || 1) : 1; for (let k = 0; k < s; k++) d[(n + j) * s + k] = a4[k] * l; });
    return new THREE.BufferAttribute(d, s);
  };
  for (const [name, at] of Object.entries(A)) if (!/^skin|^tangent$/.test(name)) out.setAttribute(name, blend(at, name === 'normal'));
  const pos = out.attributes.position.array;
  pairs.forEach(([a, b], j) => {
    if (uses.get(pk(a, b)) < 2) return;
    let da = 0, db = 0; for (let k = 0; k < 3; k++) { const h = (P[b * 3 + k] - P[a * 3 + k]) / 2; da += h * N[a * 3 + k]; db -= h * N[b * 3 + k]; }
    for (let k = 0; k < 3; k++) pos[(n + j) * 3 + k] -= bulge / 2 * (da * N[a * 3 + k] + db * N[b * 3 + k]);
  });
  // the bones: the four that pull hardest on either end
  const si = new Uint16Array(total * 4), sw = new Float32Array(total * 4), I4 = [0, 0, 0, 0], W4 = [0, 0, 0, 0];
  const put = (i, m) => { const e = [...m].sort((x, y) => y[1] - x[1]).slice(0, 4), s = e.reduce((x, y) => x + y[1], 0) || 1; e.forEach(([b, x], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = x / s; }); };
  const add = (m, i) => { read(A.skinIndex, i, 4, I4); read(A.skinWeight, i, 4, W4); for (let k = 0; k < 4; k++) if (W4[k] > 0) m.set(I4[k], (m.get(I4[k]) || 0) + W4[k]); return m; };
  for (let i = 0; i < n; i++) put(i, add(new Map(), i));
  pairs.forEach(([a, b], j) => put(n + j, add(add(new Map(), a), b)));
  out.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); out.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  for (const [name, list] of Object.entries(geo.morphAttributes)) out.morphAttributes[name] = list.map(at => blend(at, false));
  out.morphTargetsRelative = geo.morphTargetsRelative; return out;
}
