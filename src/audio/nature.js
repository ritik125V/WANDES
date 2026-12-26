// Fire, water, rain and storms, each where it is. The noise they are made of comes from ambience.js (A.white, A.pink, A.brown).
//   fires, eaves   places (space.js), built when you are near
//   the lake       laps at the nearest bit of shore
//   rain           what it falls on about you: open ground, leaves, stones and roofs, water; and four curtains, each as loud
//                  as it rains out there, so a shower is heard coming, from the side it comes from
//   thunder        from the place of the strike, late by its distance; a crack and a long roll near, a low murmur far off
import { clamp, sm } from '../core/math.js';
import { hold, place, distTo, space } from './space.js';
import { clap, KIND } from './acoustics.js';
let A = null; const N = {}, due = [];
const f_ = (type, hz, q = 0.7) => { const b = A.ctx.createBiquadFilter(); b.type = type; b.frequency.value = hz; b.Q.value = q; return b; }, g_ = v => { const g = A.ctx.createGain(); g.gain.value = v; return g; };
const loop = (b, rate = 1) => { const s = A.ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * 2); return s; }, run = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n.at(-1); };
// a few seconds of single events (crackles, drips), made once and looped: far cheaper than making each as it is heard
function sprinkle(sec, n, fn) { const r = A.ctx.sampleRate, b = A.ctx.createBuffer(1, r * sec, r), d = b.getChannelData(0); for (let i = 0; i < n; i++) fn(d, Math.random() * d.length | 0, r); return b; }
const put = (d, at, len, fn) => { for (let i = 0; i < len; i++) d[(at + i) % d.length] += fn(i); };
export function startNature(a, low = false) {
  A = a; N.low = low; due.length = 0;
  N.crackle = sprinkle(7, 90, (d, at, r) => { const v = Math.pow(Math.random(), 2.4) * 0.8, l = r * (0.002 + Math.random() * 0.006) | 0; put(d, at, l * 4, i => (Math.random() * 2 - 1) * v * Math.exp(-i / l)); });
  N.drip = sprinkle(5, 46, (d, at, r) => { const hz = 900 + Math.random() * 1900, v = 0.08 + Math.random() * 0.25, l = r * (0.006 + Math.random() * 0.012); put(d, at, l * 5 | 0, i => Math.sin(i / r * 6.283 * hz * (1 + i / r * 9)) * v * Math.exp(-i / l)); });
  N.patter = sprinkle(4, 900, (d, at, r) => { const v = 0.05 + Math.random() * 0.16, l = r * (0.0008 + Math.random() * 0.002); put(d, at, l * 5 | 0, i => (Math.random() * 2 - 1) * v * Math.exp(-i / l)); });
  // the rain about you, by what it falls on
  N.wet = {}; const surf = (k, src, ...chain) => { const g = g_(0); run(src, ...chain, g, A.open); N.wet[k] = g; };
  surf('ground', loop(A.white, 0.8), f_('highpass', 700), f_('lowpass', 4200)); surf('leaves', loop(A.pink, 1.1), f_('bandpass', 2600, 0.5)); surf('stone', loop(N.patter), f_('highpass', 900)); surf('water', loop(N.patter, 0.72), f_('bandpass', 1500, 0.8)); surf('low', loop(A.pink, 0.6), f_('lowpass', 420));
  N.side = low ? [] : [0, 1, 2, 3].map(i => ({ a: i * Math.PI / 2, at: { x: 0, y: 0, z: 0 }, v: 0, h: null }));
  N.lakeAt = { x: 0, y: -999, z: 0 }; N.lakeV = 0; place(N.lakeAt, 'lap', (c, to) => { const s = loop(A.brown, 1.4), sw = c.createOscillator(), sg = g_(0.35), g = g_(0.6); sw.frequency.value = 0.19; run(sw, sg); sg.connect(g.gain); sw.start(); run(s, f_('lowpass', 560), g, to); return { stop() { s.stop(); sw.stop(); } }; }, { vol: () => N.lakeV });
}
/** a wood fire: the crackle, and the low breath of it under */
export const fireAt = (at, size = 1) => place(at, 'fire', (c, to) => { const a = loop(N.crackle, 0.9 + Math.random() * 0.2), b = loop(A.brown, 1.5); run(a, f_('highpass', 500), g_(0.4 * size), to); run(b, f_('bandpass', 230, 0.8), g_(0.42 * size), to); return { stop() { a.stop(); b.stop(); } }; }, { rev: 0.15, vol: 0.55 });
/** somebody else's jeep: silent until it is driven; its note follows its speed, and bends as it passes you */
export function motorAt(j) {
  const at = { f: j.pos, dy: 0.9 }; let lx = j.pos.x, lz = j.pos.z, lt = 0, sp = 0, bend = 1;
  place(at, 'motor', (c, to, ch) => {
    const lp = f_('lowpass', 400), o = [1, 2.01, 0.5].map((k, i) => { const q = c.createOscillator(); q.type = ['sawtooth', 'square', 'sine'][i]; run(q, g_([0.3, 0.05, 0.6][i]), lp); q.start(); return [q, k]; }), tyre = loop(A.pink), tg = g_(0); run(lp, to); run(tyre, f_('lowpass', 900), tg, to); ch.rate = (r, now) => { bend = r; set(now); };
    const set = now => { const hz = (27 + sp * 5.2) * bend; for (const [q, k] of o) q.frequency.setTargetAtTime(hz * k, now, 0.08); lp.frequency.setTargetAtTime(260 + sp * 26, now, 0.1); tg.gain.setTargetAtTime(Math.min(0.25, sp * 0.015), now, 0.2); };
    return { stop() { ch.rate = null; o.forEach(([q]) => q.stop()); tyre.stop(); }, tick() { const now = c.currentTime, d = Math.hypot(j.pos.x - lx, j.pos.z - lz); if (now > lt) sp += (Math.min(32, d / (now - lt)) - sp) * 0.5; lx = j.pos.x; lz = j.pos.z; lt = now; } };
  }, { vol: () => j.remote != null ? 0.3 : 0 });
}
let eavesV = 0;
/** water off a roof's edge, while it rains and a little after */
export const eavesAt = at => place(at, 'eaves', (c, to) => { const a = loop(N.drip, 0.85 + Math.random() * 0.3), b = loop(N.patter, 0.9); run(a, g_(0.5), to); run(b, f_('bandpass', 1900, 0.6), g_(0.35), to); return { stop() { a.stop(); b.stop(); } }; }, { vol: () => eavesV });

/** each frame. w: { rain (0..1, wet not snow), soaked, gust, trees, village, inside, rainAt(x, z), lake: { d, x, y, z }, player } */
export function natureTick(now, dt, w) {
  const set = (p, v, t = 1) => p.setTargetAtTime(v, now, t), k = w.rain * (0.8 + 0.2 * w.gust), P = w.player.pos, wat = 1 - sm(4, 26, w.lakeD), tr = clamp(w.trees * 1.3, 0, 1) * (1 - wat), st = Math.max(w.village, w.onStone ? 0.8 : 0) * (1 - wat);
  set(N.wet.ground.gain, 0.075 * k * (1 - 0.5 * tr) * (1 - 0.6 * wat)); set(N.wet.leaves.gain, 0.2 * k * tr); set(N.wet.stone.gain, 0.34 * k * st); set(N.wet.water.gain, 0.42 * k * wat); set(N.wet.low.gain, 0.14 * k * k, 1.5);
  eavesV = 0.6 * clamp(Math.max(k * 1.4, w.soaked > 0.6 ? 0.25 : 0), 0, 1);
  N.lakeV = 0.5; if (w.lakeD < 80) Object.assign(N.lakeAt, w.lake);
  if (now > (N.sideT || 0)) {
    N.sideT = now + 0.5;
    for (const s of N.side) {
      s.at.x = P.x + Math.cos(s.a) * 120; s.at.z = P.z + Math.sin(s.a) * 120; s.at.y = P.y + 4; const v = Math.max(0, w.rainAt(s.at.x, s.at.z) - 0.55 * w.rain) * (1 - 0.7 * w.inside);
      if (v > 0.03 && !s.h) { const h = hold(s.at, 0.1, 'curtain'); if (h.chain) { s.src = loop(A.pink, 0.8); s.g = g_(0); run(s.src, f_('bandpass', 620, 0.4), s.g, h.in); s.h = h; } }
      if (s.h) { set(s.g.gain, v * 0.3, 1.2); if (v < 0.01) { const { h, src } = s; s.h = null; h.close(4); setTimeout(() => src.stop(), 4000); } }
    }
  }
  for (let i = due.length - 1; i >= 0; i--) if (now >= due[i].t - 0.03) { roll(due[i], now); due.splice(i, 1); }
}
/** a strike at { x, y, z }: its thunder is on its way. (Where you are when it comes is what counts, so it is made then) */
export function thunder(at, strength = 1) { if (!A?.ctx || A.ctx.state !== 'running') return; const d = distTo(at); if (d < KIND.thunder.max && due.length < 6) due.push({ at: { ...at }, d, strength, t: A.ctx.currentTime + clap(d).delay }); return d; }
export const thunderDue = () => due.map(d => ({ d: d.d, t: d.t }));
function roll(s, now) {
  const d = distTo(s.at), c = clap(d), t = now + 0.02, dx = s.at.x - space.ears.x, dz = s.at.z - space.ears.z, l = Math.hypot(dx, dz) || 1, n = N.low ? 1 : 3;
  for (let i = 0; i < n; i++) {   // the channel is a kilometre long: its far ends are heard later, and from a little to each side
    const off = i ? (i === 1 ? 1 : -1) * (90 + Math.random() * 200) : 0, at = { x: s.at.x - dz / l * off, y: s.at.y, z: s.at.z + dx / l * off }, late = i ? 0.25 + Math.abs(off) / 600 + Math.random() * 0.6 : 0, len = c.len * (i ? 0.8 : 1), h = hold(at, 0.55, 'thunder'); if (!h.chain) return;
    const src = A.ctx.createBufferSource(), lp = f_('lowpass', c.top), g = g_(0), pk = 0.85 * s.strength * (i ? 0.5 : 1), t0 = t + late; src.buffer = A.brown; src.loop = true; src.playbackRate.value = 0.5 + Math.random() * 0.25;
    lp.frequency.setValueAtTime(c.top, t0); lp.frequency.exponentialRampToValueAtTime(75, t0 + len * 0.8);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(pk, t0 + 0.03 + (1 - c.near) * 1.1);
    for (let q = 1, m = 3 + (len | 0); q < m; q++) g.gain.linearRampToValueAtTime(pk * (0.25 + Math.random() * 0.75) * (1 - q / m), t0 + (0.12 + 0.8 * q / m) * len);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + len); run(src, lp, g, h.in); src.start(t0, Math.random() * 3); src.stop(t0 + len + 0.1); src.onended = () => h.close(0.1);
    if (!i && c.near > 0.25) for (let q = 0, m = 2 + (c.near * 4 | 0); q < m; q++) {   // the tearing of the air, close to
      const w = A.ctx.createBufferSource(), hp = f_('highpass', 500 + 900 * c.near), e = g_(0), a = t + q * (0.03 + Math.random() * 0.06); w.buffer = A.white; e.gain.setValueAtTime(0.0001, a); e.gain.linearRampToValueAtTime(0.5 * c.near * s.strength * (q ? 0.6 : 1), a + 0.004); e.gain.exponentialRampToValueAtTime(0.0001, a + 0.09 + 0.3 * Math.random()); run(w, hp, e, h.in); w.start(a, Math.random() * 2); w.stop(a + 0.5);
    }
  }
}
/** a shot in the open: the crack, the thump under it, and what the hills send back (the valley's own answer does the rest) */
export function gunshot(at, vol = 1) {
  if (!A?.ctx || !A.sound) return; const d = distTo(at), t = A.ctx.currentTime + d / 343 + 0.01, h = hold(at, 0.9, 'shot'); if (!h.chain) return;
  const w = A.ctx.createBufferSource(), e = g_(0), b = A.ctx.createOscillator(), bg = g_(0); w.buffer = A.white; e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(1.4 * vol, t + 0.001); e.gain.exponentialRampToValueAtTime(0.02 * vol, t + 0.09); e.gain.exponentialRampToValueAtTime(0.0001, t + 0.5); run(w, f_('lowpass', 7000), e, h.in); w.start(t, Math.random()); w.stop(t + 0.6);
  b.frequency.setValueAtTime(140, t); b.frequency.exponentialRampToValueAtTime(38, t + 0.16); bg.gain.setValueAtTime(0.0001, t); bg.gain.linearRampToValueAtTime(1.1 * vol, t + 0.004); bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); run(b, bg, h.in); b.start(t); b.stop(t + 0.4); b.onended = () => h.close(2);
}
