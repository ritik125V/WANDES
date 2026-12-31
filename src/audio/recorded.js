// Recorded sound (real places in the hills: public/assets/audio/rec, made by scripts/sound/make.mjs) over the generated
// kind in ambience.js, which stays as the understudy: it plays until a recording has come, and wherever there is none.
//   beds     half a minute each, fetched the first time a place needs one and dropped a minute after it was last heard.
//            Never looped: pieces of 9 to 16 s from anywhere in it, each fading over the last, so there is no seam and no
//            tune to learn. Some come from a point (a stream, a waterfall), some are all round you.
//   sprites  footfalls, a door, a latch, a bell: one short file each, a different take every time.
import { hold } from './space.js';
const BASE = import.meta.env.BASE_URL + 'assets/audio/rec/', KEEP = 60, FADE = 3;
const beds = new Map(), sprites = {}; let X = null, index = null;
export const rec = { on: true, bytes: 0, loaded: () => [...beds.values()].filter(b => b.buf).map(b => b.name), has: n => !!beds.get(n)?.buf && beds.get(n).heard, stats: () => ({ files: [...beds.values()].filter(b => b.buf).length + Object.keys(sprites).length, kbDown: rec.bytes >> 10, mbHeld: +([...beds.values(), ...Object.values(sprites)].reduce((s, b) => s + (b.buf ? b.buf.length * b.buf.numberOfChannels * 4 : 0), 0) / 1048576).toFixed(1) }) };
async function fetchBuf(name) { const r = await fetch(BASE + name + '.m4a'); if (!r.ok) throw new Error(name + ' ' + r.status); const b = await r.arrayBuffer(); rec.bytes += b.byteLength; return X.ctx.decodeAudioData(b); }
/** the short sounds at once; the beds as places ask for them. A: ambience.js's own nodes (ctx, master, rev) */
export async function startRecorded(A) {
  X = { ctx: A.ctx, rev: A.rev }; const c = A.ctx;
  // everything out of doors goes through one filter: indoors the walls take the treble and half the loudness
  X.air = A.open; X.airG = A.openG; X.room = c.createGain(); X.room.connect(A.master);
  try { index = await (await fetch(BASE + 'index.json')).json(); await Promise.all(Object.keys(index).map(async n => { if (index[n].wait) return; if (index[n].loops) { await loopsOf(n); return; } const buf = await fetchBuf(n), d = buf.getChannelData(0), S = index[n], take = {}; for (const [k, [i0, count]] of Object.entries(S.at)) take[k] = Array.from({ length: count }, (_, j) => { // (the coder's own few ms of silence differ from browser to browser: each take starts where it is first heard)
    const a = Math.round((i0 + j) * S.slot * buf.sampleRate), e = Math.min(d.length, a + S.slot * buf.sampleRate | 0); let pk = 0; for (let q = a; q < e; q++) pk = Math.max(pk, Math.abs(d[q])); let q = a; while (q < e && Math.abs(d[q]) < pk * 0.04) q++; return [Math.max(a, q - 60) / buf.sampleRate, S.slot - (q - a) / buf.sampleRate - 0.01]; }); sprites[n] = { buf, take, last: {} }; })); } catch (e) { console.warn('recorded sound', e); }
}
const loops = {}, coming = {}; async function loopsOf(n) { const buf = await fetchBuf(n); for (const [k, l] of Object.entries(index[n].loops)) loops[k] = { buf, at: l[0], len: l[1], hz: l[2] }; }
/** loops that are fetched only when somebody comes near what makes them (aeroplanes, the great car: 'wings') */
export const wantLoops = n => { if (index?.[n] && !coming[n]) { coming[n] = true; loopsOf(n).catch(() => setTimeout(() => { coming[n] = false; }, 30000)); } };
export const hasTake = (sprite, kind) => rec.on && !!sprites[sprite]?.take[kind];
/** a loop of the engine (motor.js): { buf, at, len (s), hz (what it was held at) }, or null */
export const engineLoop = k => rec.on && loops[k] || null;
/** one take of a short sound into `dest`; false if it has not come (then the caller makes its own) */
export function takeOne(sprite, kind, dest, vol, { rate = 1, at = 0, len = 9, lp = 0 } = {}) {
  const s = sprites[sprite], l = s?.take[kind]; if (!rec.on || !l) return false; let i = Math.random() * l.length | 0; if (l.length > 1 && i === s.last[kind]) i = (i + 1) % l.length; s.last[kind] = i;
  const c = X.ctx, n = c.createBufferSource(), g = c.createGain(), t = c.currentTime + 0.005 + at; n.buffer = s.buf; n.playbackRate.value = rate; g.gain.value = vol;
  if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; n.connect(f); f.connect(g); } else n.connect(g); g.connect(dest); n.start(t, l[i][0], Math.min(len, l[i][1])); return true;
}
/** a bed wanted this loud now (0: let it go); from: { x, y, z } if it has a place; room: heard indoors (rain on the roof) */
export function bed(name, vol, { from = null, room = false, kind = 'stream' } = {}) {
  let b = beds.get(name); if (!b) { if (vol < 0.012) return; beds.set(name, b = { name, buf: null, g: null, next: 0, quiet: 0, live: [] }); } b.want = rec.on ? vol * 1.6 : 0; if (from) { b.from ||= {}; b.from.x = from.x; b.from.y = from.y; b.from.z = from.z; } b.room = room; b.kind = kind;
}
export function recordedTick(now, inside) {
  if (!X) return; const c = X.ctx; X.air.frequency.setTargetAtTime(18000 * Math.pow(0.045, inside), now, 0.35); X.airG.gain.setTargetAtTime(1 - 0.55 * inside, now, 0.35);
  for (const [name, b] of beds) {
    if (b.want > 0.004) b.quiet = now;
    if (!b.buf) { if (!b.loading && b.want > 0.012 && !(b.retry > now)) { b.loading = true; fetchBuf(name).then(x => { b.buf = x; b.next = 0; }).catch(() => { b.retry = X.ctx.currentTime + 30; }).finally(() => { b.loading = false; }); } continue; }
    if (!b.g) { b.g = c.createGain(); b.g.gain.value = 0; if (b.from) { b.hold = hold({ f: b.from }, 0.12, b.kind); b.g.connect(b.hold.in); } else b.g.connect(b.room ? X.room : X.air); }
    b.g.gain.setTargetAtTime(b.want, now, 1.1); b.heard = true;
    if (now - b.quiet > KEEP) { for (const n of b.live) try { n.stop(); } catch (e) { } b.g.disconnect(); b.hold?.close(0); beds.delete(name); continue; }   // (its memory back)
    if (b.want > 0.002 || b.live.length) if (now > b.next - 0.6) {   // the next piece, over the end of the last
      const first = !b.next || now > b.next + 1, t = first ? now + 0.05 : b.next, D = b.buf.duration, len = Math.min(D - 0.1, 9 + Math.random() * 7), n = c.createBufferSource(), g = c.createGain(); let off = Math.random() * (D - len); if (b.off != null && Math.abs(off - b.off) < 4) off = (off + D / 2) % (D - len || 1);
      b.off = off; n.buffer = b.buf; n.playbackRate.value = 0.97 + Math.random() * 0.06; const cu = up => Float32Array.from({ length: 17 }, (_, i) => Math.sin((up ? i : 16 - i) / 16 * Math.PI / 2)), end = t + len / n.playbackRate.value - 0.02;
      g.gain.setValueCurveAtTime(cu(true), t, first ? 0.6 : FADE); g.gain.setValueCurveAtTime(cu(false), end - FADE, FADE); n.connect(g); g.connect(b.g); n.start(t, off); n.stop(end); b.live.push(n); n.onended = () => { b.live = b.live.filter(q => q !== n); g.disconnect(); }; b.next = end - FADE;
    }
  }
}
