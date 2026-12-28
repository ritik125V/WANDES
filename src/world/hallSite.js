// Where the big house of the gangs stands: Pike Hall, past the last house of Wrenfield, at the end of its road. Chosen by measuring the
// whole map for level, empty ground near a road. The ground is made quite flat there as the map is loaded (nothing is baked again, and
// nothing else moves). Its own frame: u to the right, v out of the front towards the gate; the middle of the yard is 0, 0.
export const HALL = { name: 'Pike Hall', gang: 'Pike', chief: 'Silas Pike', town: 'Wrenfield', x: 248, z: -200, yaw: 0.84, y: 4.95, hw: 27, hd: 25, gate: 3.1, house: { u: 0, v: -12, hw: 8.75, hd: 6.85 } };
const cs = Math.cos(HALL.yaw), sn = Math.sin(HALL.yaw);
/** u, v of the yard, in the world: [x, z] */
export const hallAt = (u, v) => [HALL.x + u * cs + v * sn, HALL.z - u * sn + v * cs];
/** and the other way about: [u, v] */
export const inHall = (x, z) => { const dx = x - HALL.x, dz = z - HALL.z; return [dx * cs - dz * sn, dx * sn + dz * cs]; };
/** inside the wall, or as near to it as m metres */
export const atHall = (x, z, m = 0) => { const [u, v] = inHall(x, z); return Math.abs(u) < HALL.hw + m && Math.abs(v) < HALL.hd + m; };
/** the drive, from the end of the town's road to the gate and in: [[x, z], ...] every two metres */
export function driveOf(roads) {
  const r = roads?.find(r => r.town === HALL.town); if (!r) return []; const n = r.pts.length, a = r.pts[n - 1], b = r.pts[n - 6], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, g = hallAt(0, HALL.hd - 5), o = hallAt(0, HALL.hd + 26);
  const p1 = [a[0] + (a[0] - b[0]) / l * 18, a[1] + (a[1] - b[1]) / l * 18], out = []; for (let i = 0; i <= 48; i++) { const t = i / 48, k = 1 - t, c = [k * k * k, 3 * k * k * t, 3 * k * t * t, t * t * t]; out.push([0, 1].map(q => c[0] * a[q] + c[1] * p1[q] + c[2] * o[q] + c[3] * g[q])); } return out;
}
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** the grass strips the aeroplanes stand by: one beside the big house, behind the wire; one high in the mountains, a long way from anywhere.
    x, z the middle; it runs along its yaw, len long and 2 hw wide; y its height there, g how much it climbs in a metre; flat: what is made
    level round it [across from, across to]; planes: which, and where: [kind, across, along, which way it faces] */
export const STRIPS = [
  { name: 'the Pikes\u2019 airstrip', of: HALL.gang, x: hallAt(-48, -10)[0], z: hallAt(-48, -10)[1], yaw: HALL.yaw, y: HALL.y, g: 0, len: 200, hw: 6, flat: [-12, 22], planes: [[0, 12.8, 19, -Math.PI / 2], [1, 12.8, 1, -Math.PI / 2]] },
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
/** the yard made level, and the ground brought up or down to it over the twelve metres round it. H: heights, n by n, one metre apart */
export function levelHall(H, n, half) {
  for (const S of STRIPS) levelStrip(S, H, n, half);
  const R = Math.hypot(HALL.hw, HALL.hd) + 16; for (let j = Math.floor(HALL.z - R + half); j <= HALL.z + R + half; j++) for (let i = Math.floor(HALL.x - R + half); i <= HALL.x + R + half; i++) {
    if (i < 0 || j < 0 || i >= n || j >= n) continue; const [u, v] = inHall(i - half, j - half), d = Math.hypot(Math.max(0, Math.abs(u) - HALL.hw - 1.5), Math.max(0, Math.abs(v) - HALL.hd - 1.5)), k = j * n + i; H[k] += (HALL.y - H[k]) * (1 - sm(0, 12, d)); }
}
/** where their jeeps stand: [u, v, which way they face]; the first two are those that come after you */
export const STANDS = [[-12.5, 6.5, 0.9], [12.5, 6.5, -0.9], [-19.6, -4.2, Math.PI / 2], [-19.6, 0.2, Math.PI / 2], [-19.6, 4.6, Math.PI / 2]];
/** the men on guard: where, which way they look, how they stand; and the beat of the two that go round */
export const FIELD = [[-29.5, 20.5, -1.3, 'idle'], [-29.8, 0.4, -1.5, 'look'], [-37.5, 26, 0.4, 'idle'], [-36, -20, -2.4, 'idle2'], [-29.4, -31, -2.2, 'look'], [9.5, 20.5, -0.3, 'idle2']], FIELDBEAT = [[-40, 74], [-40, 30], [-39.5, -30], [-40, -84]];   // (and by the aeroplanes)
export const GUARDS = [[-4.4, 27.2, 0.2, 'idle'], [4.4, 27.2, -0.2, 'look'], [-2.6, -3.0, 0, 'idle2'], [15.4, 2.2, -1.2, 'idle']], BEAT = [[-22.5, 19], [-6, 20.5], [6, 20.5], [22.5, 19], [23, -2], [22, -21]];
