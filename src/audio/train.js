// How a train sounds, from recordings of real engines (scripts/sound/train.mjs), each beat by itself so that it falls with the turn of the wheels: four to a turn;
// the rush of one that goes fast, the breath of one that stands; the wheels on the rails and over their joints, loose trucks that knock together; the whistle; the
// bell at a crossing. Until the recordings have come, all of it is made here. One train is heard at a time, the nearest; where it is, and how far, is told every frame (railway.js).
import { A } from './ambience.js';
import { engineLoop, wantLoops } from './recorded.js';
let T = null, bellT = 0;
const gain = v => { const n = A.ctx.createGain(); n.gain.value = v; return n; }, filt = (type, hz, q = 0.7) => { const n = A.ctx.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.Q.value = q; return n; }, loop = b => { const n = A.ctx.createBufferSource(); n.buffer = b; n.loop = true; n.start(0, Math.random() * 2); return n; };
export function trainSound(on) {
  if (!A.ctx || !A.white || !A.master) return; if (!on) { if (!T) return; const q = T; T = null; q.out.gain.setTargetAtTime(0, A.ctx.currentTime, 0.3); setTimeout(() => { for (const n of q.live) try { n.stop(); } catch { } q.pan.disconnect(); }, 1500); return; } wantLoops('train'); if (T) return;
  const out = gain(0), far = filt('lowpass', 9000), pan = A.ctx.createStereoPanner(), roll = loop(A.brown), rf = filt('lowpass', 210), rg = gain(0), hiss = loop(A.white), hf = filt('highpass', 3200), hg = gain(0);
  roll.connect(rf).connect(rg).connect(out); hiss.connect(hf).connect(hg).connect(out); out.connect(far).connect(pan).connect(A.master); T = { out, far, pan, rg, rf, hg, live: [roll, hiss] };
}
// (the two loops, joined in when they have come)
function real() { for (const k of ['run', 'stand']) if (!T[k]) { const q = engineLoop(k); if (!q) continue; const n = A.ctx.createBufferSource(), g = gain(0); n.buffer = q.buf; n.loop = true; n.loopStart = q.at; n.loopEnd = q.at + q.len; n.connect(g).connect(T.out); n.start(0, q.at + Math.random() * q.len * 0.9); T[k] = { n, g }; T.live.push(n); } }
/** v: metres a second; loud: 0..1 by how far; side: -1 left .. 1 right; within: you sit in it; dark: in a tunnel; pull: how hard it works, 0..1 */
export function trainSet({ v, loud, side, within, dark, pull }) {
  if (!T) return; const t = A.ctx.currentTime, s = (q, x, l = 0.1) => q.setTargetAtTime(x, t, l), k = Math.min(1, v / 16); real(); s(T.out.gain, loud * (dark ? 1.25 : 1)); s(T.pan.pan, within ? 0 : side * 0.8); s(T.far.frequency, within ? (dark ? 1500 : 2300) : 500 + loud * 9500); s(T.rg.gain, k * (within ? 1.1 : 0.8)); s(T.rf.frequency, 130 + k * 260 + (dark ? 140 : 0));
  s(T.hg.gain, v < 0.5 ? 0.035 : 0.008 + 0.012 * pull); if (T.stand) s(T.stand.g.gain, 0.55 * Math.max(0, 1 - v / 4), 0.5); if (T.run) { s(T.run.g.gain, 0.5 * Math.max(0, k - 0.25) * (0.5 + 0.6 * pull), 0.4); s(T.run.n.playbackRate, 0.72 + 0.34 * k, 0.3); }
}
const burst = (buf, hz, q, g, len, type = 'bandpass', rate = 1) => { if (!T) return; const t = A.ctx.currentTime, n = A.ctx.createBufferSource(), f = filt(type, hz, q), a = gain(0); n.buffer = buf; n.playbackRate.value = rate; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.012); a.gain.exponentialRampToValueAtTime(0.0008, t + len); n.connect(f).connect(a).connect(T.out); n.start(t, Math.random() * 1.5); n.stop(t + len + 0.03); };
const play = (k, g, rate = 1, at = 0) => { const q = T && engineLoop(k); if (!q) return 0; const n = A.ctx.createBufferSource(), a = gain(g); n.buffer = q.buf; n.playbackRate.value = rate; n.connect(a).connect(T.out); n.start(A.ctx.currentTime + 0.005 + at, q.at, q.len); n.onended = () => a.disconnect(); return q.len / rate; };
/** one beat of the engine: heavy when it works hard and slowly, light when it only rolls or runs fast. deep: the big black one */
export const chuff = (pull, v, first, deep) => {
  const n = Math.min(7, Math.max(0, Math.round(v * 0.42 + (1 - pull) * 1.6 + (Math.random() - 0.5) * 1.6))), g = (0.3 + pull * 0.75) * (first ? 1.18 : 1) * (0.94 + Math.random() * 0.12) * (1 - Math.min(0.35, v / 50));
  if (play('chuff' + n, g, (deep ? 0.84 : 1) * (0.97 + Math.random() * 0.06))) { burst(A.brown, 95, 0.7, 0.2 + pull * 0.6, 0.18, 'lowpass'); return; }
  burst(A.white, 420 + pull * 420 + (first ? 60 : 0), 0.8, (0.12 + pull * 0.42) * (first ? 1.15 : 1), Math.max(0.07, 0.34 - v * 0.012)); burst(A.brown, 120, 0.7, 0.3 + pull * 0.7, 0.2, 'lowpass');
};
/** the couplings of the trucks: they run up on one another, or are pulled out straight, one after the next */
export const knock = (n, g = 0.3) => { for (let i = 0; i < n; i++) setTimeout(() => { burst(A.white, 1500 + Math.random() * 500, 3.5, g * (1 - i / n * 0.6), 0.09); burst(A.white, 640, 5, g * 0.9 * (1 - i / n * 0.6), 0.16); burst(A.brown, 150, 1, g * 1.6, 0.12, 'lowpass'); }, i * (95 + Math.random() * 50)); };
/** a wheel over a joint in the rail */
export const clack = (g = 0.12) => { burst(A.white, 900, 1.6, g, 0.045); burst(A.brown, 190, 1, g * 3, 0.08, 'lowpass'); };
/** the whistle: one long, or as a tune of lengths (s). deep: the black engine's */
export function whistle(deep, lens = [1.4]) {
  if (!T) return; let at = 0; const t0 = A.ctx.currentTime + 0.02;
  if (engineLoop('whistle0')) { for (const l of lens) { const k = l < 0.6 ? 'whistle1' : deep ? 'whistle2' : 'whistle0', len = play(k, deep ? 0.75 : 0.6, l < 0.6 && deep ? 0.8 : 1, at); at += Math.min(len, Math.max(0.5, l * 1.7)) + 0.12; } return; }
  let t = t0; for (const l of lens) { for (const hz of [587, 740, 880, 1109]) { const o = A.ctx.createOscillator(), a = gain(0), f = filt('lowpass', 3800), h = hz * (deep ? 0.72 : 1); o.type = 'triangle'; o.frequency.setValueAtTime(h * 0.94, t); o.frequency.linearRampToValueAtTime(h, t + 0.12); o.frequency.linearRampToValueAtTime(h * 0.97, t + l + 0.1); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(0.085, t + 0.07); a.gain.setValueAtTime(0.085, t + l); a.gain.exponentialRampToValueAtTime(0.0005, t + l + 0.3); o.connect(f).connect(a).connect(T.out); o.start(t); o.stop(t + l + 0.34); } t += l + 0.24; }
}
/** the bell of a level crossing; loud 0..1 */
export function bell(loud, now) { if (!A.ctx || !A.master || now - bellT < 0.52 || loud < 0.02) return; bellT = now; const t = A.ctx.currentTime; for (const [hz, g] of [[1180, 0.05], [2390, 0.03], [3520, 0.014]]) { const o = A.ctx.createOscillator(), a = gain(0); o.frequency.value = hz; a.gain.setValueAtTime(g * loud, t); a.gain.exponentialRampToValueAtTime(0.0004, t + 0.7); o.connect(a).connect(A.master); o.start(t); o.stop(t + 0.72); } }
