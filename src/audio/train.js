// How a train sounds: the engine's four beats to a turn of the wheels, or the diesels' drone; the wheels on the rails and over their joints; the whistle or the
// two-toned horn; the bell at a crossing. One train is heard at a time, the nearest; where it is, and how far, is told every frame (railway.js).
import { A } from './ambience.js';
let T = null, bellT = 0;
const gain = v => { const n = A.ctx.createGain(); n.gain.value = v; return n; }, filt = (type, hz, q = 0.7) => { const n = A.ctx.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.Q.value = q; return n; }, loop = b => { const n = A.ctx.createBufferSource(); n.buffer = b; n.loop = true; n.start(0, Math.random() * 2); return n; };
export function trainSound(on) {
  if (!A.ctx || !A.white || !A.master) return; if (!on) { if (!T) return; const q = T; T = null; q.out.gain.setTargetAtTime(0, A.ctx.currentTime, 0.3); setTimeout(() => { for (const n of q.run) try { n.stop(); } catch { } q.pan.disconnect(); }, 1500); return; } if (T) return;
  const out = gain(0), far = filt('lowpass', 9000), pan = A.ctx.createStereoPanner(), roll = loop(A.brown), rf = filt('lowpass', 210), rg = gain(0), hiss = loop(A.white), hf = filt('highpass', 3200), hg = gain(0), d1 = A.ctx.createOscillator(), d2 = A.ctx.createOscillator(), df = filt('lowpass', 260, 1.4), dg = gain(0);
  d1.type = d2.type = 'sawtooth'; d1.start(); d2.start(); roll.connect(rf).connect(rg).connect(out); hiss.connect(hf).connect(hg).connect(out); d1.connect(df); d2.connect(df); df.connect(dg).connect(out); out.connect(far).connect(pan).connect(A.master); T = { out, far, pan, rg, rf, hg, d1, d2, dg, df, run: [roll, hiss, d1, d2] };
}
/** v: metres a second; loud: 0..1 by how far; side: -1 left .. 1 right; within: you sit in it; dark: in a tunnel; pull: how hard it works, 0..1 */
export function trainSet({ v, loud, side, within, dark, pull, diesel }) {
  if (!T) return; const t = A.ctx.currentTime, s = (q, x, l = 0.1) => q.setTargetAtTime(x, t, l), k = Math.min(1, v / 16); s(T.out.gain, loud * (dark ? 1.25 : 1)); s(T.pan.pan, within ? 0 : side * 0.8); s(T.far.frequency, within ? (dark ? 1500 : 2300) : 500 + loud * 9500); s(T.rg.gain, k * (within ? 1.1 : 0.8)); s(T.rf.frequency, 130 + k * 260 + (dark ? 140 : 0));
  s(T.hg.gain, diesel ? 0 : v < 0.5 ? 0.035 : 0.008 + 0.012 * pull); const hz = diesel ? 34 + pull * 26 + k * 8 : 20; s(T.d1.frequency, hz, 0.5); s(T.d2.frequency, hz * 1.51, 0.5); s(T.df.frequency, 180 + pull * 260); s(T.dg.gain, diesel ? 0.2 + pull * 0.24 : 0);
}
const burst = (buf, hz, q, g, len, type = 'bandpass', rate = 1) => { if (!T) return; const t = A.ctx.currentTime, n = A.ctx.createBufferSource(), f = filt(type, hz, q), a = gain(0); n.buffer = buf; n.playbackRate.value = rate; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.012); a.gain.exponentialRampToValueAtTime(0.0008, t + len); n.connect(f).connect(a).connect(T.out); n.start(t, Math.random() * 1.5); n.stop(t + len + 0.03); };
/** one beat of the engine: short and sharp when it works hard, a soft breath when it only rolls */
export const chuff = (pull, v, first) => { burst(A.white, 420 + pull * 420 + (first ? 60 : 0), 0.8, (0.12 + pull * 0.42) * (first ? 1.15 : 1), Math.max(0.07, 0.34 - v * 0.012)); burst(A.brown, 120, 0.7, 0.3 + pull * 0.7, 0.2, 'lowpass'); };
/** a wheel over a joint in the rail */
export const clack = (g = 0.12) => { burst(A.white, 900, 1.6, g, 0.045); burst(A.brown, 190, 1, g * 3, 0.08, 'lowpass'); };
/** the whistle, or the diesel's horn: one long, or as a tune of lengths */
export function whistle(diesel, lens = [1.4]) {
  if (!T) return; let t = A.ctx.currentTime + 0.02; lens.forEach((l, n) => { for (const hz of diesel ? [n % 2 ? 311 : 370, (n % 2 ? 311 : 370) * 1.003] : [587, 740, 880, 1109]) { const o = A.ctx.createOscillator(), a = gain(0), f = filt('lowpass', diesel ? 1500 : 3800); o.type = diesel ? 'sawtooth' : 'triangle'; o.frequency.setValueAtTime(hz * (diesel ? 1 : 0.94), t); o.frequency.linearRampToValueAtTime(hz, t + 0.12); if (!diesel) o.frequency.linearRampToValueAtTime(hz * 0.97, t + l + 0.1); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(diesel ? 0.12 : 0.085, t + 0.07); a.gain.setValueAtTime(diesel ? 0.12 : 0.085, t + l); a.gain.exponentialRampToValueAtTime(0.001, t + l + 0.28); o.connect(f).connect(a).connect(T.out); o.start(t); o.stop(t + l + 0.32); }
    if (!diesel) { const n = A.ctx.createBufferSource(), f = filt('bandpass', 2400, 1.2), a = gain(0); n.buffer = A.white; n.loop = true; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(0.07, t + 0.05); a.gain.setValueAtTime(0.07, t + l); a.gain.exponentialRampToValueAtTime(0.001, t + l + 0.3); n.connect(f).connect(a).connect(T.out); n.start(t); n.stop(t + l + 0.34); } t += l + (diesel ? 0.04 : 0.24); });
}
/** the bell of a level crossing; loud 0..1 */
export function bell(loud, now) { if (!A.ctx || !A.master || now - bellT < 0.52 || loud < 0.02) return; bellT = now; const t = A.ctx.currentTime; for (const [hz, g] of [[1180, 0.05], [2390, 0.03], [3520, 0.014]]) { const o = A.ctx.createOscillator(), a = gain(0); o.frequency.value = hz; a.gain.setValueAtTime(g * loud, t); a.gain.exponentialRampToValueAtTime(0.0004, t + 0.7); o.connect(a).connect(A.master); o.start(t); o.stop(t + 0.72); } }
