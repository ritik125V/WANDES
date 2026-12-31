// The sounds of the steam trains: node scripts/sound/train.mjs  (after wings.mjs; adds to its index)
// All CC0, from Freesound (team/ASSETS.md): real engines.
//   chuff0-7  single beats of an engine leaving a station, the first ones heavy and slow, the last light;  run  one going fast;  stand  one that stands under steam
//   whistle0  long;  whistle1  two short;  whistle2  a deep one, for the coal train
import { readFileSync, writeFileSync } from 'node:fs'; import { OUT, SR, pcm, press, cut, loop } from './lib.mjs';
const PAD = 0.12 * SR | 0, at = {}, all = []; let n = 0; const s = (d, a, b) => d.slice(a * SR | 0, b * SR | 0);
const go = pcm('125211.mp3', 'highpass=f=45'), fast = pcm('675312.mp3', 'highpass=f=40'), still = pcm('558259.mp3', 'highpass=f=60'), w0 = pcm('71778.mp3', 'highpass=f=200'), w1 = pcm('407394.mp3', 'highpass=f=250'), w2 = pcm('188240.mp3', 'highpass=f=120');
for (const [k, d] of [['run', loop(s(fast, 1, 11), 40, 0.9)], ['stand', loop(s(still, 0.4, 7.2), 40, 0.8)]]) { at[k] = [(n + PAD) / SR, d.length / SR, 0]; const o = new Float32Array(d.length + 2 * PAD); o.set(d.slice(-PAD)); o.set(d, PAD); o.set(d.slice(0, PAD), PAD + d.length); all.push(o); n += o.length; }
const one = (k, d, a, len, o) => { const q = cut(d, a, len, o); at[k] = [n / SR, len, 0]; all.push(q, new Float32Array(PAD)); n += q.length + PAD; };
[[46.52, 0.8], [47.48, 0.72], [48.3, 0.7], [49.1, 0.65], [50.52, 0.55], [51.74, 0.52], [54.46, 0.44], [56.8, 0.38]].forEach(([a, l], i) => one('chuff' + i, go, a, l, { top: 0.8, out: l * 0.45 }));
one('whistle0', w0, 0.35, 2.75, { top: 0.7, out: 0.4 }); one('whistle1', w1, 4.76, 0.75, { top: 0.7, out: 0.15 }); one('whistle2', w2, 0, 3.7, { top: 0.7, out: 0.5 });
const d = new Float32Array(n + SR / 10 | 0); let i = 0; for (const o of all) { d.set(o, i); i += o.length; } press(d, 'train', '80k');
const index = JSON.parse(readFileSync(OUT + 'index.json')); index.train = { loops: at, wait: true }; writeFileSync(OUT + 'index.json', JSON.stringify(index));
