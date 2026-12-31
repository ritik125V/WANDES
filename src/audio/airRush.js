// The air past somebody who falls: a roar that grows with the square of the speed; and the clap of a parachute as it fills.
import { A, thud } from './ambience.js';
export { bodyFall } from './ambience.js';
let n = null, g = null, f = null;
export function airRush(k) {
  if (!A?.ctx || !A.pink || !A.master) return; const t = A.ctx.currentTime;
  if (!n) { if (k <= 0.01) return; n = A.ctx.createBufferSource(); n.buffer = A.pink; n.loop = true; f = A.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.5; g = A.ctx.createGain(); g.gain.value = 0; n.connect(f).connect(g).connect(A.master); n.start(0, Math.random()); }
  g.gain.setTargetAtTime(Math.min(0.75, k * k * 0.62) * (0.85 + 0.3 * Math.random()), t, k > 0.01 ? 0.12 : 0.05); f.frequency.setTargetAtTime(260 + 720 * Math.min(1.4, k), t, 0.15); if (k <= 0.01) { const q = n; n = null; q.stop(t + 0.6); }
}
export function whump(k) {
  if (!A?.ctx || !A.pink || !A.master) return; thud(0.5 * k); const t = A.ctx.currentTime, s = A.ctx.createBufferSource(), e = A.ctx.createGain(), q = A.ctx.createBiquadFilter(); s.buffer = A.pink; s.loop = true; q.type = 'lowpass'; q.frequency.setValueAtTime(2600, t); q.frequency.exponentialRampToValueAtTime(240, t + 0.5); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.75 * k, t + 0.03); e.gain.exponentialRampToValueAtTime(0.001, t + 0.7); s.connect(q).connect(e).connect(A.master); s.start(t, Math.random()); s.stop(t + 0.75);
}
