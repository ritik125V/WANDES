// The country beyond the old map (src/world/outerLand.js), kept at 8 m: public/assets/world/outer.bin. Its hills are made as real ones are: the land is
// pushed up (lift) while its streams cut down, until the two are even; so every hollow is a valley that runs down to a bigger one, and in the end to the
// River Lorne or the lake, with spurs and ridges between them. First coarsely, then finer. What must be exact (the lake, the level tops, the join with the
// old map, the roads) is laid on it as the game loads (src/world/outer.js).
//   node scripts/bake-outer.mjs        and after it: node scripts/plan-roads.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { rng, clamp, sm, fbm, nz, lerp } from '../src/core/math.js';
import { HALF, N as N0, H_OFF, H_SCALE } from '../src/world/layout.js';
import { OHALF, BCELL, BN, farHill, lift, floorAt } from '../src/world/outerLand.js';
const DIR = process.env.OUT || new URL('../public/assets/world', import.meta.url).pathname, t0 = Date.now(), log = m => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', m), r = rng(7117);
const hb = readFileSync(join(DIR, 'height.bin')), h16 = new Uint16Array(hb.buffer.slice(hb.byteOffset, hb.byteOffset + hb.length)), old = (x, z) => h16[Math.round(z + HALF) * N0 + Math.round(x + HALF)] / H_SCALE - H_OFF;
let prev = null, pn = 0;
for (const [cell, turns] of [[64, 60], [32, 40], [16, 26], [8, 14]]) {
  const n = OHALF * 2 / cell + 1, K = n * n, E = new Float32Array(K), U = new Float32Array(K), TAL = new Float32Array(K), low = new Float32Array(K).fill(-1e9), soft = new Float32Array(K), kind = new Uint8Array(K);   // (kind 1: a floor water runs off by, 2: the old map, no water goes there)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -OHALF + i * cell, z = -OHALF + j * cell, k = j * n + i, m = Math.max(Math.abs(x), Math.abs(z));
    if (m < HALF) { kind[k] = 2; E[k] = old(x, z); continue; }
    const f = floorAt(x, z); if (f !== null) { kind[k] = 1; E[k] = f; continue; } if (m > OHALF - 1) { kind[k] = 1; E[k] = farHill(x, z); continue; }
    if (prev) { // (each time a little bent, so that nothing keeps to the lines of the grid; the old map's edge apart)
      const q0 = cell * 5, f1 = 1 / (cell * 9), bend = sm(0, q0 * 3, m - HALF) * sm(0, q0 * 2, OHALF - m), gx = clamp(i / 2 + nz(x * f1 + 31, z * f1) * q0 * bend / cell / 2, 0, pn - 1.001), gz = clamp(j / 2 + nz(x * f1, z * f1 + 57) * q0 * bend / cell / 2, 0, pn - 1.001), a = gx | 0, b = gz | 0, u = gx - a, v = gz - b, q = b * pn + a; E[k] = (prev[q] * (1 - u) + prev[q + 1] * u) * (1 - v) + (prev[q + pn] * (1 - u) + prev[q + pn + 1] * u) * v + (r() - 0.5) * cell * 0.03; } else E[k] = 60 + fbm(x * 0.0015, z * 0.0015, 4) * 90 + r() * 2;
    const hard = fbm(x * 0.0035 + 20, z * 0.0035, 3); const up = lift(x, z); soft[k] = sm(0.1, 0.55, up); U[k] = lerp(4, 60, up) * (1 + 0.35 * hard); TAL[k] = clamp(0.62 + 0.42 * hard + 0.1 * nz(x * 0.02, z * 0.02), 0.42, 1.02) * lerp(0.6, 1, soft[k]);
  }
  // (the foot of the old map's own rim: never steeper down from its edge than ground lies)
  { const c = HALF / cell, mid = (n - 1) / 2, R = Math.ceil(420 / cell), src = []; for (let q = -c; q <= c; q++) for (const [a, b] of [[q, -c], [q, c], [-c, q], [c, q]]) src.push([mid + a, mid + b, old(a * cell, b * cell)]);
    for (const [a, b, h] of src) for (let j = Math.max(0, b - R); j <= Math.min(n - 1, b + R); j += 1) for (let i = Math.max(0, a - R); i <= Math.min(n - 1, a + R); i++) { const k = j * n + i; if (kind[k] === 2) continue; const d = Math.hypot(i - a, j - b) * cell, y = h - d * 0.56 * (1 + 0.3 * nz(i * cell * 0.006, j * cell * 0.006)) - Math.max(0, d - 170) ** 2 * 0.0035; if (y > low[k]) low[k] = y; if (kind[k] === 1 && y > E[k]) E[k] = y; } }
  const O = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], off = O.map(([a, b]) => b * n + a), dist = O.map(([a, b]) => Math.hypot(a, b) * cell);
  const F = new Float32Array(K), rec = new Int32Array(K), rd = new Float32Array(K), order = new Int32Array(K), A = new Float32Array(K), seen = new Uint8Array(K), heap = new Int32Array(K + 1), T = new Float32Array(K);
  for (let it = 0; it < turns; it++) {
    // where the water of every place goes: out from the floors, always to the lowest place reached so far (so no hollow is without a way out)
    let hn = 0, cnt = 0; seen.fill(0); F.set(E);
    const push = k => { let i = ++hn; const v = F[k]; while (i > 1) { const p = i >> 1; if (F[heap[p]] <= v) break; heap[i] = heap[p]; i = p; } heap[i] = k; };
    const pop = () => { const top = heap[1], l = heap[hn--], v = F[l]; let i = 1; for (;;) { let c = i * 2; if (c > hn) break; if (c < hn && F[heap[c + 1]] < F[heap[c]]) c++; if (F[heap[c]] >= v) break; heap[i] = heap[c]; i = c; } heap[i] = l; return top; };
    for (let k = 0; k < K; k++) if (kind[k] === 1) { seen[k] = 1; rec[k] = -1; push(k); } else if (kind[k] === 2) seen[k] = 2;
    while (hn > 0) { const k = pop(), i = k % n, j = (k / n) | 0; order[cnt++] = k;
      if (rec[k] !== -1) { let b = -1, bs = 0; for (let q = 0; q < 8; q++) { const o = k + off[q]; if (seen[o] !== 1 || F[o] >= F[k]) continue; const s = (F[k] - F[o]) / dist[q] * (0.75 + 0.5 * r()) ; if (s > bs) { bs = s; b = q; } } if (b >= 0) { rec[k] = k + off[b]; rd[k] = dist[b]; } }
      for (let q = 0; q < 8; q++) { const a = i + O[q][0], b = j + O[q][1]; if (a < 0 || b < 0 || a >= n || b >= n) continue; const o = k + off[q]; if (seen[o]) continue; seen[o] = 1; rec[o] = k; rd[o] = dist[q]; if (F[o] <= F[k]) F[o] = F[k] + 0.001; push(o); } }
    A.fill(cell * cell); for (let c = cnt - 1; c >= 0; c--) { const k = order[c]; if (rec[k] >= 0) A[rec[k]] += A[k]; }
    // and how high it must stand above the place its water goes to: steep by its spring, gentle along a river
    const g = it < turns * 0.7 ? 0.6 : 0.35; for (let c = 0; c < cnt; c++) { const k = order[c]; if (rec[k] < 0) continue; const y = Math.max(low[k], E[rec[k]] + Math.min(TAL[k], U[k] / Math.pow(A[k] + 500, 0.45)) * rd[k]); E[k] += (y - E[k]) * g; }
    // (what creeps downhill of itself: crests and hollows rounded)
    T.set(E); for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; if (kind[k]) continue; const a = (T[k - 1] + T[k + 1] + T[k - n] + T[k + n]) / 4; E[k] += (a - T[k]) * (T[k] > a ? 0.5 - 0.3 * soft[k] : 0.34 - 0.26 * soft[k]) * Math.min(1, 12 / cell + 0.3); }
  }
  prev = E; pn = n; log(cell + ' m');
}
const B = new Uint16Array(BN * BN); let lo = 1e9, hi = -1e9; for (let k = 0; k < B.length; k++) { lo = Math.min(lo, prev[k]); hi = Math.max(hi, prev[k]); B[k] = Math.max(1, Math.min(65535, Math.round((prev[k] + H_OFF) * H_SCALE))); }
writeFileSync(join(DIR, 'outer.bin'), Buffer.from(B.buffer)); log(`written, ${lo.toFixed(0)} to ${hi.toFixed(0)} m`);
