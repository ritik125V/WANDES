// The recorded shots, the handling of the guns, and the engine: node scripts/sound/arms.mjs  (after make.mjs; adds to its index)
// From assets_src/p5/sound: guns/*.wav (The Free Firearm Sound Library, CC0) and Freesound previews (CC0); list in team/ASSETS.md.
//   guns    single shots, close by; and the same shots from further off, for their tail
//   works   a cylinder, a bolt, a break-open barrel, shells going in
//   engine  loops, each brought to one steady pitch first (so that in the game they can follow the revs), with a little of
//           themselves before and after, so the coder's silence at a file's ends never comes into the loop; and the starter
import { spawnSync } from 'node:child_process'; import { readFileSync, statSync, writeFileSync } from 'node:fs';
const IN = 'assets_src/p5/sound/', OUT = 'public/assets/audio/rec/', SR = 32000;
const ff = (args, input) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 1 << 29 }); if (r.status) throw new Error(r.stderr.toString()); return r.stdout; };
const pcm = (f, af) => { const b = ff(['-i', IN + f, '-ac', 1, ...(af ? ['-af', af] : []), '-ar', SR, '-f', 'f32le', '-']); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const press = (d, name, rate) => { ff(['-f', 'f32le', '-ar', SR, '-ac', 1, '-i', '-', '-c:a', 'aac', '-b:a', rate, '-movflags', '+faststart', OUT + name + '.m4a'], Buffer.from(d.buffer, d.byteOffset, d.byteLength)); console.log(name, (statSync(OUT + name + '.m4a').size / 1024).toFixed(0), 'KB', (d.length / SR).toFixed(1), 's'); };
const peakOf = d => { let p = 0; for (const x of d) p = Math.max(p, Math.abs(x)); return p; };
const cut = (d, a, len, { top = 0.8, out = 0.25 } = {}) => { const o = d.slice(Math.max(0, a * SR | 0), (a + len) * SR | 0), k = top / peakOf(o); for (let i = 0; i < o.length; i++) o[i] *= k * Math.min(1, i / 40, (o.length - i) / (SR * out)); return o; };
// where the shots are: the first rise to half the greatest, then nothing for 1.5 s
const shots = d => { const p = peakOf(d) * 0.45, at = []; for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > p) { at.push(i / SR); i += 1.5 * SR; } return at; };
const sprite = (name, groups, slot, rate) => { const S = Math.round(slot * SR), all = groups.flatMap(g => g[1]), d = new Float32Array(S * all.length + SR / 10 | 0), at = {}; let i = 0; all.forEach((o, k) => d.set(o.subarray(0, S), k * S)); for (const [k, l] of groups) { at[k] = [i, l.length]; i += l.length; console.log(' ', name, k, l.length); } press(d, name, rate); return { slot, at }; };
const index = JSON.parse(readFileSync(OUT + 'index.json'));

/* ---- the guns ---- */
const G = f => { const d = pcm('guns/' + f + '.wav', 'highpass=f=28'); return shots(d).map(t => [d, t]); }, near = (...f) => f.flatMap(G).slice(0, 3).map(([d, t]) => cut(d, t - 0.004, 1.5, { top: 0.95, out: 0.6 })), tail = f => G(f).slice(0, 2).map(([d, t]) => cut(d, t - 0.004, 2.5, { top: 0.8, out: 1.2 }));
index.guns = sprite('guns', [['revolver', near('V_27P')], ['shotgun', near('K_22P', 'H_21P')], ['rifle', near('B_24P', 'E_25P')], ['revolverFar', tail('V_22P')], ['shotgunFar', tail('K_17P')], ['rifleFar', tail('B_16P')]], 2.55, '88k');
const F = id => pcm(id + '.mp3', 'highpass=f=90'), rev = F('881371'), brk = F('722902'), shell = F('52202'), bolt = F('263459'), rounds = F('508747'), cock = F('240698'), eject = F('693125');
// the loudest single clicks between two times, a little apart
const clicks = (d, a, b, n, len) => { const w = SR / 200, e = []; for (let i = a * 200 | 0; i < b * 200; i++) { let s = 0; for (let k = 0; k < w; k++) s += d[i * w + k] ** 2; e.push([s, i / 200]); } const got = []; for (const [, t] of e.sort((x, y) => y[0] - x[0])) { if (got.every(g => Math.abs(g - t) > len)) got.push(t); if (got.length === n) break; } return got.map(t => cut(d, t - 0.03, len, { out: 0.12 })); };
index.works = sprite('works', [['revolverOpen', [cut(brk, 0.12, 0.6)]], ['revolverEject', [cut(eject, 0, 1.1)]], ['revolverRound', clicks(rev, 3, 14, 4, 0.34)], ['revolverShut', [cut(rev, 15.85, 0.75)]], ['revolverCock', [cut(cock, 0.33, 0.45)]],
  ['shotgunOpen', [cut(shell, 0.28, 0.6)]], ['shotgunRound', [cut(shell, 2.68, 0.5), cut(shell, 3.76, 0.5)]], ['shotgunShut', [cut(shell, 14.0, 0.9)]],
  ['rifleOpen', [cut(bolt, 1.3, 0.62)]], ['rifleRound', clicks(rounds, 8, 16, 3, 0.4)], ['rifleShut', [cut(bolt, 1.95, 0.8)]], ['rifleBolt', [cut(bolt, 1.3, 1.25)]]], 1.3, '64k');

/* ---- the engine ---- */
// the firing rate through a stretch, looked for near what is expected; then the stretch run faster or slower to hold it at hz
function steady(d, a, b, lo, hi, hz) {
  const W = SR * 0.16 | 0, H = SR / 50, f = [], lp = new Float32Array(d.length); let y = 0; const c = 1 - Math.exp(-2 * Math.PI * 300 / SR); for (let i = 0; i < d.length; i++) lp[i] = y += (d[i] - y) * c;
  for (let i = a * SR | 0; i < b * SR; i += H) { let best = [-1, 0], r = []; for (let L = SR / hi | 0; L <= SR / lo; L += 2) { let s = 0, e1 = 1e-9, e2 = 1e-9; for (let k = 0; k < W; k += 4) { const p = lp[i + k], q = lp[i + k + L]; s += p * q; e1 += p * p; e2 += q * q; } const v = s / Math.sqrt(e1 * e2); if (v > best[0]) best = [v, L]; } f.push(SR / best[1]); }
  const m = f.map((_, i) => { const w = f.slice(Math.max(0, i - 4), i + 5).sort((p, q) => p - q); return w[w.length >> 1]; }), sm = m.map((_, i) => { const w = m.slice(Math.max(0, i - 4), i + 5); return w.reduce((p, q) => p + q, 0) / w.length; }), o = [];
  for (let x = a * SR; x < b * SR - 2;) { const k = Math.min(sm.length - 1, (x - a * SR) / H), i = Math.floor(k), r = hz / (sm[i] + ((sm[i + 1] ?? sm[i]) - sm[i]) * (k - i)), j = Math.floor(x); o.push(d[j] + (d[j + 1] - d[j]) * (x - j)); x += r; }
  const q = [...sm].sort((p, z) => p - z); console.log(`  ${a}-${b} s: ${q[0].toFixed(0)}-${q.at(-1).toFixed(0)} Hz, held at ${hz}`); return Float32Array.from(o);
}
// evened in loudness, then its end laid over its beginning where the two agree best
function loop(d, hz, fade = 0.35, top = 0.5) {
  const w = SR * 0.25 | 0, e = []; for (let i = 0; i + w <= d.length; i += w) { let s = 0; for (let k = 0; k < w; k++) s += d[i + k] ** 2; e.push(Math.sqrt(s / w)); } const mean = e.reduce((p, q) => p + q, 0) / e.length; for (let i = 0; i < d.length; i++) { const k = Math.min(e.length - 1, Math.max(0, i / w - 0.5)), j = Math.floor(k), v = e[j] + ((e[j + 1] ?? e[j]) - e[j]) * (k - j); d[i] *= mean / Math.max(v, mean * 0.3); }
  const X = fade * SR | 0, P = SR / hz * 2 | 0; let best = [-2, 0]; for (let s = 0; s < P; s += 2) { const n = d.length - X - s; let c = 0, a = 1e-9, b = 1e-9; for (let k = 0; k < X; k += 3) { const p = d[k], q = d[n + k]; c += p * q; a += p * p; b += q * q; } const v = c / Math.sqrt(a * b); if (v > best[0]) best = [v, n]; }
  const n = best[1], o = d.slice(0, n); for (let k = 0; k < X; k++) { const t = k / X, s = best[0] > 0.6 ? [1 - t, t] : [Math.cos(t * Math.PI / 2), Math.sin(t * Math.PI / 2)]; o[k] = d[n + k] * s[0] + d[k] * s[1]; }
  let r = 0; for (const x of o) r += x * x; r = Math.sqrt(r / o.length); const g = Math.min(top * 0.36 / r, 0.95 / peakOf(o)); for (let i = 0; i < o.length; i++) o[i] *= g; console.log(`  loop ${(n / SR).toFixed(2)} s, the ends agree ${best[0].toFixed(2)}`); return o;
}
// (all of it one jeep, a 1965 CJ5, recorded close and loud: ticking over, eased off, pulling. An old car stood in for the first and
// the last, from a recording so faint that its hiss came up with it, and two engines fading into each other sounded like neither)
{ const car = pcm('573177.mp3', 'highpass=f=22'), jeep = pcm('234902.mp3', 'highpass=f=24,equalizer=f=60:t=q:w=1:g=-3,equalizer=f=210:t=q:w=0.8:g=3,lowpass=f=6500'), track = pcm('451044.mp3', 'highpass=f=70,lowpass=f=2600'), PAD = 0.12 * SR | 0, parts = [
    ['idle', loop(steady(jeep, 5, 7.9, 30, 42, 36), 36), 36], ['cruise', loop(steady(jeep, 25, 37.5, 33, 44, 38), 38), 38], ['pull', loop(steady(jeep, 16.6, 21.4, 38, 54, 48), 48), 48], ['rough', loop(track.slice(45 * SR, 55 * SR), 40, 0.8), 0]], at = {}, all = []; let n = 0;
  for (const [k, d, hz] of parts) { at[k] = [(n + PAD) / SR, d.length / SR, hz]; const o = new Float32Array(d.length + 2 * PAD); o.set(d.slice(-PAD)); o.set(d, PAD); o.set(d.slice(0, PAD), PAD + d.length); all.push(o); n += o.length; }
  const st = cut(car, 1.9, 3.0, { top: 0.7, out: 0.8 }); at.start = [n / SR, 3.0, 0]; all.push(st); n += st.length; const d = new Float32Array(n + SR / 10 | 0); let i = 0; for (const o of all) { d.set(o, i); i += o.length; } press(d, 'engine', '80k'); index.engine = { loops: at }; }
writeFileSync(OUT + 'index.json', JSON.stringify(index));
