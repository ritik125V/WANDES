// What a bullet meets: the ground, water, trunks, rocks, walls, and whoever or whatever stands in the way. Asked once a shot,
// so it simply walks the line: short steps where things stand, longer ones high over open ground.
import { hAt, waterAt } from './data.js';
import { townInside } from './town.js';
import { treeColliders, rockFloor } from './flora.js';
import { houseCollide } from './houses.js';

const p = { x: 0, y: 0, z: 0 };
const moved = (fn, x, y, z, r, ball) => { p.x = x; p.y = y; p.z = z; fn(p, r, ball); return Math.abs(p.x - x) + Math.abs(p.z - z) > 1e-5; };
/** what stands at a point: 'wood' (a trunk), 'stone' (rock, wall), or null */
export function solidAt(x, y, z, over) {
  if (over < 9 && moved(treeColliders, x, y, z, 0.02)) return 'wood';
  if (over < 6) { const r = rockFloor(x, z, 1e6); if (r != null && y < r) return 'stone'; }
  if (over < 14 && townInside(x, y, z, 0)) return 'stone';
  if (over < 10.5 && moved(houseCollide, x, y, z, 0.05, true)) return 'wood';
  return null;
}
/** along d (a unit vector) from o: { t, x, y, z, kind: 'ground' | 'water' | 'wood' | 'stone' }, or null for the sky */
export function trace(o, d, from = 0, far = 700) {
  for (let t = from; t < far;) {
    const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, g = hAt(x, z), w = waterAt(x, z), over = y - g;
    if (y <= g) { let a = Math.max(from, t - 1.2), b = t; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (o.y + d.y * m <= hAt(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } return { t: a, x: o.x + d.x * a, y: o.y + d.y * a, z: o.z + d.z * a, kind: 'ground' }; }
    if (w > g + 0.05 && y <= w) { const back = d.y < 0 ? (w - y) / -d.y : 0, a = Math.max(from, t - back); return { t: a, x: o.x + d.x * a, y: w, z: o.z + d.z * a, kind: 'water' }; }
    const k = solidAt(x, y, z, over); if (k) return { t: Math.max(from, t - 0.12), x: x - d.x * 0.12, y: y - d.y * 0.12, z: z - d.z * 0.12, kind: k };
    if (d.y > 0 && over > 60) return null;
    t += over > 14 ? Math.min(6, (over - 13) * 0.4 + 0.2) : t > 300 ? 0.45 : t - from < 14 ? 0.1 : 0.2;
  }
  return null;
}
/** how far along the line an upright body (feet at c, height h, radius r) is met, or null */
export function meets(o, d, c, r, h) {
  const dx = c.x - o.x, dz = c.z - o.z, dd = d.x * d.x + d.z * d.z; if (dd < 1e-6) return null;
  const t = (dx * d.x + dz * d.z) / dd; if (t <= 0) return null; const ex = d.x * t - dx, ez = d.z * t - dz, off = ex * ex + ez * ez; if (off > r * r) return null;
  const a = t - Math.sqrt((r * r - off) / dd), y = o.y + d.y * a; return a > 0 && y > c.y - 0.05 && y < c.y + h ? a : null;
}
