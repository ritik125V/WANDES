// Faces that live: blinks, a smile when you come up to someone, a mouth that moves with speech, narrowed eyes in rain
// or wind, a frown in a fight. Eight shapes per head (peopleData.js FACE, made by scripts/fetch-people.mjs), eased toward
// what is wanted. Works on the people and on the wanderer; a body without the shapes is simply left alone.
import { FACE } from './peopleData.js';
import { LEAD_FACE } from '../player/leadData.js';
// (the eight everyone has; then, on heads made for close-ups, the twelve for speech and feeling)
const CORE = Object.keys(FACE).length, KEYS = [...Object.keys(FACE), ...Object.keys(LEAD_FACE)], I = Object.fromEntries(KEYS.map((k, i) => [k, i]));

export function faceRig(root) {
  const meshes = []; root.traverse(o => { if (o.isMesh && o.morphTargetInfluences?.length >= CORE) meshes.push(o); });
  const n = meshes.length ? Math.min(KEYS.length, ...meshes.map(m => m.morphTargetInfluences.length)) : 0, size = n >= KEYS.length ? n : CORE;
  return meshes.length ? { meshes, rich: size > CORE, w: new Float32Array(size), to: new Float32Array(size), blinkT: Math.random() * 4, t: Math.random() * 50, twice: false, on: false } : null;
}
// want: { smile, brows, frown, squint, open (0..1), talk (0..1: speaking) }
export function updateFace(f, dt, want) {
  if (!f) return;
  const { w, to } = f; f.t += dt; to.fill(0);
  for (const k in want) if (I[k] < to.length) to[I[k]] = want[k];
  if (!want.frown && !want.blink) { to[I.smile] = Math.max(to[I.smile] || 0, 0.14); to[I.brows] = Math.max(to[I.brows] || 0, 0.12); }   // at rest: easy, not stern
  if (want.talk > 0) {
    // syllables: about five a second, uneven, the mouth going between open, round and wide, with small stops for breath
    const t = f.t, beat = Math.max(0, Math.sin(t * 15.7 + Math.sin(t * 4.3) * 1.6)) * (0.55 + 0.45 * Math.sin(t * 2.9 + 1)), heard = want.level >= 0, rest = heard || Math.sin(t * 1.27) > -0.8 ? 1 : 0, k = want.talk * rest * (heard ? Math.min(1, want.level * 1.6) : 1), v = Math.sin(t * 6.1);   // (level: how loud the voice is this moment, when there is one: the mouth goes with it)
    to[I.open] = Math.max(to[I.open], (heard ? 0.75 : beat * 0.6) * k); if (f.rich && heard) { to[I.oh] = Math.max(0, Math.sin(t * 4.7)) * 0.4 * k; to[I.close] = want.level < 0.05 ? 0.35 : 0; } to[I.ooh] = Math.max(0, v) * beat * 0.5 * k; to[I.ee] = Math.max(0, -v) * beat * 0.5 * k;
    to[I.brows] = Math.max(to[I.brows], Math.max(0, Math.sin(t * 0.9)) * 0.35 * want.talk);
  }
  const slow = 1 - Math.exp(-5 * dt), quick = 1 - Math.exp(-26 * dt);
  for (let i = 0; i < w.length; i++) w[i] += (to[i] - w[i]) * (i === I.open || i === I.ooh || i === I.ee || i === I.oh || i === I.close ? quick : slow);
  // a blink takes about a sixth of a second, every 2 to 6 s, now and then two together
  f.blinkT -= dt; let b = 0;
  if (f.blinkT < 0) { b = Math.sin(Math.min(1, -f.blinkT / 0.17) * Math.PI); if (f.blinkT < -0.17) { f.twice = !f.twice && Math.random() < 0.15; f.blinkT = f.twice ? 0.09 : 2 + Math.random() * 4; } }
  for (const m of f.meshes) { const a = m.morphTargetInfluences; for (let i = 0; i < w.length; i++) a[i] = w[i]; a[I.blink] = Math.max(b, w[I.blink]); }
  f.on = true;
}
// how many frames to a face at this distance (its time is added up between)
export const faceEvery = d => d < 6 ? 1 : d < 10 ? 2 : 4;
// out of sight or far off: a plain face, and nothing to do
export function restFace(f) { if (!f?.on) return; f.on = false; f.w.fill(0); for (const m of f.meshes) m.morphTargetInfluences.fill(0); }
