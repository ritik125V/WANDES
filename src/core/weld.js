// Shapes with fewer points to work out.
// weld: corners that are the same in every way are kept once. Merged boxes and posts came with three corners for every
// triangle, and the graphics chip works each one out again, in the view and in every shadow map.
// thin: also fewer triangles, for copies that are only seen from afar. The far copy of one jeep had 296,000 corners.
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';
let ready = false; MeshoptSimplifier.ready?.then(() => { ready = true; });

export function weld(g) {
  if (g.index || g.morphAttributes?.position) return g;
  const names = Object.keys(g.attributes), n = g.attributes.position.count, words = [];
  for (const k of names) {
    const a = g.attributes[k]; if (a.isInterleavedBufferAttribute) return g;
    const bytes = a.array.BYTES_PER_ELEMENT * a.itemSize; if (bytes % 4 || a.array.byteOffset % 4) return g;
    if (a.array instanceof Float32Array) for (let i = 0; i < a.array.length; i++) a.array[i] += 0;   // (-0 is 0)
    words.push([new Uint32Array(a.array.buffer, a.array.byteOffset, n * bytes / 4), bytes / 4]);
  }
  let size = 1; while (size < n * 2) size *= 2;
  const table = new Int32Array(size).fill(-1), keep = new Uint32Array(n), idx = n > 65535 ? new Uint32Array(n) : new Uint16Array(n); let m = 0;
  for (let i = 0; i < n; i++) {
    let h = 2166136261; for (const [w, s] of words) for (let k = i * s; k < i * s + s; k++) { h = Math.imul(h ^ w[k], 16777619); h ^= h >>> 15; }
    let p = (h >>> 0) & (size - 1);
    for (;; p = (p + 1) & (size - 1)) {
      const j = table[p]; if (j < 0) { table[p] = m; keep[m] = i; idx[i] = m++; break; }
      const o = keep[j]; let same = true;
      for (const [w, s] of words) { for (let k = 0; k < s; k++) if (w[o * s + k] !== w[i * s + k]) { same = false; break; } if (!same) break; }
      if (same) { idx[i] = j; break; }
    }
  }
  const out = new THREE.BufferGeometry();
  for (const k of names) { const a = g.attributes[k], s = a.itemSize, b = new a.array.constructor(m * s); for (let i = 0; i < m; i++) for (let c = 0; c < s; c++) b[i * s + c] = a.array[keep[i] * s + c]; out.setAttribute(k, new THREE.BufferAttribute(b, s, a.normalized)); }
  out.setIndex(new THREE.BufferAttribute(idx, 1)); out.groups = g.groups; out.from = keep.slice(0, m); g.dispose(); return out;   // (from: which of the old corners each one was)
}

// err: how far, in metres, the new surface may lie from the old one
export function thin(g, err) {
  g = weld(g); if (!ready || !g.index || g.index.count < 600) return g;
  const pos = g.attributes.position.array, was = Uint32Array.from(g.index.array);
  const [ix] = MeshoptSimplifier.simplify(was, pos, 3, 0, err, ['ErrorAbsolute', 'Permissive', 'Prune']);
  if (!ix.length || ix.length >= was.length) return g;
  // (only the corners still in use)
  const map = new Int32Array(g.attributes.position.count).fill(-1); let m = 0; const old = [];
  const idx = ix.map(i => { if (map[i] < 0) { map[i] = m++; old.push(i); } return map[i]; }), out = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) { const s = a.itemSize, b = new a.array.constructor(m * s); old.forEach((i, j) => { for (let c = 0; c < s; c++) b[j * s + c] = a.array[i * s + c]; }); out.setAttribute(k, new THREE.BufferAttribute(b, s, a.normalized)); }
  out.setIndex(new THREE.BufferAttribute(m > 65535 ? idx : Uint16Array.from(idx), 1)); out.from = Uint32Array.from(old, i => g.from ? g.from[i] : i); g.dispose(); return out;
}

// the order of a square grid's triangles, in bands 14 wide, so a row's points are still at hand for the next row
export function bands(n, quad) { for (let c = 0; c < n; c += 14) for (let j = 0; j < n; j++) for (let i = c; i < Math.min(c + 14, n); i++) quad(j, i); }
