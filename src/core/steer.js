// Going round what is in the way, whatever it is. Nothing here knows a tree from a jeep: it walks a point ahead along a
// heading and asks the game's own colliders if a body of this width would be stopped there. If so it measures the ways to
// either side and takes the smallest turn that really gets past (not just along a wall), keeping to the side it chose.
import { clamp } from './math.js';
import { hAt, waterAt } from '../world/data.js';
import { treeColliders, rockCollide, rockClimbScan } from '../world/flora.js';
import { houseCollide } from '../world/houses.js';
import { townCollide, townClimbScan } from '../world/town.js';
import { jeepCollide } from '../world/jeeps.js';
import { bodySources } from './bodies.js';

const _p = { x: 0, y: 0, z: 0 }, STEP = 0.2, TURNS = [8, 15, 22, 30, 38, 46, 54, 66, 80].map(d => d * Math.PI / 180);
// would a body of half-width r going (dx, dz) be stopped at (x, y, z)? (a push from the side is only a brush past)
function stops(x, y, z, r, dx, dz, up = 0) {
  _p.x = x; _p.y = y; _p.z = z;
  treeColliders(_p, r); rockCollide(_p, r, up || 0.5); houseCollide(_p, r); townCollide(_p, r, up); jeepCollide(_p, r);
  for (const src of bodySources) src(_p.x, _p.z, (bx, bz, br) => { const ex = _p.x - bx, ez = _p.z - bz, d = Math.hypot(ex, ez), m = br + r; if (d < m && d > 1e-4) { _p.x = bx + ex / d * m; _p.z = bz + ez / d * m; } });
  const px = _p.x - x, pz = _p.z - z, l = Math.hypot(px, pz);
  return l > 0.015 && (px * dx + pz * dz) < -0.12 * l;
}
// how far it is clear along a heading, up to L (the first step at the body's true width; then narrower for
// half a metre, as he may be touching the thing already; then with a hand's breadth to spare)
function clearFor(o, yaw, L) {
  const dx = Math.sin(yaw), dz = Math.cos(yaw), g0 = hAt(o.x, o.z);
  if (stops(o.x + dx * 0.03, o.y, o.z + dz * 0.03, o.r * 0.89, dx, dz, o.up)) return 0;   // (one real step: a longer one lands inside a corner and reads as a brush past its side)
  for (let s = STEP; s <= L; s += STEP) {
    const x = o.x + dx * s, z = o.z + dz * s, g = hAt(x, z);
    if (stops(x, o.y + g - g0, z, s <= STEP ? o.r * 0.89 : o.r * Math.min(1, 0.6 + s * 0.65), dx, dz, o.up) || waterAt(x, z) - g > 1.1 && s > 0.6 || g0 - g > 1.2 + s * 0.9) return s - STEP;   // (nor into deep water or over an edge)
  }
  return L;
}
// st: { off, side } kept between frames; o: { x, y, z, r, speed, leap }: leap: what it could jump is left to be jumped.
// Returns the turn to add to the heading (radians, eased).
export function goRound(st, o, yaw, dt) {
  const L = clamp(1.1 + o.speed * 0.62, 1.4, o.far || 4), c = clearFor(o, yaw, L); let want = 0;
  if (c < L - 1e-6) {
    let most = c < 0.7 ? TURNS[8] : TURNS[6];   // (hard up against it: nearly sideways, along its face to the corner)
    if (o.leap) { const dx = Math.sin(yaw), dz = Math.cos(yaw), v = townClimbScan(o.x, o.z, o.y, dx, dz, o.leapTo || 1.5, L) || o.rocks !== false && rockClimbScan(o.x, o.z, o.y, dx, dz, L); if (v && !v.noVault && v.top - o.y < (o.leapTo || 1.3)) most = TURNS[1]; }
    let best = null;
    for (const sd of st.side ? [st.side, -st.side] : [1, -1]) for (const t of TURNS) {
      if (t > most) break;
      const need = (c + (t > 1 ? STEP : 0)) / Math.cos(t) + o.r + 0.55;   // (past the front of it: a way that only runs on along a wall is no way round)
      const room = clearFor(o, yaw + sd * t, Math.max(need, Math.min(L, need + 0.6))); if (room < need) continue;
      const cost = t - Math.min(0.5, room - need) * 0.1 + (st.side && sd !== st.side ? 0.35 : 0); if (!best || cost < best[0]) best = [cost, sd * t, sd]; break;
    }
    if (best) { want = best[1]; st.side = best[2]; st.keep = 0.5; }
  }
  if (!want && (st.keep = (st.keep || 0) - dt) <= 0) st.side = 0;
  const k = 1 - Math.exp(-(want ? 7 : 4) * dt); st.off = (st.off || 0) + (want - (st.off || 0)) * k; if (Math.abs(st.off) < 0.004) st.off = 0;
  return st.off;
}
