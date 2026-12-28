// The houses of the country about 1970, put together from parts: no two alike, each town with a character of its own.
// Every house rolls its own dice (from where it stands), so it is the same in every game and for everyone in a room.
//   walls    stone | lime over stone | timber frame and lime | squared logs over stone
//   roof     slates or wooden shingles; ridge along the street or gable to it; one or two pitches; a dormer; chimneys
//   front    a hood on brackets, a balcony, nothing; shutters painted, faded or bare; flower boxes, a climber, firewood
//   age      0 (kept up) .. 1 (let go): paler paint, patched plaster, moss on the slates, a shutter gone
// Everything goes into the town's own kit (town.js: one texture array, a draw or two), so a part costs triangles only.
// heritage.js has the finer parts (slates laid one by one, carved doors) that Hollowford's oldest houses are made of.
import * as THREE from 'three';
import { rng } from '../core/math.js';
import { sprig } from './sprig.js';
import { solids } from './homes.js';
import { borrow, beam, jit, props, painted, shopFront, shopShell, WAY, WOOD as OLDWOOD } from './heritage.js';

// timber out of doors: weathered brown and silver, not the near-black of the carved old houses
export const WOOD = { ...OLDWOOD, dark: '#7f776b', mid: '#9c9282', grey: '#a5a19a', pale: '#b9ae9a' };
export const STONES = ['#c4bcae', '#b5ab9b', '#a9a69e', '#c2b096', '#9f978a'], LIMES = ['#e9e0cc', '#dccba6', '#e2d3b4', '#d9c9b0', '#e6dfd2', '#cfc0a2'], PAINTS = ['#6f948b', '#7d95a6', '#a8664a', '#8f4f44', '#87966a', '#b8a276', '#9a7f66', '#5c7c92', '#c9bb98', '#6d7f5c'];
// what each town leans to: [stone, lime, frame, log], the roof's pitch, storeys above the street [1, 2, 3], shingles for slates
const TOWNS = {
  Nainital: { walls: [2, 4, 5, 0], pitch: [0.66, 0.86], up: [2, 6, 3], shingle: 0.2, gable: 0.45, balcony: 0.35 },   // the lake town: tall, limed, framed in timber
  Sankri: { walls: [5, 2, 0, 1], pitch: [0.44, 0.6], up: [3, 5, 0], shingle: 0.1, gable: 0.2, balcony: 0.6 },   // the village at the road's end: stone and slate
  Meghtal: { walls: [2, 2, 1, 6], pitch: [0.6, 0.78], up: [4, 6, 0], shingle: 0.75, gable: 0.55, balcony: 0.5 },   // high up: logs and shingles
  Wrenfield: { walls: [1, 6, 4, 0], pitch: [0.5, 0.66], up: [4, 5, 0], shingle: 0.3, gable: 0.4, balcony: 0.2 },   // the meadows: low, limed, framed
  Blackthorn: { walls: [5, 0, 0, 6], pitch: [0.6, 0.8], up: [3, 6, 0], shingle: 0.8, gable: 0.6, balcony: 0.45 },   // the wild side: dark logs on stone
  Cedarfell: { walls: [2, 1, 2, 7], pitch: [0.7, 0.9], up: [6, 3, 0], shingle: 0.9, gable: 0.7, balcony: 0.3 },   // the forest's edge: low, steep, all of it cut from the trees round about
};
let T = null, R = Math.random;
export const pick = a => a[Math.min(a.length - 1, R() * a.length | 0)];
export const weigh = w => { let r = R() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return i; return w.length - 1; };
export const mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
export const BX = (mat, c, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0, s = 0.9) => T.box(mat, c, w, h, d, x, y, z, ry, rx, rz, s);

/** a slab of roof or awning from four corners (A, B along the eaves; C, D along the ridge, C over B), t thick */
export function slab(tools, mat, c, A, B, C, D, t, s = 0.7, far = true) {
  const P = [], N = [], U = [], v = a => new THREE.Vector3(...a), a = v(A), b = v(B), cc = v(C), d = v(D), n = b.clone().sub(a).cross(d.clone().sub(a)).normalize(); if (n.y < 0) n.negate();
  const e = b.clone().sub(a).normalize(), up = n.clone().cross(e).normalize(), q = (w, x, y, z, nn) => { const uv = p => [p.dot(e) * s, p.dot(up) * s]; const f = x.clone().sub(w).cross(y.clone().sub(w)); const o = f.dot(nn) >= 0 ? [w, x, y, w, y, z] : [w, y, x, w, z, y]; for (const p of o) { P.push(p.x, p.y, p.z); N.push(nn.x, nn.y, nn.z); U.push(...uv(p)); } };
  const lo = p => p.clone().addScaledVector(n, -t), [a2, b2, c2, d2] = [a, b, cc, d].map(lo), out = (p, r) => { const m = p.clone().add(r).multiplyScalar(0.5).sub(a.clone().add(b).add(cc).add(d).multiplyScalar(0.25)); m.addScaledVector(n, -m.dot(n)); return m.normalize(); };
  q(a, b, cc, d, n); q(a2, b2, c2, d2, n.clone().negate()); q(a, b, b2, a2, out(a, b)); q(b, cc, c2, b2, out(b, cc)); q(cc, d, d2, c2, out(cc, d)); q(d, a, a2, d2, out(d, a));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  (far ? tools.putBase : tools.put)(mat, g, tools.L(0, 0, 0), c);
}

/* ---- openings ---- */
// a small-paned window in a deep frame, its shutters folded back (one may be missing)
export function pane(x, y, z, ry, { w = 0.72, h = 1.0, lit = false, paint, frame = WOOD.dark, box = false, shut = true }) {
  const c = Math.cos(ry), s = Math.sin(ry), put = (mat, col, bw, bh, bd, u, v, d, a = 0) => BX(mat, col, bw, bh, bd, x + c * u + s * d, y + v, z - s * u + c * d, ry + a);
  put('wood', frame, w + 0.2, h + 0.2, 0.09, 0, 0, 0.01); put(lit ? 'glassLit' : 'glass', '#ffffff', w, h, 0.03, 0, 0, 0.05);
  put('wood', frame, 0.045, h, 0.04, 0, 0, 0.075); put('wood', frame, w, 0.035, 0.036, 0, h * 0.17, 0.075); put('stone', '#a9a294', w + 0.36, 0.08, 0.2, 0, -h / 2 - 0.13, 0.08); put('wood', frame, w + 0.4, 0.13, 0.12, 0, h / 2 + 0.15, 0.05);
  if (shut) for (const e of [-1, 1]) if (R() < 0.97 - age * 0.12) put('wood', jit(paint, 0.1), w / 2 + 0.03, h + 0.04, 0.035, e * (w * 0.75 + 0.1), 0, 0.09, -e * (0.1 + R() * 0.12));
  if (box) { put('wood', WOOD.mid, w + 0.1, 0.16, 0.18, 0, -h / 2 - 0.02, 0.22); for (let k = 0; k < 7; k++) T.put('leaf', sprig(R, 0.085 + R() * 0.04, 9), T.L(x + c * (-w / 2 + k * w / 6) + s * 0.24, y - h / 2 + 0.1 + R() * 0.05, z - s * (-w / 2 + k * w / 6) + c * 0.24), k % 2 ? '#4f6b34' : pick(['#b5472f', '#c9a032', '#a85a7a', '#d9cdb4'])); }
}
// a plank door under a hood, one of three kinds
function doorway(z, B, paint, kind) {
  const w = 0.98, h = 1.98; for (let k = 0; k < 5; k++) beam(jit(paint, 0.14), w / 5 - 0.008, h, 0.05, -w / 2 + (k + 0.5) * w / 5, B + h / 2, z + 0.03); for (const v of [0.32, 1.62]) beam(WOOD.dark, w - 0.08, 0.1, 0.03, 0, B + v, z + 0.065); T.cyl('metal', '#3c3a34', 0.03, 0.03, 0.03, 0.36, B + 1.02, z + 0.085, 8, true, Math.PI / 2);
  for (const e of [-1, 1]) beam(WOOD.dark, 0.13, h + 0.1, 0.16, e * (w / 2 + 0.065), B + h / 2 + 0.05, z + 0.04); beam(WOOD.dark, w + 0.5, 0.18, 0.2, 0, B + h + 0.13, z + 0.05); T.bbox('stone', '#b2ab9d', 1.5, 0.16, 0.7, 0, B - 0.06, z + 0.35, 0, 0, 0, 0.7);
  if (kind === 0) { slab(T, 'slate', '#8f8c86', [-0.95, B + h + 0.32, z + 0.85], [0.95, B + h + 0.32, z + 0.85], [0.95, B + h + 0.72, z], [-0.95, B + h + 0.72, z], 0.06, 0.7, false); for (const e of [-1, 1]) { beam(WOOD.dark, 0.09, 0.09, 0.95, e * 0.8, B + h + 0.14, z + 0.38, 0, -0.72); } }
  else if (kind === 1) for (const s of [-1, 1]) { slab(T, 'slate', '#8f8c86', [s * 0.95, B + h + 0.3, z], [s * 0.95, B + h + 0.3, z + 0.8], [0, B + h + 0.85, z + 0.8], [0, B + h + 0.85, z], 0.06, 0.7, false); beam(WOOD.dark, 0.09, 0.09, 0.85, s * 0.72, B + h + 0.1, z + 0.36, 0, -0.75); }
  props.lantern(w / 2 + 0.34, B + 1.72, z + 0.2, 0.42); BX('metal', '#3a3830', 0.02, 0.02, 0.24, w / 2 + 0.34, B + 2.03, z + 0.1);
}
export function gallery(bw, z, y, h) {   // a plain balcony: a deck on beam ends, a rail, posts to the eaves
  const c = jit(WOOD.dark), n = Math.max(2, Math.round(bw / 1.7)); T.bbox('wood', WOOD.mid, bw, 0.08, 0.98, 0, y, z + 0.49, 0, 0, 0, 0.8); for (let k = 0; k <= n; k++) { const x = -bw / 2 + 0.06 + k * (bw - 0.12) / n; beam(c, 0.12, 0.14, 1.05, x, y - 0.1, z + 0.52); beam(c, 0.1, h, 0.1, x, y + h / 2, z + 0.92); }
  beam(c, bw, 0.08, 0.1, 0, y + 0.94, z + 0.92); beam(c, bw, 0.05, 0.06, 0, y + 0.16, z + 0.92); const kind = R(); for (let k = 0, st = kind < 0.5 ? 0.2 : 0.3; k < bw / st; k++) BX('wood', WOOD.mid, kind < 0.5 ? 0.09 : 0.05, 0.74, 0.025, -bw / 2 + 0.1 + k * st, y + 0.55, z + 0.92); for (const e of [-1, 1]) for (const v of [0.94, 0.5]) beam(c, 0.06, 0.06, 0.9, e * (bw / 2 - 0.05), y + v, z + 0.47);
}

/* ---- the roof ---- */
let age = 0;
/** (homes.js builds with these parts too: its tools, its dice, how old the house is) */
export const lendParts = (tools, dice, old) => { T = tools; R = dice; age = old; borrow(tools, dice); };
// u runs along the ridge, v across it; gable: the ridge runs out to the street
export function roofOver(W, D, H, { pitch, gable, mat, wall, wmat, frame, stack = true }) {
  const LU = gable ? D : W, LV = gable ? W : D, ov = 0.55, ou = 0.45, rise = LV / 2 * Math.tan(pitch), at = (u, y, v) => gable ? [v, y, u] : [u, y, v], c = mat === 'slate' ? jit(mix('#8f8c86', '#6f7660', age * 0.5), 0.12) : jit(mix('#918a7c', '#73756c', age * 0.6), 0.14), m = mat === 'slate' ? 'slate' : 'wood', drop = ov * Math.tan(pitch), top = H + rise + 0.06;
  for (const s of [1, -1]) {
    const lo = [H - drop + 0.06, s * (LV / 2 + ov)], A = at(-LU / 2 - ou, ...lo), B = at(LU / 2 + ou, ...lo), C = at(LU / 2 + ou, top, 0), E = at(-LU / 2 - ou, top, 0); slab(T, m, c, A, B, C, E, 0.09, mat === 'slate' ? 0.75 : 1.2);
    // courses: thin rows that catch the light and break the edge (the first ones thicker)
    const n = Math.floor((LV / 2 + ov) / Math.cos(pitch) / 0.55); for (let k = 0; k < n; k++) { const f = (k + 0.02) / n, y = lo[0] + (top - lo[0]) * f, v = lo[1] * (1 - f), sl = 0.09, dy = Math.sin(pitch) * sl, dv = -s * Math.cos(pitch) * sl; const u0 = -LU / 2 - ou - R() * 0.05, u1 = LU / 2 + ou + R() * 0.05, up = 0.03 * (k ? 1 : 1.6); slab(T, m, jit(c, 0.22), at(u0, y + up, v), at(u1, y + up, v), at(u1, y + dy + up * 0.6, v + dv), at(u0, y + dy + up * 0.6, v + dv), 0.03, 0.75, false); }
    for (const e of [-1, 1]) { const u = e * (LU / 2 + ou - 0.05), a = at(u, H - drop - 0.06, s * (LV / 2 + ov)), b = at(u, top - 0.12, 0), len = Math.hypot(LV / 2 + ov, top - H + drop); const mx = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; if (gable) beam(WOOD.dark, len, 0.18, 0.07, mx[0], mx[1], mx[2], 0, 0, -s * pitch); else beam(WOOD.dark, 0.07, 0.18, len, mx[0], mx[1], mx[2], 0, s * pitch); }
    if (R() < age * 1.2) for (let k = 0; k < 6 + age * 12; k++) { const f = R() * 0.8, u = (R() - 0.5) * LU; const p = at(u, lo[0] + (top - lo[0]) * f + 0.05, lo[1] * (1 - f)); T.put('leaf', new THREE.IcosahedronGeometry(0.07 + R() * 0.08, 1).scale(1.3, 0.25, 1.1), T.L(...p, gable ? 0 : s * pitch, 0, gable ? -s * pitch : 0), pick(['#3f4a26', '#4a5230', '#38432a'])); }
  }
  for (const s of [1, -1]) { const p = at(s * LU / 2, H, 0); T.gable(wmat, wall, LV, rise, p[0], p[1], p[2], gable ? (s > 0 ? 0 : Math.PI) : Math.PI / 2 * s); }
  if (frame) for (const s of [1, -1]) {   // the gable's own timbers: the tie, a king post, struts under the slope
    const u = s * (LU / 2 + 0.015), c = jit(WOOD.dark, 0.2), bar = (w, h, v, y, a = 0) => { const p = at(u, y, v); if (gable) beam(c, w, h, 0.07, ...p, 0, 0, a); else beam(c, 0.07, h, w, ...p, 0, -a); };
    bar(LV, 0.16, 0, H + 0.02); bar(0.15, rise - 0.15, 0, H + rise / 2); bar(LV * 0.5, 0.13, 0, H + rise * 0.5); for (const e of [1, -1]) { bar(0.13, rise * 0.5, e * LV * 0.25, H + rise * 0.25); }
  }
  for (let k = 0, n = Math.ceil((LU + 2 * ou) / 0.6); k < n; k++) { const p = at(-LU / 2 - ou + (k + 0.5) * (LU + 2 * ou) / n, top + 0.03, 0); BX(m, jit(c, 0.2), gable ? 0.34 : (LU + 2 * ou) / n - 0.01, 0.08, gable ? (LU + 2 * ou) / n - 0.01 : 0.34, ...p); }
  // a stack or two, of the wall's stone, a clay pot on each
  const stacks = !stack ? [] : R() < 0.3 ? [-0.32, 0.34] : [R() < 0.5 ? -0.32 : 0.32]; for (const u of stacks) { const h = 1.1 + R() * 0.7, p = at(u * LU, top - 0.3, (R() - 0.5) * 0.3); T.bbox('vstone', jit('#a69c8c', 0.15), 0.62, h + 0.5, 0.56, p[0], p[1] + h / 2, p[2], 0, 0, 0, 0.5); BX('stone', '#8f877a', 0.76, 0.09, 0.7, p[0], p[1] + h + 0.27, p[2]); T.cyl('plaster', '#a8694a', 0.13, 0.11, 0.34, p[0], p[1] + h + 0.48, p[2], 8, false); T.chimney?.(p[0], p[1] + h + 0.7, p[2]); }
  // a dormer in the street side of a steep roof
  if (stack && !gable && pitch > 0.6 && W > 5 && R() < 0.45) { const y = H + 0.15, z = LV / 2 - 0.55, w = 1.25, hh = 1.05; T.bbox('lime', wall, w, hh, 1.5, 0, y + hh / 2, z - 0.75, 0, 0, 0, 0.5); T.gable('lime', wall, w, 0.5, 0, y + hh, z, 0); for (const s of [1, -1]) slab(T, m, c, [s * (w / 2 + 0.2), y + hh - 0.14, z + 0.22], [s * (w / 2 + 0.2), y + hh - 0.14, z - 2], [0, y + hh + 0.56, z - 2], [0, y + hh + 0.56, z + 0.22], 0.06, 0.75); pane(0, y + hh * 0.52, z + 0.01, 0, { w: 0.6, h: 0.7, lit: R() < 0.4, paint: '#6e5a48', shut: false }); }
  return rise;
}

/* ---- the walls ---- */
function walls(kind, W, D, y, FH, wall, stone, first) {
  if (kind === 0) { T.bbox('vstone', stone, W, FH, D, 0, y + FH / 2, 0, 0, 0, 0, 0.42); }
  else if (kind === 3) { T.bbox('wood', wall, W, FH, D, 0, y + FH / 2, 0, 0, 0, 0, 0.6); for (let v = 0.14; v < FH; v += 0.28) { const c = jit(wall, 0.14); for (const s of [1, -1]) { T.bbox('wood', c, W + 0.28, 0.24, 0.12, 0, y + v, s * D / 2, 0, 0, 0, 0.8); T.bbox('wood', c, 0.12, 0.24, D + 0.28, s * W / 2, y + v + 0.02, 0, 0, 0, 0, 0.8); } } }
  else {
    T.bbox('lime', wall, W, FH, D, 0, y + FH / 2, 0, 0, 0, 0, 0.36);
    if (kind === 2) {   // posts, rails and braces showing in the lime
      const c = jit(WOOD.dark, 0.2), n = Math.max(2, Math.round(W / 1.55)), m = Math.max(2, Math.round(D / 1.7));
      for (const s of [1, -1]) { for (let k = 0; k <= n; k++) beam(c, 0.15, FH, 0.07, -W / 2 + k * W / n, y + FH / 2, s * (D / 2 + 0.015)); for (let k = 0; k <= m; k++) beam(c, 0.07, FH, 0.15, s * (W / 2 + 0.015), y + FH / 2, -D / 2 + k * D / m); beam(c, W, 0.13, 0.07, 0, y + 0.62, s * (D / 2 + 0.012)); beam(c, 0.07, 0.13, D, s * (W / 2 + 0.012), y + 0.62, 0);
        for (const e of [1, -1]) { const w = W / n, l = Math.hypot(w, FH - 0.7); beam(c, 0.12, l * 0.94, 0.06, e * (W / 2 - w / 2), y + 0.65 + (FH - 0.7) / 2, s * (D / 2 + 0.01), 0, 0, e * Math.atan2(w, FH - 0.7)); } }
    } else {   // quoins, and where the lime has come away the stone under it
      if (first || R() < 0.4) for (const sx of [1, -1]) for (const sz of [1, -1]) for (let v = 0.2, k = 0; v < FH; v += 0.4, k++) BX('stone', jit(stone, 0.2), k % 2 ? 0.5 : 0.34, 0.34, k % 2 ? 0.34 : 0.5, sx * (W / 2 - (k % 2 ? 0.23 : 0.15)), y + v, sz * (D / 2 - (k % 2 ? 0.15 : 0.23)), 0, 0, 0, 0.8);
      for (let k = 0; k < age * 5; k++) { const x = (R() - 0.5) * W * 0.8, v = 0.3 + R() * (FH - 0.8), w = 0.35 + R() * 0.7; T.box('vstone', stone, w, 0.25 + R() * 0.45, 0.03, x, y + v, D / 2 + 0.004, 0, 0, (R() - 0.5) * 0.3, 0.42); }
    }
  }
}
// a climber up a corner: leaves thick below, thinning out
function climber(x, z, h) { const n = 80; for (let k = 0; k < n; k++) { const t = Math.pow(R(), 1.3), w = (1 - t) * 0.75 + 0.15; T.put('leaf', sprig(R, 0.17 + R() * 0.1, 9).scale(1, 0.9, 0.55), T.L(x + (R() - 0.5) * 2 * w, t * h, z + 0.05, 0, R(), R()), pick(['#46602f', '#58713a', '#3c5228', '#6b7d3c'])); } }
const barrel = (x, y, z, k = 1) => { for (let i = 0; i < 3; i++) T.cyl('wood', jit('#7a5c42', 0.2), (i === 1 ? 0.27 : 0.23) * k, (i === 1 ? 0.27 : 0.23) * k, 0.24 * k, x, y + (0.12 + i * 0.24) * k, z, 10); for (const v of [0.2, 0.52]) T.cyl('metal', '#4a463c', 0.275 * k, 0.275 * k, 0.035, x, y + v * k, z, 10); };
export const yard = { barrel, climber };

/* ---- a house, whole ---- */
export function dwelling(tools, p, { W, D, FH, B, SD, K, gAt }) {
  T = tools; R = rng(1970 + Math.round(p.x * 13 + p.z * 7)); borrow(tools, R);
  const C = TOWNS[p.town] || TOWNS.Nainital, kind = weigh(C.walls), storeys = Math.max(K ? 2 : 1, weigh(C.up) + 1), H = B + storeys * FH, z = D / 2; age = R();
  const stone = jit(pick(STONES), 0.1), wall = kind === 3 ? jit(pick(['#978872', '#857a6a', '#a0907a', '#76706a']), 0.1) : jit(pick(LIMES), 0.08), paint = mix(pick(PAINTS), '#8d8272', age * 0.55), wmat = kind === 0 ? 'vstone' : kind === 3 ? 'wood' : 'lime', wcol = kind === 0 ? stone : wall;
  T.bbox('vstone', mix(stone, '#8f877a', 0.4), W + 0.5, B + 3, D + 0.5, 0, B - (B + 3) / 2, 0, 0, 0, 0, 0.45);
  // down the slope behind: the house goes on below the street, in stone
  let below = 0; { const gb = Math.min(gAt(0, -D / 2 - 1.2), gAt(-W / 3, -D / 2 - 1.2), gAt(W / 3, -D / 2 - 1.2)) - p.y; if (gb < -2.4) below = Math.min(3, Math.floor((-gb + 0.6) / FH)); } const y0 = -below * FH;
  if (below) { T.bbox('vstone', stone, W, below * FH + 0.02, D, 0, y0 / 2, 0, 0, 0, 0, 0.42); for (let f = 1; f <= below; f++) for (const s of [-1, 1]) pane(s * W * 0.25, -f * FH + 1.5, -z - 0.01, Math.PI, { w: 0.55, h: 0.75, paint, lit: R() < 0.3 }); }
  // the ground floor: stone under timber and log, and open in front for a shop
  const low = kind === 1 && R() < 0.5 ? 1 : 0, lowMat = low ? 'lime' : 'vstone', lowCol = low ? wall : stone;
  if (K) {
    T.bbox('vstone', stone, W, B, D, 0, B / 2, 0, 0, 0, 0, 0.42); shopShell(T, lowMat, lowCol, W, D, B, FH);
  } else { T.bbox('vstone', stone, W, B, D, 0, B / 2, 0, 0, 0, 0, 0.42); walls(low, W, D, B, FH, wall, stone, true); }
  for (let f = 1; f < storeys; f++) { walls(kind, W, D, B + f * FH, FH, wall, stone, false); const c = jit(WOOD.dark, 0.2); for (const s of [1, -1]) { beam(c, W + 0.18, 0.18, 0.12, 0, B + f * FH, s * (z + 0.01)); beam(c, 0.12, 0.18, D + 0.18, s * (W / 2 + 0.01), B + f * FH, 0); } }
  const gable = W < D * 1.35 && R() < C.gable, pitch = (C.pitch[0] + R() * (C.pitch[1] - C.pitch[0])) * (gable ? 0.95 : 1), rise = roofOver(W, D, H, { pitch, gable, mat: R() < C.shingle ? 'shingle' : 'slate', wall: wcol, wmat, frame: kind === 2 && storeys > 1 });
  if (gable && rise > 1.7) { pane(0, H + rise * 0.34, z + 0.01, 0, { w: 0.5, h: 0.65, lit: R() < 0.3, paint, shut: false }); }
  // the openings
  const flowers = R() < 0.4 - age * 0.25, n = Math.max(2, Math.floor(W / 2.1)), balc = storeys > 1 && R() < C.balcony, bw = K ? W - 0.5 : W * (R() < 0.5 ? 0.96 : 0.62);
  for (let f = 0; f < storeys; f++) {
    const y = B + f * FH + 1.5; for (let k = 0; k < n; k++) { const x = -W / 2 + (k + 0.5) * W / n; if (f === 0 && (K || Math.abs(x) < 1.35)) continue; if (balc && f === 1 && Math.abs(x) < 0.6) continue; pane(x, y, z + 0.01, 0, { lit: R() < 0.45, paint, box: flowers && !(balc && f === 1), h: f === storeys - 1 && storeys > 2 ? 0.8 : 1 }); if (R() < 0.55) pane(x, y, -z - 0.01, Math.PI, { lit: R() < 0.3, paint, w: 0.6, h: 0.85 }); }
    const ns = Math.max(1, Math.floor(D / 3)); for (const s of [1, -1]) for (let k = 0; k < ns; k++) if (R() < 0.6) pane(s * (W / 2 + 0.01), y, -z + (k + 0.5) * D / ns, s * Math.PI / 2, { lit: R() < 0.35, paint, w: 0.6, h: 0.85 });
  }
  if (balc) { const y = B + FH; gallery(bw, z, y, storeys > 2 ? FH - 0.1 : FH - 0.35); for (const e of [-1, 1]) beam(paint, 0.4, 1.85, 0.05, e * 0.205, y + 0.98, z + 0.03); for (const e of [-1, 1]) beam(WOOD.dark, 0.11, 1.95, 0.12, e * 0.47, y + 1, z + 0.04); beam(WOOD.dark, 1.15, 0.13, 0.12, 0, y + 2.02, z + 0.04); if (R() < 0.4) props.washing(-bw * 0.42, bw * 0.05, y + 1.72, z + 0.7); }
  if (K) shopFront({ ...p, look: K.look }, K, W, D, B, FH, SD, balc);
  else {
    doorway(z, B, paint, balc ? 2 : weigh([4, 3, 1])); const s = R() < 0.5 ? 1 : -1, r = R();
    if (r < 0.35) props.wood(s * W * 0.33, B, z + 0.12, Math.min(1.5, W * 0.24), 5); else if (r < 0.6) { barrel(s * W * 0.34, B, z + 0.02, 0.9); props.basket(s * (W * 0.34 - 0.6), B, z + 0.1, 0.9); } else if (r < 0.85) { beam(WOOD.mid, 1.3, 0.06, 0.34, s * W * 0.31, B + 0.44, z + 0.12); for (const e of [-1, 1]) beam(WOOD.dark, 0.07, 0.42, 0.3, s * W * 0.31 + e * 0.5, B + 0.21, z + 0.12); props.pot(-s * W * 0.3, B, z + 0.08, 0.9); }
    if (R() < 0.3) climber(-s * (W / 2 - 0.35), z, 2 + R() * (H - 3)); if (R() < 0.35) for (let k = 0; k < 3; k++) props.string(-s * (0.95 + k * 0.4), B + FH - 0.3, z + (balc ? 0.9 : 0.12), 4, k % 2 ? 'chilli' : 'corn');
  }
  stairs(p, W, stone);
  if (K) solids(T, p, W, D, 0, WAY.w, WAY.h, H, { y0 }); else T.solidL(0, 0, W / 2 + 0.12, D / 2 + 0.12, 0, p.y + y0 - 3, p.y + H + 3, false, undefined, false);
  return H;
}
// steps up from the road, and the terrace they climb
export function stairs(p, W, stone) {
  const up = p.y - p.road; if (up <= 0.3) return; const n = Math.ceil(up / 0.2), sx = W / 2 - 0.2, st = Math.min(0.3, (W - 1) / n);
  for (let k = 0; k < n; k++) { const hk = (k + 1) * up / n + 0.3, u = sx - (n - 1 - k) * st - st / 2; T.bbox('vstone', mix(stone, '#a8a094', 0.4), st, hk - 0.06, 0.75, u, -up - 0.33 + hk / 2, p.hd + 0.975, 0, 0, 0, 0.45); BX('slate', jit('#b0aca2', 0.16), st + 0.05, 0.06, 0.82, u - 0.02, -up - 0.33 + hk, p.hd + 0.99, 0, 0, 0, 0.8); T.floorL(u, p.hd + 0.975, st / 2 + 0.02, 0.375, p.y - up + (k + 1) * up / n); }
  T.bbox('vstone', mix(stone, '#a8a094', 0.3), W + 0.5, up + 0.3, 0.6, 0, -(up + 0.3) / 2, p.hd + 0.3, 0, 0, 0, 0.42); BX('slate', '#aaa69c', W + 0.6, 0.07, 0.72, 0, 0.035, p.hd + 0.3, 0, 0, 0, 0.8);
  T.solidL(0, p.hd + 0.3, (W + 0.5) / 2, 0.3, 0, p.y - up - 1, p.y - 0.12); T.floorL(0, p.hd + 0.32, (W + 0.6) / 2, 0.36, p.y + 0.07);   // (its flags: a step below the doorstep. Without them the plinth could not be stepped up on)
}

/* ---- what stands along the roads and in the squares ---- */
/** a post with a lantern on an arm; k: its share of the light */
export function lampPost(tools, x, z, h = 3.1, k = 1, ry = 0) {
  T = tools; R = rng(Math.round(x * 31 + z * 17) + 77); borrow(tools, R); const c = Math.cos(ry), s = Math.sin(ry); T.bbox('stone', '#a39b8c', 0.34, 0.3, 0.34, x, 0.1, z); T.bbox('wood', WOOD.dark, 0.13, h, 0.13, x, h / 2, z, ry, 0, 0, 0.8); BX('wood', WOOD.dark, 0.75, 0.09, 0.09, x + c * 0.3, h - 0.12, z - s * 0.3, ry); BX('wood', WOOD.dark, 0.5, 0.06, 0.06, x + c * 0.2, h - 0.36, z - s * 0.2, ry, 0, 0.8); props.lantern(x + c * 0.58, h - 0.52, z - s * 0.58, k);
}
/** the bell tower of a town square: battered stone, louvres, a slate cap, the bell hung in the open porch where a hand reaches it */
export function bellTower(tools, y) {
  T = tools; R = rng(1207); borrow(tools, R); const st = '#bdb4a4';
  T.bbox('stone', '#b7ae9e', 4.2, 0.5, 4.6, 0, 0.25, 0, 0, 0, 0, 0.45); for (let k = 0; k < 5; k++) { const w = 3.0 - k * 0.09; T.bbox('vstone', jit(st, 0.06), w, 1.35, w, 0, 0.5 + k * 1.35 + 0.67, -0.4, 0, 0, 0, 0.42); if (k) T.bbox('stone', '#a59c8c', w + 0.16, 0.1, w + 0.16, 0, 0.5 + k * 1.35, -0.4, 0, 0, 0, 0.6); }
  const ty = 7.25; for (const sx of [1, -1]) for (const sz of [1, -1]) T.bbox('vstone', st, 0.5, 1.5, 0.5, sx * 1.02, ty + 0.75, -0.4 + sz * 1.02, 0, 0, 0, 0.42); T.bbox('wood', WOOD.dark, 2.5, 0.2, 2.5, 0, ty + 1.55, -0.4); T.cyl('brass', '#8f7238', 0.42, 0.24, 0.55, 0, ty + 0.75, -0.4, 14, false); T.cyl('wood', WOOD.dark, 0.05, 0.05, 2.2, 0, ty + 1.15, -0.4, 6, false, 0, Math.PI / 2);
  const e = 1.6, a = ty + 1.6, top = ty + 3.3; for (const [p, q] of [[[-e, e], [e, e]], [[e, e], [e, -e]], [[e, -e], [-e, -e]], [[-e, -e], [-e, e]]]) slab(T, 'slate', jit('#8a8782', 0.08), [p[0], a, p[1] - 0.4], [q[0], a, q[1] - 0.4], [0.001 * q[0], top, -0.4 + 0.001 * q[1]], [0.001 * p[0], top, -0.4 + 0.001 * p[1]], 0.08, 0.75); T.cyl('metal', '#4a4438', 0.02, 0.02, 0.9, 0, top + 0.4, -0.4, 5, false); BX('metal', '#4a4438', 0.55, 0.16, 0.02, 0.15, top + 0.62, -0.4);
  for (const v of [3.2, 5.2]) pane(0, v, 1.02, 0, { w: 0.4, h: 0.8, paint: '#5f6a48', shut: false }); beam(WOOD.door, 0.95, 1.9, 0.07, 0, 1.45, 1.1); for (const s of [1, -1]) beam(WOOD.dark, 0.13, 2.05, 0.16, s * 0.54, 1.5, 1.12); beam(WOOD.dark, 1.4, 0.18, 0.18, 0, 2.58, 1.12);
  for (const s of [1, -1]) T.bbox('wood', WOOD.dark, 0.24, 2.3, 0.24, s * 1.2, 1.65, 1.8, 0, 0, 0, 0.8); beam(WOOD.dark, 3, 0.2, 0.22, 0, 2.86, 1.8); for (const s of [1, -1]) slab(T, 'slate', '#8f8c86', [s * 1.75, 2.75, 1.05], [s * 1.75, 2.75, 2.35], [0, 3.6, 2.35], [0, 3.6, 1.05], 0.07, 0.75); T.cyl('brass', '#a08040', 0.17, 0.09, 0.28, 0, 2.52, 1.8, 12); T.cyl('metal', '#3a3a3a', 0.012, 0.012, 0.2, 0, 2.74, 1.8, 4);
}
/** a hut on the mountain path: poles, plank walls, shingles held by stones; the counter's place is chaiwala.js's */
export function trailHut(tools, W, D, label, i) {
  T = tools; R = rng(400 + i * 31); borrow(tools, R); const hf = 2.4, hb = 2.0; for (const [x, z, h] of [[-W / 2, D / 2, hf], [W / 2, D / 2, hf], [-W / 2, -D / 2, hb], [W / 2, -D / 2, hb]]) T.cyl('wood', WOOD.grey, 0.09, 0.075, h, x, h / 2, z, 8, false);
  for (let k = 0; k < W / 0.26; k++) T.bbox('wood', jit(WOOD.grey, 0.3), 0.24, hb - R() * 0.08, 0.035, -W / 2 + 0.13 + k * 0.26, hb / 2, -D / 2, 0, 0, 0, 0.8); for (let k = 0; k < D / 0.26; k++) T.bbox('wood', jit(WOOD.grey, 0.3), 0.035, hb - R() * 0.08, 0.24, -W / 2, hb / 2, -D / 2 + 0.13 + k * 0.26, 0, 0, 0, 0.8);
  slab(T, 'wood', '#7d6a55', [-W / 2 - 0.45, hf + 0.12, D / 2 + 0.45], [W / 2 + 0.45, hf + 0.12, D / 2 + 0.45], [W / 2 + 0.45, hb + 0.06, -D / 2 - 0.35], [-W / 2 - 0.45, hb + 0.06, -D / 2 - 0.35], 0.06, 1.2); for (let k = 0; k < 9; k++) { const f = R(); BX('stone', jit('#a49c8e', 0.2), 0.26, 0.13, 0.22, (R() - 0.5) * W, hb + 0.14 + (hf - hb) * f, -D / 2 + f * D, R() * 3, 0, 0, 1.4); }
  for (let k = 0; k < 6; k++) beam(jit(WOOD.mid, 0.2), W * 0.55 / 6 - 0.01, 0.9, 0.05, -W * 0.2 - W * 0.275 + (k + 0.5) * W * 0.55 / 6, 0.46, D / 2 - 0.12); T.box('wood', WOOD.mid, W * 0.55, 0.9, 0.5, -W * 0.2, 0.46, D / 2 - 0.42); beam(WOOD.pale, W * 0.55 + 0.1, 0.06, 0.72, -W * 0.2, 0.935, D / 2 - 0.4);
  T.board(painted(label, 'Tea · Broth · Bread', { bg: '#5d4326', fg: '#efe0b4' }), 2.0, 0.5, W * 0.15, hf - 0.22, D / 2 + 0.12); props.wood(W / 2 + 0.35, 0, -0.2, 1.6, 6, Math.PI / 2);
}
/** a barn: stone to the shoulder, boards above, a big roof; two leaves of a door, one ajar, hay in the dark behind it and in the loft */
export function barn(tools, { W, D, drop, seed, gAt }) {
  T = tools; R = rng(700 + seed * 17); borrow(tools, R); age = 0.35 + R() * 0.6; const stone = jit(pick(STONES), 0.1), H = 3.1 + R() * 0.5, z = D / 2, dw = 1.35, c = jit(pick([WOOD.grey, WOOD.mid, '#8f8574']), 0.1), S = 1.15 + R() * 0.5;
  T.bbox('vstone', mix(stone, '#8f877a', 0.4), W + 0.3, drop + 0.2, D + 0.3, 0, 0.1 - (drop + 0.2) / 2, 0, 0, 0, 0, 0.45);
  const side = (w, x, zz, ry) => { const at = (u, y, o = 0) => [x + Math.cos(ry) * u + Math.sin(ry) * o, y, zz - Math.sin(ry) * u + Math.cos(ry) * o]; T.bbox('vstone', stone, w, S, 0.42, ...at(0, S / 2), ry, 0, 0, 0.42); const n = Math.ceil(w / 0.27); for (let k = 0; k < n; k++) T.bbox('wood', jit(c, 0.28), w / n - 0.014, H - S + 0.02, 0.07, ...at(-w / 2 + (k + 0.5) * w / n, (H + S) / 2, 0.05), ry, 0, 0, 0.8); };
  side(W, 0, -z + 0.21, Math.PI); for (const s of [-1, 1]) { side(D, s * (W / 2 - 0.21), 0, s * Math.PI / 2); side(W / 2 - dw, s * (W / 4 + dw / 2), z - 0.21, 0); }
  beam(WOOD.dark, W, 0.2, 0.2, 0, H - 0.1, z - 0.12); BX('stone', '#8f877a', 2 * dw, 0.08, 0.7, 0, 0.04, z - 0.1); BX('plaster', '#4a3d2c', W - 0.8, 0.06, D - 0.8, 0, 0.03, 0);
  for (const [s, open] of [[-1, 0.12 + R() * 0.2], [1, R() < 0.6 ? 1.9 : 0.4]]) { const co = Math.cos(open), si = Math.sin(open); for (let k = 0; k < 5; k++) { const u = (k + 0.5) * dw / 5; BX('wood', jit(c, 0.25), dw / 5 - 0.012, H - 0.45, 0.05, s * (dw - u * co), (H - 0.4) / 2, z + 0.02 + u * si, s * open); } for (const y of [0.55, H - 0.85]) BX('wood', WOOD.dark, dw, 0.14, 0.04, s * (dw - dw / 2 * co), y, z + 0.06 + dw / 2 * si, s * open); }
  roofOver(W, D, H, { pitch: 0.62 + R() * 0.16, gable: false, mat: R() < 0.5 ? 'shingle' : 'slate', wall: c, wmat: 'wood', frame: false, stack: false });
  const hay = () => pick(['#b59a55', '#a88c48', '#c2a662']); { const g = new THREE.IcosahedronGeometry(1, 5), P = g.attributes.position, v = new THREE.Vector3(), h3 = (a, b, c) => { const q = Math.sin(a * 91.7 + b * 47.3 + c * 13.1) * 9e3; return q - Math.floor(q); };
    for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k); const q = Math.round(v.x * 50) + Math.round(v.y * 50) * 3.1 + Math.round(v.z * 50) * 7.7, r = 0.9 + 0.13 * Math.sin(v.x * 5 + v.z * 4) + 0.1 * h3(q, 1, 2); P.setXYZ(k, v.x * r, Math.max(-0.02, v.y * r * (1 - 0.15 * Math.abs(v.x))), v.z * r); } g.computeVertexNormals(); T.put('cloth', g.scale(W * 0.25, 1.7, D * 0.3), T.L(-W * 0.22, 0.05, -D * 0.14), hay());
    for (let k = 0; k < 170; k++) { const a = R() * 6.28, r = Math.sqrt(R()) * 1.12, y = 1.72 * Math.sqrt(Math.max(0, 1 - r * r)) + 0.06; BX('cloth', hay(), 0.012, 0.012, 0.3 + R() * 0.3, -W * 0.22 + Math.cos(a) * r * W * 0.25, Math.max(0.08, y), -D * 0.14 + Math.sin(a) * r * D * 0.3, R() * 6.28, (R() - 0.5) * 1.4); } }
  props.wood(W / 2 + 0.4, Math.min(gAt(W / 2 + 0.4, -1.4), gAt(W / 2 + 0.4, 0.6)), -0.4, 2.2, 7, Math.PI / 2); for (let k = 0; k < 3; k++) { const x = -W / 2 + 0.55 + k * 0.7; T.cyl('wood', jit('#8a6a48', 0.2), 0.3, 0.26, 0.8, x, gAt(x, z + 0.55) + 0.36, z + 0.55, 12, true); for (const y of [0.18, 0.56]) T.cyl('wood', '#4c4640', 0.305, 0.3, 0.05, x, gAt(x, z + 0.55) + y, z + 0.55, 12); }
  const lg = gAt(W / 2 - 0.3, z + 0.6);
  for (const x of [0.5, 0.1]) beam(jit(WOOD.mid, 0.2), 0.06, 2.5, 0.06, W / 2 - x, lg + 1.2, z + 0.4, 0, -0.2); for (let k = 0; k < 6; k++) beam(WOOD.mid, 0.42, 0.045, 0.045, W / 2 - 0.3, lg + 0.3 + k * 0.38, z + 0.59 - k * 0.077);
  return { H, dw };
}
/** a footbridge: two tree trunks on stone ends, planks across, a rail each side. Along z, L long, deck at y 0; lo: how deep the ends stand */
export function footbridge(tools, L, lo, seed) {
  T = tools; R = rng(900 + seed); borrow(tools, R); age = 0.5; const st = jit(pick(STONES), 0.1); for (const s of [-1, 1]) { T.bbox('vstone', st, 2.1, lo + 0.1, 1.5, 0, -0.12 - (lo + 0.1) / 2, s * (L / 2 - 0.5), 0, 0, 0, 0.42); T.cyl('wood', '#7a6a55', 0.17, 0.15, L, s * 0.55, -0.24, 0, 9, true, Math.PI / 2, 0); }
  const n = Math.ceil(L / 0.24); for (let k = 0; k < n; k++) BX('wood', jit(WOOD.grey, 0.3), 1.62 + R() * 0.08, 0.055, L / n - 0.014, (R() - 0.5) * 0.04, -0.028, -L / 2 + (k + 0.5) * L / n, (R() - 0.5) * 0.03);
  const m = Math.max(2, Math.round(L / 1.9)); for (const s of [-1, 1]) { for (let k = 0; k <= m; k++) T.bbox('wood', jit(WOOD.mid, 0.2), 0.1, 1.25, 0.1, s * 0.8, 0.42, -L / 2 + 0.08 + k * (L - 0.16) / m, 0, 0, 0, 0.8); for (const y of [0.55, 0.98]) T.bbox('wood', jit(WOOD.grey, 0.2), 0.07, 0.09, L, s * 0.8, y, 0, 0, 0, 0, 0.8); }
}
/** the wider bridge, for jeeps and carts: four tree trunks on stone ends, planks across, and planks down to the ground at each end. Along z, the
 * deck at y 0; b: h (half its length), hw, r0, r1 (the ramps), y and lo (the river's bed under it); k: how steep the ramps are */
export function carBridge(tools, b, k, seed) {
  T = tools; R = rng(940 + seed); borrow(tools, R); age = 0.5; const st = jit(pick(STONES), 0.1), L = b.h * 2, W = b.hw * 2, deep = b.y - b.lo + 0.4, a = Math.atan(k);
  for (const s of [-1, 1]) T.bbox('vstone', st, W + 0.3, deep, 1.3, 0, -0.32 - deep / 2, s * (b.h - 0.5), 0, 0, 0, 0.42);
  for (const x of [-1.35, -0.55, 0.55, 1.35]) T.cyl('wood', jit('#7a6a55', 0.1), 0.19, 0.17, L, x, -0.26, 0, 9, true, Math.PI / 2, 0);
  for (const s of [-1, 1]) T.bbox('wood', jit(WOOD.dark, 0.1), W, 0.2, 0.24, 0, -0.2, s * (b.h - 0.15));
  const plank = (y, z, d, rx) => BX('wood', jit(WOOD.grey, 0.3), W + (R() - 0.5) * 0.14, 0.075, d, (R() - 0.5) * 0.05, y, z, (R() - 0.5) * 0.02, rx);
  const n = Math.ceil(L / 0.27); for (let q = 0; q < n; q++) plank(-0.038, -b.h + (q + 0.5) * L / n, L / n - 0.016, 0);
  // (two lines of boards for the wheels, worn paler)
  for (const x of [-0.62, 0.62]) for (let q = 0, m = Math.ceil(L / 2.6); q < m; q++) T.bbox('wood', jit(WOOD.pale, 0.12), 0.44, 0.035, L / m - 0.03, x, 0.004, -b.h + (q + 0.5) * L / m);
  for (const [s, r] of [[-1, b.r0], [1, b.r1]]) {
    const m = Math.ceil(r / 0.27); for (let q = 0; q < m; q++) { const d = (q + 0.5) * r / m; plank(-0.038 - d * k, s * (b.h + d), r / m - 0.012, s * a); }
    for (let q = 0, l = r / 3; q < 3; q++) T.bbox('vstone', st, W + 0.16, 1.5, l, 0, -0.86 - (q + 0.5) * l * k - 0.02, s * (b.h + (q + 0.5) * l), 0, s * a, 0, 0.42);   // (earth and stones under it)
  }
  const post = (x, y, z) => T.bbox('wood', jit(WOOD.mid, 0.2), 0.15, 1.35, 0.15, x, y + 0.4, z, 0, 0, 0, 0.8), pc = Math.max(2, Math.round(L / 2.2));
  for (const s of [-1, 1]) { const x = s * (b.hw - 0.04); for (let q = 0; q <= pc; q++) post(x, 0, -b.h + 0.1 + q * (L - 0.2) / pc); for (const y of [0.45, 0.92]) T.bbox('wood', jit(WOOD.grey, 0.2), 0.1, 0.13, L, x, y, 0, 0, 0, 0, 0.8);
    for (const [e, r] of [[-1, b.r0], [1, b.r1]]) { const l = r - 0.8; for (const d of l > 3 ? [l / 2, l] : [l]) post(x, -d * k, e * (b.h + d)); for (const y of [0.45, 0.92]) T.bbox('wood', jit(WOOD.grey, 0.2), 0.1, 0.13, l / Math.cos(a), x, y - l / 2 * k, e * (b.h + l / 2), 0, e * a, 0, 0.8); } }
}
/** a ridge tent of waxed canvas over a pole at each end */
export function canvasTent(tools, i) {
  T = tools; R = rng(50 + i); borrow(tools, R); const c = jit(pick(['#b5a47c', '#a39670', '#8f8a68', '#bfae88']), 0.08), h = 1.45; for (const s of [1, -1]) slab(T, 'cloth', c, [s * 1.05, 0.05, -1.35], [s * 1.05, 0.05, 1.35], [0, h, 1.35], [0, h, -1.35], 0.012, 1, true);
  T.put('cloth', new THREE.ShapeGeometry(new THREE.Shape([[-1.05, 0.05], [1.05, 0.05], [0, h]].map(a => new THREE.Vector2(...a)))), T.L(0, 0, -1.35, 0, Math.PI), c); for (const s of [1, -1]) T.put('cloth', new THREE.ShapeGeometry(new THREE.Shape([[s * 1.05, 0.05], [s * 0.42, 0.05], [0, h]].map(a => new THREE.Vector2(...a)))), T.L(0, 0, 1.35, 0, s * 0.12), c); for (const z of [1.38, -1.38]) T.cyl('wood', WOOD.pale, 0.025, 0.025, h + 0.15, 0, h / 2 + 0.05, z, 6);
  for (const s of [1, -1]) for (const z of [1, -1]) { T.cyl('wire', '#a59a80', 0.008, 0.008, 1.0, s * 1.3, 0.35, z, 3, true, 0, s * 0.95); T.cyl('wood', WOOD.dark, 0.02, 0.015, 0.22, s * 1.7, 0.06, z, 5); } T.box('cloth', '#6a5a48', 0.7, 0.1, 1.9, 0.25, 0.08, -0.1);
}
/** the shelter where the bus stops: posts, a bench, slates */
export function shelter(tools) {
  T = tools; R = rng(88); borrow(tools, R); T.bbox('vstone', '#b2a998', 3.7, 1.0, 0.3, 0, 0.5, -1.2, 0, 0, 0, 0.42); for (let k = 0; k < 14; k++) beam(jit(WOOD.grey, 0.25), 0.25, 1.35, 0.04, -1.7 + k * 0.262, 1.65, -1.2); for (const s of [-1, 1]) { T.bbox('vstone', '#b2a998', 0.25, 1.0, 1.4, s * 1.75, 0.5, -0.5, 0, 0, 0, 0.42); beam(WOOD.dark, 0.15, 2.5, 0.15, s * 1.75, 1.25, 0.25); beam(WOOD.dark, 0.13, 0.13, 1.8, s * 1.75, 2.4, -0.45); }
  slab(T, 'slate', '#908d87', [-2.1, 2.45, 0.75], [2.1, 2.45, 0.75], [2.1, 3.05, -1.45], [-2.1, 3.05, -1.45], 0.08, 0.75); beam(WOOD.mid, 3.2, 0.07, 0.45, 0, 0.46, -0.9); for (const x of [-1.3, 0, 1.3]) beam(WOOD.dark, 0.09, 0.44, 0.4, x, 0.22, -0.9);
}
