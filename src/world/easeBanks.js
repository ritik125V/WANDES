// The ground was cut level for each house in the bake, right up to its walls: between two corners of the ground's metre grid, one on the level and one on
// the hill, its triangles stood against the wall like the teeth of a saw. Here the hill is drawn back from the sides and the back: a path's width on the
// level, then a bank no steeper than a spade leaves it. Never on a road, nor about another house. (Pure: unit/ease.test.mjs)
const FLAT = 1.6, RISE = 0.85, FAR = 7;
export function easeBanks(H, n, half, hills) {
  const plots = hills?.plots || [], pads = hills?.pads || []; if (!plots.length) return 0; let cut = 0;
  const box = (p, x, z) => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), dx = x - p.x, dz = z - p.z; return [Math.abs(dx * c - dz * s) - p.hw, dx * s + dz * c, p.hd]; };   // (out at the side, along to the front)
  const out = (p, x, z) => { const [u, v, hd] = box(p, x, z), w = Math.abs(v) - hd; return u <= 0 && w <= 0 ? 0 : Math.hypot(Math.max(u, 0), Math.max(w, 0)); };
  const road = (x, z) => { for (const r of hills.roads || []) { const w = (r.w || 4) / 2 + 0.7, P = r.pts; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); if ((ax + ex * t - x) ** 2 + (az + ez * t - z) ** 2 < w * w) return true; } } return false; };
  for (const p of plots) {
    const R = Math.hypot(p.hw, p.hd) + FAR, near = [...plots, ...pads].filter(q => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < R + Math.hypot(q.hw, q.hd) + 2);
    for (let j = Math.ceil(p.z - R + half); j <= p.z + R + half; j++) for (let i = Math.ceil(p.x - R + half); i <= p.x + R + half; i++) {
      if (i < 0 || j < 0 || i >= n || j >= n) continue; const x = i - half, z = j - half, [u, v, hd] = box(p, x, z), d = out(p, x, z); if (d <= 0 || d > FAR || (v > hd && u < 0.5)) continue;
      const k = j * n + i, top = p.y - 0.05 + Math.max(0, d - FLAT) * RISE; if (H[k] <= top || H[k] - top > 6 || near.some(q => q.y > p.y + 0.15 && out(q, x, z) < 1.2) || road(x, z)) continue;
      const t = Math.max(0, Math.min(1, (FAR - d) / 3.5)), to = H[k] + (top - H[k]) * t; cut = Math.max(cut, H[k] - to); H[k] = to;
    }
  }
  // and in a strip along each wall, in and out of it, the ground goes only by how far along the wall it is: what it is a good step outside, and never over the
  // floor. So a wall meets it in one even line, uphill and down. (Under the house nobody sees it.)
  const was = H.slice(), at = (x, z) => { const a = Math.max(0, Math.min(n - 1.001, x + half)), b = Math.max(0, Math.min(n - 1.001, z + half)), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * n + i; return (was[k] * (1 - u) + was[k + 1] * u) * (1 - v) + (was[k + n] * (1 - u) + was[k + n + 1] * u) * v; };
  const OUT = 1.9, IN = 1.6;
  for (const p of plots) {
    const C = Math.cos(p.yaw), S = Math.sin(p.yaw), R = Math.hypot(p.hw, p.hd) + 3, near = [...plots, ...pads].filter(q => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < R + Math.hypot(q.hw, q.hd) + 2), h = (u, v) => at(p.x + u * C + v * S, p.z - u * S + v * C);
    const line = (wall, su, s) => { let y = 0; for (const o of [-0.8, 0, 0.8]) y += wall ? h(s + o, -p.hd - OUT) : h(su * (p.hw + OUT), s + o); return Math.min(p.y - 0.05, y / 3); };
    for (let j = Math.ceil(p.z - R + half); j <= p.z + R + half; j++) for (let i = Math.ceil(p.x - R + half); i <= p.x + R + half; i++) {
      if (i < 0 || j < 0 || i >= n || j >= n) continue; const x = i - half, z = j - half, dx = x - p.x, dz = z - p.z, u = dx * C - dz * S, v = dx * S + dz * C, a = Math.abs(u) - p.hw, b = -v - p.hd; if (v > p.hd + 0.2 || a > OUT || b > OUT || Math.max(a, b) < -IN) continue;
      if (Math.max(a, b) > 0 && (road(x, z) || near.some(q => out(q, x, z) < 1))) continue;
      const su = Math.sign(u) || 1, ya = line(false, su, Math.max(-p.hd, Math.min(p.hd, v))), yb = line(true, su, Math.max(-p.hw, Math.min(p.hw, u))), t = Math.max(0, Math.min(1, 0.5 + (b - a) / 2)), k = j * n + i, y = ya * (1 - t) + yb * t; cut = Math.max(cut, H[k] - y); H[k] = y;   // (round the corner, from the one line to the other)
    }
  }
  return cut;
}
