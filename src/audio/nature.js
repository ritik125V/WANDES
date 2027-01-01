// Fire, water, rain and storms, each where it is. The noise they are made of comes from ambience.js (A.white, A.pink, A.brown).
//   fires, eaves   places (space.js), built when you are near
//   the lake       laps at the nearest bit of shore
//   rain           what it falls on about you: open ground, leaves, stones and roofs, water; and four curtains, each as loud
//                  as it rains out there, so a shower is heard coming, from the side it comes from
//   thunder        from the place of the strike, late by its distance; a crack and a long roll near, a low murmur far off
import { clamp, sm } from '../core/math.js';
import { takeOne, hasTake, engineLoop, wantLoops } from './recorded.js';
import { motor, motorReady } from './motor.js';
import { hold, place, unplace, distTo, space } from './space.js';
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
    if (motorReady()) { const m = motor(c, to); m.on(); let was = 0; const set = () => { const g = sp < 0.5 ? 0 : sp < 4.6 ? 0 : sp < 8.6 ? 1 : sp < 12.6 ? 2 : 3, lo = [0, 2.9, 5.3, 7.8][g], hi = [4.6, 8.6, 12.6, 17][g]; m.set(850 + Math.min(1.1, Math.max(0, (sp - lo) / (hi - lo))) * 1300, Math.max(0, Math.min(1, (sp - was) * 1.5)) + (sp > 1 ? 0.15 : 0), sp, 1, 0.12); was = sp; }; ch.rate = null; return { stop() { m.stop(); }, tick() { const now = c.currentTime, d = Math.hypot(j.pos.x - lx, j.pos.z - lz); if (now > lt) sp += (Math.min(32, d / (now - lt)) - sp) * 0.5; lx = j.pos.x; lz = j.pos.z; lt = now; set(); } }; }
    const lp = f_('lowpass', 400), o = [1, 2.01, 0.5].map((k, i) => { const q = c.createOscillator(); q.type = ['sawtooth', 'square', 'sine'][i]; run(q, g_([0.3, 0.05, 0.6][i]), lp); q.start(); return [q, k]; }), tyre = loop(A.pink), tg = g_(0); run(lp, to); run(tyre, f_('lowpass', 900), tg, to); ch.rate = (r, now) => { bend = r; set(now); };
    const set = now => { const hz = (27 + sp * 5.2) * bend; for (const [q, k] of o) q.frequency.setTargetAtTime(hz * k, now, 0.08); lp.frequency.setTargetAtTime(260 + sp * 26, now, 0.1); tg.gain.setTargetAtTime(Math.min(0.25, sp * 0.015), now, 0.2); };
    return { stop() { ch.rate = null; o.forEach(([q]) => q.stop()); tyre.stop(); }, tick() { const now = c.currentTime, d = Math.hypot(j.pos.x - lx, j.pos.z - lz); if (now > lt) sp += (Math.min(32, d / (now - lt)) - sp) * 0.5; lx = j.pos.x; lz = j.pos.z; lt = now; } };
  }, { vol: () => j.cart ? 0 : j.remote != null || j.npc ? 0.3 : 0 });
}
/** a jet that flies: the roar of it behind, the whine before. Says how to end it */
export const jetAt = (at, vol) => { const p = place(at, 'jet', (c, to) => { const a = loop(A.brown, 1.9), b = loop(A.white, 0.7), o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 1180; o.start(); run(a, f_('lowpass', 900), g_(1.5), to); run(b, f_('bandpass', 1500, 0.6), g_(0.28), to); run(o, f_('bandpass', 1300, 3), g_(0.03), to); return { stop() { a.stop(); b.stop(); o.stop(); } }; }, { vol }); return () => unplace(p); };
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
// how each gun sounds: the crack's tone (Hz) and length, the thump under it, how much of each
const SHOTS = { revolver: { hz: 6200, len: 0.32, lo: 150, thump: 0.9, crack: 1.25 }, shotgun: { hz: 3600, len: 0.5, lo: 105, thump: 1.6, crack: 1.3 }, rifle: { hz: 9000, len: 0.42, lo: 125, thump: 1.15, crack: 1.5 }, smg: { hz: 5400, len: 0.2, lo: 165, thump: 0.8, crack: 1.1 } }; let burst = 0;
/** a shot in the open: the crack, the thump under it, and what the hills send back, each from its own side and as late as it is far */
export function gunshot(at, vol = 1, kind = 'rifle') {
  if (!A?.ctx || !A.sound) return; const S = SHOTS[kind] || SHOTS.rifle, d = distTo(at), t = A.ctx.currentTime + d / 343 + 0.01, h = hold(at, 0.9, 'shot'); if (!h.chain) return; const auto = kind === 'smg', hills = !auto || burst++ % 5 === 0, up = auto ? 1.16 : 1; if (auto && hasTake('guns', 'revolver')) kind = 'revolver';   // (the submachine gun fires what the revolver does, lighter; the hills answer one in five, or it would be a roar)
  // a real one, if it has come: the shot itself while you are near it, the same gun from further off for its tail and for what the hills send back
  if (hasTake('guns', kind)) {
    const late = d / 343, close = Math.max(0, 1 - d / 160); if (close > 0) takeOne('guns', kind, h.in, 2.6 * vol * Math.sqrt(close), { at: late, rate: up * (0.97 + Math.random() * 0.06), len: auto ? 0.35 : 9 }); if (hills || close < 0.5) takeOne('guns', kind + 'Far', h.in, (0.8 + 1.8 * (1 - close)) * vol, { at: late + 0.012, rate: up * (0.96 + Math.random() * 0.07) }); setTimeout(() => h.close(2), (late + 3) * 1000);
    if (hills && d < 700) for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283, r = 140 + i * 120 + Math.random() * 90, p = { x: at.x + Math.cos(a) * r, y: at.y + 25, z: at.z + Math.sin(a) * r }, q = hold(p, 0.9, 'shot'); if (!q.chain) continue; const w = (r + distTo(p)) / 343; takeOne('guns', kind + 'Far', q.in, (1.3 - i * 0.28) * vol, { at: w, rate: 0.9 - i * 0.05, lp: 1100 - i * 260 }); setTimeout(() => q.close(2), (w + 3) * 1000); }
    return;
  }
  const w = A.ctx.createBufferSource(), e = g_(0), b = A.ctx.createOscillator(), bg = g_(0), k = S.crack * vol; w.buffer = A.white; e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(k, t + 0.0008); e.gain.exponentialRampToValueAtTime(0.16 * k, t + 0.035); e.gain.exponentialRampToValueAtTime(0.02 * k, t + S.len * 0.4); e.gain.exponentialRampToValueAtTime(0.0001, t + S.len);
  const lp = f_('lowpass', S.hz); lp.frequency.setValueAtTime(S.hz, t); lp.frequency.exponentialRampToValueAtTime(700, t + S.len); run(w, lp, e, h.in); w.start(t, Math.random()); w.stop(t + S.len + 0.05);
  b.frequency.setValueAtTime(S.lo, t); b.frequency.exponentialRampToValueAtTime(34, t + 0.18); bg.gain.setValueAtTime(0.0001, t); bg.gain.linearRampToValueAtTime(S.thump * vol, t + 0.004); bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.34); run(b, bg, h.in); b.start(t); b.stop(t + 0.4); b.onended = () => h.close(2);
  if (hills && d < 500) for (let i = 0; i < 3; i++) {   // the hills: softer, duller, drawn out
    const a = Math.random() * 6.283, r = 130 + i * 110 + Math.random() * 90, p = { x: at.x + Math.cos(a) * r, y: at.y + 25, z: at.z + Math.sin(a) * r }, q = hold(p, 0.9, 'shot'), n = A.ctx.createBufferSource(), g = g_(0), t1 = t + (r + distTo(p) - d) / 343, v = (0.95 - i * 0.2) * vol; if (!q.chain) continue;
    n.buffer = A.white; g.gain.setValueAtTime(0.0001, t1); g.gain.linearRampToValueAtTime(v, t1 + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t1 + 0.9 + i * 0.35); run(n, f_('lowpass', 900 - i * 200), g, q.in); n.start(t1, Math.random()); n.stop(t1 + 1.8); n.onended = () => q.close(2);
  }
}
/** the blasts as recorded and laid together (scripts/sound/boom.mjs): fetched once somebody sits in what can drop or fire one */
export const wantBlasts = () => wantLoops('boom');
// one of them, from where it is, as late as it is far; lp: how much of the treble the way has left of it
function boomTake(name, at, vol, wet, { rate = 1, late = 0, lp = 0 } = {}) {
  const q = engineLoop(name); if (!q) return false; const h = hold(at, wet, 'thunder'); if (!h.chain) return true; const t = A.ctx.currentTime + 0.005 + late, n = A.ctx.createBufferSource(), g = g_(vol); n.buffer = q.buf; n.playbackRate.value = rate; lp ? run(n, f_('lowpass', lp), g, h.in) : run(n, g, h.in); n.start(t, q.at, q.len); n.onended = () => h.close(1); return true;
}
let lastBomb = 0;
function realBlast(at) {
  wantBlasts(); if (!engineLoop('bomb0')) return false; const d = distTo(at), late = d / 343, close = Math.max(0, 1 - d / 420), r = 0.93 + Math.random() * 0.12; lastBomb = (lastBomb + 1 + (Math.random() * 2 | 0)) % 3;
  if (close > 0) boomTake('bomb' + lastBomb, at, 2.0 * Math.sqrt(close), 0.6, { rate: r, late, lp: 1500 + 15000 * close * close }); if (close < 0.75) boomTake('bombFar', at, 2.0 * (1 - close), 0.8, { rate: r, late: late + 0.01 });
  if (d < 900) for (let i = 0; i < 2; i++) { const a = Math.random() * 6.283, w = 260 + i * 240 + Math.random() * 120, p = { x: at.x + Math.cos(a) * w, y: at.y + 40, z: at.z + Math.sin(a) * w }; boomTake('bombFar', p, 0.9 - i * 0.3, 0.9, { rate: 0.86 - i * 0.08, late: (w + distTo(p)) / 343, lp: 800 - i * 250 }); }   // (the hills)
  return true;
}
function realGreat(at) {
  wantBlasts(); if (!engineLoop('great')) return false; const d = distTo(at), late = d / 343, close = Math.max(0, 1 - d / 1500);
  if (close > 0) boomTake('great', at, 2.3 * Math.sqrt(close), 0.5, { late, lp: 1200 + 16000 * close }); if (close < 0.7) boomTake('greatFar', at, 2.4 * (1 - close), 0.7, { late: late + 0.02 });
  return true;
}
/** a bomb going off at { x, y, z }: a blow under everything, the roar, earth coming down again, and the hills after it */
export function blast(at) {
  if (!A?.ctx || !A.sound) return; if (realBlast(at)) return; const d = distTo(at), t = A.ctx.currentTime + d / 343 + 0.01, h = hold(at, 0.9, 'thunder'); if (!h.chain) return; const near = Math.max(0.25, 1 - d / 500);
  const noise = (buf, type, hz, to, len, v, at0 = 0, rise = 0.004) => { const n = A.ctx.createBufferSource(), f = f_(type, hz), g = g_(0), q = t + at0; n.buffer = buf; n.loop = true; f.frequency.setValueAtTime(hz, q); f.frequency.exponentialRampToValueAtTime(to, q + len); g.gain.setValueAtTime(0.0001, q); g.gain.linearRampToValueAtTime(v, q + rise); g.gain.exponentialRampToValueAtTime(0.0001, q + len); run(n, f, g, h.in); n.start(q, Math.random() * 2); n.stop(q + len + 0.05); return n; };
  noise(A.white, 'lowpass', 5200 * near, 160, 0.9, 0.9); noise(A.brown, 'lowpass', 900, 60, 3.2, 2.2); noise(A.white, 'bandpass', 2400 * near + 300, 700, 1.7, 0.07, 0.7, 0.3); for (const [w, v] of [[0.9, 0.5], [1.7, 0.3], [2.7, 0.16]]) noise(A.brown, 'lowpass', 420, 60, 2.4, v, w, 0.35);
  const o = A.ctx.createOscillator(), g = g_(0); o.frequency.setValueAtTime(82, t); o.frequency.exponentialRampToValueAtTime(24, t + 0.7); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1.7, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1); run(o, g, h.in); o.start(t); o.stop(t + 1.2); setTimeout(() => h.close(1), (d / 343 + 6) * 1000);
}
// near the great one the ears ring after it
function ring_(at) { const d = distTo(at); if (d > 420) return; const t = A.ctx.currentTime + d / 343, h = hold(at, 0, 'thunder'); if (!h.chain) return; const o = A.ctx.createOscillator(), g = g_(0); o.frequency.value = 3650; g.gain.setValueAtTime(0.0001, t + 0.2); g.gain.linearRampToValueAtTime(0.022, t + 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + 6.5); run(o, g, h.in); o.start(t + 0.2); o.stop(t + 6.6); o.onended = () => h.close(0.5); }
/** the great one: a crack that splits the air, a blow so low that it is felt, a roar that will not end, the hills throwing it back again and again; near it, the ears ring */
export function greatBlast(at) {
  if (!A?.ctx || !A.sound) return; const real = realGreat(at); if (real) { ring_(at); return; } const d = distTo(at), t = A.ctx.currentTime + d / 343 + 0.01, h = hold(at, 1, 'thunder'); if (!h.chain) return; const near = Math.max(0.3, 1 - d / 1100);
  const noise = (buf, hz, to, len, v, at0 = 0, rise = 0.01, rate = 1) => { const n = A.ctx.createBufferSource(), f = f_('lowpass', hz), g = g_(0), q = t + at0; n.buffer = buf; n.loop = true; n.playbackRate.value = rate; f.frequency.setValueAtTime(hz, q); f.frequency.exponentialRampToValueAtTime(to, q + len); g.gain.setValueAtTime(0.0001, q); g.gain.linearRampToValueAtTime(v, q + rise); g.gain.exponentialRampToValueAtTime(0.0001, q + len); run(n, f, g, h.in); n.start(q, Math.random() * 2); n.stop(q + len + 0.05); };
  noise(A.white, 9000 * near, 300, 1.4, 1.5 * near, 0, 0.002); noise(A.white, 2600 * near, 120, 5, 0.75, 0.05, 0.1); noise(A.brown, 1200, 55, 9, 3.4); noise(A.brown, 500, 45, 19, 2.6, 0.9, 2.2, 0.55);
  for (const [w, v, l] of [[2.4, 1.5, 5], [4.6, 1.1, 6], [7.5, 0.8, 7], [11, 0.5, 8], [15.5, 0.3, 8]]) noise(A.brown, 420, 50, l, v, w, 0.7, 0.7);
  for (const [hz, to, len, v] of [[95, 19, 3.6, 2.2], [46, 24, 7, 1.3]]) { const o = A.ctx.createOscillator(), g = g_(0); o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len); run(o, g, h.in); o.start(t); o.stop(t + len + 0.1); }
  if (d < 420) { const o = A.ctx.createOscillator(), g = g_(0), p = h.in; o.frequency.value = 3650; g.gain.setValueAtTime(0.0001, t + 0.2); g.gain.linearRampToValueAtTime(0.022, t + 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + 6.5); run(o, g, p); o.start(t + 0.2); o.stop(t + 6.6); }
  setTimeout(() => h.close(1), (d / 343 + 25) * 1000);
}
/** its whistle on the way down, secs long */
export function bombWhistle(at, secs) {
  if (!A?.ctx || !A.sound) return; const h = hold(at, 0.3, 'shot'); if (!h.chain) return; const t = A.ctx.currentTime, o = A.ctx.createOscillator(), g = g_(0); o.type = 'triangle'; o.frequency.setValueAtTime(1500, t); o.frequency.exponentialRampToValueAtTime(520, t + secs); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.3); g.gain.linearRampToValueAtTime(0.09, t + secs); run(o, g, h.in); o.start(t); o.stop(t + secs); o.onended = () => h.close(0.1);
}
/** a siren wound by hand: once up and down */
export function siren(at) {
  if (!A?.ctx || !A.sound) return; const h = hold(at, 0.7, 'shot'); if (!h.chain) return; const t = A.ctx.currentTime + distTo(at) / 343, g = g_(0), lp = f_('lowpass', 1500); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.3, t + 1.2); g.gain.setValueAtTime(0.3, t + 3.2); g.gain.linearRampToValueAtTime(0.0001, t + 5.4);
  let o; for (const k of [1, 1.26]) { o = A.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(150 * k, t); o.frequency.exponentialRampToValueAtTime(430 * k, t + 1.9); o.frequency.setValueAtTime(430 * k, t + 3); o.frequency.exponentialRampToValueAtTime(150 * k, t + 5.4); run(o, lp); o.start(t); o.stop(t + 5.5); } run(lp, g, h.in); o.onended = () => h.close(0.5);
}
/** your own heart, in your ears: two low knocks */
export function heartBeat(vol = 0.5) {
  if (!A?.ctx || !A.sound) return; const t = A.ctx.currentTime + 0.01; let o; for (const [q, f, v] of [[0, 54, 1], [0.17, 46, 0.6]]) { const g = g_(0); o = A.ctx.createOscillator(); o.frequency.setValueAtTime(f * 1.5, t + q); o.frequency.exponentialRampToValueAtTime(f, t + q + 0.06); g.gain.setValueAtTime(0.0001, t + q); g.gain.exponentialRampToValueAtTime(0.5 * vol * v, t + q + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + q + 0.15); run(o, g, A.master); o.start(t + q); o.stop(t + q + 0.17); }
}
/** the bell on a bank's wall: a hammer on a brass gong, eleven times a second, for so long */
export function bankBell(at, secs = 4) {
  if (!A?.ctx || !A.sound) return; const h = hold(at, 0.8, 'shot'); if (!h.chain) return; const t = A.ctx.currentTime + distTo(at) / 343, g = g_(0), hp = f_('highpass', 900); let o; g.gain.setValueAtTime(0.0001, t);
  for (let k = 0; k < secs * 11; k++) { const q = t + k / 11; g.gain.setValueAtTime(0.3, q); g.gain.exponentialRampToValueAtTime(0.11, q + 0.08); } g.gain.exponentialRampToValueAtTime(0.0001, t + secs + 0.5);
  for (const [f, v] of [[1180, 0.5], [1612, 0.4], [2790, 0.3], [4310, 0.16], [6120, 0.07]]) { const a = g_(v); o = A.ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; run(o, a, hp); o.start(t); o.stop(t + secs + 0.5); } run(hp, g, h.in); o.onended = () => h.close(0.5);
}
// the small sounds of a gun and of what it hits: [Hz, sharpness, length s, how loud], one after another
const CLICKS = { dry: [[2600, 6, 0.03, 0.5]], draw: [[700, 1, 0.12, 0.14], [2200, 5, 0.03, 0.1]], open: [[1500, 4, 0.05, 0.4], [600, 2, 0.09, 0.3], [3200, 8, 0.04, 0.16]], round: [[1900, 7, 0.035, 0.3], [1200, 5, 0.03, 0.2]], shut: [[900, 3, 0.07, 0.55], [2400, 6, 0.035, 0.4]], ground: [[420, 0.8, 0.13, 0.8]], stone: [[2300, 2, 0.07, 0.8], [3900, 12, 0.22, 0.25]], wood: [[620, 2.5, 0.09, 0.9]], water: [[1100, 0.8, 0.25, 0.6]], tin: [[2700, 14, 0.28, 0.9], [4300, 18, 0.2, 0.5]] };
export function gunClick(at, kind, vol = 1) {
  if (!A?.ctx || !A.sound) return; const near = !/ground|stone|wood|water|tin/.test(kind), h = hold(at, 0.15, 'near'); if (!h.chain) return; const p = at.f || at, t0 = A.ctx.currentTime + (near ? 0 : distTo({ x: p.x, y: p.y, z: p.z }) / 343) + 0.005; let last = null;
  CLICKS[kind].forEach(([hz, q, len, v], i) => { const n = last = A.ctx.createBufferSource(), g = g_(0), t = t0 + (near ? i * 0.07 : 0); n.buffer = A.white; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * vol * Math.sqrt(q) * 0.7, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + len); run(n, f_('bandpass', hz, q), g, h.in); n.start(t, Math.random()); n.stop(t + len + 0.02); }); last.onended = () => h.close(0.5);
}

/** the working of a gun by the hands, as recorded (what: 'Open', 'Eject', 'Round', 'Shut', 'Cock', 'Bolt'), or the small made sound of it */
export function gunWork(at, id, what, vol = 0.5) {
  if (!A?.ctx || !A.sound) return; if (!hasTake('works', id + what)) { const k = { Open: 'open', Round: 'round', Shut: 'shut', Bolt: 'open' }[what]; if (k) gunClick(at, k); return; }
  const h = hold(at, 0.12, 'near'); if (!h.chain) return; takeOne('works', id + what, h.in, vol, { rate: 0.97 + Math.random() * 0.06 }); setTimeout(() => h.close(0.5), 1500);
}

/** a pane of glass going: the crack of it, and the pieces landing */
export function glassSound(at, vol = 1) {
  if (!A?.ctx || !A.sound) return; const h = hold(at, 0.3, 'near'); if (!h.chain) return; const t0 = A.ctx.currentTime + distTo(at) / 343 + 0.005, n = A.ctx.createBufferSource(), g = g_(0); n.buffer = A.white; g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.5 * vol, t0 + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28); run(n, f_('highpass', 2600), g, h.in); n.start(t0, Math.random()); n.stop(t0 + 0.3);
  for (let i = 0; i < 16; i++) { const o = A.ctx.createOscillator(), e = g_(0), t = t0 + (i < 5 ? Math.random() * 0.05 : 0.12 + Math.random() * 0.75), len = 0.05 + Math.random() * 0.16; o.type = 'sine'; o.frequency.value = 2300 + Math.random() * 5200; e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(0.11 * vol * (0.4 + Math.random()), t + 0.002); e.gain.exponentialRampToValueAtTime(0.0001, t + len); run(o, e, h.in); o.start(t); o.stop(t + len + 0.02); } h.close(1.4);
}
