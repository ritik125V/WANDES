// The voices of the characters: a line, by who says it and its words. Files: public/assets/audio/voice/<voice>/<key>.mp3 and
// one index.json with their lengths; loaded when first wanted. A line with no recording is simply silent: the words are on
// the screen, and the mouth moves by itself. To put in an actor's recording, save it over the file (or see INTEGRATION.md).
import { A, out } from './ambience.js';
import { lineKey, spoken, EFFORTS } from './lines.js';
import { PROFILES } from '../characters/profiles.js';

const BASE = import.meta.env.BASE_URL + 'assets/audio/voice/', bufs = new Map(); let index = null, asked = null;
export const voiceReady = () => asked ||= fetch(BASE + 'index.json').then(r => r.ok ? r.json() : {}).catch(() => ({})).then(j => (index = j));
/** seconds a line lasts, or 0 when it has no recording (or the index is not here yet) */
export const lineLength = (voice, text) => index?.[voice]?.[lineKey(voice, text)] || 0;
function buffer(voice, name) {
  const id = voice + '/' + name; if (!A.ctx) return Promise.resolve(null);
  if (!bufs.has(id)) { if (bufs.size > 80) bufs.delete(bufs.keys().next().value); bufs.set(id, fetch(BASE + id + '.mp3').then(r => r.arrayBuffer()).then(b => A.ctx.decodeAudioData(b)).catch(() => { bufs.delete(id); return null; })); }
  return bufs.get(id);
}
export function preload(lines) { voiceReady().then(() => { for (const [v, t] of lines) if (lineLength(v, t)) buffer(v, lineKey(v, t)); }); }

/** Say it. at: { x, y, z } (or { f, dy }: someone who moves) in the world, or nothing (close to the ear). Gives { T (seconds, 0: no recording), level(), stop() };
 *  level() is how loud the voice is at this moment, 0..1, or -1 while there is nothing to hear: it drives the mouth */
export function speak(voice, text, { at = null, vol = 0.9 } = {}) {
  const T = lineLength(voice, text), me = { T, level: () => -1, stop() { me.dead = true; } }; if (!T || !A.ctx || !A.sound) { me.T = A.ctx && A.sound ? T : 0; return me; }
  buffer(voice, lineKey(voice, text)).then(b => { if (b && !me.dead) playing(b, me, at, vol); }); return me;
}
function playing(b, me, at, vol) {
  const ctx = A.ctx, s = ctx.createBufferSource(), g = ctx.createGain(), an = ctx.createAnalyser(); an.fftSize = 512; const d = new Uint8Array(an.fftSize); s.buffer = b; g.gain.value = vol; s.connect(an); an.connect(g); g.connect(out(at || 0, at ? 0.14 : 0.03, 'voice', b.duration)); s.start();
  let l = 0; me.level = () => { an.getByteTimeDomainData(d); let e = 0; for (let i = 0; i < d.length; i += 2) { const v = (d[i] - 128) / 128; e += v * v; } l += (Math.min(1, Math.sqrt(e / (d.length / 2)) * 5) - l) * 0.55; return l; };
  s.onended = () => { me.level = () => -1; me.over = true; }; me.stop = () => { me.dead = true; const t = ctx.currentTime; g.gain.setTargetAtTime(0, t, 0.03); try { s.stop(t + 0.15); } catch (e) { /* over already */ } };
}
/** a short sound of effort or pain in this character's voice; false when there is none */
export function speakEffort(profile, kind, vol = 0.6, at = null) {
  const v = PROFILES[profile]?.voice, L = v?.[kind]; if (!L?.length || !A.ctx) return false; const text = EFFORTS[v.id]?.[L[Math.random() * L.length | 0]]; if (!text) return false;
  if (!index) { voiceReady(); return false; } return speak(v.id, text, { at, vol }).T > 0;
}
export const spokenWords = spoken;
