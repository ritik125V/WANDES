// The banks: where each stands, which way it looks (its front to the street), and the ground made level under it. What is built there: bankHall.js;
// its guards, its bell, its vault and what can be carried out of it: banks.js. Pure: nothing here needs the world to be up.
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** y: its ground; take: what lies in the vault, cr; old: in the old valley (its ground is in the height map), else out in the far country; style 0: columns and a pediment, 1: a plain front with a clock */
export const BANKS = [
  { id: 'nainital', town: 'Nainital', x: 163.6, z: 470.2, yaw: 2.904, y: 29.5, take: 9000, style: 0, old: true },
  { id: 'meghtal', town: 'Meghtal', x: 421.1, z: -539.5, yaw: -1.956, y: 127.2, take: 8000, style: 0, old: true },
  { id: 'wrenfield', town: 'Wrenfield', x: 331.4, z: -139.3, yaw: -2.926, y: 3.55, take: 6000, style: 1, old: true },
  { id: 'blackthorn', town: 'Blackthorn', x: -527.1, z: -227.5, yaw: -1.344, y: 63.45, take: 5000, style: 1, old: true },
  { id: 'valeford', town: 'Valeford', x: -179.4, z: 1822.8, yaw: 0.519, y: 41.1, take: 7000, style: 0 },
];
/** the building: half its width, half its depth, how high its floor is over the ground, the walls, the height inside */
export const BANK = { hw: 8, hd: 6.5, up: 0.45, tall: 5.7, room: 4.6, counter: -0.3, back: -3.0, vault: { u: 0, r: 1.12, h: 1.3 } };
/** u to its left, v towards the street */
export const bankAt = (B, u, v) => { const c = Math.cos(B.yaw), s = Math.sin(B.yaw); return [B.x + u * c + v * s, B.z - u * s + v * c]; };
export const inBank = (B, x, z) => { const dx = x - B.x, dz = z - B.z, c = Math.cos(B.yaw), s = Math.sin(B.yaw); return [dx * c - dz * s, dx * s + dz * c]; };
const off = (B, x, z) => { const [u, v] = inBank(B, x, z); return Math.hypot(Math.max(0, Math.abs(u) - 9.5), Math.max(0, v - 10.5, -7.6 - v)); };
export const onBank = (x, z, m = 0) => BANKS.some(B => Math.abs(B.x - x) < 30 && Math.abs(B.z - z) < 30 && off(B, x, z) <= m);
const EDGE = 8;
/** the ground there, levelled: h as it was */
export function levelBank(x, z, h) { for (const B of BANKS) { if (Math.abs(B.x - x) > 26 || Math.abs(B.z - z) > 26) continue; const d = off(B, x, z); if (d < EDGE) return h + (B.y - h) * (1 - sm(0, EDGE, d)); } return h; }
/** and in the old valley's map, n by n, a metre apart */
export function levelBanks(H, n, half) { for (const B of BANKS) if (B.old) for (let j = Math.floor(B.z - 25 + half); j <= B.z + 25 + half; j++) for (let i = Math.floor(B.x - 25 + half); i <= B.x + 25 + half; i++) if (i >= 0 && j >= 0 && i < n && j < n) H[j * n + i] = levelBank(i - half, j - half, H[j * n + i]); }
/** where its guards stand: [u, v, the way they look, a place outside] */
export const POSTS = [[-2.5, 7.6, 0, true], [2.5, 7.6, 0, true], [-6.6, 5.2, 2.2], [6.6, 1.6, -1.2], [2.4, -2.1, 0]];
