// The hill village as it stood about 1970: one corner of Sankri (the two shops by the road head, the house across the
// road, the tea stall and the ground between them) rebuilt from modular parts. Everything is drawn with the town's own
// materials (town.js: one texture array, two draws), so the parts cost triangles, not draws; what is small goes into the
// near kit. Walls keep the plots, storeys and colliders of the houses they replace, so doors, shops, the story's places
// and climbing work as before.
//   wall     dry stone tied with deodar beams (kath-kuni), beam ends crossed at the corners; lime over mud above
//   roof     slates laid one by one over a plain slab, a stone ridge, rafter tails under the eaves
//   balcony  a tibari: turned posts, cusped arches, a rail and a fringe
//   window, door, shopFront (plank shutters, a painted board), and props(): what a household leaves outside
import * as THREE from 'three';
import { rng } from '../core/math.js';

export const OLD = { x: -339, z: 208, r: 27 };   // (the corner: where the road is earth, the poles are wood and the lamps burn oil)
export const oldAt = (x, z, more = 0) => Math.hypot(x - OLD.x, z - OLD.z) < OLD.r + more;
export const isOld = p => p.town === 'Sankri' && oldAt(p.x, p.z, -8);
const SER = 'Georgia, "Times New Roman", serif';
export const WOOD = { dark: '#5b4331', mid: '#7a5c42', pale: '#97795a', grey: '#8d8272', door: '#4e6660' }, STONE = '#c4bcae', LIME = ['#e9e0cc', '#dccba6'];
let T = null, R = Math.random;   // (the town's tools, and the dice of the house in hand)
/** (frontier.js builds with these parts too: its tools and its dice) */
export const borrow = (tools, dice) => { T = tools; R = dice; };

// a painted board: letters laid on by hand, the paint worn through to the wood
export function painted(top, sub, { bg = '#6d3a26', fg = '#ecdcae', font = SER } = {}) {
  return T.sign([], { paint: (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.globalAlpha = 0.75; g.lineWidth = 3; g.strokeRect(9, 9, w - 18, h - 18); g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'middle';
    const line = (t, y, s, f, wt) => { do { g.font = `${wt} ${s}px ${f}`; s -= 2; } while (g.measureText(t).width > w - 50 && s > 12); g.fillStyle = 'rgba(25,14,8,.6)'; g.fillText(t, w / 2 + 3, y + 3); g.fillStyle = fg; g.fillText(t, w / 2, y); };
    line(top, sub ? h * 0.4 : h / 2, 56, font, 700); if (sub) line(sub, h * 0.76, 25, SER, 'italic 600');
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${Math.random() < 0.6 ? '92,72,52' : '30,22,16'},${0.1 + Math.random() * 0.35})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 16, 1 + Math.random() * 1.6); }
    for (let k = 1; k < 4; k++) { g.fillStyle = 'rgba(20,12,8,.5)'; g.fillRect(0, k * h / 4, w, 1.5); }
  } });
}
export const jit = (c, k = 0.12) => '#' + new THREE.Color(c).multiplyScalar(1 - k / 2 + R() * k).getHexString();
const lathe = (mat, c, pts, x, y, z, seg = 14) => T.put(mat, new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), T.L(x, y, z), c);
// timber: the grain runs along the piece, and each is cut from another part of the plank
function timber(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, S = [w, h, d], ax = S.indexOf(Math.max(...S)), wide = Math.min(1, 0.105 / Math.max(...S.filter((_, i) => i !== ax))) , o = (R() * 8 | 0) / 8 + 0.0625, v0 = R();
  for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)], nn = [n.getX(i), n.getY(i), n.getZ(i)].findIndex(v => Math.abs(v) > 0.5), other = nn === ax ? (ax + 1) % 3 : 3 - ax - nn, along = nn === ax ? (ax + 2) % 3 : ax; uv.setXY(i, o + q[other] * wide, v0 + q[along] * 0.5); }
  return g;
}
export const beam = (c, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) => T.put('wood', timber(w, h, d), T.L(x, y, z, rx, ry, rz), c);

/* ---- the roof ---- */
// one slope covered in slates: u across, s up the slope; each a tilted tile with a front edge, no two alike
function slates(W, Lr, pitch, ridgeY, side) {
  const P = [], N = [], U = [], n = Math.ceil(Lr / 0.33), c = Math.cos(pitch), sn = Math.sin(pitch);
  const at = (u, s, up) => [side * u, ridgeY - (Lr - s) * sn + up * c, side * ((Lr - s) * c + up * sn)];
  const face = (a, b, d, e, nr, uv, w, h) => { for (const [q, x, y] of [[a, 0, 0], [b, w, 0], [d, w, h], [a, 0, 0], [d, w, h], [e, 0, h]]) { P.push(...q); N.push(...nr); U.push(uv[0] + x, uv[1] + y); } };
  const nt = [0, c, side * sn], nf = [0, -sn, side * c];
  for (let r = 0; r < n; r++) for (let u = -W / 2 - R() * 0.3; u < W / 2;) {
    const w = 0.34 + R() * 0.3, a = Math.max(-W / 2, u + 0.008), b = Math.min(W / 2, u + w), s0 = Math.max(-0.05, r * 0.33 - 0.03 + R() * 0.05), s1 = Math.min(Lr, s0 + 0.42), t = 0.05 + R() * 0.028, uv = [R(), R()]; u += w; if (b - a < 0.06) continue;
    const A = at(a, s0, t), B = at(b, s0, t + (R() - 0.5) * 0.012), D = at(b, s1, 0.012), E = at(a, s1, 0.012), A0 = at(a, s0, 0.004), B0 = at(b, s0, 0.004);
    face(A, B, D, E, nt, uv, (b - a) * 0.6, 0.25); face(A0, B0, B, A, nf, uv, (b - a) * 0.6, 0.04);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g;
}
function roof(W, D, H, wall) {
  const pitch = 0.44, ov = 0.75, Lr = (D / 2 + ov) / Math.cos(pitch), rise = (D / 2) * Math.tan(pitch), RW = W + 2 * ov, ry = H + rise + 0.1;
  for (const s of [1, -1]) {
    T.bbox('wood', WOOD.dark, RW - 0.06, 0.07, Lr, 0, ry - 0.04 - (Lr / 2) * Math.sin(pitch), s * (Lr / 2) * Math.cos(pitch), 0, s * pitch, 0, 0.7);
    // (seen from far off: the slab's top in slate; near, the slates over it)
    T.bbox('slate', '#8d8a86', RW, 0.03, Lr, 0, ry - 0.005 - (Lr / 2) * Math.sin(pitch), s * (Lr / 2) * Math.cos(pitch), 0, s * pitch, 0, 0.7);
    T.put('slate', slates(RW + 0.08, Lr + 0.04, pitch, ry + 0.012, s), T.L(0, 0, 0), jit('#a3a09a', 0.1));
    for (let k = 0; k <= RW / 0.62; k++) beam(jit(WOOD.dark), 0.09, 0.11, 0.8, -RW / 2 + 0.1 + k * 0.62 * (RW - 0.2) / RW * (RW / (Math.floor(RW / 0.62) * 0.62)), ry - 0.13 - (Lr - 0.42) * Math.sin(pitch), s * (Lr - 0.42) * Math.cos(pitch), 0, s * pitch);
    for (const e of [1, -1]) beam(WOOD.dark, 0.1, 0.2, Lr, e * (RW / 2 - 0.03), ry - 0.07 - (Lr / 2) * Math.sin(pitch), s * (Lr / 2) * Math.cos(pitch), 0, s * pitch);
    T.gable('lime', wall, D, rise, s * W / 2, H, 0, Math.PI / 2 * s);
    beam(WOOD.dark, 0.08, 0.14, D, s * (W / 2 + 0.02), H + 0.05, 0); beam(WOOD.dark, 0.08, rise, 0.14, s * (W / 2 + 0.02), H + rise / 2, 0);
  }
  for (let x = -RW / 2; x < RW / 2 - 0.1;) { const w = Math.min(0.4 + R() * 0.35, RW / 2 - x); T.box('slate', jit('#a8a49c', 0.2), w - 0.015, 0.07, 0.42, x + w / 2, ry + 0.05 + R() * 0.015, 0, 0, (R() - 0.5) * 0.06, 0, 0.8); x += w; }
  for (let k = 0; k < 7; k++) { const s = R() < 0.5 ? 1 : -1, q = 0.5 + R() * (Lr - 1); T.box('stone', jit('#b0aaa0', 0.3), 0.18 + R() * 0.12, 0.1, 0.16 + R() * 0.1, (R() - 0.5) * (RW - 1), ry + 0.1 - q * Math.sin(pitch), s * q * Math.cos(pitch), R(), s * pitch, 0, 1.7); }   // (stones against the wind)
}

/* ---- walls ---- */
// timber laces round a stone storey from y0 to y1; front: false where the ground floor is an open shop
function laces(W, D, y0, y1, front) {
  for (let y = y0 + 0.62; y < y1 - 0.25; y += 0.74) {
    const c = jit(WOOD.grey, 0.2);
    for (const s of front ? [1, -1] : [-1]) { beam(c, W + 0.34, 0.13, 0.12, 0, y, s * (D / 2 - 0.02)); }
    for (const s of [1, -1]) beam(c, 0.12, 0.13, D + 0.34, s * (W / 2 - 0.02), y + 0.13, 0);
  }
}
/* ---- openings ---- */
function win(x, y, z, ry, { w = 0.62, h = 0.9, lit = false, paint = WOOD.door } = {}) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (u, d) => [x + c * u + s * d, z - s * u + c * d], put = (mat, col, bw, bh, bd, u, v, d, a = 0, k = 0.9) => { const q = at(u, d); T.box(mat, col, bw, bh, bd, q[0], y + v, q[1], ry + a, 0, 0, k); };
  put('glass', '#ffffff', w, h, 0.03, 0, 0, 0.012); if (lit) put('glassLit', '#ffffff', w - 0.04, h - 0.04, 0.02, 0, 0, 0.022);
  for (let k = 0; k < 2; k++) { const o = 0.05 + k * 0.1, d = 0.07 - k * 0.025, col = k ? WOOD.dark : WOOD.mid; for (const e of [-1, 1]) put('wood', col, 0.1, h + 0.1 + k * 0.2, 0.1, e * (w / 2 + o), 0, d); put('wood', col, w + 0.2 + k * 0.2, 0.1, 0.1, 0, h / 2 + o, d); put('wood', col, w + 0.2 + k * 0.2, 0.08, 0.12, 0, -h / 2 - o, d); }
  put('wood', WOOD.dark, w + 0.6, 0.13, 0.17, 0, h / 2 + 0.27, 0.07); for (let k = 0; k < 6; k++) put('wood', WOOD.pale, 0.06, 0.06, 0.03, -w / 2 + k * w / 5, h / 2 + 0.27, 0.165);
  put('wood', WOOD.mid, 0.04, h, 0.04, 0, 0, 0.05); for (const v of [-0.17, 0.17]) put('wood', WOOD.mid, w, 0.03, 0.035, 0, v * h / 0.9, 0.05);
  // its shutters, folded back: a frame round a thinner panel
  for (const e of [-1, 1]) { const u = e * (w / 2 + 0.2 + w * 0.22), a = -e * 0.22; put('wood', paint, w / 2, h, 0.025, u, 0, 0.16, a); for (const v of [-1, 0, 1]) put('wood', paint, w / 2 + 0.01, 0.07, 0.045, u, v * (h / 2 - 0.035), 0.165, a); }
}
function door(z, B, paint = WOOD.door) {
  for (const e of [-1, 1]) { beam(paint, 0.44, 1.8, 0.05, e * 0.225, B + 0.92, z + 0.02); for (const v of [0.3, 0.92, 1.55]) beam(paint, 0.38, 0.09, 0.03, e * 0.225, B + v, z + 0.055); T.cyl('brass', '#9a7a3a', 0.035, 0.035, 0.02, e * 0.07, B + 1.0, z + 0.075, 10, true, Math.PI / 2); }
  for (let k = 0; k < 4; k++) { const o = 0.5 + k * 0.1, d = z + 0.04 + k * 0.035, c = k % 2 ? WOOD.mid : WOOD.dark; for (const e of [-1, 1]) beam(c, 0.1, 1.9 + k * 0.1, 0.1, e * o, B + 0.95 + k * 0.05, d); beam(c, o * 2 + 0.1, 0.1, 0.1, 0, B + 1.9 + k * 0.1, d); }
  beam(WOOD.dark, 2.0, 0.17, 0.26, 0, B + 2.36, z + 0.13); for (let k = 0; k < 13; k++) T.put('wood', new THREE.SphereGeometry(0.045, 8, 5), T.L(-0.84 + k * 0.14, B + 2.36, z + 0.26), WOOD.pale);
  T.put('wood', new THREE.CylinderGeometry(0.13, 0.13, 0.05, 16), T.L(0, B + 2.1, z + 0.17, Math.PI / 2), WOOD.pale);   // (the carved boss over the door)
  T.bbox('stone', '#b9b2a4', 1.7, 0.16, 0.8, 0, B - 0.06, z + 0.4, 0, 0, 0, 0.7);
}
// a cusped arch between two posts, w wide
function arch(w, h, x, y, z, ry = 0) {
  const s = new THREE.Shape(), r = w / 2 - 0.05, n = 5; s.moveTo(-w / 2, 0); s.lineTo(-r, 0);
  for (let k = 0; k < n; k++) { const a0 = Math.PI - k * Math.PI / n, a1 = Math.PI - (k + 1) * Math.PI / n, am = (a0 + a1) / 2, e = h - 0.1; s.quadraticCurveTo(Math.cos(am) * r * 1.13, Math.sin(am) * e * 1.1, Math.cos(a1) * r * (k === n - 1 ? 1 : 0.9), Math.sin(a1) * e * 0.9); }
  s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
  T.put('wood', new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 4 }), T.L(x, y, z, 0, ry), WOOD.mid);
}
function balcony(W, z, y, h) {
  const bw = W + 0.1, n = Math.round(bw / 1.15), st = bw / n, zf = z + 0.98;
  T.bbox('wood', WOOD.mid, bw + 0.2, 0.09, 1.1, 0, y, z + 0.55, 0, 0, 0, 0.8);
  for (let k = 0; k <= n * 2; k++) beam(WOOD.dark, 0.11, 0.15, 1.2, -bw / 2 + k * st / 2, y - 0.12, z + 0.6);
  for (let k = 0; k <= n; k++) {
    const x = -bw / 2 + k * st, p = [[0.075, 0], [0.075, 0.14], [0.05, 0.18], [0.062, 0.3], [0.045, 0.62], [0.062, 0.98], [0.045, 1.02], [0.055, 1.1], [0.055, 1.35], [0.085, 1.44], [0.085, h - 0.55]]; lathe('wood', jit(WOOD.dark), p, x, y + 0.05, zf, 8);
    if (k < n) arch(st, 0.55, x + st / 2, y + h - 0.52, zf - 0.025);
  }
  beam(WOOD.dark, bw + 0.2, 0.14, 0.16, 0, y + h + 0.09, zf);
  beam(WOOD.dark, bw, 0.08, 0.1, 0, y + 0.92, zf); beam(WOOD.dark, bw, 0.06, 0.08, 0, y + 0.18, zf);
  for (let k = 0; k < bw / 0.15; k++) if (R() > 0.02) beam(jit(WOOD.mid), 0.07, 0.7, 0.025, -bw / 2 + 0.08 + k * 0.15, y + 0.55, zf);
  for (const e of [-1, 1]) { beam(WOOD.dark, 0.08, 0.08, 1, e * bw / 2, y + 0.92, z + 0.5); for (let k = 0; k < 6; k++) beam(WOOD.mid, 0.025, 0.7, 0.07, e * bw / 2, y + 0.55, z + 0.12 + k * 0.15); }
  for (let k = 0; k < bw / 0.13; k++) beam(WOOD.pale, 0.075, k % 2 ? 0.2 : 0.13, 0.025, -bw / 2 + k * 0.13 + 0.05, y - 0.14, z + 1.13);
}

/* ---- things that stand about ---- */
export const props = {
  pot: (x, y, z, k = 1, c = '#a8693f') => lathe('leaf', jit(c), [[0, 0], [0.1, 0], [0.19, 0.1], [0.205, 0.2], [0.15, 0.31], [0.075, 0.35], [0.075, 0.4], [0.11, 0.43], [0.085, 0.42], [0.06, 0.36]].map(p => [p[0] * k, p[1] * k]), x, y, z),
  gagar: (x, y, z, c = '#a87a3c') => lathe('brass', c, [[0, 0], [0.09, 0.0], [0.17, 0.09], [0.18, 0.17], [0.12, 0.27], [0.06, 0.31], [0.06, 0.37], [0.1, 0.4], [0.09, 0.4], [0.045, 0.34]], x, y, z, 16),
  basket: (x, y, z, k = 1) => { lathe('leaf', jit('#a58653'), [[0, 0.02], [0.17, 0], [0.24, 0.3], [0.26, 0.32], [0.24, 0.33], [0.16, 0.04], [0, 0.04]].map(p => [p[0] * k, p[1] * k]), x, y, z, 12); for (let q = 0.05; q < 0.3; q += 0.05) T.put('leaf', new THREE.TorusGeometry((0.172 + q * 0.23) * k, 0.011 * k, 4, 14), T.L(x, y + q * k, z, Math.PI / 2), jit('#8b6d40', 0.3)); },
  // split wood stacked between two stakes, along x
  wood(x, y, z, len, rows, ry = 0) {
    const c = Math.cos(ry), s = Math.sin(ry), at = (u, d) => [x + c * u + s * d, z - s * u + c * d];
    for (let r = 0; r < rows; r++) for (let u = -len / 2 + 0.07 + (r % 2) * 0.06; u < len / 2; u += 0.13) { const q = at(u, (R() - 0.5) * 0.07), g = new THREE.CylinderGeometry(0.062 + R() * 0.012, 0.066, 0.42 + R() * 0.08, 5 + (R() * 2 | 0)); g.rotateY(R() * 6); g.rotateX(Math.PI / 2); T.put('wood', g, T.L(q[0], y + 0.065 + r * 0.115, q[1], 0, ry), jit(R() < 0.3 ? '#c09a6c' : '#8c745a', 0.4)); }
    for (const e of [-1, 1]) { const q = at(e * (len / 2 + 0.05), 0); T.cyl('wood', WOOD.dark, 0.035, 0.03, rows * 0.115 + 0.25, q[0], y + rows * 0.0575 + 0.1, q[1], 6); }
  },
  // a rope bed
  charpai(x, y, z, ry = 0) {
    const c = Math.cos(ry), s = Math.sin(ry), at = (u, d) => [x + c * u + s * d, z - s * u + c * d], b = (w, h, d, u, v, e, col = WOOD.mid) => { const q = at(u, e); T.box('wood', col, w, h, d, q[0], y + v, q[1], ry, 0, 0, 0.9); };
    for (const u of [-0.9, 0.9]) for (const d of [-0.42, 0.42]) { const q = at(u, d); lathe('wood', WOOD.dark, [[0.03, 0], [0.045, 0.1], [0.03, 0.2], [0.05, 0.36], [0.045, 0.5], [0, 0.5]], q[0], y, q[1], 8); }
    for (const d of [-0.42, 0.42]) b(1.8, 0.06, 0.06, 0, 0.42, d); for (const u of [-0.9, 0.9]) b(0.06, 0.06, 0.84, u, 0.42, 0);
    for (let k = 0; k < 14; k++) { const q = at(-0.8 + k * 0.123, 0); T.box('cloth', jit('#c4b083', 0.25), 0.055, 0.012, 0.84, q[0], y + 0.435 - Math.sin(k / 13 * Math.PI) * 0.035, q[1], ry + (k % 2 ? 0.05 : -0.05)); } for (let k = 0; k < 7; k++) { const q = at(0, -0.34 + k * 0.113); T.box('cloth', jit('#b39e70', 0.25), 1.74, 0.01, 0.05, q[0], y + 0.425, q[1], ry); }
    const q = at(0.55, 0.02); T.box('cloth', '#7a3b32', 0.62, 0.1, 0.8, q[0], y + 0.49, q[1], ry + 0.05); T.box('cloth', '#c9a45a', 0.63, 0.102, 0.08, q[0], y + 0.49, q[1], ry + 0.05); T.seat(x, y, z, 0.95, 0.46, ry, 0.45);
  },
  // a hurricane lantern hung at (x, y, z); light: also a light for the world (its share of a street lamp's)
  lantern(x, y, z, light = 0) {
    T.cyl('metal', '#5b5a4c', 0.07, 0.075, 0.06, x, y, z, 12); T.cyl('metal', '#5b5a4c', 0.045, 0.06, 0.05, x, y + 0.235, z, 10); T.cyl('metal', '#3a3830', 0.03, 0.03, 0.05, x, y + 0.28, z, 8); T.cyl('bulb', '#fff', 0.035, 0.03, 0.12, x, y + 0.115, z, 8);
    for (const e of [-1, 1]) T.box('metal', '#4a483c', 0.01, 0.24, 0.012, x + e * 0.068, y + 0.12, z); T.put('metal', new THREE.TorusGeometry(0.07, 0.004, 4, 12, Math.PI), T.L(x, y + 0.27, z), '#3a3830');
    if (light) T.lampAt(x, y + 0.12, z + 0.1, light);
  },
  // maize or chillies hung to dry
  string(x, y, z, n, kind = 'corn') { for (let k = 0; k < n; k++) for (let j = 0; j < 3; j++) { const a = j * 2.1 + k, r = 0.045; T.put('leaf', kind === 'corn' ? new THREE.CapsuleGeometry(0.026, 0.1, 2, 6) : new THREE.ConeGeometry(0.014, 0.1, 5), T.L(x + Math.sin(a) * r, y - k * (kind === 'corn' ? 0.1 : 0.06), z + Math.cos(a) * r, 0.35 * Math.cos(a) + (kind === 'corn' ? 0 : Math.PI), 0, -0.35 * Math.sin(a)), jit(kind === 'corn' ? '#cf9a34' : '#8e2119', 0.35)); } },
  // wool and cloth over a line from a to b
  washing(x0, x1, y, z) { const cs = ['#7a2f2a', '#c9b78e', '#3c4d5a', '#8a6a34', '#d8d0bc']; T.box('metal', '#5a5040', x1 - x0, 0.008, 0.008, (x0 + x1) / 2, y, z); for (let x = x0 + 0.35, k = 0; x < x1 - 0.3; x += 0.55 + R() * 0.3, k++) { const w = 0.4 + R() * 0.25, h = 0.55 + R() * 0.45; T.box('cloth', cs[k % 5], w, h, 0.012, x, y - h / 2, z, 0, (R() - 0.5) * 0.1); T.box('cloth', cs[(k + 1) % 5], w + 0.004, 0.05, 0.014, x, y - h + 0.09, z); } },
  tin: (x, y, z, c = '#8a7a52') => { T.box('metal', jit(c, 0.3), 0.23, 0.34, 0.23, x, y + 0.17, z, (R() - 0.5) * 0.3); T.cyl('metal', '#6a6250', 0.06, 0.06, 0.02, x, y + 0.35, z, 10); },   // (a kerosene or ghee tin)
  crate: (x, y, z, w = 0.5, h = 0.32, d = 0.36, ry = 0) => { T.box('wood', jit(WOOD.pale), w, h, d, x, y + h / 2, z, ry, 0, 0, 1.6); for (const e of [-1, 1]) for (const v of [0.15, 0.85]) { const q = [x + Math.sin(ry) * e * (d / 2 + 0.008), z + Math.cos(ry) * e * (d / 2 + 0.008)]; T.box('wood', WOOD.mid, w + 0.02, 0.05, 0.016, q[0], y + h * v, q[1], ry); } },
};

/* ---- the shop ---- */
// a sign's colour as it is after some summers
const dull = c => { const k = new THREE.Color(c), h = {}; k.getHSL(h); return '#' + k.setHSL(h.h, Math.min(h.s, 0.42), Math.min(h.l, 0.3)).getHexString(); };
// what stands on the shelves of each trade, one thing at a time from (x, y, d): returns how wide it was. Four shelves, the lowest first
const bolt = (x, y, d, cs, h = 0.1) => { T.box('cloth', jit(cs[R() * cs.length | 0], 0.2), 0.32, h + R() * 0.1, 0.26, x, y + h / 2 + 0.03, d, R() * 0.1); return 0.38; };
const bottle = (x, y, d, c, k = 1) => { lathe('bottle', c, [[0, 0], [0.035, 0], [0.036, 0.1], [0.014, 0.14], [0.014, 0.17], [0.019, 0.175], [0, 0.175]].map(p => [p[0] * k, p[1] * k]), x, y, d, 8); return 0.1 * k; };
const loaf = (x, y, d) => { T.put('leaf', new THREE.SphereGeometry(0.1, 8, 6).scale(1.15, 0.6, 0.8), T.L(x, y + 0.055, d, 0, R()), jit('#b07a42', 0.25)); return 0.25; };
const book = (x, y, d) => { const w = 0.03 + R() * 0.03, h = 0.2 + R() * 0.09; T.box('cloth', jit(['#6a2f28', '#2f4452', '#4a5638', '#7a6238', '#3a3230'][R() * 5 | 0], 0.2), w, h, 0.17, x, y + h / 2, d, 0, 0, R() < 0.1 ? 0.18 : 0); return w - 0.055; };
const candle = (x, y, d) => { const h = 0.1 + R() * 0.12; T.cyl('leaf', ['#e6dcc0', '#d8c69a', '#a8573f', '#c9b9a0'][R() * 4 | 0], 0.025, 0.025, h, x, y + h / 2, d, 8); return 0.07; };
const fruit = (x, y, d) => { T.box('wood', jit(WOOD.pale), 0.42, 0.12, 0.32, x, y + 0.06, d, 0, 0, 0, 1.4); const c = ['#a8362a', '#7f9a3a', '#c98a3a', '#6b3150'][R() * 4 | 0]; for (let i = 0; i < 9; i++) T.put('leaf', new THREE.IcosahedronGeometry(0.052, 1), T.L(x - 0.13 + (i % 3) * 0.13, y + 0.15, d - 0.09 + (i / 3 | 0) * 0.09), jit(c, 0.25)); return 0.47; };
const TRADE = {
  chemist: [(x, y, d) => { T.box('wood', jit(WOOD.pale), 0.26, 0.24, 0.26, x, y + 0.12, d); T.cyl('brass', '#8f7238', 0.015, 0.015, 0.02, x, y + 0.12, d + 0.14, 6, true, Math.PI / 2); return 0.28; }, (x, y, d) => bottle(x, y, d, '#5a3a1e', 1.35), (x, y, d) => bottle(x, y, d, ['#3a5a48', '#5a3a1e', '#2f4a66'][R() * 3 | 0], 1.2), (x, y, d) => { props.pot(x, y, d, 0.42, '#d8cdb4'); return 0.2; }],
  woollens: [(x, y, d) => bolt(x, y, d, ['#6a2f28', '#3c4d5a', '#8a7a5a', '#4f5a3e']), (x, y, d) => bolt(x, y, d, ['#c9b78e', '#7a5c42', '#5a3a48']), (x, y, d) => bolt(x, y, d, ['#a89a78', '#6b6a62', '#7a3b32']), (x, y, d) => { T.put('cloth', new THREE.SphereGeometry(0.1, 10, 6, 0, 6.3, 0, 1.6), T.L(x, y, d), jit(['#5a4638', '#6a6a60', '#6a2f28'][R() * 3 | 0])); return 0.24; }],
  bakery: [(x, y, d) => { props.basket(x, y, d, 0.8); return 0.42; }, loaf, loaf, (x, y, d) => { props.tin(x, y, d, '#a88a52'); return 0.28; }],
  mithai: [(x, y, d) => { props.tin(x, y, d, ['#8a4a34', '#a88a52'][R() * 2 | 0]); return 0.28; }, (x, y, d) => { T.cyl('brass', jit('#9c7a42'), 0.17, 0.15, 0.02, x, y + 0.01, d, 14); for (let i = 0; i < 8; i++) T.put('leaf', new THREE.IcosahedronGeometry(0.035, 0), T.L(x + Math.cos(i * 0.8) * 0.09, y + 0.05, d + Math.sin(i * 0.8) * 0.09), jit('#c98a3a', 0.4)); return 0.4; }, (x, y, d) => bottle(x, y, d, ['#a8573f', '#c9a24a', '#7d8a4a'][R() * 3 | 0], 1.5), (x, y, d) => { T.box('cloth', jit('#b8925a', 0.3), 0.2, 0.1, 0.16, x, y + 0.05, d); return 0.24; }],
  barber: [(x, y, d) => bottle(x, y, d, ['#2f4a66', '#7a3b22', '#3a5a48'][R() * 3 | 0], 1.1), (x, y, d) => { T.box('cloth', jit('#e4dcc8', 0.08), 0.26, 0.08 + R() * 0.08, 0.2, x, y + 0.06, d); return 0.3; }, (x, y, d) => { T.cyl('brass', '#b8c4c8', 0.13, 0.13, 0.012, x, y + 0.17, d - 0.02, 18, true, Math.PI / 2); T.cyl('brass', '#8f7238', 0.148, 0.148, 0.01, x, y + 0.17, d - 0.03, 18, true, Math.PI / 2); return 0.36; }, (x, y, d) => bottle(x, y, d, ['#c9a24a', '#8a3a4a', '#4a6a5a'][R() * 3 | 0], 1.3)],
  tailor: [(x, y, d) => { T.box('cloth', jit(['#4a3a2a', '#6a2f28', '#2f3a48'][R() * 3 | 0], 0.15), 0.3, 0.13, 0.28, x, y + 0.07, d); return 0.36; }, (x, y, d) => bolt(x, y, d, ['#b5622e', '#c99a3a', '#6b6a3a']), (x, y, d) => bolt(x, y, d, ['#7a3b32', '#3c4d5a', '#a87a4a']), (x, y, d) => { T.cyl('cloth', jit(['#3a3028', '#6a5a46', '#5a2f28'][R() * 3 | 0]), 0.15, 0.15, 0.015, x, y + 0.01, d, 14); T.cyl('cloth', jit(['#3a3028', '#6a5a46', '#5a2f28'][R() * 3 | 0]), 0.09, 0.075, 0.12, x, y + 0.07, d, 12); return 0.36; }],
  butcher: [(x, y, d) => { props.pot(x, y, d, 0.6, '#d8cdb4'); return 0.31; }, (x, y, d) => { T.box('wood', jit(WOOD.pale), 0.4, 0.03, 0.26, x, y + 0.015, d); T.put('leaf', new THREE.SphereGeometry(0.1, 9, 6), T.L(x - 0.05, y + 0.09, d), jit('#5a2a22', 0.15)); T.cyl('leaf', '#d8c4a4', 0.022, 0.022, 0.16, x + 0.11, y + 0.08, d, 6, true, 0, 1.3); return 0.46; }, (x, y, d) => { props.tin(x, y, d, '#a88a52'); return 0.28; }, (x, y, d) => { props.basket(x, y, d, 0.6); return 0.34; }],
  books: [book, book, book, (x, y, d) => { T.box('cloth', jit('#cdbf9c', 0.12), 0.24, 0.05 + R() * 0.12, 0.2, x, y + 0.06, d); return 0.3; }],
  candles: [candle, candle, candle, (x, y, d) => { props.pot(x, y, d, 0.4, '#b98a5a'); return 0.2; }],
  curio: [(x, y, d) => { props.pot(x, y, d, 0.6); return 0.3; }, (x, y, d) => { T.cyl('brass', jit('#9c7a42'), 0.06, 0.03, 0.12, x, y + 0.06, d, 10); return 0.17; }, (x, y, d) => { T.box('wood', jit(WOOD.mid), 0.14, 0.09, 0.05, x, y + 0.13, d); for (const e of [-1, 1]) T.box('wood', WOOD.dark, 0.02, 0.09, 0.04, x + e * 0.05, y + 0.045, d); T.box('wood', jit(WOOD.mid), 0.04, 0.09, 0.04, x + 0.08, y + 0.2, d, 0, 0, -0.4); return 0.24; }, (x, y, d) => { props.gagar(x, y, d); return 0.36; }],
  fruits: [fruit, fruit, (x, y, d) => bottle(x, y, d, ['#8a3a2a', '#c98a3a', '#7a4a6a'][R() * 3 | 0], 1.4), (x, y, d) => { props.basket(x, y, d, 0.6); return 0.34; }],
};
export function shopFront(p, K, W, D, B, FH, SD, balc) {
  const sw = W - 0.8, z = D / 2, eat = (p.look || p.shop) === 'dhaba', z0 = z - SD, kind = p.look || p.shop;
  beam(WOOD.dark, sw + 0.5, 0.24, 0.3, 0, B + 2.5, z - 0.08); for (const e of [-1, 1]) beam(WOOD.dark, 0.2, 2.4, 0.26, e * (sw / 2 + 0.02), B + 1.2, z - 0.06);
  for (let k = 0; k < sw / 0.16; k++) T.put('wood', new THREE.SphereGeometry(0.04, 6, 4), T.L(-sw / 2 + 0.08 + k * 0.16, B + 2.5, z + 0.08), WOOD.pale);
  // the plank shutters that close it at night, lifted out and stood at the sides
  for (const e of [-1, 1]) for (let k = 0; k < 4; k++) beam(jit(WOOD.door, 0.25), 0.25, 2.15, 0.035, e * (W / 2 - 0.12 - (k % 2) * 0.05), B + 1.08, z + 0.06 + k * 0.04, 0, -0.03);
  // a penthouse roof of slates on brackets, over whoever is buying
  if (!balc) { T.put('slate', slates(sw + 0.9, 1.25, 0.34, B + 3.02, 1), T.L(0, 0, z - 0.05), '#a09d96'); T.box('wood', WOOD.mid, sw + 0.8, 0.05, 1.24, 0, B + 3.0 - 0.21, z + 0.54, 0, 0.34, 0, 0.8); for (let k = 0; k < 4; k++) { const x = -sw / 2 + k * sw / 3; beam(WOOD.dark, 0.09, 0.09, 1.1, x, B + 2.55, z + 0.45, 0, -0.62); } }
  // the board, hung on two hooks
  const by = balc ? B + FH + 0.52 : B + FH + 0.62, bz = balc ? z + 1.09 : z + 0.1, bw = Math.min(3.1, sw - 0.3), bh = bw / 4;
  beam(WOOD.dark, bw + 0.12, bh + 0.1, 0.05, 0, by, bz); T.board(painted(K.name.toUpperCase(), K.sub, { bg: dull(K.board[0]), fg: K.board[1] === '#ffffff' ? '#ecdcae' : K.board[1] }), bw, bh, 0, by, bz + 0.03);
  // inside: rough shelves on the back wall, a plank counter
  const floor = B + 0.04, c0 = -sw / 2 + 0.05, c1 = sw / 2 - 0.8, cw = c1 - c0, cx = (c0 + c1) / 2, cz = z - 0.35;
  T.box('plaster', '#a88f68', sw - 0.02, 2.4, 0.03, 0, B + 1.2, z0 + 0.02); for (const x of [-sw / 2 + 0.12, 0, sw / 2 - 0.12]) beam(WOOD.dark, 0.07, 2.1, 0.32, x, B + 1.05, z0 + 0.2);
  const ys = [0.42, 0.88, 1.34, 1.8]; for (const y of ys) beam(WOOD.mid, sw - 0.12, 0.04, 0.34, 0, B + y, z0 + 0.2);
  for (let k = 0; k < 7; k++) beam(WOOD.dark, 0.1, 0.13, SD, -sw / 2 + 0.2 + k * (sw - 0.4) / 6, B + 2.4, z - SD / 2);   // the floor above, on its beams
  const on = (y, f) => { for (let x = -sw / 2 + 0.3; x < sw / 2 - 0.25;) x += f(x, B + y + 0.02, z0 + 0.22) + R() * 0.12; };
  if (eat) {
    T.box('plaster', '#97704e', cw, 0.62, 0.62, cx, B + 0.31, cz); T.box('plaster', '#a57f5c', cw + 0.05, 0.06, 0.66, cx, B + 0.64, cz);   // the clay hearth
    for (let i = 0; i < 3; i++) { const x = c0 + 0.38 + i * 0.62; if (x > c1 - 0.3) break; T.box('leaf', '#1c1410', 0.3, 0.26, 0.02, x, B + 0.28, cz + 0.311); T.box('bulb', '#fff', 0.14, 0.035, 0.012, x, B + 0.18, cz + 0.322); lathe('metal', '#4a4640', [[0, 0], [0.14, 0], [0.22, 0.1], [0.225, 0.2], [0.2, 0.28], [0.24, 0.3], [0.22, 0.31], [0.19, 0.29], [0, 0.27]], x, B + 0.67, cz, 16); for (let q = 0; q < 3; q++) T.cyl('wood', '#8c745a', 0.025, 0.03, 0.5, x - 0.07 + q * 0.07, B + 0.17, cz + 0.42, 5, true, Math.PI / 2 - 0.15); }
    on(ys[0], (x, y, d) => { props.pot(x, y, d, 0.8); return 0.4; }); on(ys[1], (x, y, d) => { props.gagar(x, y, d); return 0.42; });
    on(ys[2], (x, y, d) => { const n = 3 + R() * 5 | 0; for (let i = 0; i < n; i++) T.cyl('brass', jit('#9c7a42'), 0.11, 0.125, 0.016, x, y + 0.01 + i * 0.018, d, 14); return 0.3; }); on(ys[3], (x, y, d) => { T.cyl('brass', jit('#a08048'), 0.035, 0.045, 0.11, x, y + 0.055, d, 10); return 0.13; });
    T.sack(c1 + 0.42, z0 + 0.75, 0.4, 0.95, floor); T.sack(c1 + 0.38, z0 + 1.35, 2, 0.9, floor, '#9a8a66');
  } else {
    const trade = TRADE[p.shop] || TRADE[kind];
    beam(WOOD.mid, cw, 0.9, 0.05, cx, B + 0.47, cz + 0.27); for (let k = 0; k < cw / 0.8; k++) beam(WOOD.dark, 0.08, 0.9, 0.06, c0 + 0.05 + k * 0.8, B + 0.47, cz + 0.29); beam(WOOD.pale, cw + 0.06, 0.05, 0.62, cx, B + 0.945, cz);
    if (trade) ys.forEach((y, i) => on(y, trade[i]));
    else { on(ys[0], (x, y, d) => { props.tin(x, y, d, ['#8a7a52', '#6d7a5a', '#9a5a3a'][R() * 3 | 0]); return 0.3; }); on(ys[1], (x, y, d) => { props.pot(x, y, d, 0.62, '#c9b48c'); return 0.31; });
    on(ys[2], (x, y, d) => { T.box('cloth', jit(['#8a4a34', '#c8b07a', '#4d5e4a', '#6a3a3a'][R() * 4 | 0], 0.2), 0.3, 0.09 + R() * 0.12, 0.26, x, y + 0.08, d, R() * 0.1); return 0.36; }); on(ys[3], (x, y, d) => { T.box('cloth', jit(['#c6a25a', '#a9432f', '#d8cba6'][R() * 3 | 0], 0.15), 0.11, 0.15, 0.08, x, y + 0.075, d, R() * 0.2); return 0.13; }); }
    if (!trade || kind === 'bakery' || p.shop === 'fruits') for (let i = 0; i < 4; i++) { T.sack(sw / 2 - 0.34, z0 + 0.62 + i * 0.46, i * 1.7, 0.82, floor, ['#a08a5c', '#93805a', '#ab9566', '#9a8456'][i]); }
    // what hangs at the front of these, and stands beside the door: joints and sausages; coats on a rail; the striped pole
    if (p.shop === 'butcher') { T.cyl('metal', '#4a4640', 0.014, 0.014, cw, cx, B + 2.12, z - 0.62, 6, true, 0, Math.PI / 2); for (let i = 0; i < 6; i++) { const x = c0 + 0.25 + i * (cw - 0.5) / 5; T.box('metal', '#5a564e', 0.01, 0.12, 0.01, x, B + 2.05, z - 0.62); if (i % 3 === 1) for (let q = 0; q < 4; q++) T.cyl('leaf', jit('#5a3022', 0.15), 0.026, 0.026, 0.13, x + (q % 2 ? 0.02 : -0.02), B + 1.93 - q * 0.12, z - 0.62, 7, true, 0, q % 2 ? 0.3 : -0.3); else { T.put('leaf', new THREE.SphereGeometry(0.1, 9, 7).scale(1, 1.9, 0.8), T.L(x, B + 1.8, z - 0.62), jit('#54281f', 0.15)); T.cyl('leaf', '#dccbaa', 0.02, 0.026, 0.14, x, B + 1.98, z - 0.62, 6); } } }
    if (p.shop === 'tailor') { const x = -W / 2 + 0.62, d = z + 0.75; for (const e of [-1, 1]) T.box('wood', WOOD.dark, 0.05, 1.6, 0.05, x + e * 0.5, B + 0.8, d); T.cyl('wood', WOOD.mid, 0.018, 0.018, 1.05, x, B + 1.56, d, 6, true, 0, Math.PI / 2); ['#a5522e', '#c99a3a', '#5a6a3a', '#7a4a5a', '#3c4d5a'].forEach((c, i) => { const q = x - 0.38 + i * 0.19; T.box('cloth', jit(c, 0.12), 0.07, 0.82, 0.4, q, B + 1.08, d); T.box('cloth', jit(c, 0.12), 0.07, 0.12, 0.26, q, B + 1.5, d); }); }
    if (p.shop === 'barber') { const x = W / 2 - 0.42, d = z + 0.3; T.cyl('brass', '#8f7238', 0.1, 0.08, 0.08, x, B + 1.38, d, 12); for (let i = 0; i < 9; i++) T.cyl('plaster', ['#b8322a', '#efe8d8', '#2f4a78'][i % 3], 0.075, 0.075, 0.09, x, B + 1.46 + i * 0.09, d, 14); T.cyl('brass', '#8f7238', 0.08, 0.1, 0.08, x, B + 2.27, d, 12); T.put('brass', new THREE.SphereGeometry(0.06, 10, 7), T.L(x, B + 2.36, d), '#8f7238'); T.box('metal', '#4a4640', 0.03, 0.03, 0.34, x, B + 1.9, z + 0.13); }
    // the beam scale: a brass arm, two pans on cords
    const x = c1 - 0.55, y = B + 1.75; T.cyl('brass', '#8f6f38', 0.012, 0.012, 0.62, x, y, cz + 0.05, 6, true, 0, Math.PI / 2 + 0.07); T.box('metal', '#4a4434', 0.012, 0.5, 0.012, x, y + 0.25, cz + 0.05); for (const e of [-1, 1]) { T.cyl('brass', '#a07c40', 0.13, 0.09, 0.03, x + e * 0.3, y - 0.52 - e * 0.02, cz + 0.05, 16); for (const q of [0, 2.1, 4.2]) T.box('metal', '#8a7a5a', 0.005, 0.52, 0.005, x + e * 0.3 + Math.sin(q) * 0.05, y - 0.26 - e * 0.02, cz + 0.05 + Math.cos(q) * 0.05, 0, Math.cos(q) * -0.2, Math.sin(q) * 0.2); }
  }
  props.lantern(eat ? 0.9 : -0.9, B + 1.9, z - 0.5, 0.55); T.box('metal', '#3a3830', 0.006, 0.2, 0.006, eat ? 0.9 : -0.9, B + 2.28, z - 0.5);
}

/* ---- a house, whole ---- */
export function oldHouse(tools, p, { W, D, FH, B, SD, K }) {
  T = tools; R = rng(700 + Math.round(p.x * 7 + p.z)); const H = B + 2 * FH, z = D / 2, sw = W - 0.8, home = !p.shop, eat = p.shop === 'dhaba', wall = home ? LIME[1] : LIME[0], up = p.y - p.road;
  T.bbox('vstone', '#aca498', W + 0.5, B + 3, D + 0.5, 0, B - (B + 3) / 2, 0, 0, 0, 0, 0.45);
  if (home) T.bbox('vstone', STONE, W, FH + B, D, 0, (FH + B) / 2, 0, 0, 0, 0, 0.42);
  else {
    T.bbox('vstone', STONE, W, B, D, 0, B / 2, 0, 0, 0, 0, 0.42); T.bbox('vstone', STONE, W, FH, D - SD, 0, B + FH / 2, -SD / 2, 0, 0, 0, 0.42); for (const s of [-1, 1]) T.bbox('vstone', STONE, 0.4, FH, SD, s * (W / 2 - 0.2), B + FH / 2, z - SD / 2, 0, 0, 0, 0.42);
    T.bbox('vstone', STONE, sw, FH - 2.45, 0.3, 0, B + 2.45 + (FH - 2.45) / 2, z - 0.15, 0, 0, 0, 0.42); T.box('stone', '#a89c88', sw, 0.04, SD - 0.05, 0, B + 0.02, z - SD / 2, 0, 0, 0, 0.9);
  }
  T.bbox('lime', wall, W, FH, D, 0, B + FH * 1.5, 0, 0, 0, 0, 0.32); laces(W, D, B, B + FH, home);
  for (const s of [1, -1]) { beam(WOOD.dark, W + 0.3, 0.2, 0.16, 0, B + FH, s * (z - 0.02)); beam(WOOD.dark, 0.16, 0.2, D + 0.3, s * (W / 2 - 0.02), B + FH, 0); for (const e of [1, -1]) beam(WOOD.mid, 0.16, FH - 0.1, 0.16, s * (W / 2 - 0.05), B + FH * 1.5, e * (z - 0.05)); beam(WOOD.mid, 0.07, 0.1, D, s * W / 2, B + FH + 1.0 - 0.35, 0); }
  roof(W, D, H, wall);
  const balc = !eat; if (balc) balcony(W - 0.1, z, B + FH, 2.2);
  const paint = eat ? '#5d6e7a' : home ? '#4e6660' : '#7a4a34', y1 = B + FH + 1.42;
  for (const x of balc ? [-W * 0.32, W * 0.32] : [-W * 0.3, 0, W * 0.3]) win(x, y1, z + 0.01, 0, { lit: x < 0, paint }); if (balc) { for (const e of [-1, 1]) beam(paint, 0.42, 1.85, 0.05, e * 0.215, B + FH + 0.98, z + 0.03); beam(WOOD.dark, 1.2, 0.12, 0.12, 0, B + FH + 1.96, z + 0.05); for (const e of [-1, 1]) beam(WOOD.dark, 0.11, 1.95, 0.12, e * 0.5, B + FH + 1.0, z + 0.05); }
  for (const s of [1, -1]) { win(s * (W / 2 + 0.01), y1, D * 0.2, s * Math.PI / 2, { lit: s > 0, paint }); win(s * (W / 2 + 0.01), y1, -D * 0.22, s * Math.PI / 2, { paint }); win(s * (W / 2 + 0.01), B + 1.55, -D * 0.2, s * Math.PI / 2, { w: 0.45, h: 0.55, paint }); win(s * W * 0.25, y1, -z - 0.01, Math.PI, { paint }); }
  if (home) { door(z, B); win(-W * 0.32, B + 1.5, z + 0.01, 0, { w: 0.5, h: 0.65, paint }); win(W * 0.32, B + 1.5, z + 0.01, 0, { w: 0.5, h: 0.65, lit: true, paint }); props.lantern(0.95, B + 1.75, z + 0.22, 0.5); }
  else shopFront(p, K, W, D, B, FH, SD, balc);
  // steps up from the road, and the terrace they climb
  if (up > 0.3) {
    const n = Math.ceil(up / 0.2), sx = W / 2 - 0.2, st = Math.min(0.3, (W - 1) / n);
    for (let k = 0; k < n; k++) { const hk = (k + 1) * up / n + 0.3, u = sx - (n - 1 - k) * st - st / 2; T.bbox('vstone', '#b2a99a', st, hk - 0.06, 0.75, u, -up - 0.33 + hk / 2, p.hd + 0.975, 0, 0, 0, 0.45); T.box('slate', jit('#b0aca2', 0.16), st + 0.05, 0.06, 0.82, u - 0.02, -up - 0.33 + hk, p.hd + 0.99, 0, 0, 0, 0.8); T.floorL(u, p.hd + 0.975, st / 2 + 0.02, 0.375, p.y - up + (k + 1) * up / n); }
    T.bbox('vstone', '#b8af9f', W + 0.5, up + 0.3, 0.6, 0, -(up + 0.3) / 2, p.hd + 0.3, 0, 0, 0, 0.42); for (let x = -W / 2 - 0.3; x < W / 2 + 0.25;) { const w = Math.min(0.5 + R() * 0.4, W / 2 + 0.3 - x); T.box('slate', jit('#aaa69c', 0.16), w - 0.02, 0.07, 0.72, x + w / 2, 0.035, p.hd + 0.3 + (R() - 0.5) * 0.03, 0, 0, 0, 0.8); x += w; }
    T.solidL(0, p.hd + 0.3, (W + 0.5) / 2, 0.3, 0, p.y - up - 1, p.y - 0.12);
  }
  // what the household leaves outside, up on the plinth and the terrace (the way to the door or the counter stays open)
  if (home) {
    props.wood(-W * 0.31, B, z + 0.24, 1.5, 6); for (const [i, k] of [[0, 1], [1, 0.8]]) props.pot(W * 0.24 + i * 0.4, B, z + 0.2, k); props.gagar(W * 0.24 + 0.95, B, z + 0.2);
    for (let k = 0; k < 5; k++) props.string(-W * 0.4 + k * 0.62, B + FH - 0.22, z + 1.02, 5 + (R() * 3 | 0)); props.string(W * 0.36, B + FH - 0.22, z + 1.02, 11, 'chilli'); props.string(W * 0.42, B + FH - 0.22, z + 1.02, 9, 'chilli');
    props.washing(-W * 0.42, -0.5, B + FH + 1.72, z + 0.85); props.basket(W * 0.36, B + FH + 0.05, z + 0.6); props.basket(-W * 0.46 + 0.1, 0.07, p.hd + 0.35, 1.1);
  } else if (eat) {
    props.wood(W / 2 + 0.3, 0, -D * 0.18, 2.2, 8, Math.PI / 2); for (let k = 0; k < 4; k++) props.string(-sw / 2 + 0.3 + k * 0.28, B + 2.35, z - 0.25, 8, 'chilli'); props.basket(-W / 2 + 0.05, B, z + 0.42, 0.9);
  } else {
    for (let k = 0; k < 4; k++) props.string(-sw / 2 + 0.25 + k * 0.4, B + 2.35, z - 0.2, 4, k % 2 ? 'corn' : 'chilli'); props.basket(-sw / 2 + 0.1, B, z + 0.3, 0.85); props.tin(W / 2 - 0.05, B, z + 0.3, '#5e6e74'); props.washing(-W * 0.4, W * 0.1, B + FH + 1.72, z + 0.8); props.basket(W * 0.38, B + FH + 0.05, z + 0.5);
  }
  T.solidL(0, 0, W / 2 + 0.12, D / 2 + 0.12, 0, p.y - 3, p.y + H + 3, false, undefined, false);
  return H;
}

/* ---- the tea stall by the road head ---- */
export function oldTapri(tools, p) {
  T = tools; R = rng(911);
  T.bbox('plaster', '#97704e', 2.2, 0.9, 0.55, 0, 0.45, 0.2); beam(WOOD.pale, 2.32, 0.06, 0.68, 0, 0.95, 0.22); beam(WOOD.mid, 2.2, 1.0, 0.05, 0, 1.45, -0.95); for (const y of [1.3, 1.7]) beam(WOOD.mid, 2.1, 0.04, 0.3, 0, y, -0.8);
  for (const [x, z] of [[-1.15, 0.6], [1.15, 0.6], [-1.15, -1.0], [1.15, -1.0]]) T.cyl('wood', WOOD.grey, 0.06, 0.05, 2.5, x, 1.24, z, 7);
  for (const z of [0.6, -1]) beam(WOOD.dark, 2.7, 0.1, 0.1, 0, z > 0 ? 2.3 : 2.62, z); T.put('slate', slates(2.9, 2.5, 0.19, 2.86, 1), T.L(0, 0, -1.35), '#a09d96'); T.box('wood', WOOD.mid, 2.85, 0.04, 2.45, 0, 2.6, -0.15, 0, 0.19, 0, 0.8);
  T.box('cloth', '#a4916a', 2.3, 0.42, 0.012, 0, 2.05, 0.68, 0, 0.06); T.board(painted('TEA', 'Buns · Fritters', { bg: '#7b5a2c', fg: '#f0e2b8' }), 1.2, 0.3, 0, 2.08, 0.715);
  for (let x = -0.9; x < 1; x += 0.32) props.tin(x, 1.32, -0.8); for (let x = -0.95; x < 1; x += 0.15) T.cyl('brass', jit('#a08048'), 0.035, 0.045, 0.1, x, 1.77, -0.8, 9); props.lantern(0.95, 1.9, 0.5, 0.5); props.gagar(1.0, 0, -0.45); props.wood(-1.45, 0, -0.35, 1.0, 5, Math.PI / 2);
  beam(WOOD.mid, 1.7, 0.06, 0.34, 0, 0.45, 1.75); for (const x of [-0.65, 0.65]) { T.cyl('wood', WOOD.dark, 0.05, 0.05, 0.44, x, 0.22, 1.65, 6); T.cyl('wood', WOOD.dark, 0.05, 0.05, 0.44, x, 0.22, 1.86, 6); }
}
// the road head's board and the village's name, painted by the forest office
export const trekBoard = (tools, a, b) => { T = tools; return painted(a, b, { bg: '#3c4a34', fg: '#e6dcb6', font: SER }); };
