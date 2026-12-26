// The recorded sounds, cut and pressed for the game: node scripts/sound/make.mjs
// From assets_src/p5/sound (Freesound, all CC0; list in team/ASSETS.md). Writes public/assets/audio/rec: beds (the calmest
// half minute of each, evened in loudness) and sprites (single footfalls and door sounds, one every 0.6 s). m4a (AAC).
import { spawnSync } from 'node:child_process'; import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
const IN = 'assets_src/p5/sound/', OUT = 'public/assets/audio/rec/', SR = 32000; mkdirSync(OUT, { recursive: true });
const ff = (args, input) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 1 << 29 }); if (r.status) throw new Error(r.stderr.toString()); return r.stdout; };
const pcm = (id, ch = 1) => { const b = ff(['-i', IN + id + '.mp3', '-ac', ch, '-ar', SR, '-f', 'f32le', '-']); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const press = (d, ch, name, rate, af) => { ff(['-f', 'f32le', '-ar', SR, '-ac', ch, '-i', '-', ...(af ? ['-af', af] : []), '-ar', SR, '-c:a', 'aac', '-b:a', rate, '-movflags', '+faststart', OUT + name + '.m4a'], Buffer.from(d.buffer, d.byteOffset, d.byteLength)); return statSync(OUT + name + '.m4a').size; };
const env = (d, w) => { const n = Math.floor(d.length / w), e = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < w; k++) s += d[i * w + k] ** 2; e[i] = Math.sqrt(s / w); } return e; };
const log = [];
// a bed: the window whose loudness varies least
function bed(name, id, { ch = 2, len = 30, rate = '72k', lufs = -27, hp = 60 } = {}) {
  const mono = env(pcm(id), SR / 4), all = pcm(id, ch), total = mono.length / 4, L = Math.min(len, total - 1); let best = [1e9, 0.5];
  for (let s = 0.5; s + L <= total - 0.25; s += 0.5) { const w = [...mono.slice(s * 4, (s + L) * 4)], m = w.reduce((a, b) => a + b, 0) / w.length, v = Math.sqrt(w.reduce((a, b) => a + (b - m) ** 2, 0) / w.length) / m, pk = Math.max(...w) / m, q = v + 0.15 * pk; if (q < best[0]) best = [q, s]; }
  const a = Math.round(best[1] * SR) * ch; log.push([name, id, best[1], L, press(all.slice(a, a + Math.round(L * SR) * ch), ch, name, rate, `highpass=f=${hp},loudnorm=I=${lufs}:TP=-3:LRA=11`)]);
}
// single footfalls: each the loudest point of its neighbourhood, cut from just before it, brought to one level
function hits(id, n, { len = 0.42, gap = 0.3, hp = 70 } = {}) {
  const d = pcm(id), W = SR / 200, e = env(d, W), g = Math.round(gap * 200), P = []; for (let i = g; i < e.length - g; i++) { let top = true; for (let k = -g; k <= g && top; k++) if (e[i + k] > e[i] || (e[i + k] === e[i] && k < 0)) top = false; if (top) P.push([e[i], i]); }
  const mid = P.map(p => p[0]).sort((a, b) => b - a)[Math.min(P.length - 1, n)] || 0, good = P.sort((a, b) => Math.abs(Math.log(a[0] / mid)) - Math.abs(Math.log(b[0] / mid))).slice(0, n); if (good.length < n) console.log(id, 'only', good.length);
  return good.map(([, i]) => { let s = i; while (s > i - 24 && e[s] > e[i] * 0.12) s--; const a = Math.max(0, s * W - 40), o = d.slice(a, a + Math.round(len * SR)); let pk = 0, lp = 0, hpS = 0; const k = Math.exp(-2 * Math.PI * hp / SR); for (let j = 0; j < o.length; j++) { const x = o[j]; hpS = k * (hpS + x - lp); lp = x; o[j] = hpS; pk = Math.max(pk, Math.abs(hpS)); } for (let j = 0; j < o.length; j++) { const f = Math.min(1, j / 30, (o.length - j) / (SR * 0.12)); o[j] *= f * 0.8 / pk; } return o; });
}
function sprite(name, groups, slot, rate) { const all = groups.flatMap(g => g[1]), S = Math.round(slot * SR), d = new Float32Array(S * all.length + SR * 0.1 | 0); all.forEach((o, i) => d.set(o.subarray(0, S), i * S)); const at = {}; let i = 0; for (const [k, l] of groups) { at[k] = [i, l.length]; i += l.length; } log.push([name, '', 0, all.length * slot, press(d, 1, name, rate)]); return { slot, at }; }
// (four beds are gone: village 731234, dawn 818471, meadow 818473 and herders 562181 had cocks, dogs, goats and a plane in them, and a bed has no place)
bed('pine', '843928'); bed('roof', '771981', { len: 24 }); bed('stream', '572463', { ch: 1, rate: '56k' }); bed('fallsBig', '690224', { ch: 1, len: 22, rate: '56k' }); bed('fallsNear', '698306', { ch: 1, len: 24, rate: '56k' });
const index = { steps: sprite('steps', [['gravel', hits('750797', 10)], ['grass', hits('682128', 6, { gap: 0.25 })], ['snow', hits('757206', 10)], ['rock', hits('677069', 8)]], 0.6, '80k') };
const whole = (id, a, len) => { const d = pcm(id).slice(a * SR | 0, (a + len) * SR | 0); let pk = 0; for (const x of d) pk = Math.max(pk, Math.abs(x)); for (let j = 0; j < d.length; j++) d[j] *= 0.8 / pk * Math.min(1, (d.length - j) / (SR * 0.3), j / 60); return d; };
const e1 = env(pcm('370731'), SR / 20), at1 = e1.indexOf(Math.max(...e1)) / 20; index.doors = sprite('doors', [['open', [whole('850566', 0, 4.4)]], ['latch', [whole('370731', Math.max(0, at1 - 0.25), 1.4)]]], 4.6, '72k');
const e2 = env(pcm('466652'), SR / 20), at2 = e2.indexOf(Math.max(...e2)) / 20; index.bell = sprite('bell', [['ring', [whole('466652', Math.max(0, at2 - 0.05), 7)]]], 7, '64k');
let old = {}; try { old = JSON.parse(readFileSync(OUT + 'index.json')); } catch (e) { /* the first time */ }
writeFileSync(OUT + 'index.json', JSON.stringify({ ...old, ...index })); let sum = 0; for (const [n, id, s, L, b] of log) { sum += b; console.log(n.padEnd(10), id.padEnd(7), 'from', s, 's', L.toFixed(1), 's', (b / 1024).toFixed(0), 'KB'); } console.log('total', (sum / 1048576).toFixed(2), 'MB');
