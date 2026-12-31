// One plain mesh in place of a thing of many parts, for when it is far off.
// A house of 40 materials or a jeep of 26 parts costs as many draws, and again in every shadow cascade, even at half
// a kilometre where it is a few dozen pixels (measured: 541 m away, one old house was 184 draws a frame). Beyond a
// distance the parts are hidden and this copy stands in: the same shape, each part in its picture's own colours.
import * as THREE from 'three';
import { LOAD } from './viewdist.js';
import { thin } from './weld.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const S = 64, shots = new Map(), _c = new THREE.Color(), _t = new THREE.Color(), _m = new THREE.Matrix4(), _inv = new THREE.Matrix4();
// a small copy of a texture's picture to read colours from: { px, avg }, or null if it cannot be read (compressed)
function shot(map) {
  if (!map?.image) return null;
  if (!shots.has(map)) {
    let r = null;
    try {
      const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(map.image, 0, 0, S, S);
      const px = g.getImageData(0, 0, S, S).data, a = [0, 0, 0]; let n = 0;
      for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 100) { _t.setRGB(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255, THREE.SRGBColorSpace); a[0] += _t.r; a[1] += _t.g; a[2] += _t.b; n++; }
      r = { px, avg: a.map(v => v / Math.max(1, n)), flip: map.flipY };
    } catch (e) { /* a picture the page may not read: the part keeps its plain colour */ }
    shots.set(map, r);
  }
  return shots.get(map);
}
// (thinned to what can be told apart from `at` metres: a third of a pixel at 900 lines)
// the parts under `root` that are drawn now, as one mesh in root's own space. keep(mesh): left out (lit windows)
// Things of one shape (thirty jeeps stand about, of ten shapes, each in a paint of its own) have the shape thinned once, and only the paint worked
// out for each: a jeep took a tenth of a second at the start of the game.
const made = new Map();
function shapeKey(parts, at) { let k = at.toFixed(1); for (const o of parts) { _m.multiplyMatrices(_inv, o.matrixWorld); k += '|' + o.geometry.uuid; for (let i = 0; i < 16; i++) k += ',' + Math.round(_m.elements[i] * 100); } return k; }
// the colour of a corner: its paint, its picture (or the average of it, where it is laid on again and again), its own
function painter(o, gr) {
  const mats = Array.isArray(o.material) ? o.material : [o.material], src = o.geometry, idx = src.index, U = src.attributes.uv, C = src.attributes.color, mat = mats[gr.materialIndex] || mats[0], sh = shot(mat.map); let tiled = !U;
  if (sh && U) for (let i = 0; i < gr.n && !tiled; i += 7) { const v = idx ? idx.getX(gr.start + i) : gr.start + i; tiled = U.getX(v) < -0.02 || U.getX(v) > 1.02 || U.getY(v) < -0.02 || U.getY(v) > 1.02; }
  return (i, out, k3) => {
    const v = idx ? idx.getX(gr.start + i) : gr.start + i; _c.copy(mat.color || _t.set('#888888'));
    if (sh && tiled) { _c.r *= sh.avg[0]; _c.g *= sh.avg[1]; _c.b *= sh.avg[2]; }
    else if (sh) { const x = Math.min(S - 1, Math.max(0, U.getX(v) * S | 0)), y0 = Math.min(S - 1, Math.max(0, U.getY(v) * S | 0)), k = ((sh.flip ? S - 1 - y0 : y0) * S + x) * 4; _t.setRGB(sh.px[k] / 255, sh.px[k + 1] / 255, sh.px[k + 2] / 255, THREE.SRGBColorSpace); _c.multiply(_t); }
    if (C && mat.vertexColors) { _c.r *= C.getX(v); _c.g *= C.getY(v); _c.b *= C.getZ(v); }
    out[k3] = _c.r; out[k3 + 1] = _c.g; out[k3 + 2] = _c.b;
  };
}
function farMesh(root, parts, name, at) {
  root.updateWorldMatrix(true, true); _inv.copy(root.matrixWorld).invert(); const key = shapeKey(parts, at), had = made.get(key), runs = []; let total = 0;
  for (const o of parts) {
    const src = o.geometry, all = (src.index || src.attributes.position).count; if (!src.attributes.normal) continue;
    for (const q of Array.isArray(o.material) && src.groups.length ? src.groups : [{ start: 0, count: all, materialIndex: 0 }]) { const gr = { start: q.start, materialIndex: q.materialIndex, n: Math.min(q.count, all - q.start) }; if (gr.n > 0) { runs.push({ o, gr, at: total, paint: painter(o, gr) }); total += gr.n; } }
  }
  if (!runs.length) return null; let g;
  if (had) {
    const F = had.from, col = new Float32Array(F.length * 3); for (let i = 0; i < F.length; i++) { let a = 0, b = runs.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (runs[m].at <= F[i]) a = m; else b = m - 1; } runs[a].paint(F[i] - runs[a].at, col, i * 3); }
    g = new THREE.BufferGeometry(); g.setIndex(had.g.index); g.setAttribute('position', had.g.attributes.position); g.setAttribute('normal', had.g.attributes.normal); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  } else {
    const geos = runs.map(({ o, gr, paint }) => {
      const src = o.geometry, idx = src.index, P = src.attributes.position, N = src.attributes.normal, n = gr.n, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const v = idx ? idx.getX(gr.start + i) : gr.start + i; pos[i * 3] = P.getX(v); pos[i * 3 + 1] = P.getY(v); pos[i * 3 + 2] = P.getZ(v); nor[i * 3] = N.getX(v); nor[i * 3 + 1] = N.getY(v); nor[i * 3 + 2] = N.getZ(v); paint(i, col, i * 3); }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); q.setAttribute('color', new THREE.BufferAttribute(col, 3)); q.applyMatrix4(_m.multiplyMatrices(_inv, o.matrixWorld)); return q;
    });
    g = thin(mergeGeometries(geos), at * 0.0004); geos.forEach(q => q.dispose()); if (g.from) made.set(key, { g, from: g.from });
  }
  const m = new THREE.Mesh(g, name === 'houses' ? farMat : farMoving); m.name = name; m.castShadow = m.receiveShadow = true; m.visible = false; return m;
}
const farMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), farMoving = farMat.clone();   // (houses fall in when they are bombed, ruins.js; what drives about must not share their material)
const shown = (o, root) => { for (let q = o; q && q !== root; q = q.parent) if (!q.visible) return false; return true; };

/* Gives `root` a far copy. skip: children that keep being drawn at any distance (a body that moves, steam).
   Returns { update(d) }: call it with the distance to the camera; `at` is where the change comes, with an 8% band so
   standing on the line does not flicker. shadowAt: beyond it the parts throw no shadow of their own. */
export function farCopy(root, { at = 60, shadowAt = 1e9, skip = [], name = 'houses' } = {}) {
  const parts = [], lit = [];
  root.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || !shown(o, root)) return;
    for (let q = o; q && q !== root; q = q.parent) if (skip.includes(q)) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (m.emissive && m.emissive.getHex() && !m.emissiveMap) lit.push(o); else parts.push(o);
  });
  const far = farMesh(root, parts, name, at); if (far) root.add(far);
  const cast = parts.filter(p => p.castShadow); let isFar = false, sh = true;
  // (hidden by a layer nothing draws, not by `visible`: the game itself opens, closes and hides some of these parts)
  const was = parts.map(p => p.layers.mask);
  return {
    far, parts,
    // (for the lake's mirror: the far copy, whatever the distance, and back)
    mirror(on) { if (isFar || !far) return; far.visible = on; for (let i = 0; i < parts.length; i++) parts[i].layers.mask = on ? 0 : was[i]; },
    update(d) {
      const a = at * LOAD.far, f = !!far && d > (isFar ? a * 0.92 : a);
      if (f !== isFar) { isFar = f; far.visible = f; parts.forEach((p, i) => { p.layers.mask = f ? 0 : was[i]; }); }
      const s = d < (sh ? shadowAt * 1.08 : shadowAt); if (s !== sh) { sh = s; for (const p of cast) p.castShadow = s; }
    },
  };
}
