// Where sounds are. Every sound with a place goes out through here: a chain of a low-pass (walls, hills, air), a gain
// (distance) and a panner (direction, by a model of the head), kept up to date while it lasts, so a voice stays with the
// person who walks away and dulls as they round a corner.
//   out(at, rev, kind, dur)   for a sound made now. at: { x, y, z } (or with f: something that moves, whose x y z are read
//                             as it plays, and dy above it); a number: not in the world but on you, left..right
//   place(at, kind, make)     for something that is always there (a fire, water): built when you come within its range and
//                             taken down when you leave it. make(ctx, input, chain) returns { stop(), tick?() }
// The ears are most of the way from the camera to the one you play, and turn with the camera. Chains are reused; past the
// limit the faintest gives way; what is too faint to hear is never built.
import { clamp } from '../core/math.js';
import { KIND, fall, dull, through, doppler } from './acoustics.js';

export const space = { max: 36, heads: 14, chains: [], places: [], ears: { x: 0, y: 0, z: 0, m: [1, 0, 0, 0, 1, 0, 0, 0, 1] }, wall: null, made: 0, skipped: 0, stolen: 0, muffle: 0 };
let X = null, last = 0, placeT = 0; const HEAR = 0.0016;
export function startSpace(A) { X = A; space.nul = A.ctx.createGain(); space.chains.length = 0; }
export const distTo = p => Math.hypot(p.x - space.ears.x, p.y - space.ears.y, p.z - space.ears.z);
const posOf = c => { if (c.at.f) { c.x = c.at.f.x; c.y = c.at.f.y + (c.at.dy || 0); c.z = c.at.f.z; } else { c.x = c.at.x; c.y = c.at.y; c.z = c.at.z; } };
const wallTo = c => c.kind === 'thunder' ? 0.8 * space.muffle : space.wall ? space.wall(c) : 0;
// Direction. The browser's listener is never moved: where a sound is, is worked out here as the ears have it (right, up,
// behind). And a head-modelled panner is never moved while it is heard: it steps from one direction to the next with a small
// tear in the sound (measured: team/tools/audio-check.mjs). So there are two; the silent one goes to the new place and the
// sound is faded over to it. Plain left and right can simply be ramped.
function chain() {
  const x = X.ctx, c = { lp: x.createBiquadFilter(), g: x.createGain(), s: x.createGain(), p: [0, 1].map(() => { const p = x.createPanner(), v = x.createGain(); p.rolloffFactor = 0; p.panningModel = 'equalpower'; v.gain.value = 0; p.connect(v); v.connect(X.master); return { p, v, x: 0, y: 0, z: -1 }; }), lr: x.createPanner(), wg: x.createGain(), cur: 0, turn: 0, head: false, until: 0, on: false };
  c.lp.type = 'lowpass'; c.lp.Q.value = 0.2; c.g.gain.value = 0; c.lp.connect(c.g); c.g.connect(c.p[0].p); c.lr.rolloffFactor = 0; c.lr.panningModel = 'equalpower'; c.wg.gain.value = 0; c.g.connect(c.wg); c.wg.connect(c.lr); c.lr.connect(X.master); c.g.connect(c.s); c.s.connect(X.rev); space.chains.push(c); return c;
}
const _r = [0, 0, 0];
function asHeard(c) {   // the direction, as a unit vector in the ears' own axes; close to the middle of the head it leans to the front
  const m = space.ears.m, dx = c.x - space.ears.x, dy = c.y - space.ears.y, dz = c.z - space.ears.z, d = Math.hypot(dx, dy, dz), near = Math.max(0, 0.7 - d); let a = dx * m[0] + dy * m[1] + dz * m[2], b = dx * m[3] + dy * m[4] + dz * m[5], f = dx * m[6] + dy * m[7] + dz * m[8] - near;
  const l = Math.hypot(a, b, f) || 1; _r[0] = a / l; _r[1] = b / l; _r[2] = f / l; return _r;
}
const setAt = (q, v) => { q.x = v[0]; q.y = v[1]; q.z = v[2]; q.p.positionX.value = v[0]; q.p.positionY.value = v[1]; q.p.positionZ.value = v[2]; };
function face(c, now, first) {
  const v = asHeard(c), a = c.p[c.cur], b = c.p[1 - c.cur];
  // the head model by itself sets the two ears only some 5 dB apart: hard to walk by, on small speakers above all. So plain left and
  // right is mixed in with it, and what is behind you is duller (aim)
  if (c.head) for (const [n, k] of [['positionX', 0], ['positionY', 1], ['positionZ', 2]]) { const q = c.lr[n]; if (first) { q.cancelScheduledValues(now); q.setValueAtTime(v[k], now); } else q.setTargetAtTime(v[k], now, 0.05); }
  if (first) { for (const q of c.p) { q.v.gain.cancelScheduledValues(now); q.v.gain.setValueAtTime(q === a ? 1 : 0, now); } c.turn = 0; if (c.head) setAt(a, v); else { a.x = v[0]; for (const [n, k] of [['positionX', 0], ['positionY', 1], ['positionZ', 2]]) { a.p[n].cancelScheduledValues(now); a.p[n].setValueAtTime(v[k], now); } } return; }
  if (!c.head) { for (const [n, k] of [['positionX', 0], ['positionY', 1], ['positionZ', 2]]) a.p[n].setTargetAtTime(v[k], now, 0.05); return; }
  if (c.turn > 0) { if (now < c.turn) return; c.turn = -(now + 0.075); for (const [q, to] of [[a, 0], [b, 1]]) { q.v.gain.cancelScheduledValues(now); q.v.gain.setValueAtTime(1 - to, now); q.v.gain.linearRampToValueAtTime(to, now + 0.07); } c.cur = 1 - c.cur; return; }
  if (c.turn < 0 && now < -c.turn) return; if (v[0] * a.x + v[1] * a.y + v[2] * a.z > 0.9985) return;   // (3 degrees)
  setAt(b, v); c.turn = now + 0.03;
}
function free(c) { if (c.in) { try { c.in.disconnect(); } catch (e) { /* gone */ } c.in = null; } c.on = false; c.at = null; c.held = false; c.rest = X.ctx.currentTime + 0.3; }   // (rest: joined up again at once, Chrome now and then leaves the whole chain silent)
function aim(c, now, first) {
  posOf(c); const k = KIND[c.kind], d = distTo(c), w = c.w = first || c.wN-- <= 0 ? (c.wN = 2, wallTo(c)) : c.w, v = c.v = fall(d, k) * through(w), at = asHeard(c)[2], back = c.kind === 'thunder' || c.kind === 'curtain' ? 0 : Math.max(0, at), hz = dull(d, k, w) * (1 - 0.72 * back), wet = c.rev * (0.45 + Math.min(0.45, d / (k.ref * 14)));   // (the echo comes from everywhere: let it be louder than the call and nobody can tell where the call was)
  // (one already sounding is moved gently: a jump in any of these is a click)
  const set = first ? (q, x) => { q.cancelScheduledValues(now); q.setValueAtTime(x, now); } : (q, x, t = 0.06) => q.setTargetAtTime(x, now, t);
  set(c.g.gain, v * (1 - 0.18 * back), 0.08); set(c.lp.frequency, hz, 0.1); set(c.s.gain, wet, 0.2); face(c, now, first);
  if (c.rate) { if (!first && now > c.t) c.rate(doppler((c.d - d) / (now - c.t)), now); } c.d = d; c.t = now; return v;
}
function take(at, rev, kind, dur) {
  const now = X.ctx.currentTime, t = { at, kind }; posOf(t); const v = fall(distTo(t), KIND[kind]);
  if (v < HEAR && !at.f) { space.skipped++; return null; }
  let c = space.chains.find(q => !q.on && !(q.rest > now)); if (!c && space.chains.length < space.max) c = chain();
  if (!c) { for (const q of space.chains) if (!q.held && (!c || q.v < c.v)) c = q; if (!c || c.v > v) { space.skipped++; return null; } if (c.in) c.in.gain.value = 0; }   // (one still resting has nothing feeding it)
  const heads = space.chains.reduce((n, q) => n + (q.on && q.head), 0); c.head = heads < space.heads && kind !== 'curtain' && kind !== 'thunder';   // (rain at a distance and thunder are wide: plain left and right will do)
  if (c.on) { c.in = null; space.stolen++; }   // (taken from the faintest: what fed it is shut, not cut off, so the chain is never left with nothing)
  c.cur = 0; const model = c.head ? 'HRTF' : 'equalpower'; for (const q of c.p) if (q.p.panningModel !== model) q.p.panningModel = model; if (c.head !== !!c.two) { if (c.head) c.g.connect(c.p[1].p); else c.g.disconnect(c.p[1].p); c.two = c.head; } c.wg.gain.value = c.head ? 0.85 : 0;
  Object.assign(c, { at, kind, rev, on: true, until: now + dur + 0.4, wN: 0, rate: null, in: X.ctx.createGain() }); c.in.connect(c.lp); aim(c, now, true); space.made++; return c;
}
export function out(at, rev = 0, kind = 'near', dur = 2) {
  const x = X.ctx; if (at && typeof at === 'object') return take(at, rev, kind, dur)?.in || space.nul;
  const p = x.createStereoPanner(); p.pan.value = clamp(at || 0, -0.95, 0.95); p.connect(X.master); if (rev) { const g = x.createGain(); g.gain.value = rev; p.connect(g); g.connect(X.rev); } return p;
}
/** a chain kept until close() is called: an engine, a horn. rate(r): told how the pitch shifts with movement */
export function hold(at, rev, kind, rate = null) { const c = X && take(at, rev, kind, 1e9); if (!c) return { in: space.nul || X?.master, close() { } }; c.held = true; c.rate = rate; const me = c.in; return { in: me, chain: c, close(t = 0.4) { setTimeout(() => { if (c.in === me) free(c); }, t * 1000); } }; }
export function place(at, kind, make, { rev = 0.12, vol = 1 } = {}) { const p = { at, kind, make, rev, vol, on: null }; space.places.push(p); return p; }
export function unplace(p) { drop(p); space.places.splice(space.places.indexOf(p), 1); }
function drop(p) { const o = p.on; if (!o) return; p.on = null; const t = X.ctx.currentTime; o.g.gain.setTargetAtTime(0, t, 0.25); setTimeout(() => { o.made.stop(); o.h.close(0); }, 1400); }
/** a point about you, for a sound with no body in the world (a bird in some tree) */
export function about(r0, r1, up = 4, hAt = null) { const a = Math.random() * 6.283, r = r0 + Math.random() * (r1 - r0), x = space.ears.x + Math.cos(a) * r, z = space.ears.z + Math.sin(a) * r; return { x, y: (hAt ? hAt(x, z) : space.ears.y - 1.6) + up, z }; }

/** the ears, then everything that is sounding, then what has come into range or gone out of it */
export function spaceTick(camera, player, loose = false) {
  const e = camera.matrixWorld.elements, now = X.ctx.currentTime, k = loose ? 0 : 0.7, E = space.ears, x = e[12] + (player.pos.x - e[12]) * k, y = e[13] + (player.pos.y + 1.6 - e[13]) * k, z = e[14] + (player.pos.z - e[14]) * k;
  E.x = x; E.y = y; E.z = z; if (now - last < 0.045) return; last = now;
  const m = E.m, a = Math.hypot(e[0], e[1], e[2]) || 1; for (let i = 0; i < 3; i++) { m[i] = e[i] / a; m[3 + i] = e[4 + i] / a; m[6 + i] = e[8 + i] / a; }   // (right, up, behind)
  for (const c of space.chains) if (c.on) { if (now > c.until) free(c); else aim(c, now, false); }
  if (now < placeT) return; placeT = now + 0.25;
  for (const p of space.places) {
    const t = { at: p.at }; posOf(t); const d = distTo(t), m = KIND[p.kind].max, v = typeof p.vol === 'function' ? p.vol() : p.vol;
    if (!p.on && d < m * 0.94 && v > 0.004) { const h = hold(p.at, p.rev, p.kind); if (!h.chain) continue; const g = X.ctx.createGain(); g.gain.value = 0; g.connect(h.in); p.on = { h, g, made: p.make(X.ctx, g, h.chain) }; }
    if (p.on) { if (d > m || v < 0.002) drop(p); else { p.on.g.gain.setTargetAtTime(v, now, 0.5); p.on.made.tick?.(v); } }
  }
}
export const spaceStats = () => ({ playing: space.chains.filter(c => c.on).length, heads: space.chains.filter(c => c.on && c.head).length, chains: space.chains.length, places: space.places.length, near: space.places.filter(p => p.on).length, made: space.made, skipped: space.skipped, stolen: space.stolen, sounds: space.chains.filter(c => c.on).map(c => ({ kind: c.kind, d: +c.d.toFixed(1), v: +c.v.toFixed(4), wall: +c.w.toFixed(2) })) });
