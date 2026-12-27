// The homes of the towns, eight kinds of them, and no two neighbours of a kind: each has a shape, a roof, walls and a door of its
// own, and inside (homesIn.js) a room of its own trade. Its door opens, and a stair along the wall goes up through every storey it has.
//   townhouse  tall, coloured lime, its gable to the street, a bay window over the door
//   weaver     half-timbered, the upper floor jutting out over the street
//   farm       long and low, of stone, a veranda on posts all along the front
//   lodge      squared logs under shingles, crossed at the corners, a deep porch under a gable
//   villa      four-square, a hipped roof, a columned porch, windows in ranks
//   mason      red brick with stone bands, the gable in steps
//   tower      narrow, a stone foot, timber above it, a pointed roof
//   byre       stone below, boards above, a stair up its side to a gallery
import { rng } from '../core/math.js';
import { WOOD, STONES, BX, pick, mix, slab, pane, gallery, roofOver, lendParts, stairs, yard } from './frontier.js';
import { beam, jit, props } from './heritage.js';

export const KINDS = ['townhouse', 'weaver', 'farm', 'lodge', 'villa', 'mason', 'tower', 'byre'];
// what each town has most of
const LEAN = { Nainital: [5, 4, 1, 1, 4, 4, 3, 1], Sankri: [1, 2, 5, 3, 1, 1, 2, 5], Meghtal: [1, 2, 3, 6, 2, 1, 3, 4], Wrenfield: [1, 5, 4, 1, 3, 3, 1, 2], Blackthorn: [1, 1, 3, 6, 0, 1, 4, 4], Cedarfell: [0, 3, 2, 6, 1, 2, 5, 2] };
const TH = 0.3, FH = 2.85, B = 0.35;   // (walls, a storey, the floor above the terrace)
let T = null, R = null;

/** which kind stands where: by the town, by how wide the plot is, and unlike the nearest ones */
export function shareOut(plots) {
  const L = plots.filter(p => !p.shop); for (const p of L) p.type = null;
  for (const p of L) {
    const r = rng(300 + Math.round(p.x * 5 + p.z * 11)), W = 2 * p.hw - 0.5, near = L.filter(q => q !== p && q.type).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, 4).filter(q => Math.hypot(q.x - p.x, q.z - p.z) < 45).map(q => q.type), all = L.map(q => q.type);
    const w = KINDS.map((k, i) => near.includes(k) || (k === 'tower' && W > 7.2) || (/farm|villa|byre/.test(k) && W < 6) || (k === 'lodge' && W < 5.2) ? 0 : (LEAN[p.town] || LEAN.Meghtal)[i] / (1 + all.filter(t => t === k).length * 0.35)); let u = r() * w.reduce((a, b) => a + b, 0); p.type = 'townhouse'; for (let i = 0; i < KINDS.length; i++) if (w[i] && (u -= w[i]) <= 0) { p.type = KINDS[i]; break; }
  }
}

/* ---- the shell of the ground floor: four walls, a way in at dx ---- */
function ring(mat, col, W, D, y, h, dx, dw, dh, s = 0.42) {
  const z = D / 2 - TH / 2, a = dx - dw / 2, b = dx + dw / 2, w0 = a + W / 2, w1 = W / 2 - b;
  T.bbox(mat, col, W, h, TH, 0, y + h / 2, -z, 0, 0, 0, s); for (const e of [-1, 1]) T.bbox(mat, col, TH, h, D - 2 * TH, e * (W / 2 - TH / 2), y + h / 2, 0, 0, 0, 0, s);
  T.bbox(mat, col, w0, h, TH, -W / 2 + w0 / 2, y + h / 2, z, 0, 0, 0, s); T.bbox(mat, col, w1, h, TH, W / 2 - w1 / 2, y + h / 2, z, 0, 0, 0, s); T.bbox(mat, col, dw, h - dh, TH, dx, y + dh + (h - dh) / 2, z, 0, 0, 0, s);
}
// The stair: along the wall away from the door, from near the front to near the back; the same in every storey, one over the other.
// n: storeys; s: which side; u: its open edge; vf, vt: its foot and its top; hole: from where on the floor above is left out
function flightOf(W, D, dx, n) {
  const X = W / 2 - TH, Z = D / 2 - TH, vf = Z - 1.0, run = Math.min(2.76, 2 * Z - 1.75); if (n < 2 || run < 2.1) return null; const s = dx > 0 ? -1 : 1, w = 0.92;
  return { n, s, w, u: s * (X - w), vf, vt: vf - run, run, hole: vf - 0.45, N: 12, X, Z };
}
// a band of stone round a house (round it, not through it: there are rooms behind)
function band(mat, c, w, h, d, y, s, t = 0.42) { for (const e of [-1, 1]) { T.bbox(mat, c, w, h, t, 0, y, e * (d - t) / 2, 0, 0, 0, s); T.bbox(mat, c, t, h, d - 2 * t, e * (w - t) / 2, y, 0, 0, 0, 0, s); } }
/** what stops a body, a ball and the camera: the plinth, the walls with the way in left open, all that is above */
export function solids(tools, p, W, D, dx, dw, dh, H, { jut = 0, y0 = 0, up = null } = {}) {
  const t = TH / 2, a = dx - dw / 2, b = dx + dw / 2, y = p.y + B, top = y + FH, on = (u, v, hw, hd, lo = p.y - 0.4, hi = top) => tools.solidL(u, v, hw, hd, 0, lo, hi, true, undefined, false);
  tools.solidL(0, 0, W / 2 + 0.25, D / 2 + 0.25, 0, p.y + y0 - 3, y).step = 0.42; tools.floorL(0, 0, W / 2 + 0.25, D / 2 + 0.25, y);
  on(0, -D / 2 + t, W / 2, t); for (const e of [-1, 1]) on(e * (W / 2 - t), 0, t, D / 2); on((-W / 2 + a) / 2, D / 2 - t, (a + W / 2) / 2, t); on((W / 2 + b) / 2, D / 2 - t, (W / 2 - b) / 2, t); on(dx, D / 2 - t, dw / 2, t, y + dh, top);
  const lid = up ? y + up.n * FH - 0.1 : top - 0.1; tools.solidL(0, 0, W / 2 + jut, D / 2 + jut, 0, lid, p.y + H + 3, false, undefined, false); if (!up) return;
  // the storeys above: four walls, a floor with the stair's hole in it, the steps, and a rail along them
  const J = jut, hi = lid + 0.1, wu = up.u - up.s * 0.02; on(0, -D / 2 + t - J / 2, W / 2 + J, t + J / 2, top - 0.1, hi); on(0, D / 2 - t + J / 2, W / 2 + J, t + J / 2, top - 0.1, hi); for (const e of [-1, 1]) on(e * (W / 2 - t + J / 2), 0, t + J / 2, D / 2, top - 0.1, hi);
  const strip = up.u + up.s * up.w / 2, mw = (up.X + Math.abs(up.u)) / 2, mu = -up.s * (up.X - mw);
  for (let k = 1; k < up.n; k++) { const Y = y + k * FH; for (const [u, hu, v0, v1] of [[mu, mw, -up.Z, up.Z], [strip, up.w / 2, up.hole, up.Z], [strip, up.w / 2, -up.Z, up.vt]]) { tools.solidL(u, (v0 + v1) / 2, hu, (v1 - v0) / 2, 0, Y - 0.12, Y).step = 0.42; tools.floorL(u, (v0 + v1) / 2, hu + 0.02, (v1 - v0) / 2 + 0.02, Y); } }
  for (let k = 0; k < up.n - 1; k++) {
    const Y = y + k * FH, st = up.run / up.N; for (let q = 1; q <= up.N; q++) { const v = up.vf - (q - 0.5) * st, yy = Y + q * FH / up.N; tools.floorL(strip, v, up.w / 2, st / 2 + 0.03, yy); }   // (floors only: a box to each tread, and he went round them as he goes round anything in his way)
    if (!k) on(strip, up.vt + 0.05, up.w / 2, 0.05, Y - 0.2, Y + FH - 0.4);   // (not in under it from the back)
    on(wu, (up.vf - 0.35 + up.vt) / 2, 0.04, (up.vf - 0.35 - up.vt) / 2, Y - 0.1, Y + FH + 0.95); if (k === up.n - 2) on(strip, up.hole, up.w / 2, 0.04, Y + FH, Y + FH + 0.95);
  }
}

/* ---- parts of their own ---- */
// a roof hipped on all four sides (sq: to a point)
function hipped(W, D, H, pitch, mat, ov = 0.6, sq = false) {
  const long = W >= D, LU = long ? W : D, LV = long ? D : W, rise = LV / 2 * Math.tan(pitch), at = (u, y, v) => long ? [u, y, v] : [v, y, u], drop = ov * Math.tan(pitch), lo = H - drop + 0.06, top = H + rise + 0.06, r = sq ? 0.02 : Math.max(0.02, (LU - LV) / 2), c = mat === 'slate' ? jit('#85827c', 0.14) : jit('#8a8171', 0.14), m = mat === 'slate' ? 'slate' : 'wood', U = LU / 2 + ov, V = LV / 2 + ov, n = Math.ceil(V / Math.cos(pitch) / 0.5);
  T.bbox(m, mix(c, '#4a4640', 0.4), W + 0.5, 0.14, D + 0.5, 0, H, 0, 0, 0, 0, 0.6);
  for (let k = 0; k < n; k++) { const f = k / n, g = (k + 1) / n, y0 = lo + (top - lo) * f + 0.035, y1 = lo + (top - lo) * g, u0 = U + (r - U) * f, u1 = U + (r - U) * g, v0 = V * (1 - f), v1 = V * (1 - g); for (const s of [1, -1]) { slab(T, m, jit(c, 0.2), at(-u0, y0, s * v0), at(u0, y0, s * v0), at(u1, y1, s * v1), at(-u1, y1, s * v1), 0.05, 0.75, true); slab(T, m, jit(c, 0.2), at(s * u0, y0, -v0), at(s * u0, y0, v0), at(s * u1, y1, v1), at(s * u1, y1, -v1), 0.05, 0.75, true); } }
  return rise;
}
const stack = (x, y, z, h, col = '#a69c8c', mat = 'vstone') => { T.bbox(mat, jit(col, 0.12), 0.62, h, 0.56, x, y + h / 2 - 0.4, z, 0, 0, 0, 0.5); BX('stone', '#8f877a', 0.76, 0.09, 0.7, x, y + h - 0.38, z); T.cyl('plaster', '#a8694a', 0.13, 0.11, 0.34, x, y + h - 0.17, z, 8, false); T.chimney?.(x, y + h, z); };
const post = (x, y, z, h, t = 0.16, c = WOOD.dark) => { T.bbox('wood', c, t, h, t, x, y + h / 2, z, 0, 0, 0, 0.8); T.solidL(x, z, t / 2, t / 2, 0, T.at() + y - 1, T.at() + y + h, true, undefined, false); };
// the frame of the way in, and what is over it: 'hood' | 'gable' | 'arch' | 'plain' | 'fan'
function wayIn(dx, z, dw, dh, over, c = WOOD.dark) {
  for (const e of [-1, 1]) beam(c, 0.13, dh + 0.06, TH + 0.12, dx + e * (dw / 2 + 0.045), B + dh / 2, z - TH / 2 + 0.03); beam(c, dw + 0.42, 0.17, TH + 0.16, dx, B + dh + 0.07, z - TH / 2 + 0.04); T.bbox('stone', '#b2ab9d', dw + 0.5, 0.1, 0.75, dx, B - 0.03, z + 0.3, 0, 0, 0, 0.7);
  if (over === 'hood') { slab(T, 'slate', '#8f8c86', [dx - 0.95, B + dh + 0.3, z + 0.85], [dx + 0.95, B + dh + 0.3, z + 0.85], [dx + 0.95, B + dh + 0.66, z], [dx - 0.95, B + dh + 0.66, z], 0.06, 0.7, false); for (const e of [-1, 1]) beam(c, 0.09, 0.09, 0.95, dx + e * 0.8, B + dh + 0.12, z + 0.38, 0, -0.72); }
  if (over === 'fan') { T.box('glassLit', '#fff', dw, 0.3, 0.03, dx, B + dh + 0.32, z + 0.02); for (let k = 0; k < 4; k++) beam(c, 0.035, 0.32, 0.05, dx - dw / 2 + k * dw / 3, B + dh + 0.32, z + 0.03); beam(c, dw + 0.3, 0.1, 0.16, dx, B + dh + 0.52, z + 0.04); }
  props.lantern(dx + dw / 2 + 0.32, B + 1.72, z + 0.2, 0.42); BX('metal', '#3a3830', 0.02, 0.02, 0.24, dx + dw / 2 + 0.32, B + 2.03, z + 0.1);
}

/* ---- a home, whole. Returns what the inside needs to know ---- */
export function home(tools, p, { gAt }) {
  T = tools; const k = p.type, seed = 1970 + Math.round(p.x * 13 + p.z * 7), W0 = 2 * p.hw - 0.5, D0 = 2 * p.hd - 0.5, age = rng(seed)(); R = rng(seed + 1); lendParts(tools, R, age);
  const stone = jit(pick(STONES), 0.1), dw = k === 'byre' ? 1.3 : k === 'villa' ? 1.15 : 1.0, dh = k === 'lodge' ? 1.95 : 2.05, wins = [], win = (s, t, y, o) => { const lv = Math.floor((y - B) / FH); if (lv >= 0) wins.push({ s, t, w: o.w, h: o.h, y: y - B - lv * FH, lv }); };   // (each by its storey)
  // (some do not fill their plot: a narrow tower, a lodge behind its porch)
  const W = k === 'tower' ? Math.min(W0, 5.6) : k === 'townhouse' ? Math.min(W0, 7.4) : W0, D = D0 - ({ farm: 1.7, lodge: 1.9, villa: 1.4, byre: 1.3 }[k] || 0);   // (those with a porch or a gallery: room for it on the terrace)
  const side = R() < 0.5 ? 1 : -1, off = (W / 2 - 1.5) * side, z = D / 2, put = (x, y, ry, o, f = 0) => { pane(x, y, ry === 0 ? z + (o.dz || 0) + 0.01 : ry === Math.PI ? -z - 0.01 : 0, ry, o); win('f', x, y, o); };
  const onSide = (s, t, y, o, f = 0) => { pane(s * (W / 2 + (o.dx || 0) + 0.01), y, t, s * Math.PI / 2, o); win(s > 0 ? 'r' : 'l', t, y, o); };
  let H, dx = 0, jut = 0, wall, paint, below = 0;
  // (about 1970, and not new then: lime gone grey and yellow, paint chalked by the sun, a little more on an older house)
  const old = (c, k = 1) => mix(c, '#978a72', (0.1 + 0.2 * age) * k), worn = c => mix(c, '#857b6a', 0.28 + 0.3 * age);
  { const g = Math.min(gAt(0, -z - 1.2), gAt(-W / 3, -z - 1.2), gAt(W / 3, -z - 1.2)) - p.y; if (g < -2.4) below = Math.min(3, Math.floor((-g + 0.6) / FH)); } const y0 = -below * FH;
  T.bbox('vstone', mix(stone, '#8f877a', 0.4), W + 0.5, B + 3, D + 0.5, 0, B - (B + 3) / 2, 0, 0, 0, 0, 0.45); if (below) { T.bbox('vstone', stone, W, below * FH + 0.02, D, 0, y0 / 2 - 0.05, 0, 0, 0, 0, 0.42); for (let f = 1; f <= below; f++) for (const s of [-1, 1]) pane(s * W * 0.25, -f * FH + 1.5, -z - 0.01, Math.PI, { w: 0.55, h: 0.75, paint: WOOD.mid, lit: R() < 0.3 }); }
  // (a front that stands back: the ground before it is flagged, out to the terrace wall. It fell away there)
  if (D < D0) { const z0 = z + 0.2, z1 = p.hd + 0.05, d = z1 - z0; T.bbox('vstone', mix(stone, '#a8a094', 0.3), W0 + 0.5, 3.2, d, 0, -1.58, z0 + d / 2, 0, 0, 0, 0.45); T.bbox('stone', '#a29a8b', W0 + 0.5, 0.05, d, 0, 0.045, z0 + d / 2, 0, 0, 0, 0.6); T.solidL(0, z0 + d / 2, W0 / 2 + 0.25, d / 2, 0, p.y - 3, p.y + 0.07).step = 0.42; T.floorL(0, z0 + d / 2, W0 / 2 + 0.25, d / 2 + 0.05, p.y + 0.07); }
  const lit = () => R() < 0.45, quoins = (h, c = stone) => { for (const sx of [1, -1]) for (const sz of [1, -1]) for (let v = 0.2, q = 0; v < h; v += 0.4, q++) BX('stone', jit(c, 0.16), q % 2 ? 0.5 : 0.34, 0.34, q % 2 ? 0.34 : 0.5, sx * (W / 2 - (q % 2 ? 0.23 : 0.15)), B + v, sz * (z - (q % 2 ? 0.15 : 0.23)), 0, 0, 0, 0.8); };

  if (k === 'townhouse') {
    wall = old(jit(pick(['#c9a24e', '#b9705a', '#8fa9ad', '#a3b08a', '#d9b9a0', '#c8c2a8', '#a7919e']), 0.06)); paint = worn(pick(['#3f5a52', '#5a3a34', '#e6dfcc', '#3d4f63'])); dx = off * 0.9; H = B + 3 * FH;
    ring('lime', wall, W, D, B, FH, dx, dw, dh, 0.36); band('lime', wall, W, 2 * FH, D, B + 2 * FH, 0.36, 0.28); T.bbox('stone', stone, W + 0.12, 0.6, 0.06, 0, B + 0.3, -z - 0.02); quoins(3 * FH, old('#d8d0bc')); for (const f of [1, 2]) band('stone', old('#d8d0bc'), W + 0.16, 0.14, D + 0.16, B + f * FH, 0.7);
    const bx = -off * 0.42, bw = 1.9; for (const f of [0, 1]) { const y = B + f * FH + 0.55 + (f ? 0 : 0.15), h = 2.0; T.bbox('wood', paint, bw, 0.55, 0.62, bx, y + 0.02, z + 0.31, 0, 0, 0, 0.8); T.bbox('wood', paint, bw + 0.1, 0.14, 0.7, bx, y + h - 0.12, z + 0.33, 0, 0, 0, 0.8); for (const e of [-1, -0.34, 0.34, 1]) beam(paint, 0.09, h - 0.3, 0.09, bx + e * (bw / 2 - 0.05), y + h / 2, z + 0.57); T.box('glass', '#fff', bw - 0.1, 1.25, 0.03, bx, y + 1.0, z + 0.55); for (const v of [0.72, 1.14]) beam(paint, bw, 0.035, 0.05, bx, y + v, z + 0.575); for (const e of [-0.68, 0, 0.68]) beam(paint, 0.03, 1.25, 0.05, bx + e * (bw / 2 - 0.05), y + 1, z + 0.575); if (lit()) T.box('glassLit', '#fff', bw * 0.3, 1.1, 0.03, bx, y + 1.0, z + 0.57); for (const e of [-1, 1]) T.box('glass', '#fff', 0.03, 1.25, 0.5, bx + e * (bw / 2 - 0.06), y + 1, z + 0.3); }
    slab(T, 'slate', '#7d7a74', [bx - 1.1, B + 2 * FH - 0.3, z + 0.75], [bx + 1.1, B + 2 * FH - 0.3, z + 0.75], [bx + 1.1, B + 2 * FH + 0.05, z], [bx - 1.1, B + 2 * FH + 0.05, z], 0.06, 0.7); T.solidL(bx, z + 0.3, bw / 2, 0.3, 0, p.y, p.y + B + FH, true, undefined, false); for (const lv of [0, 1]) wins.push({ s: 'f', t: bx, w: 1.7, h: 1.3, y: 1.55, lv });
    for (let q = 0; q < 1 + age * 5; q++) T.box('vstone', stone, 0.4 + R() * 0.6, 0.25 + R() * 0.4, 0.03, (R() - 0.5) * W * 0.75, B + 0.35 + R() * 0.5, z + 0.004, 0, 0, (R() - 0.5) * 0.3, 0.42);   // (where the lime has come away)
    for (const x of W > 6 ? [-W * 0.3, 0, W * 0.3] : [-W * 0.24, W * 0.24]) put(x, B + 2 * FH + 1.5, 0, { w: 0.8, h: 1.25, paint, lit: lit(), shut: false }, 1); put(dx, B + FH + 1.5, 0, { w: 0.7, h: 1.3, paint, lit: lit(), shut: false }, 1); for (const s of [1, -1]) { onSide(s, D * 0.18, B + 1.55, { w: 0.6, h: 1.0, paint, lit: lit(), shut: false }); for (const f of [1, 2]) onSide(s, -D * 0.2, B + f * FH + 1.5, { w: 0.6, h: 1.1, paint, lit: lit(), shut: false }, 1); }
    roofOver(W, D, H, { pitch: 0.86, gable: true, mat: 'slate', wall, wmat: 'lime', frame: false }); put(0, H + 1.0, 0, { w: 0.55, h: 0.8, paint, lit: false, shut: false }, 1); wayIn(dx, z, dw, dh, 'fan', paint);
  } else if (k === 'weaver') {
    wall = old(jit(pick(['#e6dcc2', '#dfcfa8', '#d8c4a0']), 0.06)); paint = worn(pick(['#7a4a34', '#59684a', '#4c6470'])); dx = off * 0.5; jut = 0.32; H = B + 2 * FH; const c = jit('#5a4738', 0.12), y = B + FH, WW = W + 2 * jut, DD = D + 2 * jut, zz = DD / 2, n = Math.max(3, Math.round(WW / 1.3)), h = H - y;
    ring('vstone', stone, W, D, B, FH, dx, dw, dh); band('lime', wall, WW, h, DD, y + h / 2, 0.36, 0.28 + jut); for (const s of [1, -1]) { beam(c, WW + 0.1, 0.24, 0.16, 0, y + 0.02, s * zz); beam(c, WW + 0.1, 0.18, 0.12, 0, y + h - 0.08, s * zz); beam(c, WW, 0.12, 0.08, 0, y + 0.95, s * (zz + 0.01)); beam(c, 0.16, 0.24, DD, s * WW / 2, y + 0.02, 0); for (let q = 0; q <= n; q++) beam(c, 0.15, h, 0.09, -WW / 2 + 0.05 + q * (WW - 0.1) / n, y + h / 2, s * (zz + 0.012)); for (let q = 0; q <= 4; q++) beam(c, 0.09, h, 0.15, s * (WW / 2 + 0.012), y + h / 2, -DD / 2 + q * DD / 4); beam(c, 0.08, 0.12, DD, s * (WW / 2 + 0.012), y + 0.95, 0); }
    // braces as crosses under the windows, and the beam ends that carry it out
    for (let q = 0; q < n; q++) { const x = -WW / 2 + 0.05 + (q + 0.5) * (WW - 0.1) / n, w = (WW - 0.1) / n; for (const e of [1, -1]) beam(c, 0.09, Math.hypot(w, 0.85) * 0.92, 0.05, x, y + 0.5, zz + 0.012, 0, 0, e * Math.atan2(w, 0.85)); if (q % 2 === (n % 2 ? 0 : 1) || n < 4) put(x, y + 1.62, 0, { w: 0.62, h: 0.95, paint, lit: lit(), shut: false, box: R() < 0.5, dz: jut }, 1); } for (let x = -W / 2 + 0.2; x < W / 2; x += 0.62) beam(c, 0.13, 0.16, 0.6, x, y - 0.12, z + 0.12);
    const wx = dx - Math.sign(dx || 1) * 1.95; if (Math.abs(wx) < W / 2 - 0.6) put(wx, B + 1.5, 0, { w: 1.1, h: 1.0, paint, lit: lit() }); for (const s of [1, -1]) { onSide(s, D * 0.16, B + 1.5, { w: 0.7, h: 0.9, paint, lit: lit() }); onSide(s, 0, y + 1.6, { w: 0.6, h: 0.9, paint, lit: lit(), shut: false, dx: jut }, 1); }
    roofOver(WW, DD, H, { pitch: 0.8, gable: false, mat: R() < 0.5 ? 'slate' : 'shingle', wall, wmat: 'lime', frame: true }); wayIn(dx, z, dw, dh, 'plain', c);
  } else if (k === 'farm') {
    wall = stone; paint = worn(pick(['#6f948b', '#a8664a', '#87966a', '#5c7c92'])); dx = W > 7.5 ? off * 0.25 : 0; H = B + FH; ring('vstone', stone, W, D, B, FH, dx, dw, dh); quoins(FH, mix(stone, '#ddd6c6', 0.5));
    const c = WOOD.mid, vz = z + 1.15, nP = Math.max(3, Math.round(W / 1.9)); T.bbox('vstone', mix(stone, '#8f877a', 0.4), W + 0.5, B + 1.4, 1.35, 0, B - (B + 1.4) / 2, z + 0.67, 0, 0, 0, 0.45); T.floorL(0, z + 0.67, W / 2 + 0.25, 0.68, p.y + B); T.solidL(0, z + 0.67, W / 2 + 0.25, 0.67, 0, p.y - 3, p.y + B).step = 0.42;
    for (let q = 0; q <= nP; q++) { const x = -W / 2 + 0.05 + q * (W - 0.1) / nP; if (Math.abs(x - dx) > 0.7) post(x, B, vz, 2.15, 0.15, c); } beam(c, W + 0.3, 0.17, 0.17, 0, B + 2.2, vz); slab(T, 'slate', '#8a8780', [-W / 2 - 0.35, B + 2.18, vz + 0.4], [W / 2 + 0.35, B + 2.18, vz + 0.4], [W / 2 + 0.35, B + 2.95, z - 0.1], [-W / 2 - 0.35, B + 2.95, z - 0.1], 0.08, 0.75);
    for (const x of W > 7.5 ? [dx - 2.1, dx + 2.1] : [-W * 0.31, W * 0.31]) if (Math.abs(x) < W / 2 - 0.6) put(x, B + 1.45, 0, { w: 0.85, h: 0.9, paint, lit: lit() }); for (const s of [1, -1]) onSide(s, D * 0.14, B + 1.45, { w: 0.65, h: 0.8, paint, lit: lit() }); beam(WOOD.mid, 1.5, 0.06, 0.36, -W * 0.3, B + 0.45, z + 0.35); for (const e of [-1, 1]) beam(WOOD.dark, 0.08, 0.42, 0.3, -W * 0.3 + e * 0.6, B + 0.22, z + 0.35); props.wood(W * 0.32, B, z + 0.3, 1.2, 4); for (let q = 0; q < 6; q++) props.string(-W * 0.4 + q * 0.5, B + 2.1, vz - 0.05, 5, q % 2 ? 'corn' : 'chilli');
    const r = roofOver(W, D, H, { pitch: 0.62, gable: false, mat: 'slate', wall: stone, wmat: 'vstone', frame: false }); H += r * 0.2;
  } else if (k === 'lodge') {
    wall = old(jit(pick(['#7d5c40', '#8a6a4a', '#6e5240']), 0.08)); paint = worn(pick(['#8a3b2c', '#3f5a48', '#c9a45a'])); H = B + FH * (W > 6.4 ? 1.75 : 1); ring('wood', wall, W, D, B, FH, dx, dw, dh, 0.6); if (H > B + FH) T.bbox('wood', wall, W, H - B - FH, D, 0, (H + B + FH) / 2, 0, 0, 0, 0, 0.6);
    for (let v = 0.15, q = 0; v < H - B; v += 0.3, q++) { const c = jit(wall, 0.16), e = 0.32; for (const s of [1, -1]) { const y = B + v; if (s < 0 || y > B + dh + 0.12) T.cyl('wood', c, 0.155, 0.155, W + 2 * e, 0, y, s * z, 7, false, 0, Math.PI / 2); else for (const g of [-1, 1]) { const x0 = g < 0 ? -W / 2 - e : dx + dw / 2, x1 = g < 0 ? dx - dw / 2 : W / 2 + e; T.cyl('wood', c, 0.155, 0.155, x1 - x0, (x0 + x1) / 2, y, z, 7, false, 0, Math.PI / 2); } T.cyl('wood', jit(wall, 0.16), 0.155, 0.155, D + 2 * e, s * W / 2, y + 0.15, 0, 7, false, Math.PI / 2); } }
    const pw = Math.min(W - 0.6, 4.4), vz = z + 1.25; T.bbox('wood', WOOD.mid, pw, B + 0.2, 1.4, 0, (B - 0.2) / 2, z + 0.7, 0, 0, 0, 0.8); T.floorL(0, z + 0.7, pw / 2, 0.7, p.y + B); T.solidL(0, z + 0.7, pw / 2, 0.7, 0, p.y - 1, p.y + B).step = 0.42; for (const e of [-1, 1]) post(e * (pw / 2 - 0.12), -0.4, vz, 2.75, 0.2, wall); beam(wall, pw + 0.3, 0.2, 0.2, 0, B + 2.1, vz); for (const s of [-1, 1]) slab(T, 'wood', '#837a69', [s * (pw / 2 + 0.35), B + 1.98, vz + 0.35], [s * (pw / 2 + 0.35), B + 1.98, z - 0.05], [0, B + 2.95, z - 0.05], [0, B + 2.95, vz + 0.35], 0.09, 1.2); for (const e of [-1, 1]) { beam(wall, 0.1, 0.09, 1.1, e * (pw / 2 - 0.12), B + 0.85, z + 0.7); for (let q = 0; q < 4; q++) beam(wall, 0.05, 0.75, 0.05, e * (pw / 2 - 0.12), B + 0.42, z + 0.3 + q * 0.27); }
    for (const x of [-W * 0.33, W * 0.33]) if (Math.abs(x) > 1.05) put(x, B + 1.45, 0, { w: 0.65, h: 0.75, paint, lit: lit(), dz: 0.13 }); for (const s of [1, -1]) onSide(s, D * 0.15, B + 1.45, { w: 0.65, h: 0.75, paint, lit: lit(), dx: 0.13 }); if (H > B + FH + 1) for (const x of [-W * 0.2, W * 0.2]) put(x, H - 0.75, 0, { w: 0.6, h: 0.7, paint, lit: lit(), shut: false, dz: 0.13 }, 1);
    props.wood(-side * (W / 2 - 0.7), B, z + 0.4, 1.0, 6); for (const e of [-1, 1]) for (let q = 0; q < 4; q++) beam('#cbb998', 0.03, 0.34 - q * 0.05, 0.03, e * (0.1 + q * 0.09), B + dh + 0.42 + q * 0.07, z + 0.24, 0, 0, -e * (0.5 + q * 0.16));   // (antlers over the door)
    roofOver(W, D, H, { pitch: 0.7, gable: false, mat: 'shingle', wall, wmat: 'wood', frame: false }); for (const e of [-1, 1]) beam(WOOD.dark, 0.12, dh + 0.06, TH + 0.3, e * (dw / 2 + 0.04), B + dh / 2, z - 0.06); beam(WOOD.dark, dw + 0.3, 0.16, TH + 0.32, 0, B + dh + 0.06, z - 0.06); props.lantern(dw / 2 + 0.42, B + 1.62, z + 0.3, 0.42);
  } else if (k === 'villa') {
    wall = old(jit(pick(['#e8e2d0', '#e3d3bb', '#cdd6d2', '#e6d7c8']), 0.04)); paint = worn(pick(['#3f6650', '#3c5a78', '#7a3b34', '#59616a'])); H = B + 2 * FH; ring('lime', wall, W, D, B, FH, 0, dw, dh, 0.36); band('lime', wall, W, FH, D, B + FH * 1.5, 0.36, 0.28); quoins(2 * FH, old('#c9c2b2')); band('stone', old('#cfc8b8'), W + 0.18, 0.16, D + 0.18, B + FH, 0.7); band('stone', old('#d8d2c2'), W + 0.5, 0.2, D + 0.5, H - 0.05, 0.7);
    const xs = W > 7.4 ? [-W * 0.36, -W * 0.19, W * 0.19, W * 0.36] : [-W * 0.32, W * 0.32], o = () => ({ w: W > 7.4 ? 0.62 : 0.8, h: 1.35, paint, lit: lit() }); for (const x of xs) { if (Math.abs(x) > 1.35) put(x, B + 1.55, 0, o()); put(x, B + FH + 1.5, 0, o(), 1); } for (const s of [1, -1]) { onSide(s, D * 0.18, B + 1.55, o()); onSide(s, D * 0.2, B + FH + 1.5, o(), 1); onSide(s, -D * 0.2, B + FH + 1.5, o(), 1); }
    for (const e of [-1, 1]) { T.cyl('lime', old('#efe9da'), 0.13, 0.11, 2.25, e * 1.0, B + 1.12, z + 0.85, 12, false); BX('stone', old('#d8d2c2'), 0.36, 0.12, 0.36, e * 1.0, B + 0.06, z + 0.85); BX('stone', old('#d8d2c2'), 0.34, 0.1, 0.34, e * 1.0, B + 2.26, z + 0.85); T.solidL(e, z + 0.85, 0.12, 0.12, 0, p.y - 1, p.y + B + 2.3, true, undefined, false); } T.bbox('lime', old('#efe9da'), 2.6, 0.26, 1.25, 0, B + 2.44, z + 0.55, 0, 0, 0, 0.5); T.bbox('vstone', mix(stone, '#d8d2c2', 0.5), 2.7, B + 0.8, 1.2, 0, (B - 0.8) / 2, z + 0.6, 0, 0, 0, 0.45); T.floorL(0, z + 0.6, 1.35, 0.6, p.y + B); for (const e of [-1, 1]) beam(paint, 0.05, 0.5, 0.05, e * 1.2, B + 2.8, z + 1.08); beam(paint, 2.45, 0.05, 0.05, 0, B + 3.04, z + 1.08); for (let q = 0; q < 11; q++) beam(paint, 0.025, 0.42, 0.025, -1.1 + q * 0.22, B + 2.8, z + 1.08);
    const r = hipped(W, D, H, 0.58, 'slate'); stack(W * 0.28, H + r * 0.3, -D * 0.1, 1.7); stack(-W * 0.28, H + r * 0.3, -D * 0.1, 1.7); wayIn(0, z, dw, dh, 'fan', paint); for (const e of [-1, 1]) props.pot(e * 1.75, B, z + 0.12, 1);
  } else if (k === 'mason') {
    wall = old(jit(pick(['#b5644a', '#a85a44', '#bd7758']), 0.06)); paint = worn(pick(['#e2d9c4', '#4a6058', '#2f4a5a'])); const n = W > 6 || R() < 0.5 ? 2 : 3; dx = off * 0.8; H = B + n * FH; ring('brick', wall, W, D, B, FH, dx, dw, dh, 0.5); band('brick', wall, W, (n - 1) * FH, D, B + FH + (n - 1) * FH / 2, 0.5, 0.28); quoins(n * FH, old('#cbbfa6')); for (let f = 1; f <= n; f++) band('stone', old('#cbbfa6'), W + 0.14, 0.16, D + 0.14, B + f * FH - 0.02, 0.7);
    const o = () => ({ w: 0.78, h: 1.2, paint, lit: lit(), shut: false, frame: paint }), arch = (x, y, zz = z) => { for (let q = -3; q <= 3; q++) BX(q ? 'brick' : 'stone', q ? mix(wall, '#7a3a2a', 0.25) : old('#cbbfa6'), 0.15, 0.26, 0.07, x + q * 0.16, y + 0.86 - Math.abs(q) * 0.022, zz + 0.02, 0, 0, -q * 0.09); }; const wx = [-W * 0.3, W * 0.3, ...(W > 7 ? [0] : [])]; for (let f = 0; f < n; f++) for (const x of wx) { if (!f && Math.abs(x - dx) < 1.35) continue; put(x, B + f * FH + 1.5, 0, o(), f); arch(x, B + f * FH + 1.5); } for (const s of [1, -1]) for (let f = 0; f < n; f++) onSide(s, D * 0.16, B + f * FH + 1.5, o(), f);
    // the gable to the street goes up in steps, capped with stone; a slate roof behind it
    const r = roofOver(W - 0.3, D - 0.5, H, { pitch: 0.72, gable: true, mat: 'slate', wall, wmat: 'brick', frame: false }), st = 5; for (const s of [1, -1]) for (let q = 0; q < st; q++) { const w = W * (1 - q / st) + 0.1, h = r / (st - 0.6); T.bbox('brick', wall, w, h, 0.34, 0, H + (q + 0.5) * h, s * (z - 0.17), 0, 0, 0, 0.5); for (const e of [-1, 1]) T.bbox('stone', old('#cbbfa6'), W / st / 2 + 0.12, 0.1, 0.46, e * (w / 2 - W / st / 4), H + (q + 1) * h + 0.04, s * (z - 0.17), 0, 0, 0, 0.7); } put(0, H + 0.95, 0, { w: 0.5, h: 0.7, paint, shut: false, frame: paint, dz: 0.01 }, 1); wayIn(dx, z, dw, dh, 'hood', paint); arch(dx, B + dh - 0.45);
  } else if (k === 'tower') {
    wall = old(jit(pick(['#dccba6', '#b9a68c', '#c7b9a4']), 0.05)); paint = worn(pick(['#8f4f44', '#4f6f70', '#b8923e'])); dx = off * 0.35; jut = 0.22; H = B + 3 * FH + 0.3; const y2 = B + 2 * FH; ring('vstone', stone, W, D, B, FH, dx, dw, dh); band('vstone', stone, W, FH, D, B + FH * 1.5, 0.42, 0.28); quoins(2 * FH, mix(stone, '#ddd6c6', 0.5)); const c = jit(WOOD.dark, 0.12), WW = W + 2 * jut, DD = D + 2 * jut, h = H - y2;
    band('wood', jit(pick(['#8a6f54', '#9a8062', '#74614e']), 0.08), WW, h, DD, y2 + h / 2, 0.7, 0.28 + jut); for (const s of [1, -1]) { for (let x = -WW / 2 + 0.12; x < WW / 2; x += 0.3) beam(c, 0.05, h, 0.04, x, y2 + h / 2, s * (DD / 2 + 0.01)); for (let v = -DD / 2 + 0.12; v < DD / 2; v += 0.3) beam(c, 0.04, h, 0.05, s * (WW / 2 + 0.01), y2 + h / 2, v); beam(c, WW + 0.1, 0.2, 0.14, 0, y2, s * DD / 2); beam(c, 0.14, 0.2, DD, s * WW / 2, y2, 0); for (const e of [-1, 1]) beam(c, 0.12, 0.7, 0.12, e * (W / 2 - 0.3), y2 - 0.3, s * (z + 0.1), 0, s * 0.35); }
    for (const x of [-W * 0.24, W * 0.24]) put(x, y2 + 1.6, 0, { w: 0.6, h: 1.0, paint, lit: lit(), dz: jut + 0.03 }, 1); put(0, B + FH + 1.5, 0, { w: 0.5, h: 1.1, paint, lit: lit(), shut: false }, 1); const wx = dx - Math.sign(dx || 1) * 1.6; if (Math.abs(wx) < W / 2 - 0.5) put(wx, B + 1.55, 0, { w: 0.5, h: 0.95, paint, lit: lit(), shut: false }); for (const s of [1, -1]) { onSide(s, D * 0.15, B + 1.55, { w: 0.55, h: 0.95, paint, lit: lit() }); onSide(s, 0, B + FH + 1.5, { w: 0.5, h: 1, paint, lit: lit(), shut: false }, 1); onSide(s, 0, y2 + 1.6, { w: 0.6, h: 1, paint, lit: lit(), dx: jut + 0.03 }, 1); }
    const r = hipped(WW, DD, H, 0.95, R() < 0.5 ? 'shingle' : 'slate', 0.45, true); T.cyl('metal', '#4a4438', 0.02, 0.02, 1.0, 0, H + r + 0.4, 0, 5, false); BX('metal', '#4a4438', 0.5, 0.15, 0.02, 0.16, H + r + 0.75, 0); stack(-W * 0.3, H + r * 0.15, -D * 0.25, 1.8); wayIn(dx, z, dw, dh, 'hood', c);
  } else {
    wall = old(jit(pick(['#8d8272', '#97795a', '#7c6f60']), 0.08)); paint = worn(pick(['#7d95a6', '#9a5a3a', '#6d7f5c'])); H = B + 2 * FH; dx = -side * Math.min(W * 0.14, 1.0); ring('vstone', stone, W, D, B, FH, dx, dw, dh); band('wood', wall, W - 0.1, FH, D - 0.1, B + FH * 1.5, 0.7, 0.24); const n = Math.ceil(W / 0.27); for (const s of [1, -1]) for (let q = 0; q < n; q++) T.bbox('wood', jit(wall, 0.26), W / n - 0.014, FH, 0.06, -W / 2 + (q + 0.5) * W / n, B + FH * 1.5, s * (z - 0.02), 0, 0, 0, 0.8); const m = Math.ceil(D / 0.27); for (const s of [1, -1]) for (let q = 0; q < m; q++) T.bbox('wood', jit(wall, 0.26), 0.06, FH, D / m - 0.014, s * (W / 2 - 0.02), B + FH * 1.5, -z + (q + 0.5) * D / m, 0, 0, 0, 0.8);
    // the gallery along the front, and the stair that climbs across it
    const c = WOOD.mid, y = B + FH, gz = z + 0.98; T.bbox('wood', c, W, 0.09, 1.02, 0, y, z + 0.5, 0, 0, 0, 0.8); for (const e of [-1, -0.33, 0.33, 1]) { const x = e * (W / 2 - 0.1); if (Math.abs(x - dx) > 0.85) post(x, 0, gz - 0.06, FH + B, 0.14, c); beam(c, 0.1, FH - 0.6, 0.1, x, y + (FH - 0.6) / 2, gz - 0.06); } beam(c, W, 0.08, 0.1, 0, y + 0.95, gz - 0.06); beam(c, W, 0.05, 0.06, 0, y + 0.5, gz - 0.06); const sx0 = side * (W / 2 - 0.15), run = Math.min(W * 0.42, 2.9); for (let q = 0; q < 11; q++) { const f = (q + 0.5) / 11; T.box('wood', jit(c, 0.15), run / 11 + 0.05, 0.05, 0.62, sx0 - side * run * (1 - f), B + FH * f, z + 0.42, 0, 0, 0, 0.8); } const sl = Math.hypot(run, FH), sa = side * Math.atan2(FH, run); for (const v of [0.1, 0.74]) beam(WOOD.dark, sl, 0.18, 0.05, sx0 - side * run / 2, B + FH / 2 - 0.08, z + v, 0, 0, sa); beam(WOOD.dark, sl, 0.06, 0.05, sx0 - side * run / 2, B + FH / 2 + 0.85, z + 0.76, 0, 0, sa); T.solidL(sx0 - side * run / 2, z + 0.42, run / 2, 0.32, 0, p.y - 1, p.y + B + 2, true, undefined, false);
    for (const e of [-1, 1]) beam(paint, 0.42, 1.85, 0.05, side * W * 0.16 + e * 0.215, y + 0.98, z + 0.04); beam(WOOD.dark, 1.1, 0.13, 0.1, side * W * 0.16, y + 1.98, z + 0.05); for (const x of [-side * W * 0.3]) put(x, y + 1.55, 0, { w: 0.7, h: 0.8, paint, lit: lit(), dz: 0.03 }, 1); for (const s of [1, -1]) { onSide(s, D * 0.2, B + 1.65, { w: 0.55, h: 0.5, paint, lit: lit(), shut: false }); onSide(s, -D * 0.1, y + 1.5, { w: 0.6, h: 0.75, paint, lit: lit() }, 1); } if (R() < 0.6) props.washing(-W * 0.35, W * 0.05, y + 1.72, z + 0.7); yard.barrel(-side * (W / 2 - 0.4), B, z + 0.12, 0.9);
    roofOver(W, D, H, { pitch: 0.6, gable: false, mat: R() < 0.6 ? 'shingle' : 'slate', wall, wmat: 'wood', frame: false }); wayIn(dx, z, dw, dh, 'plain');
  }
  if (/townhouse|weaver|mason/.test(k) && R() < 0.35) yard.climber(-side * (W / 2 - 0.35), z, 2 + R() * 2.5);
  if (k !== 'farm' && k !== 'lodge') stairs(p, W0, stone); else stairs(p, W0, stone);
  const up = /farm|lodge/.test(k) ? null : flightOf(W, D, dx, k === 'townhouse' || k === 'tower' ? 3 : k === 'mason' ? Math.round((H - B) / FH) : 2);
  solids(tools, p, W, D, dx, dw, dh, H, { jut, y0, up });
  return { up, type: k, W, D, dx, dw, dh, B, FH, TH, seed, wins, paint, side };
}
