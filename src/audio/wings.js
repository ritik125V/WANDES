// How the big machines sound, from recordings of real ones (scripts/sound/wings.mjs): a radial engine in an old aeroplane, two of them in the bomber, a fighter's
// jet and its afterburner, the tank's radial with its tracks, the straight eight of the great road car; the air that goes by, and tyres that have let go.
// Loops held at one pitch each, run faster or slower to the revs and faded into one another. One machine at a time: the one you are in.
import { A } from './ambience.js';
import { engineLoop, wantLoops } from './recorded.js';
export const wingsNear = () => { if (A?.ctx) wantLoops('wings'); };
export const wingsReady = () => !!(A?.ctx && engineLoop('propIdle'));
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, cl = (v, a, b) => Math.min(b, Math.max(a, v));
const SETS = { prop: ['propIdle', 'propMid', 'propHigh'], twin: ['propIdle', 'propMid', 'four'], jet: ['jetIdle', 'jetRun', 'jetBurn', 'jetIn'], tank: ['propIdle', 'propMid', 'tracks'], eight: ['idle', 'eight'] };
let C = null, S = null;
const gain = v => { const n = A.ctx.createGain(); n.gain.value = v; return n; }, filt = (type, hz, q = 0.7) => { const n = A.ctx.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.Q.value = q; return n; };
const layer = (k, dest, rate = 1) => { const q = engineLoop(k); if (!q) return null; const n = A.ctx.createBufferSource(), g = gain(0); n.buffer = q.buf; n.loop = true; n.loopStart = q.at; n.loopEnd = q.at + q.len; n.playbackRate.value = rate; n.connect(g).connect(dest); n.start(0, q.at + Math.random() * q.len); return { n, g, hz: q.hz, off: rate }; };
/** start one ('prop', 'twin', 'jet', 'tank', 'eight'), or null: it dies away. warm: it runs already */
export function wings(kind, warm = false) {
  if (C) { const q = C, t = A.ctx.currentTime; C = null; q.out.gain.cancelScheduledValues(t); q.out.gain.setTargetAtTime(0, t + (q.kind === 'jet' ? 0.3 : 0.1), q.kind === 'jet' ? 1.1 : 0.5); for (const l of q.run) { l.n.playbackRate.cancelScheduledValues(t); l.n.playbackRate.setTargetAtTime(0.35, t, q.kind === 'jet' ? 1.6 : 0.7); l.n.stop(t + 5); } setTimeout(() => q.end.disconnect(), 5200); }
  if (!kind || !wingsReady() || !A.master) return false; const t = A.ctx.currentTime, out = gain(1), box = filt('lowpass', 7000, 0.5), run = gain(0), shelf = filt('lowshelf', 160); shelf.gain.value = 3; run.connect(shelf).connect(box).connect(out); const press = A.ctx.createDynamicsCompressor(), end = gain(kind === 'jet' ? 0.62 : 0.8); press.threshold.value = -16; press.knee.value = 10; press.ratio.value = 6; press.attack.value = 0.004; press.release.value = 0.2; out.connect(press).connect(end).connect(A.master); C = { kind, out, end, box, run: [], L: {}, drift: 0, t0: t, rpm: 0 };
  for (const k of SETS[kind]) { const l = layer(k, run); if (l) { C.L[k] = l; C.run.push(l); } } if (kind === 'twin') for (const k of ['propMid', 'propIdle']) { const l = layer(k, run, 1.017); if (l) { C.L[k + '2'] = l; C.run.push(l); } }   // (no two engines ever turn quite alike: they beat)
  const n = A.ctx.createBufferSource(); n.buffer = A.pink; n.loop = true; C.wf = filt('bandpass', 500, 0.45); C.wg = gain(0); n.connect(C.wf).connect(C.wg).connect(out); n.start(0, Math.random()); C.run.push({ n });
  const late = warm ? 0.05 : kind === 'jet' ? 0.3 : kind === 'eight' ? 1.3 : 2.1; run.gain.setValueAtTime(0, t); run.gain.setValueAtTime(0, t + late * 0.7); run.gain.linearRampToValueAtTime(1, t + late + (kind === 'jet' ? 3.5 : 0.6));
  if (!warm) { const q = engineLoop(kind === 'eight' ? 'start' : 'swing'); if (q && kind !== 'jet') { const s = A.ctx.createBufferSource(), g = gain(kind === 'eight' ? 0.4 : 0.6); s.buffer = q.buf; s.connect(g).connect(box); s.start(t + 0.05, q.at, kind === 'eight' ? 2.4 : q.len); } } return true;
}
/** each frame. thr 0..1; rpm, if it has gears; speed m/s; pull: how hard it turns (g, over one); within: heard from the seat; dead: hit, and coughing; slow: near its stall 0..1 */
export function wingsSet({ thr = 0, rpm = 0, speed = 0, pull = 0, within = false, dead = false, slow = 0, top = 40, ground = false }) {
  if (!C) return; const t = A.ctx.currentTime, to = (p, v, l = 0.1) => p.setTargetAtTime(v, t, l), L = C.L, w = (k, v, r, l = 0.14) => { const q = L[k]; if (!q) return; to(q.g.gain, Math.sqrt(Math.max(0, v)), l); to(q.n.playbackRate, cl(r, 0.4, 2.4), 0.09); }; C.drift += (Math.random() - 0.5) * 0.004 - C.drift * 0.03; let air = 0;
  if (C.kind === 'jet') {
    const k = dead ? 0.05 : thr, burn = sm(0.8, 0.97, k), v = speed / 100; C.spool = (C.spool ?? 0) + (k - (C.spool ?? 0)) * 0.03; const s = C.spool;
    w('jetIdle', (0.5 - 0.42 * s) * (within ? 0.35 : 1), 0.82 + s * 0.75 + C.drift); w('jetRun', (0.12 + 0.9 * s) * (within ? 0.4 : 1), 0.72 + s * 0.42 + v * 0.05); w('jetBurn', burn * (within ? 0.55 : 1.5), 0.86 + 0.1 * v + C.drift); w('jetIn', within ? 0.3 + 0.8 * s : 0.05 + 0.2 * v, 0.85 + s * 0.3);
    to(C.box.frequency, within ? 1500 + 900 * s : 5200 + 5000 * s, 0.25); to(C.out.gain, (0.3 + 0.55 * s + 0.35 * burn) * (within ? 0.8 : 1), 0.12); air = v * v * (within ? 0.34 : 0.22);
  } else {
    // (nine cylinders, four strokes: four and a half firings a turn. The propeller is heavy: the revs follow the hand slowly)
    const nine = C.kind !== 'eight', want = rpm || (dead ? 420 + Math.random() * 500 : 790 + 1500 * Math.pow(thr, 0.7) + 420 * Math.min(1.3, speed / top)); C.rpm += (want - C.rpm) * (rpm ? 0.35 : C.rpm ? 0.05 : 1); const f = C.rpm / 60 * (nine ? 4.5 : 4) * (1 + C.drift), load = 0.35 + 0.65 * thr;
    if (nine) { const id = 1 - sm(78, 112, f), hi = sm(C.kind === 'tank' ? 900 : 150, C.kind === 'tank' ? 901 : 172, f), mid = 1 - id - hi; w('propIdle', id, f / 64.6); w('propMid', mid, f / 142);
      if (C.kind === 'twin') { w('propIdle2', id * 0.7, f / 64.6 * 1.017); w('propMid2', mid * 0.8, f / 142 * 1.013); w('four', hi, f / 178); } else w('propHigh', hi, f / 193);
      if (L.tracks) { const v = Math.min(1, speed / 7); w('tracks', v * 1.5, 0.62 + v * 0.5); } }
    else { const id = 1 - sm(48, 78, f); w('idle', id * 0.8, f / 36); w('eight', 1 - id, f / 136); }
    const bright = C.kind === 'eight' ? 420 + C.rpm * 0.3 + load * 900 : 1500 + C.rpm * 0.9 + load * 3400; to(C.box.frequency, within ? bright * 0.45 + 260 : bright, 0.15); to(C.out.gain, (C.kind === 'eight' ? 0.2 + 0.24 * thr + C.rpm / 26000 : 0.34 + 0.4 * thr + C.rpm / 11000) * (within ? 0.85 : 1), 0.12);
    const v = speed / (C.kind === 'eight' ? 45 : 48); air = C.kind === 'tank' ? 0 : v * v * (C.kind === 'eight' ? 0.12 : 0.26);
  }
  // the air: louder with the square of the speed, higher as it goes faster; it tears at the wings in a hard turn, and shakes them near the stall
  const rough = 1 + Math.min(1.6, pull * 0.45) + slow * 1.3 * (0.6 + 0.8 * Math.random()); to(C.wf.frequency, (within ? 260 : 380) + speed * 13 * (within ? 0.6 : 1), 0.2); to(C.wg.gain, Math.min(0.7, air * rough + slow * 0.06 + (ground ? Math.min(0.1, speed * 0.004) : 0)), 0.12);
}
/** tyres that slide: k 0..1; loose: on grass or gravel (no squeal, a tearing) */
export function skid(k, loose = false) {
  if (!A?.ctx || !wingsReady()) return; if (k < 0.02 && !S) return; const t = A.ctx.currentTime;
  if (!S) { const out = gain(0), f = filt('bandpass', 1400, 0.3), l = layer('skid', f), n = A.ctx.createBufferSource(), g = gain(0); n.buffer = A.brown; n.loop = true; n.connect(g).connect(out); n.start(); f.connect(out).connect(A.master); S = { out, l, n, g, quiet: 0 }; }
  S.out.gain.setTargetAtTime(k > 0.02 ? 0.12 + 0.3 * k : 0, t, 0.05); S.l.g.gain.setTargetAtTime(loose ? 0 : 1, t, 0.05); S.g.gain.setTargetAtTime(loose ? 1.4 : 0.15, t, 0.05); S.l.n.playbackRate.setTargetAtTime(0.86 + 0.2 * k, t, 0.1);
  if (k < 0.02) { if (!S.quiet) S.quiet = t; else if (t - S.quiet > 2) { S.l.n.stop(); S.n.stop(); S.out.disconnect(); S = null; } } else S.quiet = 0;
}
/** wheels taking the ground at speed: a chirp and a puff */
export function chirp(v = 1) { const q = A?.ctx && engineLoop('skid'); if (!q) return; const t = A.ctx.currentTime; for (const d of [0, 0.09]) { const n = A.ctx.createBufferSource(), g = gain(0); n.buffer = q.buf; n.playbackRate.value = 1.25 + d; g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.3 * v, t + d + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.24); n.connect(g).connect(A.master); n.start(t + d, q.at + 0.1, 0.3); } }
export const wingsTell = () => C && { kind: C.kind, rpm: Math.round(C.rpm), gains: Object.fromEntries(Object.entries(C.L).map(([k, l]) => [k, +l.g.gain.value.toFixed(2)])), out: +C.out.gain.value.toFixed(2), air: +C.wg.gain.value.toFixed(2) };   // (for the tests)
