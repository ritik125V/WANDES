// The sounds of what flies and of the great road car: node scripts/sound/wings.mjs  (after arms.mjs; adds to its index)
// All CC0, from Freesound (team/ASSETS.md): old film-studio recordings of real machines. Loops held at one pitch each, as the jeep's are:
//   prop*   a nine-cylinder radial ticking over (862 a minute), another climbing and flat out; jet*  a fighter taxiing, running up, its afterburner, and from within
//   eight   a big car at 2040 a minute;  tracks  a medium tank going by;  skid  tyres let go on a dry road;  swing  a transport's engine being started
import { readFileSync, writeFileSync } from 'node:fs'; import { OUT, SR, pcm, press, cut, follow, loop } from './lib.mjs';
const PAD = 0.12 * SR | 0, at = {}, all = []; let n = 0;
const s = (d, a, b) => d.slice(a * SR | 0, b * SR | 0), taxi = pcm('329615.mp3', 'highpass=f=28'), dive = pcm('437748.mp3', 'highpass=f=30'), four = pcm('437863.mp3', 'highpass=f=30'), jet = pcm('104883.mp3', 'highpass=f=30'), run = pcm('322178.mp3', 'highpass=f=30'), inside = pcm('437922.mp3', 'highpass=f=24'), car = pcm('481726.mp3', 'highpass=f=24'), tank = pcm('438120.mp3', 'highpass=f=26'), tyre = pcm('76804.mp3', 'highpass=f=350');
const parts = [
  ['propIdle', loop(follow(taxi, 97, 106.5, 86.4, 86.1), 64.6, 1), 64.6], ['propMid', loop(follow(dive, 19, 29, 135.5, 142), 142, 1), 142], ['propHigh', loop(follow(dive, 37, 46.5, 184, 193), 193, 1), 193], ['four', loop(s(four, 6, 14.5), 209, 0.8), 209],
  ['jetIdle', loop(s(jet, 0.3, 5.6), 40, 0.8), 0], ['jetRun', loop(s(run, 20, 28.5), 40, 1), 0], ['jetBurn', loop(s(jet, 22, 30.5), 40, 1), 0], ['jetIn', loop(s(inside, 20, 28.5), 40, 1), 0],
  ['eight', loop(follow(car, 2, 17, 202, 204), 136, 1), 136], ['tracks', loop(s(tank, 42, 51), 132, 0.9), 132], ['skid', loop(s(tyre, 7.7, 9.25), 40, 0.3), 0]];
for (const [k, d, hz] of parts) { at[k] = [(n + PAD) / SR, d.length / SR, hz]; const o = new Float32Array(d.length + 2 * PAD); o.set(d.slice(-PAD)); o.set(d, PAD); o.set(d.slice(0, PAD), PAD + d.length); all.push(o); n += o.length; }
{ const st = cut(pcm('437835.mp3', 'highpass=f=40'), 21.5, 5.5, { top: 0.75, out: 1.6 }); at.swing = [n / SR, 5.5, 0]; all.push(st); n += st.length; }
const d = new Float32Array(n + SR / 10 | 0); let i = 0; for (const o of all) { d.set(o, i); i += o.length; } press(d, 'wings', '80k');
const index = JSON.parse(readFileSync(OUT + 'index.json')); index.wings = { loops: at, wait: true }; writeFileSync(OUT + 'index.json', JSON.stringify(index));
