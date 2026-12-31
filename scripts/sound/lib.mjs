// Shared by arms.mjs and wings.mjs: reading a recording, cutting it, holding an engine at one pitch, and making a stretch of it go round without a seam.
import { spawnSync } from 'node:child_process'; import { statSync } from 'node:fs';
export const IN = 'assets_src/p5/sound/', OUT = 'public/assets/audio/rec/', SR = 32000;
export const ff = (args, input) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 1 << 29 }); if (r.status) throw new Error(r.stderr.toString()); return r.stdout; };
export const pcm = (f, af) => { const b = ff(['-i', IN + f, '-ac', 1, ...(af ? ['-af', af] : []), '-ar', SR, '-f', 'f32le', '-']); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
export const press = (d, name, rate) => { ff(['-f', 'f32le', '-ar', SR, '-ac', 1, '-i', '-', '-c:a', 'aac', '-b:a', rate, '-movflags', '+faststart', OUT + name + '.m4a'], Buffer.from(d.buffer, d.byteOffset, d.byteLength)); console.log(name, (statSync(OUT + name + '.m4a').size / 1024).toFixed(0), 'KB', (d.length / SR).toFixed(1), 's'); };
export const peakOf = d => { let p = 0; for (const x of d) p = Math.max(p, Math.abs(x)); return p; };
export const cut = (d, a, len, { top = 0.8, out = 0.25 } = {}) => { const o = d.slice(Math.max(0, a * SR | 0), (a + len) * SR | 0), k = top / peakOf(o); for (let i = 0; i < o.length; i++) o[i] *= k * Math.min(1, i / 40, (o.length - i) / (SR * out)); return o; };
// the firing rate through a stretch, looked for near what is expected; then the stretch run faster or slower to hold it at hz
export function steady(d, a, b, lo, hi, hz) {
  const W = SR * 0.16 | 0, H = SR / 50, f = [], lp = new Float32Array(d.length); let y = 0; const c = 1 - Math.exp(-2 * Math.PI * 300 / SR); for (let i = 0; i < d.length; i++) lp[i] = y += (d[i] - y) * c;
  for (let i = a * SR | 0; i < b * SR; i += H) { let best = [-1, 0], r = []; for (let L = SR / hi | 0; L <= SR / lo; L += 2) { let s = 0, e1 = 1e-9, e2 = 1e-9; for (let k = 0; k < W; k += 4) { const p = lp[i + k], q = lp[i + k + L]; s += p * q; e1 += p * p; e2 += q * q; } const v = s / Math.sqrt(e1 * e2); if (v > best[0]) best = [v, L]; } f.push(SR / best[1]); }
  const m = f.map((_, i) => { const w = f.slice(Math.max(0, i - 4), i + 5).sort((p, q) => p - q); return w[w.length >> 1]; }), sm = m.map((_, i) => { const w = m.slice(Math.max(0, i - 4), i + 5); return w.reduce((p, q) => p + q, 0) / w.length; }), o = [];
  for (let x = a * SR; x < b * SR - 2;) { const k = Math.min(sm.length - 1, (x - a * SR) / H), i = Math.floor(k), r = hz / (sm[i] + ((sm[i + 1] ?? sm[i]) - sm[i]) * (k - i)), j = Math.floor(x); o.push(d[j] + (d[j + 1] - d[j]) * (x - j)); x += r; }
  const q = [...sm].sort((p, z) => p - z); console.log(`  ${a}-${b} s: ${q[0].toFixed(0)}-${q.at(-1).toFixed(0)} Hz, held at ${hz}`); return Float32Array.from(o);
}
// evened in loudness, then its end laid over its beginning where the two agree best
export function loop(d, hz, fade = 0.35, top = 0.5) {
  const w = SR * 0.25 | 0, e = []; for (let i = 0; i + w <= d.length; i += w) { let s = 0; for (let k = 0; k < w; k++) s += d[i + k] ** 2; e.push(Math.sqrt(s / w)); } const mean = e.reduce((p, q) => p + q, 0) / e.length; for (let i = 0; i < d.length; i++) { const k = Math.min(e.length - 1, Math.max(0, i / w - 0.5)), j = Math.floor(k), v = e[j] + ((e[j + 1] ?? e[j]) - e[j]) * (k - j); d[i] *= mean / Math.max(v, mean * 0.3); }
  const X = fade * SR | 0, P = SR / hz * 2 | 0; let best = [-2, 0]; for (let s = 0; s < P; s += 2) { const n = d.length - X - s; let c = 0, a = 1e-9, b = 1e-9; for (let k = 0; k < X; k += 3) { const p = d[k], q = d[n + k]; c += p * q; a += p * p; b += q * q; } const v = c / Math.sqrt(a * b); if (v > best[0]) best = [v, n]; }
  const n = best[1], o = d.slice(0, n); for (let k = 0; k < X; k++) { const t = k / X, s = best[0] > 0.6 ? [1 - t, t] : [Math.cos(t * Math.PI / 2), Math.sin(t * Math.PI / 2)]; o[k] = d[n + k] * s[0] + d[k] * s[1]; }
  let r = 0; for (const x of o) r += x * x; r = Math.sqrt(r / o.length); const g = Math.min(top * 0.36 / r, 0.95 / peakOf(o)); for (let i = 0; i < o.length; i++) o[i] *= g; console.log(`  loop ${(n / SR).toFixed(2)} s, the ends agree ${best[0].toFixed(2)}`); return o;
}
/** the same where one note of the engine stands out: followed from near hz0, never far from where it was a moment before, then held at `to` */
export function follow(d, a, b, hz0, to, near = 0.035) {
  const H = SR / 10 | 0, W = SR * 0.6 | 0, f = []; let was = hz0;
  for (let i = a * SR | 0; i < b * SR + H; i += H) { const o = Math.max(0, i - (W >> 1)); let best = [-1, was]; for (let hz = was * (1 - near); hz <= was * (1 + near); hz += was * 0.0025) { let c = 0, s = 0; for (let k = 0; k < W; k += 8) { const w = 0.5 - 0.5 * Math.cos(k / W * 6.28318), p = 6.28318 * hz * k / SR, x = (d[o + k] || 0) * w; c += x * Math.cos(p); s += x * Math.sin(p); } const v = Math.hypot(c, s); if (v > best[0]) best = [v, hz]; } was += (best[1] - was) * 0.5; f.push(was); }
  const m = f.map((_, i) => { const w = f.slice(Math.max(0, i - 4), i + 5); return w.reduce((p, q) => p + q, 0) / w.length; }), o = [];
  for (let x = a * SR; x < b * SR - 2;) { const k = Math.min(m.length - 1, (x - a * SR) / H), i = Math.floor(k), r = to / (m[i] + ((m[i + 1] ?? m[i]) - m[i]) * (k - i)), j = Math.floor(x); o.push(d[j] + (d[j + 1] - d[j]) * (x - j)); x += r; }
  console.log(`  ${a}-${b} s: ${m[0].toFixed(1)} to ${m.at(-1).toFixed(1)} Hz, held at ${to}`); return Float32Array.from(o);
}
