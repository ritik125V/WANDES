// The recorded shots, the handling of the guns, and the engine: node scripts/sound/arms.mjs  (after make.mjs; adds to its index)
// From assets_src/p5/sound: guns/*.wav (The Free Firearm Sound Library, CC0) and Freesound previews (CC0); list in team/ASSETS.md.
//   guns    single shots, close by; and the same shots from further off, for their tail
//   works   a cylinder, a bolt, a break-open barrel, shells going in
//   engine  loops, each brought to one steady pitch first (so that in the game they can follow the revs), with a little of
//           themselves before and after, so the coder's silence at a file's ends never comes into the loop; and the starter
import { readFileSync, writeFileSync } from 'node:fs'; import { OUT, SR, pcm, press, peakOf, cut, steady, loop } from './lib.mjs';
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
// (all of it one jeep, a 1965 CJ5, recorded close and loud: ticking over, eased off, pulling. An old car stood in for the first and
// the last, from a recording so faint that its hiss came up with it, and two engines fading into each other sounded like neither)
{ const car = pcm('573177.mp3', 'highpass=f=22'), jeep = pcm('234902.mp3', 'highpass=f=24,equalizer=f=60:t=q:w=1:g=-3,equalizer=f=210:t=q:w=0.8:g=3,lowpass=f=6500'), track = pcm('451044.mp3', 'highpass=f=70,lowpass=f=2600'), PAD = 0.12 * SR | 0, parts = [
    ['idle', loop(steady(jeep, 5, 7.9, 30, 42, 36), 36), 36], ['cruise', loop(steady(jeep, 25, 37.5, 33, 44, 38), 38), 38], ['pull', loop(steady(jeep, 16.6, 21.4, 38, 54, 48), 48), 48], ['rough', loop(track.slice(45 * SR, 55 * SR), 40, 0.8), 0]], at = {}, all = []; let n = 0;
  for (const [k, d, hz] of parts) { at[k] = [(n + PAD) / SR, d.length / SR, hz]; const o = new Float32Array(d.length + 2 * PAD); o.set(d.slice(-PAD)); o.set(d, PAD); o.set(d.slice(0, PAD), PAD + d.length); all.push(o); n += o.length; }
  const st = cut(car, 1.9, 3.0, { top: 0.7, out: 0.8 }); at.start = [n / SR, 3.0, 0]; all.push(st); n += st.length; const d = new Float32Array(n + SR / 10 | 0); let i = 0; for (const o of all) { d.set(o, i); i += o.length; } press(d, 'engine', '80k'); index.engine = { loops: at }; }
writeFileSync(OUT + 'index.json', JSON.stringify(index));
