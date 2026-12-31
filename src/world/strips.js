// The strips the aeroplanes stand by: one high in the mountains, a long way from anywhere; those in the country beyond (outerLand.js); and the army's runway (baseSite.js).
import { FAR_STRIPS } from './outerLand.js';
import { RUNWAY } from './baseSite.js';
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** x, z the middle; it runs along its yaw, len long and 2 hw wide; y its height there, g how much it climbs in a metre; flat: what is made
    level round it [across from, across to]; planes: which, and where: [kind, across, along, which way it faces] */
export const STRIPS = [
  { name: 'High airstrip', x: -320, z: -580, yaw: 0.79, y: 153, g: -0.031, len: 180, hw: 6, flat: [-12, 18], planes: [[2, 11, -48, -Math.PI / 2], [0, 11, -20, -Math.PI / 2], [1, 11, 8, -Math.PI / 2]] },
  ...FAR_STRIPS,   // (the ground is made level there with the rest of it)
  RUNWAY,
];
/** u across, v along a strip, in the world: [x, z] */
export const stripAt = (S, u, v) => [S.x + u * Math.cos(S.yaw) + v * Math.sin(S.yaw), S.z - u * Math.sin(S.yaw) + v * Math.cos(S.yaw)];
export const inStrip = (S, x, z) => { const dx = x - S.x, dz = z - S.z, c = Math.cos(S.yaw), s = Math.sin(S.yaw); return [dx * c - dz * s, dx * s + dz * c]; };
/** on it, or beside it where the aeroplanes stand */
export const onStrip = (S, x, z, m = 0) => { const [u, v] = inStrip(S, x, z); return u > S.flat[0] - m && u < S.flat[1] + m && Math.abs(v) < S.len / 2 + m; };
/** those within the old map made level. H: heights, n by n, one metre apart */
export function levelStrips(H, n, half) {
  for (const S of STRIPS) if (!S.far) { const R = Math.hypot(S.len / 2 + 6, 22) + 22; for (let j = Math.max(0, Math.floor(S.z - R + half)); j <= Math.min(n - 1, S.z + R + half); j++) for (let i = Math.max(0, Math.floor(S.x - R + half)); i <= Math.min(n - 1, S.x + R + half); i++) {
    const [u, v] = inStrip(S, i - half, j - half), d = Math.hypot(Math.max(0, S.flat[0] - u, u - S.flat[1]), Math.max(0, Math.abs(v) - S.len / 2 - 4)); if (d > 18) continue; const k = j * n + i; H[k] += (S.y + S.g * v - H[k]) * (1 - sm(0, 18, d)); } }
}
