// The railway round the outer country (railLine.js, planned by scripts/plan-rail.mjs), as the game uses it: where along it a place is, what the ground
// is made to fit, and where every train is at any moment: that is worked out from the clock alone, so everybody in a room sees the same train.
// Pure (no three.js): the tests use it as it is.
import { clamp } from '../core/math.js';
import { RAIL, STATIONS, TUNNELS, VIADUCTS, CROSSINGS } from './railLine.js';
import { farRoadAt } from './farRoads.js';
export { RAIL, STATIONS, TUNNELS, VIADUCTS, CROSSINGS };

export const M = RAIL.length, KIND = new Uint8Array(M);   // (0 on the ground, 1 in a tunnel, 2 on a viaduct)
for (const [a, b] of TUNNELS) KIND.fill(1, a, b + 1); for (const [a, b] of VIADUCTS) KIND.fill(2, a, b + 1);
export const BED = 0.52;   // (how far under the top of the rails the ground is made)
const S = new Float64Array(M + 1); for (let i = 0; i < M; i++) { const p = RAIL[i], q = RAIL[(i + 1) % M]; S[i + 1] = S[i] + Math.hypot(q[0] - p[0], q[1] - p[1]); }
export const LEN = S[M], sOf = i => S[((i % M) + M) % M];
const wrap = s => ((s % LEN) + LEN) % LEN;
/** which point is before a place along the line, and how far on to the next */
export function indexAt(s) { s = wrap(s); let i = Math.min(M - 1, Math.floor(s / LEN * M)); while (i > 0 && S[i] > s) i--; while (i < M - 1 && S[i + 1] <= s) i++; return [i, (s - S[i]) / (S[i + 1] - S[i] || 1)]; }
/** the middle between the rails, their top, at so many metres along: into o { x, y, z } */
export function railPos(s, o = {}) {   // (on a curve through the points: a train must not turn by jerks)
  const [i, t] = indexAt(s), a = RAIL[(i + M - 1) % M], b = RAIL[i], c = RAIL[(i + 1) % M], d = RAIL[(i + 2) % M], f = k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); o.x = f(0); o.z = f(1); o.y = f(2); return o;
}
/** which way it runs there */
export const yawAt = i => { const a = RAIL[(i + M - 1) % M], b = RAIL[(i + 1) % M]; return Math.atan2(b[0] - a[0], b[1] - a[1]); };
export const kindAt = s => KIND[indexAt(s)[0]];

const CG = 32, grid = new Map(), key = (x, z) => (Math.floor(x / CG) + 2048) * 4096 + Math.floor(z / CG) + 2048;
for (let i = 0; i < M; i++) { const p = RAIL[i], q = RAIL[(i + 1) % M], m = 16; for (let x = Math.min(p[0], q[0]) - m; x < Math.max(p[0], q[0]) + m + CG; x += CG) for (let z = Math.min(p[1], q[1]) - m; z < Math.max(p[1], q[1]) + m + CG; z += CG) { const k = key(x, z); if (!grid.has(k)) grid.set(k, []); if (grid.get(k).at(-1) !== i) grid.get(k).push(i); } }
/** the line nearest to a place: { d: how far, i, t, y: the rails there, k: ground, tunnel or viaduct, u: to its left (+) or right }; null if none is within 16 m or so */
export function railAt(x, z) {
  const L = grid.get(key(x, z)); if (!L) return null; let d = 1e9, b = 0, t = 0; for (const i of L) { const p = RAIL[i], q = RAIL[(i + 1) % M], ex = q[0] - p[0], ez = q[1] - p[1], s = clamp(((x - p[0]) * ex + (z - p[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1), e = Math.hypot(x - p[0] - ex * s, z - p[1] - ez * s); if (e < d) { d = e; b = i; t = s; } }
  const p = RAIL[b], q = RAIL[(b + 1) % M]; return { d, i: b, t, y: p[2] + (q[2] - p[2]) * t, k: KIND[b], u: Math.sign((x - p[0]) * (q[1] - p[1]) - (z - p[1]) * (q[0] - p[0])) * d };
}

/* ---------- stations ---------- */
export const PLAT = { len: 92, off: 1.62, w: 4.2, up: 0.62 };   // (the platform: how long, from the middle of the track to its edge, how wide, over the rails)
/** each with the side its platform is on (+1: to the left of the way), towards the road where there is one, its yaw and its place along the line */
export const HALTS = STATIONS.map(({ name, i }) => {
  const [x, z, y] = RAIL[i], yaw = yawAt(i), c = Math.cos(yaw), s = Math.sin(yaw), near = e => { let d = 60; for (const v of [-60, -30, 0, 30, 60]) for (const u of [16, 24, 34, 46]) { const q = farRoadAt(x + s * v + c * u * e, z + c * v - s * u * e); if (q) d = Math.min(d, q.d + u); } return d; };
  return { name, i, s: S[i], x, z, y, yaw, side: near(1) <= near(-1) ? 1 : -1 };
});
export const haltAt = (H, u, v) => [H.x + Math.cos(H.yaw) * u + Math.sin(H.yaw) * v, H.z - Math.sin(H.yaw) * u + Math.cos(H.yaw) * v];
/** the ground made level for it and for the track (farRoads.js, gradeFar): lines as the roads are, with how wide they are level */
export const RAIL_LINES = (() => {
  const out = []; let L = []; const end = () => { if (L.length > 1) out.push({ w: 6.4, pts: L }); L = []; };
  // (to the mouth of a tunnel, and no further: there the hill goes on over it)
  for (let i = 0; i <= M; i++) { const k = i % M; if (KIND[k] === 0) L.push([RAIL[k][0], RAIL[k][1], RAIL[k][2] - BED]); else end(); } end();
  for (const H of HALTS) for (const u of [7, 15, 22]) out.push({ w: 9, pts: [-52, -26, 0, 26, 52].map(v => [...haltAt(H, u * H.side, v), H.y - BED + (u > 7 ? 0.02 : 0)]) }); return out;
})();
export const onRail = (x, z, m = 0) => { const q = railAt(x, z); if (q && q.k !== 1 && q.d < 3.6 + m) return true; for (const H of HALTS) { const dx = x - H.x, dz = z - H.z; if (Math.abs(dx) > 90 || Math.abs(dz) > 90) continue; const c = Math.cos(H.yaw), s = Math.sin(H.yaw), u = (dx * c - dz * s) * H.side, v = dx * s + dz * c; if (u > -4 - m && u < 24 + m && Math.abs(v) < 56 + m) return true; } return false; };

/* ---------- the timetable ---------- */
const TOP = 17.5, DARK = 27, SLOW = 0.42, GO = 0.34, STAND = 26;   // (metres a second in the open and in a tunnel, how they brake and gather speed, how long they stand)
export const TRAIN_HALF = 40;   // (the middle of the train stops at the middle of the platform: its front that far on)
const T = new Float64Array(M + 1), V = new Float64Array(M + 1), stops = [];
{
  const lim = i => { const a = yawAt(i - 4 + M), b = yawAt((i + 4) % M), t = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) / 32; return Math.min(KIND[i] === 1 ? DARK : TOP, Math.sqrt(0.9 / Math.max(t, 1e-4))); };
  for (let i = 0; i < M; i++) V[i] = lim(i); const at = HALTS.map(H => indexAt(H.s + TRAIN_HALF)[0]); for (const i of at) V[i] = 0;
  for (let r = 0; r < 2; r++) { for (let i = 0; i < M; i++) { const j = (i + 1) % M, l = S[i + 1] - S[i]; V[j] = Math.min(V[j], Math.sqrt(V[i] ** 2 + 2 * GO * l)); } for (let i = M - 1; i >= 0; i--) { const j = (i + 1) % M, l = S[i + 1] - S[i]; V[i] = Math.min(V[i], Math.sqrt(V[j] ** 2 + 2 * SLOW * l)); } }
  V[M] = V[0]; let t = 0; for (let i = 0; i < M; i++) { T[i] = t; const n = at.indexOf(i); if (n >= 0) { stops.push({ n, i, t }); t += STAND; } t += 2 * (S[i + 1] - S[i]) / (V[i] + V[i + 1]); } T[M] = t;
}
export const ROUND = T[M];   // (seconds for the whole loop)
export const TRAINS = [{ id: 'steam', at: 0 }, { id: 'diesel', at: 0.5 }];
/** where the front of a train is, how fast it goes, and whether it stands at a station (its number) */
export function trainAt(n, now, o = {}) {
  const t = (((now + TRAINS[n].at * ROUND) % ROUND) + ROUND) % ROUND; let a = 0, b = M; while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= t) a = m; else b = m; }
  const stop = stops.find(q => q.i === a), wait = stop ? STAND : 0, dt = t - T[a]; o.halt = -1; if (stop && dt < wait) { o.s = S[a]; o.v = 0; o.halt = stop.n; o.left = wait - dt; return o; }
  const l = S[a + 1] - S[a], q = dt - wait, acc = (V[a + 1] ** 2 - V[a] ** 2) / (2 * l); o.s = S[a] + Math.min(l, V[a] * q + acc * q * q / 2); o.v = Math.max(0, V[a] + acc * q); o.left = 0; o.acc = acc; return o;
}
/** the next station of a train, and in how many seconds it stands there */
export function nextHalt(n, now) { const t = (((now + TRAINS[n].at * ROUND) % ROUND) + ROUND) % ROUND; let b = null; for (const q of stops) { const d = (q.t - t + ROUND) % ROUND; if (!b || d < b.in) b = { n: q.n, name: HALTS[q.n].name, in: d }; } return b; }
/** when a train next stands at a station: { train, in: seconds (0: it stands there now) } */
export function dueAt(h, now) { let b = null; TRAINS.forEach((_, n) => { const q = stops.find(q => q.n === h), t = (((now + TRAINS[n].at * ROUND) % ROUND) + ROUND) % ROUND; let d = q.t - t; if (d < -STAND) d += ROUND; d = Math.max(0, d); if (!b || d < b.in) b = { train: n, in: d }; }); return b; }
