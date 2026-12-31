// Fort Ironmoor, the army's base: on a high moor in the far north, more than a kilometre from the nearest village and the nearest road but its own.
// Where everything in it is, who stands where, and what is made level for it. Pure (no three.js): the tests and the road planner use it too.
// Its own frame: u to the right, v towards the gate; 0, 0 the middle. The runway is on the left, the hangars open on to it, the rest to the right.
export const BASE = { name: 'Fort Ironmoor', x: -520, z: -2520, yaw: 5.11, y: 141 };
const cs = Math.cos(BASE.yaw), sn = Math.sin(BASE.yaw);
/** u, v of the base, in the world: [x, z] */
export const baseAt = (u, v) => [BASE.x + u * cs + v * sn, BASE.z - u * sn + v * cs];
/** and the other way about: [u, v] */
export const inBase = (x, z) => { const dx = x - BASE.x, dz = z - BASE.z; return [dx * cs - dz * sn, dx * sn + dz * cs]; };
/** the wall round it. The gate is in the side v1, gate wide each way of gu; at the ends of the runway (u up to fly) there is only wire, low enough to fly over;
    and in the wire at v0 a hole somebody has cut, hole wide each way of hu */
export const FORT = { u0: -112, u1: 112, v0: -200, v1: 200, gu: 52, gate: 5, h: 4.6, fly: -28, wire: 2.2, hu: -104, hole: 1.1 };
/** the towers: [u, v]; a man stands on each, at deck above the ground */
export const TOWERS = [[107, 195], [107, 66], [107, -70], [107, -195], [-22, -195.5], [-22, 195.5], [-107.5, 70], [-107.5, -70]], DECK = 7.2;
/** how far from the wall, outside it: 0 within */
export const offFort = (x, z) => { const [u, v] = inBase(x, z); return Math.hypot(Math.max(0, FORT.u0 - u, u - FORT.u1), Math.max(0, FORT.v0 - v, v - FORT.v1)); };
/** where the road comes to the gate */
export const GATE_AT = baseAt(FORT.gu, FORT.v1 + 16);
/** what is laid with concrete: [u0, v0, u1, v1] */
export const PAVED = [[-83, -190, -57, 190], [-57, -106, -14, 52], [44, 120, 60, 206], [-14, 96, 96, 120], [28, -44, 44, 120], [-14, -44, 100, -18], [18, -168, 50, -136], [-14, -95, 12, -69], [-14, -59, 12, -33], [-14, -23, 12, 3]];
export const paved = (x, z) => { const [u, v] = inBase(x, z); return PAVED.some(p => u > p[0] && u < p[2] && v > p[1] && v < p[3]); };
/** the runway, in the form the other strips have; planes: [kind, across, along, which way it faces] */
export const RUNWAY = { name: BASE.name + ' runway', of: 'army', far: true, x: baseAt(-70, 0)[0], z: baseAt(-70, 0)[1], yaw: BASE.yaw, y: BASE.y, g: 0, len: 380, hw: 12, paved: true, flat: [-28, 84], planes: [[3, 67, -82, -Math.PI / 2], [9, 67, -46, -Math.PI / 2], [8, 67, -10, -Math.PI / 2]] };
/** the hangars: how far along; their middle across, half their depth, half their width */
export const HANGARS = [-82, -46, -10], HANGAR = { u: -1, d: 13, w: 13.5 };
/** the vehicles: [u, v, which way they face]. The first tank is the one with men in it once the alarm goes */
export const TANKS = [[38, 170, 0], [62, -31, Math.PI], [74, -31, Math.PI]], TRUCKS = [[88, -31, Math.PI], [93, -31, Math.PI], [66, 176, Math.PI]];
/** the flak: two guns that fire at aeroplanes */
export const FLAK = [[-98, 0], [86, -120]];
/** men who stand: [u, v, which way they look, how, (how high they stand)] */
const H = Math.PI / 2;
export const GUARDS = [
  [48.6, 203, 0.15, 'idle'], [55.4, 203, -0.15, 'look'], [45.5, 190, 0.4, 'idle2'], [60.5, 184, -0.6, 'idle'],                                  // the gate
  ...TOWERS.map(([u, v]) => [u, v, Math.abs(v) > 150 ? v > 0 ? 0 : Math.PI : u > 0 ? H : -H, 'look', DECK]),
  [-19, -70, -H, 'look'], [-19, -94, -H, 'idle'], [-34, -72, -1.2, 'idle2'], [-34, -92, -1.9, 'look'], [8, -82, -H, 'idle'],                           // the bomber
  [-19, -34, -H, 'idle'], [-19, -58, -H, 'look'], [-19, 2, -H, 'idle2'], [-19, -22, -H, 'idle'], [-52, -28, -1.6, 'look'], [-52, 30, -1.4, 'idle'],         // the jets, the edge of the runway
  [56, -22, 0.2, 'look'], [68, -20, 0, 'idle'], [81, -22, -0.3, 'idle2'], [20, 44, -H, 'look'], [46, 60, 0.6, 'idle'], [70, 92, 0, 'idle2'], [62, 40, 0.3, 'look'],
  [-92, 7, -H, 'idle'], [79, -113, H, 'look'], [52, -134, -0.8, 'idle'], [74, -150, 0.5, 'look'], [-24, 104, -2.4, 'look'], [-14, 122, 0.3, 'idle2'], [22, 84, 2.8, 'idle'],
];
/** and those who go round, two and two */
export const BEATS = [[[-90, 176], [-90, 60], [-90, -60], [-90, -176]], [[102, 176], [102, 90], [102, -20], [102, -176]], [[-48, 60], [-48, -20], [-48, -110], [14, -112], [14, -60]], [[36, 112], [36, 40], [36, -30], [92, -40], [40, -50]], [[52, 180], [52, 116], [92, 108], [10, 108]], [[-44, 172], [-44, 72], [-20, 56], [-20, 126], [10, 150]]];

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** the ground there: quite flat within the wall and a little beyond it, a bank round that, and nothing high in the way of coming in to land */
export function levelBase(x, z, h) {
  const dx = x - BASE.x, dz = z - BASE.z; if (Math.abs(dx) > 1000 || Math.abs(dz) > 1000) return h; const [u, v] = inBase(x, z), d = Math.hypot(Math.max(0, Math.abs(u) - 122), Math.max(0, Math.abs(v) - 226));
  if (d < 420) { const lo = BASE.y - d * 0.3 - Math.max(0, d - 80) * 0.15, hi = BASE.y + Math.max(0, d - 2) * 0.32; h = d <= 0 ? BASE.y : Math.min(hi, Math.max(lo, h)); }
  const a = Math.abs(v) - 226, w = Math.abs(u + 70) - 40 - a * 0.12; if (a > 0 && a < 560 && w < 130) h = Math.min(h, BASE.y + a * 0.06 + Math.max(0, w) * 0.55 + Math.max(0, a - 430) * 1.2 * sm(430, 560, a) + 0.01);
  return h;
}
/** how likely a shell of the flak is a hit: d (m) away, at this speed (m/s), busy 0-1: how much it turns and rolls, n: its which shell at you */
export const FLAK_AIM = { most: 0.75, fades: 400, turned: 0.8 };
export const flakAim = (d, speed, busy, n) => FLAK_AIM.most * Math.exp(-d / FLAK_AIM.fades) * Math.max(0.55, Math.min(1, 1.25 - speed / 110)) * (1 - FLAK_AIM.turned * busy) * Math.min(1, n / 3);
/** the tall lamps, and every pool of light on the ground by night: [u, v, how wide] */
export const MASTS = [[-18, 24], [-18, -28], [-18, -64], [26, 100], [64, 110], [40, 146], [48, 30], [48, -60], [40, -118]];
export const POOLS = [...MASTS.map(([u, v]) => [u, v + 3, 19]), ...HANGARS.map(v => [-2, v, 12]), [52, 199, 9], [52, 206, 9], [74, -32, 11], [90, -32, 11], [62, -32, 11]];
