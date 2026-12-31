// Bombs, and the great one: node scripts/sound/boom.mjs  (after train.mjs; adds to its index)
// All CC0, from Freesound (team/ASSETS.md): real blasts and close thunder, laid over one another.
//   bomb0-2   near: the crack, the blow (a real blast, a deeper one under it, a falling tone that is felt), earth coming down;  bombFar  the same from a long way off
//   great     the front of the wave, sharp as a whip and at once a second one off the ground; the blow; a roar that swells and rolls on; the hills throwing it back;  greatFar  from a long way off
import { readFileSync, writeFileSync } from 'node:fs'; import { OUT, SR, pcm, press, peakOf } from './lib.mjs';
const F = Object.fromEntries(['737321', '734094', '840508', '476225', '879283', '840628', '721072', '574412', '685417'].map(n => [n, pcm(n + '.mp3', 'highpass=f=22')]));
// from its first loud moment on
const on = (d, near = 0.25) => { const k = peakOf(d) * near; let i = 0; while (Math.abs(d[i]) < k) i++; return d.slice(Math.max(0, i - 40)); };
const mk = s => new Float32Array(s * SR | 0);
/** d into o at t (s), run at another speed (slower: deeper and longer), a lowpass (Hz), fading from hold s on over `out` s */
const lay = (o, d, t, g, { rate = 1, lp = 0, rise = 0, hold = 99, out = 1 } = {}) => { const a = t * SR | 0, k = g / peakOf(d), c = lp ? 1 - Math.exp(-2 * Math.PI * lp / SR) : 1; let y = 0, z = 0; for (let i = 0; a + i < o.length; i++) { const x = i * rate, j = x | 0; if (j + 1 >= d.length) break; const v = d[j] + (d[j + 1] - d[j]) * (x - j); y += (v - y) * c; z += (y - z) * c; const s = i / SR; o[a + i] += (lp ? z : v) * k * (rise ? Math.min(1, s / rise) : 1) * (s > hold ? Math.max(0, 1 - (s - hold) / out) ** 2 : 1); } };
const sub = (o, t, g, from, to, len) => { let p = 0; for (let i = 0; i < len * SR && (t * SR | 0) + i < o.length; i++) { const s = i / SR; p += (to + (from - to) * Math.exp(-s * 5 / len)) / SR; o[(t * SR | 0) + i] += Math.sin(6.28318 * p) * g * Math.min(1, s / 0.006) * Math.exp(-s * 4.2 / len); } };
let sd = 5; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
// clods and stones coming down again: many small dull knocks, thinning out
const earth = (o, a, b, n, g) => { for (let q = 0; q < n; q++) { const t = a + (b - a) * rnd() ** 1.5, f = 180 + 1500 * rnd() ** 2, l = 0.015 + 0.05 * rnd(), v = g * (0.25 + rnd()) * (1 - 0.6 * (t - a) / (b - a)); let y = 0, w = 0; const c = 1 - Math.exp(-2 * Math.PI * f / SR); for (let i = 0; i < l * 6 * SR; i++) { const j = (t * SR | 0) + i; if (j >= o.length) break; y += ((rnd() * 2 - 1) - y) * c; w += (y - w) * 0.02; o[j] += (y - w) * v * Math.exp(-i / SR / l) * Math.min(1, i / 24); } } };
const press_ = (o, drive, top, out) => { const k = drive / peakOf(o); for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * k); const m = top / peakOf(o); for (let i = 0; i < o.length; i++) o[i] *= m * Math.min(1, (o.length - i) / (out * SR)); return o; };
const pipe = on(F['737321']), pine = on(F['734094']), big = on(F['840508']), low = on(F['476225']), low2 = on(F['879283']), clap = on(F['840628'], 0.4), dry = on(F['721072'], 0.4), crash = on(F['574412'], 0.6), body = on(F['685417'], 0.1), S = {};
const bomb = (a, b, r) => { const o = mk(5.2); lay(o, dry, 0, 0.55, { hold: 0.12, out: 0.25 }); lay(o, a, 0, 1, { rate: r }); lay(o, b, 0.012, 0.85, { rate: r * 0.6, lp: 1800 }); lay(o, low, 0.05, 0.55, { hold: 2.5, out: 2.5 }); sub(o, 0.004, 0.95, 88, 30, 1.1); earth(o, 0.7, 3.4, 90, 0.42); return press_(o, 2.6, 0.92, 1.2); };
S.bomb0 = bomb(big, pipe, 0.94); S.bomb1 = bomb(pipe, big, 0.86); S.bomb2 = bomb(pine, big, 0.8);
{ const o = mk(6.5); lay(o, pine, 0, 0.8, { rate: 0.8, lp: 900 }); lay(o, low, 0.03, 0.9, { rate: 0.9, hold: 4, out: 2.4 }); lay(o, low2, 0.35, 0.5, { rate: 0.85, rise: 0.4, hold: 3.5, out: 2.4 }); S.bombFar = press_(o, 1.7, 0.85, 2); }
{ const o = mk(25);
  lay(o, clap, 0, 1.25); lay(o, dry, 0.004, 0.9, { rate: 0.8 }); lay(o, clap, 0.21, 0.75, { rate: 0.72 });   // (the wave, and what the ground sends back of it)
  lay(o, big, 0.02, 1.2, { rate: 0.55 }); lay(o, pipe, 0.05, 1.1, { rate: 0.4 }); sub(o, 0.01, 1.35, 72, 21, 3.4); sub(o, 0.3, 0.7, 41, 25, 7);
  lay(o, body, 0.25, 0.95, { rate: 0.82, rise: 0.9 }); lay(o, crash, 0.9, 0.6, { rate: 0.5, lp: 1400, rise: 0.4 }); lay(o, low, 1.4, 0.8, { rate: 0.5, rise: 0.8 });
  for (const [t, d, g, r, c] of [[3.1, crash, 0.62, 0.55, 900], [5.4, big, 0.5, 0.45, 650], [7.9, clap, 0.42, 0.42, 520], [10.8, low2, 0.5, 0.5, 420], [14.2, crash, 0.28, 0.4, 340]]) lay(o, d, t, g, { rate: r, lp: c, rise: 0.35 });
  earth(o, 1.5, 9, 220, 0.3); S.great = press_(o, 2.5, 0.95, 7); }
{ const o = mk(24); lay(o, crash, 0, 0.6, { rate: 0.6, lp: 700 }); lay(o, body, 0, 1.2, { rate: 0.72, lp: 420, rise: 0.25 }); lay(o, low, 0.5, 0.9, { rate: 0.5, rise: 0.6 }); sub(o, 0, 0.8, 46, 20, 5); for (const [t, d, g, r] of [[4, low2, 0.7, 0.55], [7.5, crash, 0.4, 0.4], [11, low, 0.45, 0.45]]) lay(o, d, t, g, { rate: r, lp: 320, rise: 0.8 }); S.greatFar = press_(o, 2.0, 0.85, 8); }
const PAD = 0.06 * SR | 0, at = {}, all = []; let n = 0; for (const [k, d] of Object.entries(S)) { at[k] = [n / SR, d.length / SR, 0]; all.push(d, new Float32Array(PAD)); n += d.length + PAD; let e = 0; for (const x of d.subarray(0, SR)) e += x * x; console.log(' ', k, (d.length / SR).toFixed(1) + ' s', 'first second', (10 * Math.log10(e / SR)).toFixed(1), 'dB'); }
const d = new Float32Array(n + SR / 10 | 0); let i = 0; for (const o of all) { d.set(o, i); i += o.length; } press(d, 'boom', '88k');
const index = JSON.parse(readFileSync(OUT + 'index.json')); index.boom = { loops: at, wait: true }; writeFileSync(OUT + 'index.json', JSON.stringify(index));
