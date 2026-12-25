// What clothes and gear are made of: rings, tubes, straps, boxes, hair cards; each piece knows its place on the picture
// (a rectangle of the lead's gear texture) and which bones carry it.
import { Part, Pic, clamp, lerp, ss, norm, sub, add, dot, cross, noise, fbm, rng } from './kit.mjs';

// a rectangle of a texture, in pixels -> texture places
export const rect = (x, y, w, h, S = 2048) => (u, v) => [(x + 2 + u * (w - 4)) / S, (y + 2 + v * (h - 4)) / S];

/** A sheet of cloth: point(i/nu, j/nv) -> [x,y,z], weights(u,v,p) -> [[bone,w]...]. */
export function sheet(name, nu, nv, point, weights, uv, flip = false) {
  const o = new Part(name); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = point(u, v); o.v(p, uv(u, v), weights(u, v, p)); }
  const w = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; flip ? o.quad(a, a + 1, a + w + 1, a + w) : o.quad(a, a + w, a + w + 1, a + 1); } return o.smooth();
}
/** the same cloth seen from inside, a little nearer the body, its own normals turned round (thick wool, not paper) */
export function lining(p, off = 0.004) { const o = new Part(p.name); o.add(p); for (let i = 0; i < o.count; i++) for (let k = 0; k < 3; k++) { o.P[i * 3 + k] -= p.N[i * 3 + k] * off; o.N[i * 3 + k] *= -1; } for (let t = 0; t < o.I.length; t += 3) [o.I[t + 1], o.I[t + 2]] = [o.I[t + 2], o.I[t + 1]]; return o; }
/** a tube along points; r(t) radius or [rx, rz]; the ends closed */
export function tube(name, pts, r, seg, weights, uv, closed = false) {
  const o = new Part(name), n = pts.length, R = t => { const q = r(t); return Array.isArray(q) ? q : [q, q]; }; let up = [0, 0, 1];
  for (let j = 0; j < n; j++) { const T = norm(sub(pts[Math.min(n - 1, j + 1)], pts[Math.max(0, j - 1)])); if (Math.abs(dot(T, up)) > 0.95) up = [1, 0, 0]; const A = norm(cross(up, T)), B = cross(T, A), t = j / (n - 1), [a, b] = R(t); up = B; for (let i = 0; i <= seg; i++) { const q = i / seg * Math.PI * 2, d = add(A.map(x => x * Math.cos(q) * a), B, Math.sin(q) * b); o.v(add(pts[j], d), uv(i / seg, t), weights(t, pts[j])); } }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, w = seg + 1; o.quad(a, a + 1, a + w + 1, a + w); }
  if (!closed) for (const [j, f] of [[0, 1], [n - 1, 0]]) { const c = o.v(pts[j], uv(0.5, j / (n - 1)), weights(j / (n - 1), pts[j])); for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i; f ? o.tri(c, a + 1, a) : o.tri(c, a, a + 1); } } return o.smooth();
}
/** a flat strap along points, with the way it faces at each; thick, its edges square */
export function strap(name, pts, out, width, thick, weights, uv) {
  const o = new Part(name), n = pts.length; for (let j = 0; j < n; j++) { const T = norm(sub(pts[Math.min(n - 1, j + 1)], pts[Math.max(0, j - 1)])), O = norm(out[j]), S = norm(cross(O, T)), t = j / (n - 1), w = (typeof width === 'function' ? width(t) : width) / 2; for (const [s, k, u] of [[-1, 0, 0], [-1, 1, 0.08], [1, 1, 0.92], [1, 0, 1]]) o.v(add(add(pts[j], S, s * w), O, k * thick), uv(u, t), weights(t, pts[j])); }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < 3; i++) { const a = j * 4 + i; o.quad(a, a + 1, a + 5, a + 4); } o.smooth();
  // which way it was wound: the face must look outward
  let s = 0; for (let j = 0; j < n; j++) s += dot(o.N.slice((j * 4 + 1) * 3, (j * 4 + 1) * 3 + 3), out[j]); if (s < 0) { for (let t = 0; t < o.I.length; t += 3) [o.I[t + 1], o.I[t + 2]] = [o.I[t + 2], o.I[t + 1]]; o.smooth(); } return o;
}
/** a box with soft edges, bulging a little: place(p) puts it on the body; uv by its sides */
export function pouch(name, sx, sy, sz, place, weights, uv, n = 6, bulge = 0.25) {
  const o = new Part(name), F = [[0, 1, 2, 1], [0, 1, 2, -1], [2, 1, 0, 1], [2, 1, 0, -1], [0, 2, 1, 1], [0, 2, 1, -1]], H = [sx / 2, sy / 2, sz / 2];
  F.forEach(([a, b, c, s], f) => { const base = o.count; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const p = [0, 0, 0]; p[a] = i / n * 2 - 1; p[b] = j / n * 2 - 1; p[c] = s; const l = Math.hypot(...p), m = Math.max(...p.map(Math.abs)), k = lerp(1, m * 1.25 / l, bulge); const q = p.map((x, e) => x * H[e] * (e === 2 ? 1 : k)); if (c === 2) q[2] *= 1 - 0.35 * bulge * (p[0] ** 4 + p[1] ** 4); o.v(place(q), uv(c === 2 ? i / n : i / n * 0.12, 1 - j / n, f), weights(q)); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = base + j * (n + 1) + i, w = n + 1, fl = (s > 0) !== (c === 2 || c === 0 ? c === 2 : false); (c === 2 ? s > 0 : c === 0 ? s < 0 : s < 0) ? o.quad(q, q + 1, q + w + 1, q + w) : o.quad(q, q + w, q + w + 1, q + 1); } });
  return o.smooth();
}
// weights taken from the nearest corners of a body
export function weightsOf(part) {
  return p => { let best = []; for (let i = 0; i < part.count; i++) { const d = (part.P[i * 3] - p[0]) ** 2 + (part.P[i * 3 + 1] - p[1]) ** 2 + (part.P[i * 3 + 2] - p[2]) ** 2; if (best.length < 4 || d < best[best.length - 1][0]) { best.push([d, i]); best.sort((a, b) => a[0] - b[0]); if (best.length > 4) best.pop(); } }
    const m = {}; for (const [d, i] of best) for (let k = 0; k < 4; k++) { const w = part.W[i * 4 + k]; if (w) m[part.J[i * 4 + k]] = (m[part.J[i * 4 + k]] || 0) + w / (Math.sqrt(d) + 0.004); } return Object.entries(m); };
}

/* ---------- hair ---------- */
// a picture of locks: `cards` strips side by side, each a bundle of strands that thins toward the tip
export function hairPic(w, h, cards, { seed = 5, dark = [0.035, 0.024, 0.018], light = [0.13, 0.085, 0.055], strands = 90, wave = 0.12, grey = 0 } = {}) {
  const p = new Pic(w, h, 4), R = rng(seed), cw = w / cards; for (let i = 0; i < w * h; i++) for (let k = 0; k < 3; k++) p.d[i * 4 + k] = (dark[k] + light[k]) / 2;
  const depth = new Float32Array(w * h).fill(-1);
  for (let c = 0; c < cards; c++) { const thinCard = c >= cards - 1 ? 0.35 : 1; for (let s = 0; s < strands * thinCard; s++) {
    const z = R(), x0 = 0.5 + (R() + R() - 1) * 0.47, end = 0.62 + R() * 0.38, amp = (R() - 0.5) * wave, ph = R() * 6, f = 1 + R() * 2, pull = (R() - 0.5) * 0.25, wd = 1.1 + R() * 1.7, g = R() < grey, sh = 0.55 + z * 0.75, st0 = R() ** 1.5 * 0.13;
    for (let y = 0; y < h * end; y++) { const t = y / h, x = (c + clamp(lerp(x0, 0.5, t * t * 0.45) + Math.sin(ph + t * f * 5) * amp * t + pull * t * t * 0.5, 0.03, 0.97)) * cw, a = Math.min(1, (h * end - y) / (h * 0.12)) * Math.min(1, Math.max(0, (y - h * st0) / (h * 0.05))), W = wd * (0.6 + 0.4 * a);
      for (let X = Math.floor(x - W); X <= Math.ceil(x + W); X++) { if (X < c * cw || X >= (c + 1) * cw) continue; const cov = clamp(W - Math.abs(X + 0.5 - x) + 0.2) * a, i = y * w + X; if (cov <= 0) continue; const edge = 1 - 0.35 * Math.abs(X + 0.5 - x) / W; if (z > depth[i] || cov > 0.8) { const m = depth[i] < 0 ? 1 : cov; for (let k = 0; k < 3; k++) { const col = g ? 0.42 + 0.1 * z : lerp(dark[k], light[k], z * 0.8 + 0.2 * noise(s, t * 6)) * sh; p.d[i * 4 + k] = lerp(p.d[i * 4 + k], col * edge, m); } depth[i] = Math.max(depth[i], z); } p.d[i * 4 + 3] = Math.max(p.d[i * 4 + 3], cov); } } } }
  return p;
}
/** Locks combed over a head. spec: { roots: [{ p, dir, len, card, w, lift }], push(p) -> p kept out of head, neck and shoulders,
 *  flow(p, t, d) -> wanted direction, step, weights(p, t), centre } */
export function comb(name, spec, uv) {
  const o = new Part(name), st = spec.step || 0.018; for (const r of spec.roots) { let p = r.p.slice(), d = norm(r.dir); const n = Math.max(3, Math.round(r.len / st)), pts = [p]; for (let i = 0; i < n; i++) { d = norm(add(d, spec.flow(p, i / n, d, r), spec.bend ?? 0.45)); p = spec.push(add(p, d, st), r, (i + 1) / n); d = norm(sub(p, pts[pts.length - 1])); pts.push(p); }
    const base = o.count; pts.forEach((q, i) => { const t = i / n, T = norm(sub(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)])), out = norm(sub(q, spec.centre(q))), S = norm(cross(T, out)), w = r.w * (spec.taper ? spec.taper(t) : 1) * Math.min(1, 0.6 + t * 4) / 2, cup = w * 0.35; for (const s of [-1, 0, 1]) o.v(add(add(q, S, s * w), out, s ? -cup : 0), uv(r.card, (s + 1) / 2, t), spec.weights(q, t, r), norm(add(out, S, s * 0.5))); });
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = base + i * 3 + k; o.quad(a, a + 1, a + 4, a + 3); } } return o;
}
// short strokes of hair on skin: a full beard over a stubbled cheek, brows, a hairline
export function strokes(pic, n, seed, where, dir, len, col, alpha, S = pic.w) {
  const R = rng(seed); for (let s = 0; s < n; s++) { const x = R() * S, y = R() * S, k = where(x / S, y / S); if (R() > k) continue; let [dx, dy] = dir(x / S, y / S, R), L = len * (0.6 + R() * 0.8), px = x, py = y; const l = Math.hypot(dx, dy) || 1, bend = (R() - 0.5) * 0.05, b = 0.6 + R() * 0.8, A = alpha * (0.6 + 0.4 * R()); dx /= l; dy /= l; const c = typeof col === 'function' ? col(R) : col;
    for (let i = 0; i < L; i++) { px += dx; py += dy; const a = A * Math.min(1, (L - i) / (L * 0.5)), X = Math.floor(px), Y = Math.floor(py), fx = px - X, fy = py - Y; [dx, dy] = [dx - dy * bend, dy + dx * bend]; for (const [u, v, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) { const q = (Y + v) * S + X + u; if (q < 0 || q >= S * S) continue; for (let e = 0; e < 3; e++) pic.d[q * pic.n + e] = lerp(pic.d[q * pic.n + e], c[e] * b, a * w); } } }
}
// smooth pushes and pulls on a face: [{ at, r, d }], mirrored unless `one`
export function sculpt(part, moves) { for (let i = 0; i < part.count; i++) { const p = part.P.slice(i * 3, i * 3 + 3), d = [0, 0, 0]; for (const m of moves) for (const s of m.one ? [1] : [1, -1]) { const q = Math.hypot(p[0] - m.at[0] * s, p[1] - m.at[1], p[2] - m.at[2]) / m.r; if (q >= 1) continue; const k = (1 - q * q) ** 2 * (m.one || m.at[0] ? 1 : 0.5); d[0] += m.d[0] * s * k; d[1] += m.d[1] * k; d[2] += m.d[2] * k; } for (let k = 0; k < 3; k++) part.P[i * 3 + k] = p[k] + d[k]; } return part; }

// the edge of a mesh (corners whose edges belong to one triangle), by place
export function border(part) { const key = i => part.P.slice(i * 3, i * 3 + 3).map(x => Math.round(x * 2e4)).join(), uses = new Map(); for (let t = 0; t < part.I.length; t += 3) for (let e = 0; e < 3; e++) { const a = part.I[t + e], b = part.I[t + (e + 1) % 3], k = [key(a), key(b)].sort().join('|'); const u = uses.get(k); if (u) u.n++; else uses.set(k, { n: 1, a, b }); } return [...uses.values()].filter(u => u.n === 1); }
// lengthen an open edge: a hem of skin that goes on under the collar
export function hem(part, pick, to) { const m = new Map(), dup = i => { if (m.has(i)) return m.get(i); const p = part.P.slice(i * 3, i * 3 + 3), j = part.count; part.P.push(...to(p)); part.N.push(...part.N.slice(i * 3, i * 3 + 3)); part.UV.push(...part.UV.slice(i * 2, i * 2 + 2)); part.J.push(...part.J.slice(i * 4, i * 4 + 4)); part.W.push(...part.W.slice(i * 4, i * 4 + 4)); if (part.T) for (const k in part.T) { const a = new Float32Array(part.T[k].length + 3); a.set(part.T[k]); part.T[k] = a; } m.set(i, j); return j; }; for (const { a, b } of border(part)) if (pick(part.P.slice(a * 3, a * 3 + 3)) && pick(part.P.slice(b * 3, b * 3 + 3))) { const c = dup(a), d = dup(b); part.I.push(b, a, c, b, c, d); } return part; }

// close the holes whose edges pass: a fan to the middle of each
export function fill(part, pick) { const E = border(part).filter(({ a, b }) => pick(part.P.slice(a * 3, a * 3 + 3)) && pick(part.P.slice(b * 3, b * 3 + 3))); if (!E.length) return part; const c = [0, 0, 0]; for (const { a } of E) for (let k = 0; k < 3; k++) c[k] += part.P[a * 3 + k] / E.length; const i0 = E[0].a, m = part.count; part.P.push(...c); part.N.push(...part.N.slice(i0 * 3, i0 * 3 + 3)); part.UV.push(...part.UV.slice(i0 * 2, i0 * 2 + 2)); part.J.push(...part.J.slice(i0 * 4, i0 * 4 + 4)); part.W.push(...part.W.slice(i0 * 4, i0 * 4 + 4)); if (part.T) for (const k in part.T) { const a = new Float32Array(part.T[k].length + 3); a.set(part.T[k]); part.T[k] = a; } for (const { a, b } of E) part.I.push(b, a, m); return part; }
