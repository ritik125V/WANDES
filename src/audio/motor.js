// A real engine: loops recorded from one old jeep (scripts/sound/arms.mjs), each held at one pitch there, so here they are run
// faster or slower to the revs and faded into one another: ticking over, eased off, and pulling. Kept low and round.
import { engineLoop } from './recorded.js';

export const motorReady = () => !!engineLoop('idle');
const up = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** an engine sounding into dest: { start(), set(rpm, load, speed, rough, lag), stop() } */
export function motor(ctx, dest, { tyres = true } = {}) {
  const t0 = ctx.currentTime, all = ctx.createGain(), body = ctx.createBiquadFilter(), run = ctx.createGain(), L = {}; let stopped = false, drift = 0;
  all.gain.value = 1; run.gain.value = 0; body.type = 'lowpass'; body.Q.value = 0.4; body.frequency.value = 1100; run.connect(body); body.connect(all); all.connect(dest);
  for (const k of ['idle', 'cruise', 'pull', ...(tyres ? ['rough'] : [])]) { const q = engineLoop(k); if (!q) continue; const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = q.buf; n.loop = true; n.loopStart = q.at; n.loopEnd = q.at + q.len; g.gain.value = 0; n.connect(g); g.connect(k === 'rough' ? all : run); n.start(t0, q.at + Math.random() * q.len); L[k] = { n, g, hz: q.hz }; }
  const to = (p, v, lag) => p.setTargetAtTime(v, ctx.currentTime, lag);
  return {
    /** the starter turning, and it catches */
    start() { const q = engineLoop('start'), n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = q.buf; g.gain.value = 0.55; n.connect(g); g.connect(all); n.start(t0 + 0.05, q.at, q.len); run.gain.setValueAtTime(0, t0); run.gain.setValueAtTime(0, t0 + 1.5); run.gain.linearRampToValueAtTime(1, t0 + 2.4); },
    on() { run.gain.value = 1; },
    set(rpm, load, speed, rough, lag = 0.06) {
      if (stopped) return; drift += (Math.random() - 0.5) * 0.004 - drift * 0.03; const f = rpm / 30 * (1 + drift), id = 1 - up(30, 40, f), pull = (1 - id) * up(0.05, 0.6, load);   // (four cylinders, four strokes: two firings a turn; no engine keeps its revs to a hair)
      for (const [k, w] of [['idle', id], ['cruise', 1 - id - pull], ['pull', pull]]) if (L[k]) { to(L[k].g.gain, Math.sqrt(Math.max(0, w)), 0.16); to(L[k].n.playbackRate, Math.min(1.9, Math.max(0.6, f / L[k].hz)), lag); }
      to(body.frequency, 650 + rpm * 0.55 + load * 900, 0.2); to(all.gain, 0.24 + load * 0.1 + rpm / 26000, 0.2);
      if (L.rough) { to(L.rough.g.gain, Math.min(rough ? 0.5 : 0.16, speed * (rough ? 0.045 : 0.01)), 0.2); to(L.rough.n.playbackRate, 0.75 + Math.min(0.5, speed * 0.03), 0.3); }
    },
    stop() { if (stopped) return; stopped = true; const t = ctx.currentTime; for (const k in L) { L[k].n.playbackRate.cancelScheduledValues(t); if (k !== 'rough') L[k].n.playbackRate.setTargetAtTime(0.4, t, 0.25); L[k].n.stop(t + 1.3); } all.gain.cancelScheduledValues(t); all.gain.setTargetAtTime(0, t + 0.12, 0.22); setTimeout(() => all.disconnect(), 1500); },
  };
}
