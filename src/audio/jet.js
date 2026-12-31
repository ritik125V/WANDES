// The engine of a jet, at the controls of one: a roar of air, a whine that climbs with the power, a rumble under them. One at a time, in the whole of the sound.
import { A } from './ambience.js';
let J = null;
export function jet(on) {
  if (!A?.ctx || !A.white) return; const c = A.ctx, t = c.currentTime;
  if (!on) { if (!J) return; const q = J; J = null; q.out.gain.setTargetAtTime(0, t, 0.7); setTimeout(() => { for (const n of q.run) try { n.stop(); } catch { } q.out.disconnect(); }, 4000); return; }
  if (J) return; const g = v => { const n = c.createGain(); n.gain.value = v; return n; }, f = (type, hz, q = 0.7) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.Q.value = q; return n; }, loop = b => { const n = c.createBufferSource(); n.buffer = b; n.loop = true; n.start(); return n; };
  const out = g(0), roar = loop(A.white), rf = f('bandpass', 420, 0.5), rg = g(0.2), low = loop(A.brown), lf = f('lowpass', 130), lg = g(0.7), w1 = c.createOscillator(), w2 = c.createOscillator(), wf = f('bandpass', 1800, 3), wg = g(0.012);
  w1.type = w2.type = 'sawtooth'; w1.start(); w2.start(); roar.connect(rf).connect(rg).connect(out); low.connect(lf).connect(lg).connect(out); w1.connect(wf); w2.connect(wf); wf.connect(wg).connect(out); out.connect(A.master); J = { out, rf, rg, lg, w1, w2, wf, wg, run: [roar, low, w1, w2] }; jetSet(0, 0);
}
/** thr: the power, 0..1; speed m/s; dead: hit, and going out */
export function jetSet(thr, speed, dead = false) {
  if (!J) return; const t = A.ctx.currentTime, k = dead ? 0.1 : 0.15 + thr * 0.85, s = (q, v, l = 0.25) => q.setTargetAtTime(v, t, l); s(J.out.gain, 0.16 + k * 0.42 + Math.min(0.12, speed * 0.0012)); s(J.rf.frequency, 260 + k * 900 + speed * 4); s(J.rg.gain, 0.12 + k * 0.5); s(J.lg.gain, 0.3 + k * 0.9);
  const hz = 420 + k * 1050; s(J.w1.frequency, hz, 0.5); s(J.w2.frequency, hz * 1.503, 0.5); s(J.wf.frequency, hz * 1.6, 0.5); s(J.wg.gain, 0.02 - k * 0.008);
}
