// The two trains, built from plain solids: a green engine with a tender and four coaches in cream and maroon, as the line has had since before the war;
// and the diesel railcar of about 1970, three cars, green with a yellow front. Along z, the front at +z; y 0 is the top of the rails.
// Every vehicle: one mesh of painted parts, one of glass, one of lamps; an engine's wheels and rods apart, since they turn.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _c = new THREE.Color();
class Parts {
  constructor() { this.L = []; }
  add(g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z); _c.set(c); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([_c.r, _c.g, _c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); const f = new Float32Array(n * 3), q = MADE[c] || [0, 0.8, 0]; for (let i = 0; i < n; i++) f.set(q, i * 3); g.setAttribute('aF', new THREE.BufferAttribute(f, 3)); this.L.push(g); return this; }
  box(c, w, h, d, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz); }
  rod(c, r0, r1, l, x, y, z, seg = 20, rx = Math.PI / 2, rz = 0) { return this.add(new THREE.CylinderGeometry(r1, r0, l, seg), c, x, y, z, rx, 0, rz); }   // (along z; r1 at the front)
  both(f) { for (const s of [-1, 1]) f(s); return this; }
  mesh(mat, cast = true) { const o = new THREE.Mesh(mergeGeometries(this.L), mat); o.castShadow = cast; o.receiveShadow = true; return o; }
}
const BLACK = '#17181a', IRON = '#2a2c2e', STEEL = '#8b9093', BRASS = '#c49a3c', RED = '#9c2118', GREEN = '#1d4a30', LINE = '#d8b45a';
// (what each colour is: riveted plate, smooth paint, bare metal; how rough, how metallic. planeSkin.js draws them; whatever is not here is wood, cloth or bone)
const MADE = { [BLACK]: [4, 0.42, 0.1], [IRON]: [4, 0.62, 0.4], [STEEL]: [0, 0.32, 1], [BRASS]: [0, 0.2, 1], [RED]: [4, 0.3, 0], [GREEN]: [1, 0.24, 0], [LINE]: [4, 0.35, 0.1], '#a56a3c': [0, 0.24, 1], '#6e1f1f': [4, 0.26, 0], '#ece2c4': [4, 0.3, 0], '#2c5a41': [4, 0.3, 0], '#25503a': [4, 0.3, 0], '#e6dfc8': [4, 0.32, 0], '#e3b01f': [4, 0.32, 0], '#5d5f5e': [1, 0.7, 0.1], '#8c8e8a': [1, 0.66, 0.1] };
const wheel = (P, r, x, y, z, spokes = 12, c = GREEN) => { P.rod(STEEL, r, r, 0.1, x, y, z, 32, 0, Math.PI / 2); P.rod(BLACK, r * 0.9, r * 0.9, 0.108, x, y, z, 32, 0, Math.PI / 2); for (let k = 0; k < spokes; k++) P.box(c, 0.15, r * 1.78, 0.045, x, y, z, k / spokes * Math.PI); P.rod(c, r * 0.24, r * 0.24, 0.16, x, y, z, 14, 0, Math.PI / 2); };

/* ---------- a coach: walls with real windows, so that one may sit inside and look out ---------- */
const CW = 1.36, FLOOR = 1.16, SILL = 2.02, HEAD = 2.92, EAVE = 3.2;
export const COACH = { len: 17.2, floor: FLOOR, bays: 7, pitch: 2.1 };
/** where one sits: a bay by a window, facing the way it goes */
export const seatIn = (n, side = 1) => [side * 0.86, FLOOR + 0.5, (n - (COACH.bays - 1) / 2) * COACH.pitch - 0.42];
function coach(o) {
  const P = new Parts(), G = new Parts(), W = new Parts(), L = o.len || COACH.len, h = L / 2, n = COACH.bays, pit = COACH.pitch, { low, high, roof, inside = '#c9a878', seat = '#7a2f2b' } = o;
  P.box(BLACK, 2.3, 0.26, L - 0.3, 0, 0.98, 0); P.box(IRON, 2.62, 0.1, L, 0, FLOOR - 0.05, 0); P.box('#6f5b43', 2.56, 0.02, L - 0.3, 0, FLOOR + 0.01, 0);
  P.both(s => {
    P.box(low, 0.07, SILL - FLOOR + 0.16, L, s * CW, (SILL + FLOOR) / 2 - 0.08, 0); P.box(inside, 0.03, SILL - FLOOR, L - 0.2, s * (CW - 0.06), (SILL + FLOOR) / 2, 0); P.box(LINE, 0.08, 0.035, L, s * (CW + 0.002), SILL - 0.06, 0); P.box(high, 0.07, EAVE - HEAD, L, s * CW, (EAVE + HEAD) / 2, 0); P.box(inside, 0.03, EAVE - HEAD, L - 0.2, s * (CW - 0.06), (EAVE + HEAD) / 2, 0); P.box(LINE, 0.08, 0.03, L, s * (CW + 0.002), HEAD + 0.05, 0);
    for (let k = 0; k <= n; k++) { const z = (k - n / 2) * pit, end = k === 0 || k === n, w = end ? h - Math.abs(z) + 0.14 : 0.34, c = end ? Math.sign(z) * (h - w / 2) : z; P.box(high, 0.07, HEAD - SILL, w, s * CW, (HEAD + SILL) / 2, c); P.box(inside, 0.03, HEAD - SILL, w - (end ? 0.1 : 0), s * (CW - 0.06), (HEAD + SILL) / 2, c - (end ? Math.sign(z) * 0.05 : 0)); }
    for (let k = 0; k < n; k++) { const z = (k - (n - 1) / 2) * pit; G.box('#ffffff', 0.012, HEAD - SILL, pit - 0.3, s * (CW - 0.01), (HEAD + SILL) / 2, z); P.box(high, 0.05, 0.045, pit - 0.3, s * CW, HEAD - 0.26, z); P.box('#8a7350', 0.16, 0.03, pit - 0.4, s * (CW - 0.14), SILL + 0.02, z); P.box('#b88c3e', 0.3, 0.02, pit - 0.5, s * (CW - 0.2), HEAD + 0.02, z);
      // (two benches to a bay, back to back with the next; plush, with a wooden end)
      for (const e of [-1, 1]) { const q = z + e * 0.66; P.box(seat, 0.92, 0.16, 0.5, s * 0.84, FLOOR + 0.4, q); P.box('#5a4028', 0.92, 0.34, 0.42, s * 0.84, FLOOR + 0.17, q); P.box(seat, 0.92, 0.78, 0.12, s * 0.84, FLOOR + 0.84, z + e * 0.95); P.box('#e9e1cc', 0.8, 0.2, 0.13, s * 0.84, FLOOR + 1.1, z + e * 0.95); P.box('#6b4a2c', 0.05, 1.25, 0.56, s * 0.37, FLOOR + 0.62, z + e * 0.78); } P.box('#7d5a36', 0.5, 0.04, 0.36, s * 1.06, FLOOR + 0.72, z); }
    for (const e of [-1, 1]) { const z = e * (h - 0.62); P.box(o.door || low, 0.09, SILL - FLOOR + 0.02, 0.78, s * (CW + 0.004), (SILL + FLOOR) / 2, z); P.box(BRASS, 0.04, 0.05, 0.16, s * (CW + 0.06), 1.86, z - e * 0.24); P.box(BRASS, 0.03, 0.6, 0.03, s * (CW + 0.07), 1.95, z - e * 0.48); G.box('#ffffff', 0.014, 0.8, 0.5, s * (CW + 0.04), 2.45, z); P.box('#3b3b38', 0.3, 0.05, 0.8, s * 1.38, 0.72, z); }
  });
  // the roof, an arc, with ventilators along it; the ends
  const R = 12, prof = k => { const a = k / R * Math.PI; return [-Math.cos(a) * (CW + 0.05), EAVE + Math.sin(a) * 0.62]; }; for (let k = 0; k < R; k++) { const [x0, y0] = prof(k), [x1, y1] = prof(k + 1), a = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0) + 0.02; P.box(roof, l, 0.05, L + 0.1, (x0 + x1) / 2, (y0 + y1) / 2, 0, 0, 0, a); P.box('#ece4d0', l, 0.02, L - 0.3, (x0 + x1) / 2 * 0.96, (y0 + y1) / 2 - 0.06, 0, 0, 0, a); } for (let k = 0; k < 6; k++) P.rod(roof, 0.14, 0.1, 0.18, (k % 2 ? 1 : -1) * 0.35, EAVE + 0.66, (k - 2.5) * L / 6.4, 10, 0);
  for (const e of [-1, 1]) if (!(o.nose && e === o.nose)) { P.box(o.end || low, 2 * CW + 0.04, SILL - FLOOR + 0.2, 0.08, 0, (SILL + FLOOR) / 2 - 0.1, e * h); P.both(s => P.box(o.end || high, CW - 0.42, EAVE - SILL, 0.08, s * (CW + 0.42) / 2, (EAVE + SILL) / 2, e * h)); P.box(o.end || high, 2 * CW, 0.5, 0.08, 0, EAVE + 0.16, e * h); P.box(IRON, 1.0, 1.95, 0.42, 0, FLOOR + 1.0, e * (h + 0.18)); }
  for (const e of [-1, 1]) { P.box(RED, 2.5, 0.3, 0.12, 0, 1.0, e * (h + 0.02)); P.both(s => { P.rod(IRON, 0.07, 0.07, 0.36, s * 0.86, 1.02, e * (h + 0.22), 10); P.rod(STEEL, 0.2, 0.2, 0.05, s * 0.86, 1.02, e * (h + 0.4), 16); }); }
  // what it runs on: two bogies, boxes and pipes between them
  for (const e of [-1, 1]) { const z = e * (h - 3); P.box(IRON, 1.9, 0.2, 2.9, 0, 0.7, z); P.both(s => { P.box(IRON, 0.12, 0.3, 3.1, s * 0.98, 0.52, z); for (const q of [-1.1, 1.1]) { P.rod(STEEL, 0.46, 0.46, 0.12, s * 0.76, 0.46, z + q, 24, 0, Math.PI / 2); P.rod(BLACK, 0.4, 0.4, 0.13, s * 0.76, 0.46, z + q, 20, 0, Math.PI / 2); P.box('#3c3d3c', 0.16, 0.26, 0.26, s * 1.03, 0.48, z + q); } P.box('#44423c', 0.1, 0.2, 0.7, s * 1.04, 0.36, z); }); for (const q of [-1.1, 1.1]) P.rod(STEEL, 0.08, 0.08, 1.5, 0, 0.46, z + q, 8, 0, Math.PI / 2); }
  P.box(IRON, 1.7, 0.42, 2.2, 0.2, 0.68, 0.9); P.rod(IRON, 0.24, 0.24, 1.9, -0.6, 0.62, -1.6, 14); P.rod(IRON, 0.24, 0.24, 1.6, 0.6, 0.62, -1.8, 14); if (o.name) P.box(LINE, 0.09, 0.14, 1.7, CW + 0.004, 1.62, 0).box(LINE, 0.09, 0.14, 1.7, -CW - 0.004, 1.62, 0);
  for (let k = 0; k < n; k++) W.box('#ffe2ae', 0.34, 0.06, 0.34, 0, EAVE + 0.5, (k - (n - 1) / 2) * pit);
  return { P, G, W, len: L };
}

/* ---------- the engine ---------- */
export const WHEEL = 0.86, ENGINE = { len: 11.2, tender: 7.2, chimney: [0, 4.25, 4.35], cab: [0.98, 2.1, -4.3] };
function engine() {
  const P = new Parts(), G = new Parts(), W = new Parts(), by = 2.38;
  P.box(BLACK, 1.2, 0.5, 9.8, 0, 1.0, 0.2); P.both(s => { P.box(GREEN, 0.1, 0.26, 10.2, s * 1.22, 1.42, 0.1); P.box(LINE, 0.105, 0.025, 10.1, s * 1.222, 1.5, 0.1); P.box(IRON, 0.86, 0.05, 10.2, s * 0.86, 1.56, 0.1); });
  P.rod(GREEN, 0.84, 0.78, 5.0, 0, by, 1.1, 36); for (const z of [-1.3, 0.1, 1.5, 2.9, 3.55]) P.rod(BRASS, 0.85 - (z + 1.4) * 0.012, 0.85 - (z + 1.4) * 0.012, 0.05, 0, by, z, 36); P.rod(BLACK, 0.86, 0.86, 1.35, 0, by, 4.3, 36); P.add(new THREE.SphereGeometry(0.8, 28, 8, 0, 6.283, 0, 0.62).rotateX(Math.PI / 2).scale(1, 1, 0.5), BLACK, 0, by, 4.66); P.rod(IRON, 0.7, 0.7, 0.06, 0, by, 5.0, 28); P.both(s => P.box(STEEL, 0.05, 0.6, 0.04, s * 0.12, by, 5.1, 0, 0, s * 0.7)); P.box(IRON, 1.3, 0.8, 1.2, 0, 1.55, 4.3);
  P.rod(BLACK, 0.26, 0.23, 0.9, 0, by + 1.2, 4.35, 22, 0); P.rod(BRASS, 0.24, 0.33, 0.12, 0, by + 1.68, 4.35, 22, 0); P.rod(BLACK, 0.33, 0.3, 0.1, 0, by + 1.78, 4.35, 22, 0); P.rod(BLACK, 0.42, 0.27, 0.2, 0, by + 0.85, 4.35, 22, 0);
  P.rod(BRASS, 0.34, 0.33, 0.5, 0, by + 0.98, 1.9, 24, 0); P.add(new THREE.SphereGeometry(0.33, 22, 10, 0, 6.283, 0, 1.571), BRASS, 0, by + 1.23, 1.9); P.box(GREEN, 0.6, 0.34, 0.8, 0, by + 0.9, 0.3); P.both(s => P.rod(BRASS, 0.07, 0.06, 0.42, s * 0.14, by + 1.05, -1.2, 10, 0)); P.rod(BRASS, 0.05, 0.035, 0.3, 0.3, by + 1.0, -2.2, 10, 0);
  P.both(s => { P.rod(STEEL, 0.028, 0.028, 6.2, s * 0.9, by + 0.22, 1.2, 8); for (const z of [-1, 1, 3]) P.rod(BRASS, 0.04, 0.04, 0.12, s * 0.87, by + 0.22, z, 8, 0, Math.PI / 2); P.rod('#a56a3c', 0.035, 0.035, 3.6, s * 0.8, by + 0.5, 2.5, 8); });
  // the firebox and the cab: open behind, a round window each side of the boiler
  P.box(GREEN, 1.7, 1.75, 2.3, 0, 2.3, -2.4); P.rod(GREEN, 0.85, 0.85, 2.3, 0, by + 0.12, -2.4, 28); P.both(s => { P.box(GREEN, 0.07, 1.15, 2.3, s * 1.3, 2.1, -4.4); P.box(LINE, 0.075, 0.03, 2.0, s * 1.302, 2.52, -4.4); P.box(LINE, 0.075, 0.03, 2.0, s * 1.302, 1.72, -4.4); P.box(GREEN, 0.07, 0.86, 0.5, s * 1.3, 3.05, -3.5); P.box(GREEN, 0.07, 0.86, 0.16, s * 1.3, 3.05, -5.47); P.box(BRASS, 0.05, 0.3, 0.95, s * 1.35, 2.12, -4.4); P.box('#1a1a1a', 0.055, 0.22, 0.86, s * 1.352, 2.12, -4.4); P.box(BRASS, 0.04, 1.7, 0.04, s * 1.32, 2.6, -5.62); P.box(GREEN, 0.42, 1.0, 0.07, s * 1.1, 1.98, -3.3); P.box(GREEN, 0.05, 0.8, 0.07, s * 1.29, 2.86, -3.3); P.box(GREEN, 0.42, 0.4, 0.07, s * 1.1, 3.4, -3.3); P.box(BRASS, 0.4, 0.03, 0.08, s * 1.08, 2.49, -3.3); P.box(BRASS, 0.4, 0.03, 0.08, s * 1.08, 3.21, -3.3); });
  P.box(GREEN, 2.62, 0.42, 0.07, 0, 3.55, -3.3); for (let k = 0; k < 10; k++) { const a = (k + 0.5) / 10 * Math.PI; P.box(BLACK, 0.46, 0.05, 2.75, -Math.cos(a) * 1.38, 3.5 + Math.sin(a) * 0.42, -4.4, 0, 0, Math.PI / 2 - a > 0 ? (Math.PI / 2 - a) * 0.36 : (Math.PI / 2 - a) * 0.36); } P.box('#4b3a28', 2.5, 0.06, 2.3, 0, 1.6, -4.4); P.box(BLACK, 1.5, 1.7, 0.1, 0, 2.4, -3.58); P.box('#c9491c', 0.42, 0.26, 0.04, 0, 1.95, -3.64);
  P.both(s => { for (const [x, y] of [[0.25, 2.75], [0.5, 2.95]]) { P.rod(BRASS, 0.1, 0.1, 0.05, s * x, y, -3.66, 14); P.rod('#f0ead8', 0.08, 0.08, 0.054, s * x, y, -3.662, 14); } }); P.box(RED, 0.05, 0.05, 0.6, 0.35, 2.55, -3.8, 0, 0.5); P.box('#5a4028', 0.5, 0.08, 0.5, 0.78, 2.02, -4.5); P.box('#5a4028', 0.5, 0.08, 0.5, -0.78, 2.02, -4.5);
  // splashers over the driving wheels, cylinders, the front: a red beam, buffers, lamps, a number
  for (const z of [1.7, -0.35, -2.4]) P.both(s => { P.add(new THREE.CylinderGeometry(1.0, 1.0, 0.36, 22, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), GREEN, s * 1.0, 1.0, z); });
  P.both(s => { P.rod(GREEN, 0.34, 0.34, 1.15, s * 1.12, 0.92, 4.1, 22); P.rod(BRASS, 0.35, 0.35, 0.06, s * 1.12, 0.92, 4.7, 22); P.rod(STEEL, 0.05, 0.05, 1.1, s * 1.12, 0.86, 3.0, 8); P.box(STEEL, 0.06, 0.12, 1.3, s * 1.12, 1.08, 2.9); }); P.box(RED, 2.55, 0.36, 0.14, 0, 1.06, 5.5); P.both(s => { P.rod(IRON, 0.1, 0.08, 0.4, s * 0.86, 1.06, 5.75, 12); P.rod(STEEL, 0.23, 0.23, 0.05, s * 0.86, 1.06, 5.96, 18); P.box(BLACK, 0.2, 0.26, 0.2, s * 0.86, 1.78, 5.3); W.rod('#fff1cf', 0.08, 0.08, 0.02, s * 0.86, 1.78, 5.41, 14); }); P.box('#f1e9d2', 0.62, 0.14, 0.02, 0, 1.1, 5.58); P.box(RED, 0.72, 0.18, 0.03, 0, by + 0.42, 5.07); P.box('#f1e9d2', 0.58, 0.09, 0.02, 0, by + 0.42, 5.09);
  P.both(s => { for (const z of [4.85, 3.35]) wheel(P, 0.46, s * 0.76, 0.46, z, 9, BLACK); }); P.box(IRON, 1.3, 0.16, 2.2, 0, 0.52, 4.1); W.box('#ff8a3a', 0.4, 0.24, 0.02, 0, 1.95, -3.67);
  // the wheels that drive it, and the rods between them
  const ax = [1.7, -0.35, -2.4].map(z => { const Q = new Parts(); for (const s of [-1, 1]) { wheel(Q, WHEEL, s * 0.76, 0, 0, 14); Q.box(GREEN, 0.12, 0.5, 0.62, s * 0.77, -WHEEL * 0.52, 0); Q.rod(STEEL, 0.08, 0.08, 0.28, s * 0.92, s > 0 ? 0.36 : 0, s > 0 ? 0 : 0.36, 10, 0, Math.PI / 2); } Q.rod(STEEL, 0.09, 0.09, 1.5, 0, 0, 0, 8, 0, Math.PI / 2); return { Q, z }; });
  const side = [-1, 1].map(s => { const Q = new Parts(); Q.box(STEEL, 0.05, 0.13, 4.3, s * 1.0, 0, 0); for (const z of [2.05, 0, -2.05]) Q.rod(STEEL, 0.12, 0.12, 0.07, s * 1.0, 0, z, 14, 0, Math.PI / 2); return { Q, s }; }), con = [-1, 1].map(s => { const Q = new Parts(); Q.box(STEEL, 0.06, 0.11, 1, s * 1.08, 0, 0.5); return { Q, s }; });
  return { P, G, W, ax, side, con, len: ENGINE.len };
}
function tender() {
  const P = new Parts(), G = new Parts(), W = new Parts(), L = 6.6, h = L / 2; P.box(BLACK, 2.2, 0.3, L, 0, 1.1, 0); P.box(GREEN, 2.6, 1.35, L - 0.5, 0, 1.95, -0.2); P.both(s => { for (const y of [1.42, 2.46]) P.box(LINE, 0.02, 0.03, L - 0.8, s * 1.31, y, -0.2); for (const z of [-1, 1]) P.box(LINE, 0.02, 1.04, 0.03, s * 1.31, 1.94, -0.2 + z * (L / 2 - 0.4)); P.box(LINE, 0.022, 0.17, 2.5, s * 1.311, 1.96, -0.2); P.box(GREEN, 0.06, 0.4, L - 0.5, s * 1.27, 2.8, -0.2, 0, 0, s * -0.12); }); P.box(GREEN, 2.6, 0.5, 0.06, 0, 2.8, -h + 0.05);
  const rnd = k => { const q = Math.sin(k * 127.1 + 3) * 43758.5; return q - Math.floor(q); }; for (let k = 0; k < 90; k++) { const z = 2.4 - rnd(k) * 4.6, x = (rnd(k + 200) - 0.5) * 2.1; P.add(new THREE.IcosahedronGeometry(0.15 + rnd(k + 400) * 0.13, 0), k % 3 ? '#131416' : '#25272a', x, 2.62 + (1 - Math.abs(x) / 1.3) * 0.42 * rnd(k + 90) + 0.1, z, rnd(k) * 3, rnd(k + 9) * 3, 0); }
  for (const z of [-2.1, 0, 2.1]) { P.both(s => { wheel(P, 0.56, s * 0.76, 0.56, z, 10, BLACK); P.box(IRON, 0.14, 0.3, 0.5, s * 1.0, 0.6, z); }); P.rod(STEEL, 0.08, 0.08, 1.5, 0, 0.56, z, 8, 0, Math.PI / 2); } P.both(s => { P.box(IRON, 0.1, 0.46, L - 0.3, s * 1.02, 0.9, 0); P.rod(IRON, 0.08, 0.08, 0.4, s * 0.86, 1.06, -h - 0.2, 10); P.rod(STEEL, 0.21, 0.21, 0.05, s * 0.86, 1.06, -h - 0.4, 16); }); P.box(RED, 2.5, 0.3, 0.1, 0, 1.06, -h); W.box('#ff3a26', 0.1, 0.1, 0.02, 0.9, 1.75, -h - 0.02); return { P, G, W, len: L };
}
function railcar(front) {   // (front: 1 leads, -1 the last, 0 between)
  const c = coach({ len: 18, low: '#2c5a41', high: '#e6dfc8', roof: '#8c8e8a', door: '#25503a', seat: '#2f5f78', inside: '#cfc5a8', nose: front }), { P, G, W } = c, h = 9; if (front) { const z = front * h, Y = '#e3b01f', q = front;
    P.box(Y, 2.8, 1.12, 0.1, 0, 1.66, z); for (const x of [-1.32, -0.45, 0.45, 1.32]) P.box(x % 1 ? '#e6dfc8' : Y, 0.12, 1.0, 0.1, x, 2.7, z); P.box('#e6dfc8', 2.76, 0.3, 0.1, 0, 3.28, z); P.box('#e6dfc8', 2.2, 0.26, 0.1, 0, 3.54, z); for (const x of [-0.88, 0, 0.88]) G.box('#ffffff', 0.78, 0.94, 0.015, x, 2.68, z + q * 0.02); P.box('#1b1c1d', 0.95, 0.24, 0.06, 0, 3.42, z + q * 0.05); W.box('#ffe9b8', 0.8, 0.15, 0.02, 0, 3.42, z + q * 0.09); P.both(s => { P.rod('#dcdcd6', 0.15, 0.15, 0.08, s * 0.95, 1.5, z + q * 0.07, 18); W.rod(q > 0 ? '#fff3d4' : '#ff3a26', 0.1, 0.1, 0.02, s * 0.95, 1.5, z + q * 0.12, 14); }); for (let k = 0; k < 3; k++) P.box('#2c5a41', 0.62, 0.05, 0.02, 0, 1.42 + k * 0.14, z + q * 0.06); P.box('#2a2a2a', 2.5, 0.05, 1.1, 0, FLOOR + 0.9, z - q * 0.7); P.box('#cfc5a8', 2.6, 1.95, 0.06, 0, FLOOR + 1, z - q * 1.36); } return c;
}

/** a train: { root, cars: [{ g, len, at (its middle, how far behind the front), seats }], drive, lamps } */
export function makeTrain(id, mats) {
  const cars = [], root = new THREE.Group(); let z = 0; const put = (c, o = {}) => { const g = new THREE.Group(), body = c.P.mesh(mats.body); g.add(body); if (c.G.L.length) { const m = c.G.mesh(mats.glass, false); m.receiveShadow = false; m.renderOrder = 3; g.add(m); } let lamps = null; if (c.W.L.length) { lamps = c.W.mesh(mats.lamp, false); lamps.receiveShadow = false; g.add(lamps); } g.rotation.order = 'YXZ'; root.add(g); const e = { g, body, lamps, len: c.len, at: z + c.len / 2, ...o }; z += c.len + (o.gap ?? 0.75); cars.push(e); return e; };
  let drive = null; if (id === 'steam') {
    const e = engine(), E = put(e, { gap: 0.35, cab: true }); drive = { ax: e.ax.map(({ Q, z }) => { const m = Q.mesh(mats.body); m.position.set(0, WHEEL, z); E.g.add(m); return m; }), side: e.side.map(({ Q, s }) => { const m = Q.mesh(mats.body); E.g.add(m); return { m, s }; }), con: e.con.map(({ Q, s }) => { const m = Q.mesh(mats.body); E.g.add(m); return { m, s }; }), E };
    put(tender(), { gap: 0.7 }); for (let k = 0; k < 4; k++) put(coach({ low: '#6e1f1f', high: '#ece2c4', roof: '#5d5f5e', name: true, seat: k ? '#7a2f2b' : '#35543f' }), { seats: COACH.bays });
  } else for (const f of [1, 0, -1]) put(railcar(f), { seats: COACH.bays });
  return { root, cars, drive, len: z - 0.75 };
}
/** the engine's wheels and rods, turned by so many radians */
export function turnWheels(D, a) {
  for (const m of D.ax) m.rotation.x = a; for (const { m, s } of D.side) { const b = a + (s > 0 ? 0 : Math.PI / 2); m.position.set(0, WHEEL + Math.cos(b) * 0.36, -0.35 + Math.sin(b) * 0.36); }
  for (const { m, s } of D.con) { const b = a + (s > 0 ? 0 : Math.PI / 2), y0 = WHEEL + Math.cos(b) * 0.36, z0 = -0.35 + Math.sin(b) * 0.36, y1 = 0.88, z1 = 2.95 + Math.sin(b) * 0.36; m.position.set(0, y0, z0); m.scale.z = Math.hypot(z1 - z0, y1 - y0); m.rotation.x = -Math.atan2(y1 - y0, z1 - z0); }
}
