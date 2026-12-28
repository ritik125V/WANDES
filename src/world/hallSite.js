// Where the big house of the gangs stands: Pike Hall, in a hollow of the hills beyond Wrenfield, a good way from any road.
// House, yard and airstrip lie inside one high wall with a single gate. The place was chosen by measuring the
// whole map: no footpath, garden or cabin is on it. The ground is made quite flat there as the map is loaded (nothing is baked again, and
// nothing else moves). Its own frame: u to the right, v out of the front towards the gate; the middle of the yard is 0, 0.
export const HALL = { name: 'Pike Hall', gang: 'Pike', chief: 'Silas Pike', town: 'Wrenfield', x: 180, z: -335, yaw: 1.52, y: 11.6, hw: 27, hd: 25, gate: 3.1, house: { u: 0, v: -12, hw: 8.75, hd: 6.85 } };
const cs = Math.cos(HALL.yaw), sn = Math.sin(HALL.yaw);
/** u, v of the yard, in the world: [x, z] */
export const hallAt = (u, v) => [HALL.x + u * cs + v * sn, HALL.z - u * sn + v * cs];
/** and the other way about: [u, v] */
export const inHall = (x, z) => { const dx = x - HALL.x, dz = z - HALL.z; return [dx * cs - dz * sn, dx * sn + dz * cs]; };
/** inside the wall, or as near to it as m metres */
export const atHall = (x, z, m = 0) => { const [u, v] = inHall(x, z); return Math.abs(u) < HALL.hw + m && Math.abs(v) < HALL.hd + m; };
/** the wall round all of it, in the same frame; the gate is in the side v1, gate wide each way of gu; at the ends of the strip (u up to fly) only wire, low enough to fly over */
export const FORT = { u0: -68, u1: 36, v0: -98, v1: 98, gu: 12, gate: 3.8, h: 4.1, fly: -33, wire: 2.1 };
/** the towers: [u, v]; a man stands on each, at deck above the ground */
export const TOWERS = [[33, 95], [33, -95], [-30, -95.4], [-65.4, 60], [-65.4, -60], [1.4, 94.6]], DECK = 5.6;
/** how far from the wall, outside it: 0 within */
export const offFort = (x, z) => { const [u, v] = inHall(x, z); return Math.hypot(Math.max(0, FORT.u0 - u, u - FORT.u1), Math.max(0, FORT.v0 - v, v - FORT.v1)); };
/** the drive, from the end of the town's road round to the gate and in: [[x, z], ...] every few metres */
export function driveOf(roads) {
  const r = roads?.find(r => r.town === HALL.town); if (!r) return []; const n = r.pts.length, a = r.pts[n - 1], b = r.pts[n - 6], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
  const P = [[a[0] - (a[0] - b[0]) / l * 12, a[1] - (a[1] - b[1]) / l * 12], [a[0], a[1]], [299, -190], [297, -245], [299, -296], hallAt(FORT.gu + 4, FORT.v1 + 16), hallAt(FORT.gu, FORT.v1 - 4), hallAt(8, 60), hallAt(0, HALL.hd + 9), hallAt(0, HALL.hd - 5), hallAt(0, HALL.hd - 14)], out = [];
  for (let i = 1; i < P.length - 2; i++) { const m = Math.max(2, Math.round(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) / 3)); for (let k = 0; k < m; k++) { const t = k / m; out.push([0, 1].map(q => 0.5 * (2 * P[i][q] + (P[i + 1][q] - P[i - 1][q]) * t + (2 * P[i - 1][q] - 5 * P[i][q] + 4 * P[i + 1][q] - P[i + 2][q]) * t * t + (3 * P[i][q] - P[i - 1][q] - 3 * P[i + 1][q] + P[i + 2][q]) * t * t * t))); } } out.push(P[P.length - 2]); return out;
}
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** the grass strips the aeroplanes stand by: one beside the big house, inside the wall; one high in the mountains, a long way from anywhere.
    x, z the middle; it runs along its yaw, len long and 2 hw wide; y its height there, g how much it climbs in a metre; flat: what is made
    level round it [across from, across to]; planes: which, and where: [kind, across, along, which way it faces] */
export const STRIPS = [
  { name: 'the Pikes\u2019 airstrip', of: HALL.gang, x: hallAt(-48, 0)[0], z: hallAt(-48, 0)[1], yaw: HALL.yaw, y: HALL.y, g: 0, len: 180, hw: 6, flat: [-17, 20], planes: [[0, 12.8, 9, -Math.PI / 2], [1, 12.8, -9, -Math.PI / 2], [3, 13.5, -52, -Math.PI / 2]] },
  { name: 'the high airstrip', x: -320, z: -580, yaw: 0.79, y: 153, g: -0.031, len: 180, hw: 6, flat: [-12, 18], planes: [[2, 11, -48, -Math.PI / 2]] },
];
/** u across (as u of the yard), v along a strip, in the world: [x, z] */
export const stripAt = (S, u, v) => [S.x + u * Math.cos(S.yaw) + v * Math.sin(S.yaw), S.z - u * Math.sin(S.yaw) + v * Math.cos(S.yaw)];
export const inStrip = (S, x, z) => { const dx = x - S.x, dz = z - S.z, c = Math.cos(S.yaw), s = Math.sin(S.yaw); return [dx * c - dz * s, dx * s + dz * c]; };
/** on it, or beside it where the aeroplanes stand */
export const onStrip = (S, x, z, m = 0) => { const [u, v] = inStrip(S, x, z); return u > S.flat[0] - m && u < S.flat[1] + m && Math.abs(v) < S.len / 2 + m; };
function levelStrip(S, H, n, half) {
  const R = Math.hypot(S.len / 2 + 6, 22) + 22; for (let j = Math.max(0, Math.floor(S.z - R + half)); j <= Math.min(n - 1, S.z + R + half); j++) for (let i = Math.max(0, Math.floor(S.x - R + half)); i <= Math.min(n - 1, S.x + R + half); i++) {
    const [u, v] = inStrip(S, i - half, j - half), d = Math.hypot(Math.max(0, S.flat[0] - u, u - S.flat[1]), Math.max(0, Math.abs(v) - S.len / 2 - 4)); if (d > 18) continue; const k = j * n + i; H[k] += (S.y + S.g * v - H[k]) * (1 - sm(0, 18, d)); }
}
/** all inside the wall made level, and the ground brought up or down to it over the bank round it. H: heights, n by n, one metre apart */
export function levelHall(H, n, half) {
  for (const S of STRIPS) if (!S.of) levelStrip(S, H, n, half);
  const F = FORT, R = 160, B = 30; for (let j = Math.max(0, Math.floor(HALL.z - R + half)); j <= Math.min(n - 1, HALL.z + R + half); j++) for (let i = Math.max(0, Math.floor(HALL.x - R + half)); i <= Math.min(n - 1, HALL.x + R + half); i++) {
    const [u, v] = inHall(i - half, j - half), d = Math.hypot(Math.max(0, F.u0 - 3 - u, u - F.u1 - 3), Math.max(0, Math.abs(v) - F.v1 - 3)), k = j * n + i; if (d < B) H[k] += (HALL.y - H[k]) * (1 - sm(0, B, d)); }
}
/** and more of them, after all the others again: round the bomber, by the other two aeroplanes, behind the gate; and two who go round the bomber */
export const WATCH = [[-28.6, -42, -1.2, 'look'], [-28.6, -62, -1.9, 'idle'], [-42.5, -42.5, 1.9, 'idle2'], [-42.5, -61.5, 1.2, 'look'], [-42.6, 14, 1.6, 'look'], [-42.6, -14, 1.6, 'idle'], [8.2, 91, 0, 'idle'], [15.8, 91, 0, 'look'], [-20.5, -32, -1.2, 'idle2'], [18, 58, 0.3, 'idle']], BOMBBEAT = [[-44, -40], [-26.5, -38.5], [-25.6, -65], [-44, -66]];
/** where their jeeps stand: [u, v, which way they face]; the first two are those that come after you */
export const STANDS = [[-12.5, 6.5, 0.9], [12.5, 6.5, -0.9], [-19.6, -4.2, Math.PI / 2], [-19.6, 0.2, Math.PI / 2], [-19.6, 4.6, Math.PI / 2]];
/** the men on guard: where, which way they look, how they stand; and the beat of the two that go round */
export const FIELD = [[-29.5, 20.5, -1.3, 'idle'], [-29.8, 0.4, -1.5, 'look'], [-37.5, 26, 0.4, 'idle'], [-36, -20, -2.4, 'idle2'], [-29.4, -31, -2.2, 'look'], [9.5, 20.5, -0.3, 'idle2']], FIELDBEAT = [[-40, 74], [-40, 30], [-39.5, -30], [-40, -84]];   // (and by the aeroplanes)
export const GUARDS = [[-4.4, 27.2, 0.2, 'idle'], [4.4, 27.2, -0.2, 'look'], [-2.6, -3.0, 0, 'idle2'], [15.4, 2.2, -1.2, 'idle']], BEAT = [[-22.5, 19], [-6, 20.5], [6, 20.5], [22.5, 19], [23, -2], [22, -21]];
/** and those who came after them (last in the list of people, so that everybody keeps their number): at the gate in the wall, on the towers
    (the last number: how high they stand), and two who walk the inside of the wall */
export const SENTRIES = [[7.4, 100.6, 0.15, 'idle'], [16.6, 100.6, -0.15, 'look'], [17.4, 90, 0.4, 'idle2'], ...TOWERS.map(([u, v]) => [u, v, Math.abs(v) > 90 ? v > 0 ? 0 : Math.PI : u > 0 ? Math.PI / 2 : -Math.PI / 2, 'look', DECK])], WALLBEAT = [[33.2, 86], [33.2, 30], [33.2, -30], [33.2, -88], [-10, -90], [-26, -88]];
