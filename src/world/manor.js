// Pike Hall: the big house the gangs are run from. A wall with iron on it round a paved yard, a gate with its two men, sheds for the
// jeeps, a basin that has long been dry, fuel, crates, lamps; and the house itself (kind 'manor' of homes.js, its rooms in homesIn.js).
// Where it stands, the level ground and the drive: hallSite.js. Who is there and what they do: gangs.js.
import { HALL, STANDS, hallAt } from './hallSite.js';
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
  // the field at the side: a fence of wire along the far edge of the strip, drums of petrol, lamps, a sock for the wind (planes.js)
  for (let v = -112; v <= 92; v += 4) { const u = -60.5; T.bbox('wood', jit('#5a4c3c', 0.12), 0.13, 2.5, 0.13, u, 0.95, v, 0, 0, 0, 0.8); T.solidL(u, v + 2, 0.05, 2, 0, y - 1, y + 2.2, true, undefined, false); if (v < 92) for (const h of [0.45, 0.95, 1.45, 1.95]) BX('metal', '#6d6f70', 0.012, 0.012, 4, u, h, v + 2); }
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
