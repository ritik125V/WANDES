// What keeps the rain off: every roof as a turned box, from its floor to its ceiling. No drop is drawn inside one (weather.js).
export const cover = { list: [], live: [] };   // (live: roofs that move, as functions that write themselves into a box)
export const roofed = (x, z, yaw, hw, hd, lo, top) => cover.list.push({ x, z, cs: Math.cos(yaw), sn: Math.sin(yaw), hw, hd, lo, top });
export const MOST = 10; let last = -1e9, near = [];
/** the ones nearest a place, written into two arrays of vec4: (x, z, hw, hd) and (cos, sin, floor, ceiling); returns how many */
export function coverNear(p, t, A, B) {
  if (Math.abs(t - last) > 0.4) { last = t; near = cover.list.filter(o => Math.abs(o.x - p.x) < 32 && Math.abs(o.z - p.z) < 32).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); }
  let n = 0; const put = o => { if (n < MOST && o) { A[n].set(o.x, o.z, o.hw, o.hd); B[n].set(o.cs, o.sn, o.lo, o.top); n++; } }; for (const f of cover.live) { const o = f(p); if (o) put(o); } for (const o of near) put(o); return n;
}
/** is there a roof over this place? */
export const underCover = p => cover.list.some(o => { const dx = p.x - o.x, dz = p.z - o.z; return Math.abs(dx * o.cs - dz * o.sn) < o.hw && Math.abs(dx * o.sn + dz * o.cs) < o.hd && p.y > o.lo - 0.5 && p.y < o.top; });
