// Pike Hall: the big house the gangs are run from. A wall with iron on it round a paved yard, a gate with its two men, sheds for the
// jeeps, a basin that has long been dry, fuel, crates, lamps; and the house itself (kind 'manor' of homes.js, its rooms in homesIn.js).
// Where it stands, the level ground and the drive: hallSite.js. Who is there and what they do: gangs.js.
import { HALL, FORT, TOWERS, DECK, STANDS, hallAt } from './hallSite.js';
import { WOOD, STONES, BX, mix, slab, lampPost, lendParts } from './frontier.js';
import { beam, jit, props } from './heritage.js';
import { rng } from '../core/math.js';

/** what homes.js needs to know of the plot */
export function hallPlot() { const h = HALL.house, [x, z] = hallAt(h.u, h.v); return { type: 'manor', kind: 'house', town: HALL.name, x, z, y: HALL.y, road: HALL.y, yaw: HALL.yaw, hw: h.hw, hd: h.hd }; }
/** all that stands in the yard; the frame is its middle. name: a painted board for the gate */
export function yardOf(T, board) {
  const R = rng(4407); lendParts(T, R, 0.5); const st = STONES[0], dark = '#3a3733', { hw, hd, gate } = HALL, y = HALL.y, H = 2.5;
  // the wall: rubble with a coping, piers every few metres, spikes along the top
  const run = (u0, v0, u1, v1) => { const l = Math.hypot(u1 - u0, v1 - v0), a = Math.atan2(-(v1 - v0), u1 - u0), u = (u0 + u1) / 2, v = (v0 + v1) / 2, along = Math.abs(u1 - u0) > Math.abs(v1 - v0);
    T.bbox('vstone', mix(st, '#8f877a', 0.35), l, H + 1.2, 0.42, u, (H - 1.2) / 2, v, a, 0, 0, 0.42); T.bbox('stone', '#a49b8b', l, 0.12, 0.6, u, H + 0.05, v, a, 0, 0, 0.6); T.solidL(u, v, l / 2, 0.24, a, y - 2, y + H + 0.1);
    const n = Math.max(1, Math.round(l / 5)); for (let k = 0; k <= n; k++) { const x = u0 + (u1 - u0) * k / n, z = v0 + (v1 - v0) * k / n; T.bbox('vstone', mix(st, '#ddd6c6', 0.2), 0.66, H + 1.4, 0.66, x, (H - 1) / 2 + 0.2, z, 0, 0, 0, 0.42); T.bbox('stone', '#b0a797', 0.82, 0.14, 0.82, x, H + 0.46, z, 0, 0, 0, 0.6); }
    for (let k = 0.35; k < l; k += 0.42) T.cyl('metal', dark, 0.018, 0.006, 0.42, u0 + (u1 - u0) * k / l, H + 0.3, v0 + (v1 - v0) * k / l, 4); BX('metal', dark, along ? l : 0.03, 0.03, along ? 0.03 : l, u, H + 0.24, v); };
  run(-hw, hd, -gate - 0.6, hd); run(gate + 0.6, hd, hw, hd); run(-hw, -hd, hw, -hd); run(-hw, -hd, -hw, 12.6); run(-hw, 17.4, -hw, hd);   // (and a way out at the side, to the aeroplanes)
  run(hw, -hd, hw, hd);
  // the gate: two great piers with lamps on them, a board over the way, the leaves thrown back
  for (const s of [-1, 1]) { const u = s * (gate + 0.6); T.bbox('vstone', mix(st, '#ddd6c6', 0.3), 1.15, 4.4, 1.15, u, 1.7, hd, 0, 0, 0, 0.42); T.bbox('stone', '#b5ac9c', 1.4, 0.2, 1.4, u, 3.95, hd, 0, 0, 0, 0.6); T.bbox('stone', '#b5ac9c', 0.8, 0.3, 0.8, u, 4.18, hd, 0, 0, 0, 0.6); T.solidL(u, hd, 0.6, 0.6, 0, y - 1, y + 4.4);
    T.cyl('metal', dark, 0.05, 0.05, 0.5, u, 4.5, hd, 6, false); T.box('bulb', '#fff', 0.26, 0.34, 0.26, u, 4.9, hd); BX('metal', dark, 0.36, 0.06, 0.36, u, 5.1, hd); T.lampAt(u, 4.9, hd, 1);
    const a = s * 1.42, L = gate - 0.1, at = q => [s * gate - s * q * Math.cos(a), hd - 0.6 - q * Math.abs(Math.sin(a))]; for (let q = 0.1; q <= L; q += 0.2) { const [x, z] = at(q); T.cyl('metal', dark, 0.018, 0.012, 2.5 + 0.35 * Math.sin(q / L * Math.PI), x, 1.4 + 0.17 * Math.sin(q / L * Math.PI), z, 5); } for (const v of [0.35, 1.2, 2.35]) { const [x, z] = at(L / 2); BX('metal', dark, L, 0.07, 0.05, x, v, z, s * a); } { const [x, z] = at(L / 2); T.solidL(x, z, L / 2, 0.06, s * a, y - 1, y + 2.6, true, undefined, false); } }
  beam(dark, 2 * gate + 0.5, 0.1, 0.1, 0, 4.0, hd); beam(dark, 2 * gate + 0.5, 0.06, 0.06, 0, 4.75, hd); if (board) { T.board(board, 3.4, 0.85, 0, 4.38, hd + 0.08); T.board(board, 3.4, 0.85, 0, 4.38, hd - 0.08, Math.PI); }
  // the sheds, along the left side and open to the yard: a jeep in each bay
  { const S = STANDS.slice(2), v0 = S[0][1] - 2.2, v1 = S.at(-1)[1] + 2.2, u0 = -hw + 0.4, u1 = -16.6, w = v1 - v0, c = WOOD.dark; T.bbox('wood', '#5f5142', 0.1, 2.9, w, u0, 1.45, (v0 + v1) / 2, 0, 0, 0, 0.8); for (const v of [v0, v1]) { T.bbox('wood', '#665747', u1 - u0, 2.7, 0.1, (u0 + u1) / 2, 1.35, v, 0, 0, 0, 0.8); T.solidL((u0 + u1) / 2, v, (u1 - u0) / 2, 0.08, 0, y - 1, y + 2.7, true, undefined, false); } T.solidL(u0, (v0 + v1) / 2, 0.08, w / 2, 0, y - 1, y + 2.9, true, undefined, false);
    for (let k = 0; k <= S.length; k++) { const v = v0 + k * w / S.length; T.bbox('wood', c, 0.2, 2.75, 0.2, u1, 1.37, v, 0, 0, 0, 0.8); T.solidL(u1, v, 0.1, 0.1, 0, y - 1, y + 2.7, true, undefined, false); } beam(c, 0.2, 0.22, w + 0.3, u1, 2.8, (v0 + v1) / 2);
    slab(T, 'slate', '#6f6a63', [u1 + 0.6, 2.85, v0 - 0.3], [u1 + 0.6, 2.85, v1 + 0.3], [u0 - 0.2, 3.75, v1 + 0.3], [u0 - 0.2, 3.75, v0 - 0.3], 0.1, 0.75); T.solidL((u0 + u1) / 2, (v0 + v1) / 2, (u1 - u0) / 2 + 0.4, w / 2 + 0.3, 0, y + 2.75, y + 3.4, true, undefined, false);
    for (const v of [v0 + 0.3, v1 - 0.35]) T.cyl('metal', '#5a2c22', 0.29, 0.29, 0.88, u0 + 0.5, 0.44, v, 14); }
  // the basin in the middle: a ring to drive round, a broken figure on it, leaves in the bottom
  for (let k = 0; k < 12; k++) { const a = (k + 0.5) / 12 * Math.PI * 2; T.bbox('stone', jit('#a8a091', 0.1), 1.18, 0.55, 0.34, Math.sin(a) * 2.05, 0.27, 7 + Math.cos(a) * 2.05, a, 0, 0, 0.6); } T.solidL(0, 7, 2.05, 2.05, 0, y - 1, y + 0.55); T.solidL(0, 7, 1.5, 2.2, 0, y - 1, y + 0.55); T.cyl('stone', '#6d6759', 1.9, 1.9, 0.12, 0, 0.1, 7, 20, false);
  T.cyl('stone', '#aaa293', 0.55, 0.42, 1.1, 0, 0.55, 7, 10, false); T.cyl('stone', '#b2aa9b', 0.42, 0.95, 0.3, 0, 1.22, 7, 14, false); T.cyl('stone', '#b2aa9b', 0.22, 0.16, 1.0, 0, 1.8, 7, 8, false); T.bbox('stone', '#b2aa9b', 0.5, 0.34, 0.34, 0.04, 2.35, 7, 0.4, 0, 0.12, 0.8); T.solidL(0, 7, 0.45, 0.45, 0, y, y + 2.4, true, undefined, false);
  for (let q = 0; q < 16; q++) { const a = R() * 6.28, r = 0.6 + R() * 1.1; BX('wood', jit('#7a5a34', 0.2), 0.12, 0.01, 0.08, Math.sin(a) * r, 0.17, 7 + Math.cos(a) * r, R() * 3); }
  // the field at the side: drums of petrol, lamps (its wall: fortOf; a sock for the wind: planes.js)
  for (const [u, v] of [[-28.6, -7.6], [-28.6, -6.9], [-29.2, -7.3], [-28.6, 9.6]]) { T.cyl('metal', jit('#7a3324', 0.08), 0.29, 0.29, 0.88, u, 0.44, v, 14); T.solidL(u, v, 0.27, 0.27, 0, y - 1, y + 0.88); }
  for (const [u, v, a] of [[-28.4, 11.4, Math.PI], [-28.4, -14, Math.PI], [-28.4, 34, Math.PI]]) { lampPost(T, u, v, 3.3, 1, a); T.solidL(u, v, 0.09, 0.09, 0, y - 1, y + 3.3, true, undefined, false); }
  // on the other side: fuel, crates under a sheet, a stack of tyres; a place to stand behind
  const crate = (u, v, s, h = 0, a = 0) => { const c = jit('#7d6548', 0.16); T.bbox('wood', c, s, s, s, u, h + s / 2, v, a, 0, 0, 0.8); for (const e of [-1, 1]) BX('wood', WOOD.dark, s + 0.03, 0.09, s + 0.03, u, h + s / 2 + e * (s / 2 - 0.05), v, a); if (!h) T.solidL(u, v, s / 2, s / 2, a, y - 1, y + s); };
  crate(18.4, -5.4, 1.1, 0, 0.1); crate(19.7, -5.2, 1.1, 0, -0.08); crate(19.0, -5.3, 0.9, 1.1, 0.3); crate(18.6, -3.9, 0.9, 0, 0.5); crate(20.6, 13.2, 1.1, 0, 0.2); crate(21.6, 11.9, 0.9, 0, -0.3); crate(-8.6, 15.2, 1.1, 0, 0.3); crate(8.8, 16.0, 1.1, 0, -0.2);
  for (let q = 0; q < 7; q++) { const u = 21.6 + (q % 2) * 0.66, v = 3.6 + (q >> 1) * 0.68; T.cyl('metal', jit(q % 3 ? '#38493c' : '#6e2f22', 0.08), 0.29, 0.29, 0.88, u, 0.44, v, 14); T.solidL(u, v, 0.27, 0.27, 0, y - 1, y + 0.88); }
  for (let q = 0; q < 4; q++) T.cyl('metal', '#1d1c1b', 0.36, 0.36, 0.2, 21.9, 0.12 + q * 0.21, 8.6, 16); T.solidL(21.9, 8.6, 0.34, 0.34, 0, y - 1, y + 0.9);
  // pots by the way in, that nobody waters
  for (const s of [-1, 1]) for (const u of [5.4, 7.2]) { props.pot(s * u, 0.02, -3.2, 1.9, '#8f6a4c'); T.solidL(s * u, -3.2, 0.3, 0.3, 0, y - 1, y + 0.75); }
  // a flag of theirs on a pole, and lamps
  T.cyl('wood', '#6a5844', 0.08, 0.05, 8.2, 8.6, 4.1, 11.5, 8, false); T.solidL(8.6, 11.5, 0.09, 0.09, 0, y - 1, y + 8, true, undefined, false); for (let k = 0; k < 8; k++) T.box('cloth', k % 2 ? '#2a2826' : '#24211f', 0.24, 1.15 - k * 0.012, 0.02, 8.78 + k * 0.23, 7.4 - k * 0.03, 11.5 + Math.sin(k * 0.9) * 0.1, Math.cos(k * 0.9) * 0.35); for (const e of [-1, 1]) T.box('cloth', '#3f6b35', 1.2, 0.16, 0.025, 9.6, 7.32, 11.58, 0.06, 0, e * 0.7);
  for (const [u, v, a] of [[-9, 19, 0], [9, 19, Math.PI], [-13.5, -3.5, 0], [13.5, -3.5, Math.PI], [16.5, 9.5, Math.PI]]) { lampPost(T, u, v, 3.3, 1, a); T.solidL(u, v, 0.09, 0.09, 0, y - 1, y + 3.3, true, undefined, false); }
}
/** the wall round everything (hallSite.js: FORT), its gate, the towers, and what stands between it and the yard. gate: a painted board; warn: another */
export function fortOf(T, gate, warn) {
  const R = rng(911); lendParts(T, R, 0.5); const F = FORT, y = HALL.y, H = F.h, grey = '#8d8a83', dark = '#34322f', iron = '#3a3733';
  // slabs of poured concrete between piers, wire on arms along the top. s: which side is out
  const run = (u0, v0, u1, v1) => {
    const l = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(l / 6)), along = Math.abs(u1 - u0) > Math.abs(v1 - v0), q = l / n, at = k => [u0 + (u1 - u0) * k / n, v0 + (v1 - v0) * k / n];
    for (let k = 0; k < n; k++) { const [a, b] = at(k + 0.5), c = jit(grey, 0.07); T.bbox('plaster', c, along ? q : 0.24, H + 1, along ? 0.24 : q, a, (H - 1) / 2, b, 0, 0, 0, 0.3); T.bbox('plaster', mix(c, '#4a4740', 0.45), along ? q : 0.3, 0.5, along ? 0.3 : q, a, 0.2, b, 0, 0, 0, 0.3); }
    for (let k = 0; k <= n; k++) { const [a, b] = at(k); T.bbox('plaster', jit('#7d7a73', 0.06), 0.42, H + 1.25, 0.42, a, (H - 0.75) / 2, b, 0, 0, 0, 0.3); BX('metal', iron, 0.05, 0.7, 0.05, a, H + 0.55, b); }
    for (const h of [0.35, 0.58, 0.82]) BX('metal', '#6d6f70', along ? l : 0.02, 0.02, along ? 0.02 : l, (u0 + u1) / 2, H + h, (v0 + v1) / 2);
    for (let k = 0.6; k < l; k += 1.2) BX('metal', '#7a7c7d', 0.09, 0.3, 0.09, u0 + (u1 - u0) * k / l, H + 0.6, v0 + (v1 - v0) * k / l, k, 0.7, 0.4);   // (the barbs, seen from off)
    T.solidL((u0 + u1) / 2, (v0 + v1) / 2, along ? l / 2 : 0.2, along ? 0.2 : l / 2, 0, y - 2, y + H + 0.9, true, undefined, false); };
  // the ends of the strip: posts and wire only, low, so that an aeroplane may go over
  const wire = v => { for (let u = F.u0; u < F.fly - 0.1; u += (F.fly - F.u0) / 10) { const w = (F.fly - F.u0) / 10; BX('metal', iron, 0.07, F.wire, 0.07, u, F.wire / 2, v); for (const h of [0.3, 0.7, 1.1, 1.5, 1.9]) BX('metal', '#7a7c7d', w, 0.018, 0.018, u + w / 2, h, v); BX('metal', '#c0482c', 0.5, 0.3, 0.02, u + w / 2, 1.4, v); } T.solidL((F.u0 + F.fly) / 2, v, (F.fly - F.u0) / 2, 0.06, 0, y - 2, y + F.wire, true, undefined, false); };
  run(F.u1, F.v0, F.u1, F.v1); run(F.u0, F.v0, F.u0, F.v1); run(F.fly, F.v0, F.u1, F.v0); run(F.fly, F.v1, F.gu - F.gate - 0.5, F.v1); run(F.gu + F.gate + 0.5, F.v1, F.u1, F.v1); wire(F.v0); wire(F.v1);
  // the gate in it: two square piers, a beam over, steel leaves folded back against the wall inside, a striped pole up, huts, sandbags
  for (const s of [-1, 1]) { const u = F.gu + s * (F.gate + 0.5); T.bbox('plaster', '#76736c', 1.1, 6.6, 1.1, u, 2.3, F.v1, 0, 0, 0, 0.3); T.solidL(u, F.v1, 0.56, 0.56, 0, y - 1, y + 5.6, true, undefined, false); T.box('bulb', '#fff', 0.3, 0.3, 0.3, u, 5.85, F.v1); T.lampAt(u, 5.7, F.v1 + 0.4, 1.4);
    const L = F.gate - 0.15, x = F.gu + s * (F.gate - 0.08); BX('metal', '#4a4f4a', 0.08, 3.2, L, x, 1.7, F.v1 - 0.7 - L / 2); for (const h of [0.5, 1.7, 2.9]) BX('metal', dark, 0.14, 0.12, L, x, h, F.v1 - 0.7 - L / 2); T.solidL(x, F.v1 - 0.7 - L / 2, 0.08, L / 2, 0, y - 1, y + 3.3, true, undefined, false); }
  T.bbox('plaster', '#76736c', 2 * F.gate + 2.1, 0.7, 0.8, F.gu, 5.2, F.v1, 0, 0, 0, 0.3); if (gate) { T.board(gate, 4.2, 0.95, F.gu, 5.2, F.v1 + 0.44); }
  if (warn) for (const [u, v, a] of [[-6, F.v1 + 0.2, 0], [26, F.v1 + 0.2, 0], [F.u1 + 0.2, 40, Math.PI / 2], [F.u1 + 0.2, -40, Math.PI / 2], [F.u0 - 0.2, 40, -Math.PI / 2], [F.u0 - 0.2, -40, -Math.PI / 2], [5, F.v0 - 0.2, Math.PI]]) T.board(warn, 1.9, 0.95, u, 2.1, v, a);
  { const u = F.gu - F.gate + 0.3, v = F.v1 - 5.6, L = 6.4, tilt = 1.18; BX('metal', '#c9c3b4', 0.24, 1.1, 0.24, u, 0.55, v); T.solidL(u, v, 0.16, 0.16, 0, y - 1, y + 1.2, true, undefined, false); for (let k = 0; k < 8; k++) { const q = (k + 0.5) * L / 8; T.box('plaster', k % 2 ? '#d8d2c4' : '#a8322a', L / 8, 0.12, 0.09, u + Math.cos(tilt) * q, 1.05 + Math.sin(tilt) * q, v, 0, 0, tilt); } }
  const hut = (u, v, a) => { const c = Math.cos(a), s = Math.sin(a), p = (q, w) => [u + q * c + w * s, v - q * s + w * c]; for (const [q, w, W, D, h, z] of [[-0.8, 0, 0.1, 1.7, 2.3, 1.15], [0.8, 0, 0.1, 1.7, 2.3, 1.15], [0, -0.8, 1.6, 0.1, 2.3, 1.15], [0, 0.8, 1.6, 0.1, 1.0, 0.5]]) { const [x, zz] = p(q, w); T.bbox('wood', '#4c5548', W, h, D, x, z, zz, a, 0, 0, 0.8); } T.bbox('metal', '#3b3f3a', 2.1, 0.1, 2.1, u, 2.36, v, a, 0.06); T.solidL(u, v, 0.85, 0.85, a, y - 1, y + 2.4, true, undefined, false); };
  hut(F.gu - F.gate - 2.2, F.v1 - 3.4, Math.PI / 2); hut(F.gu + F.gate + 2.2, F.v1 - 3.4, -Math.PI / 2);
  const bags = (u, v, n, a) => { const c = Math.cos(a), s = Math.sin(a); for (let h = 0; h < 4; h++) for (let k = 0; k < n - (h % 2); k++) { const q = (k - (n - 1) / 2 + (h % 2) * 0.5) * 0.56; T.bbox('cloth', jit('#9a8a68', 0.12), 0.58, 0.24, 0.34, u + q * c, 0.12 + h * 0.23, v - q * s, a + (R() - 0.5) * 0.12, 0, 0, 0.8); } T.solidL(u, v, n * 0.29, 0.2, a, y - 1, y + 0.95); };
  bags(F.gu - 7.6, F.v1 + 4.4, 6, 0.25); bags(F.gu + 7.6, F.v1 + 4.4, 6, -0.25); bags(F.gu + 5.6, 84, 6, 0); bags(2, 84, 6, 0); bags(-8, 30, 5, 0.3); bags(9, 31, 5, -0.3); bags(-27.6, 30, 5, Math.PI / 2); bags(-29.6, -21, 5, Math.PI / 2);
  // the towers: four legs, braces, a deck with a breastwork of planks, a tin roof; a ladder nobody has let down for you
  for (const [u, v] of TOWERS) { const w = 1.15, c = '#5a5042'; for (const a of [-1, 1]) for (const b of [-1, 1]) { T.bbox('wood', c, 0.2, DECK + 3, 0.2, u + a * w, (DECK + 1) / 2 + 0.6, v + b * w, 0, 0, 0, 0.8); T.solidL(u + a * w, v + b * w, 0.12, 0.12, 0, y - 1, y + DECK - 0.4, true, undefined, false); }
    for (const a of [-1, 1]) for (const e of [-1, 1]) { BX('wood', c, 0.09, 0.09, Math.hypot(2 * w, 2.4), u + a * w, 1.8 + (e > 0 ? 0 : 1.9), v, 0, e * 0.81); BX('wood', c, Math.hypot(2 * w, 2.4), 0.09, 0.09, u, 1.8 + (e > 0 ? 0 : 1.9), v + a * w, 0, 0, e * 0.81); }
    T.bbox('wood', '#6b604f', 3, 0.14, 3, u, DECK - 0.08, v, 0, 0, 0, 0.8); for (const a of [-1, 1]) for (const h of [0.2, 0.5, 0.8]) { T.bbox('wood', jit('#665b4a', 0.1), 3, 0.25, 0.06, u, DECK + h, v + a * 1.45, 0, 0, 0, 0.8); T.bbox('wood', jit('#665b4a', 0.1), 0.06, 0.25, 3, u + a * 1.45, DECK + h, v, 0, 0, 0, 0.8); }
    T.bbox('metal', '#454a44', 3.5, 0.09, 3.5, u, DECK + 2.62, v, 0, 0.05); T.box('bulb', '#fff', 0.34, 0.34, 0.34, u, DECK + 2.3, v); T.lampAt(u, DECK + 1.4, v, 1.2); }
  // between the gate and the yard: two long huts where the men sleep, a tank of petrol on trestles by the field, a mast
  for (const v of [70, 46]) { const u = 26; T.bbox('wood', '#5d6152', 7, 3, 15, u, 1.4, v, 0, 0, 0, 0.7); T.solidL(u, v, 3.5, 7.5, 0, y - 1, y + 3.4, true, undefined, false); for (const s of [-1, 1]) slab(T, 'slate', '#4b4f4a', [u + s * 3.9, 2.75, v - 7.9], [u + s * 3.9, 2.75, v + 7.9], [u, 4.1, v + 7.9], [u, 4.1, v - 7.9], 0.09, 0.75); for (const e of [-1, 1]) T.bbox('wood', '#565a4c', 4.4, 0.8, 0.1, u, 3.15, v + e * 7.44, 0, 0, 0, 0.7);
    for (const q of [-5.4, -2.7, 2.7, 5.4]) { BX('wood', '#38352f', 0.08, 1.02, 1.12, u - 3.52, 1.75, v + q); T.box('glassLit', '#fff', 0.05, 0.84, 0.92, u - 3.55, 1.75, v + q); } BX('wood', '#38352f', 0.1, 2.1, 1.05, u - 3.53, 1.05, v); BX('stone', '#8b867b', 0.9, 0.16, 1.5, u - 3.95, 0.08, v); }
  { const u = -31.4, v = 48; T.cyl('metal', '#8a8d86', 1.05, 1.05, 5.2, u, 2.3, v, 16, false, Math.PI / 2); T.cyl('metal', '#a8322a', 1.07, 1.07, 0.3, u, 2.3, v + 1.4, 16, false, Math.PI / 2); for (const q of [-1.7, 1.7]) for (const s of [-1, 1]) T.bbox('wood', '#5a5042', 0.16, 1.5, 0.16, u + s * 0.75, 0.7, v + q, 0, 0, 0, 0.8); T.solidL(u, v, 1.05, 2.6, 0, y - 1, y + 3.3, true, undefined, false); }
  { const u = 31, v = -40; T.cyl('metal', '#9a3a2c', 0.16, 0.08, 17, u, 8.5, v, 6, false); for (let k = 0; k < 5; k++) BX('metal', '#c9c3b4', 0.9 - k * 0.14, 0.05, 0.05, u, 9 + k * 1.7, v); T.box('bulb', '#ff5a4a', 0.2, 0.2, 0.2, u, 17.1, v); T.solidL(u, v, 0.2, 0.2, 0, y - 1, y + 17, true, undefined, false); }
  for (const [u, v, a] of [[-4, 64, 0], [20, 64, Math.PI], [-31.6, 74, Math.PI], [-31.6, -50, Math.PI], [-31.6, -80, Math.PI], [12, -60, 0], [-12, -60, 0], [31, 14, Math.PI]]) { lampPost(T, u, v, 4.2, 1.2, a); T.solidL(u, v, 0.09, 0.09, 0, y - 1, y + 4, true, undefined, false); }
}
