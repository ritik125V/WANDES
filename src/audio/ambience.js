// Generated ambience: wind, river, lake, birds, insects, footsteps and soft music (Web Audio).
import { clamp, sm, nz } from '../core/math.js';
import { rec, bed, takeOne, startRecorded, recordedTick } from './recorded.js';
import { world, nearestRiver, lakeDist } from '../world/data.js';

export const A = { ctx: null, sound: true, music: true, vol: 0.9, musicVol: 0.7 };
try { const s = JSON.parse(localStorage.getItem('wl-audio') || '{}'); if (s.sound === false) A.sound = false; if (s.music === false) A.music = false; if (s.vol >= 0) A.vol = s.vol; if (s.musicVol >= 0) A.musicVol = s.musicVol; } catch (e) {}
export function saveAudio() { try { localStorage.setItem('wl-audio', JSON.stringify({ sound: A.sound, music: A.music, vol: A.vol, musicVol: A.musicVol })); } catch (e) {} }
// apply the on/off switches and volume levels (smoothly)
export function applyAudio() {
  if (!A.ctx) return;
  A.master.gain.setTargetAtTime(A.sound ? A.vol : 0, A.ctx.currentTime, 0.15);
  A.musicG.gain.setTargetAtTime(A.music ? 1.3 * A.musicVol : 0, A.ctx.currentTime, 0.5);
}
export function initAudio() {
  if (A.ctx) return;
  const ctx = new (window.AudioContext || window.webkitAudioContext)(); A.ctx = ctx;
  const master = ctx.createGain(); master.gain.value = A.sound ? A.vol : 0; A.master = master;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; master.connect(comp); comp.connect(ctx.destination);
  const buf = (sec, fn) => { const b = ctx.createBuffer(2, ctx.sampleRate * sec, ctx.sampleRate); for (let ch = 0; ch < 2; ch++) fn(b.getChannelData(ch)); return b; };
  A.white = buf(3, d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
  A.pink = buf(4, d => { let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926; } });
  A.brown = buf(4, d => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } });
  const rev = ctx.createConvolver(); rev.buffer = buf(3.5, d => { for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6); });
  const revG = ctx.createGain(); revG.gain.value = 0.5; rev.connect(revG); revG.connect(master); A.rev = rev;
  const loop = (b, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * 2); return s; };
  const chain = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };
  const filt = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  // wind
  A.windF = filt('bandpass', 450, 0.6); A.windG = gain(0); chain(loop(A.brown), A.windF, A.windG, master);
  A.whistF = filt('bandpass', 1100, 9); A.whistG = gain(0); chain(loop(A.pink), A.whistF, A.whistG, master);
  // leaves rustle
  A.leafG = gain(0); chain(loop(A.pink, 0.9), filt('highpass', 1400), filt('lowpass', 4200), A.leafG, master);   // pink + lower band: a rustle, not a hiss
  // river
  A.riverPan = ctx.createStereoPanner(); A.riverG = gain(0); A.riverPan.connect(A.riverG); A.riverG.connect(master); A.riverG.connect(rev);
  chain(loop(A.pink), filt('lowpass', 650), gain(1.2), A.riverPan);
  A.rushG = gain(0); chain(loop(A.pink), filt('bandpass', 1500, 0.6), A.rushG, A.riverPan);
  // lake lapping
  A.lapG = gain(0); chain(loop(A.brown, 1.4), filt('lowpass', 520), A.lapG, master);
  // bees
  const bee = ctx.createOscillator(); bee.type = 'triangle'; bee.frequency.value = 210; const vib = ctx.createOscillator(); vib.frequency.value = 7; const vg = gain(9); vib.connect(vg); vg.connect(bee.frequency); vib.start(); bee.start();
  A.beeG = gain(0); chain(bee, filt('bandpass', 420, 2), A.beeG, master);
  // rain: hiss of drops on leaves and ground, plus a soft low roar; levels set by the weather
  A.rainG = gain(0); chain(loop(A.white, 0.8), filt('highpass', 700), filt('lowpass', 4500), A.rainG, master);
  A.rainLoG = gain(0); chain(loop(A.pink, 0.6), filt('lowpass', 420), A.rainLoG, master);
  A.musicG = gain(A.music ? 1.3 * A.musicVol : 0); A.musicG.connect(master); A.musicG.connect(rev);
  A.nextBird = 0; A.nextBubble = 0; A.nextCricket = 0; A.nextChord = ctx.currentTime + 2; A.nextBell = ctx.currentTime + 5; A.nextOwl = ctx.currentTime + 20;
  startRecorded(A);
}
// where a sound comes from: a number is left..right (your own feet, a bird somewhere about); a point { x, y, z } is heard
// from there, through a model of the head (HRTF), and duller behind a wall. How loud it is with distance is the caller's.
let placed = 0; const HRTF_MAX = 14;   // (each one is a pair of convolutions: past this many at once, plain left and right)
export function out(pan, revAmt) {
  const ctx = A.ctx; let p, end;
  if (pan && typeof pan === 'object') {
    p = ctx.createBiquadFilter(); p.type = 'lowpass';
    const wall = A.wall ? A.wall(pan) : 0; p.frequency.value = 18000 * Math.pow(0.045, wall); p.Q.value = 0.3;
    end = ctx.createPanner(); end.panningModel = placed < HRTF_MAX ? 'HRTF' : 'equalpower'; end.rolloffFactor = 0;
    end.positionX.value = pan.x; end.positionY.value = pan.y; end.positionZ.value = pan.z;
    const g = ctx.createGain(); g.gain.value = 1 - 0.45 * wall; p.connect(g); g.connect(end);
    placed++; setTimeout(() => { placed--; }, 700);
  } else { p = end = ctx.createStereoPanner(); p.pan.value = clamp(pan || 0, -0.95, 0.95); }
  end.connect(A.master); if (revAmt) { const g = ctx.createGain(); g.gain.value = revAmt; end.connect(g); g.connect(A.rev); } return p;
}
// the ears: at the camera, facing as it does
function hear(camera) {
  const l = A.ctx.listener, e = camera.matrixWorld.elements, now = A.ctx.currentTime; if (!l.positionX) return;
  const put = (q, v) => q.setTargetAtTime(v, now, 0.03);
  put(l.positionX, e[12]); put(l.positionY, e[13]); put(l.positionZ, e[14]);
  put(l.forwardX, -e[8]); put(l.forwardY, -e[9]); put(l.forwardZ, -e[10]); put(l.upX, e[4]); put(l.upY, e[5]); put(l.upZ, e[6]);
}
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
const BIRD_GAP = 5;   // birdsong at 20% of the old rate (user: too many birds)
function bird(dist) {
  const ctx = A.ctx, t = ctx.currentTime + 0.05, o = ctx.createOscillator(), g = ctx.createGain(), p = out(Math.random() * 1.8 - 0.9, 0.5);
  o.type = 'sine'; o.connect(g); g.connect(p); g.gain.value = 0;
  const vol = (0.035 + Math.random() * 0.05) * dist, ty = Math.random(); let tt = t;
  if (ty < 0.4) { const base = 2400 + Math.random() * 1800, n = 3 + (Math.random() * 6 | 0); for (let i = 0; i < n; i++) { const f = base * (0.8 + Math.random() * 0.5); o.frequency.setValueAtTime(f, tt); o.frequency.exponentialRampToValueAtTime(f * (Math.random() > 0.5 ? 1.5 : 0.65), tt + 0.075); g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(vol, tt + 0.012); g.gain.linearRampToValueAtTime(0, tt + 0.08); tt += 0.1 + Math.random() * 0.07; } }
  else if (ty < 0.65) { const f = 3500 + Math.random() * 1500, n = 8 + (Math.random() * 14 | 0); o.frequency.setValueAtTime(f, tt); for (let i = 0; i < n; i++) { g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(vol * 0.8, tt + 0.008); g.gain.linearRampToValueAtTime(0, tt + 0.035); o.frequency.setValueAtTime(f * (1 + (i % 2) * 0.08), tt); tt += 0.045; } }
  else if (ty < 0.85) { const f = 2600 + Math.random() * 800; o.frequency.setValueAtTime(f * 1.25, tt); g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(vol, tt + 0.03); g.gain.setValueAtTime(vol, tt + 0.28); g.gain.linearRampToValueAtTime(0, tt + 0.32); o.frequency.setValueAtTime(f, tt + 0.36); g.gain.linearRampToValueAtTime(vol, tt + 0.39); g.gain.setValueAtTime(vol, tt + 0.62); g.gain.linearRampToValueAtTime(0, tt + 0.7); tt += 0.75; }
  else { const f = 700 + Math.random() * 120; for (let i = 0; i < 2; i++) { o.frequency.setValueAtTime(f * (i ? 0.8 : 1), tt); g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(vol * 0.7, tt + 0.03); g.gain.linearRampToValueAtTime(0, tt + 0.3); tt += 0.42; } }
  o.start(t); o.stop(tt + 0.1);
}
function bubble(vol) { const ctx = A.ctx, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), f = 300 + Math.random() * 700; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 2.2, t + 0.07); o.connect(g); g.connect(out(A.riverPan.pan.value, 0.3)); env(g, t, 0.005, vol, 0.08); o.start(t); o.stop(t + 0.12); }
function cricket(vol) { const ctx = A.ctx, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 4200 + Math.random() * 900; o.connect(g); g.connect(out(Math.random() * 2 - 1, 0.2)); g.gain.value = 0; let tt = t; const n = 3 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) { g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(vol, tt + 0.008); g.gain.linearRampToValueAtTime(0, tt + 0.03); tt += 0.05; } o.start(t); o.stop(tt + 0.05); }
function owl() { const ctx = A.ctx, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.connect(g); g.connect(out(Math.random() * 1.6 - 0.8, 0.8)); g.gain.value = 0; [[0, 0.5], [0.7, 0.25], [1.05, 0.9]].forEach(([d, l]) => { o.frequency.setValueAtTime(390, t + d); o.frequency.linearRampToValueAtTime(350, t + d + l); g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.05, t + d + 0.06); g.gain.linearRampToValueAtTime(0, t + d + l); }); o.start(t); o.stop(t + 2.2); }
// one burst of filtered noise: the building block for steps, crunches and hooves
function grain(t, dest, buf, type, freq, q, vol, a, d) {
  const ctx = A.ctx, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buf; s.playbackRate.value = 0.85 + Math.random() * 0.3; f.type = type; f.frequency.value = freq; f.Q.value = q;
  s.connect(f); f.connect(g); g.connect(dest); env(g, t, a, vol, d); s.start(t, Math.random() * 2.5, a + d + 0.05);
}
// a short pitched knock (wood, hoof on stone): a falling tone through a resonance
function knockTone(t, dest, f0, f1, vol, d, type = 'triangle') {
  const ctx = A.ctx, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); o.connect(g); g.connect(dest); env(g, t, 0.002, vol, d); o.start(t); o.stop(t + d + 0.05);
}
// many tiny grains spread over a window: grit, gravel, snow crunch, dry leaves
function crunch(t, dest, n, span, lo, hi, q, vol, buf = A.white) {
  for (let i = 0; i < n; i++) grain(t + Math.random() * span, dest, buf, 'bandpass', lo + Math.random() * (hi - lo), q, vol * (0.4 + Math.random() * 0.6), 0.001, 0.008 + Math.random() * 0.018);
}
let stepSide = 1;
// a human footstep: heel strike, then the roll onto the toe, shaped per surface. side: -1 left foot, 1 right
// (alternates when not given); k: how hard the foot comes down (0.5 a slow step .. 1.4 a sprint)
export function footstep(surface, run, side = null, k = 1, pan = null) {
  if (!A.ctx || !A.sound) return;
  const ctx = A.ctx, t = ctx.currentTime + 0.005, v = 0.7 * k * (run ? 1.15 : 1) * (0.85 + Math.random() * 0.3);   // (softer: a step is heard, not clacked)
  stepSide = side ?? -stepSide;
  const p = out(pan ?? stepSide * 0.12, 0.05), toe = t + (run ? 0.05 : 0.09) + Math.random() * 0.02;
  // a recorded step where there is one (never the same take twice running), a little of the made one under it for weight
  const kind = { gravel: 'gravel', rock: 'rock', snow: 'snow', grass: 'grass', earth: 'grass' }[surface] ?? (surface === 'water' || surface === 'wood' ? null : 'grass');
  if (kind && takeOne('steps', kind, p, { gravel: 0.17, rock: 0.15, snow: 0.2, grass: 0.13 }[kind] * v, { rate: (run ? 1.06 : 0.96) + Math.random() * 0.1, len: run ? 0.26 : 0.42 })) knockTone(t, p, 95, 52, 0.03 * v, 0.05, 'sine');
  else if (surface === 'water') {
    grain(t, p, A.pink, 'lowpass', 1400, 0.7, 0.09 * v, 0.01, 0.22);
    grain(t + 0.05, p, A.white, 'bandpass', 2600, 1.2, 0.025 * v, 0.02, 0.18);
    bubble(0.03); if (Math.random() < 0.6) setTimeout(() => bubble(0.02), 90);
  } else if (surface === 'wood') {
    knockTone(t, p, 190 + Math.random() * 40, 110, 0.07 * v, 0.07);
    grain(t, p, A.pink, 'bandpass', 420, 3, 0.07 * v, 0.002, 0.06);    // hollow boards
    knockTone(toe, p, 260 + Math.random() * 40, 160, 0.03 * v, 0.04);
    if (Math.random() < 0.1) creak(0.035, 0.4);
  } else if (surface === 'snow') {
    grain(t, p, A.pink, 'lowpass', 900, 0.7, 0.05 * v, 0.01, 0.08);     // the boot packing down
    crunch(t + 0.01, p, run ? 14 : 10, 0.16, 1800, 4200, 3, 0.035 * v);  // squeaky crunch
  } else if (surface === 'rock') {
    knockTone(t, p, 110, 60, 0.055 * v, 0.06, 'sine');                    // the heel, a dull tap
    grain(t, p, A.pink, 'bandpass', 1000, 1.2, 0.022 * v, 0.003, 0.04);
    crunch(t, p, run ? 6 : 4, 0.1, 1400, 3400, 2, 0.016 * v);             // a little grit under the sole
    grain(toe, p, A.pink, 'bandpass', 1300, 1.5, 0.012 * v, 0.003, 0.03);
  } else if (surface === 'gravel') {   // a road or a beaten path: stones shifting under the boot
    knockTone(t, p, 100, 55, 0.04 * v, 0.05, 'sine');
    grain(t, p, A.pink, 'lowpass', 900, 0.7, 0.04 * v, 0.004, 0.05);
    crunch(t + 0.005, p, run ? 12 : 9, run ? 0.12 : 0.17, 900, 3200, 1.8, 0.022 * v);
    crunch(toe, p, run ? 4 : 3, 0.06, 1300, 3600, 2, 0.01 * v);          // the toe pushing off
  } else {   // grass and earth: a soft thud and a brush of blades
    knockTone(t, p, 90, 50, 0.045 * v, 0.06, 'sine');
    grain(t, p, A.pink, 'lowpass', 700, 0.7, 0.05 * v, 0.006, 0.07);
    grain(toe, p, A.pink, 'bandpass', 1200 + Math.random() * 500, 0.8, 0.014 * v, 0.02, 0.09);   // blades swish past the boot
    if (Math.random() < 0.5) crunch(t + 0.02, p, 3, 0.12, 2500, 4500, 2, 0.012 * v);          // a dry stalk or two
  }
  // the clothes: a jacket brushing as the arm swings past, softer than the step
  if (Math.random() < (run ? 0.9 : 0.55)) grain(t + 0.03 + Math.random() * 0.06, out(-stepSide * 0.2, 0), A.pink, 'bandpass', 2600 + Math.random() * 1500, 0.9, (run ? 0.011 : 0.006) * k, 0.04, run ? 0.12 : 0.18);
}
// breath, when the walk is hard (running, climbing, the thin air up high): effort 0..1. In, then out.
export function breath(effort, voice = 1) {   // (voice: a deeper chest < 1 < a lighter one)
  if (!A.ctx || !A.sound || effort < 0.05) return;
  const ctx = A.ctx, t = ctx.currentTime + 0.01, p = out(0, 0.04), e = Math.min(1, effort), inT = 0.22 + 0.2 * (1 - e), outT = 0.28 + 0.25 * (1 - e);
  // in: a rising hiss through the nose and mouth; out: lower, a soft 'hah' when it is hard
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = A.pink; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(1100 * voice, t); f.frequency.linearRampToValueAtTime(1700 * voice, t + inT);
  s.connect(f); f.connect(g); g.connect(p); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03 * e, t + inT * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + inT);
  s.start(t, Math.random() * 2, inT + 0.05);
  const t2 = t + inT + 0.04, s2 = ctx.createBufferSource(), f2 = ctx.createBiquadFilter(), g2 = ctx.createGain();
  s2.buffer = A.pink; f2.type = 'bandpass'; f2.Q.value = 0.8 + 1.2 * e; f2.frequency.setValueAtTime((900 + 300 * e) * voice, t2); f2.frequency.linearRampToValueAtTime(600 * voice, t2 + outT);
  s2.connect(f2); f2.connect(g2); g2.connect(p); g2.gain.setValueAtTime(0.0001, t2); g2.gain.linearRampToValueAtTime(0.04 * e, t2 + 0.05); g2.gain.exponentialRampToValueAtTime(0.0001, t2 + outT);
  s2.start(t2, Math.random() * 2, outT + 0.05);
}
// pushing off into a jump, and coming down: v is how fast the fall was (m/s)
export function jumpOff(surface) {
  if (!A.ctx || !A.sound) return;
  const t = A.ctx.currentTime + 0.005, p = out(0, 0.05);
  grain(t, p, A.pink, 'bandpass', surface === 'snow' ? 1500 : 1900, 0.9, 0.03, 0.005, 0.08);
  if (surface === 'gravel' || surface === 'rock') crunch(t, p, 5, 0.05, 2000, 5000, 2, 0.02);
}
export function landing(surface, v) {
  if (!A.ctx || !A.sound) return;
  const k = Math.min(1.6, 0.5 + v / 8);
  footstep(surface, true, -1, k); setTimeout(() => footstep(surface, true, 1, k * 0.8), 45 + Math.random() * 25);
  const t = A.ctx.currentTime + 0.01;
  if (surface !== 'water') knockTone(t, out(0, 0.08), 75, 40, 0.05 * k, 0.1, 'sine');   // the body's weight coming down
}
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
function musicTick(now, mood) {
  const ctx = A.ctx, root = 146.83;
  if (now > A.nextChord) {
    const deg = [0, 3, 4, 5][Math.random() * 4 | 0], notes = [SCALE[deg], SCALE[deg + 2], SCALE[deg + 4], SCALE[deg] + 12];
    notes.forEach((st, i) => { ['sine', 'triangle'].forEach((ty, j) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = ty; o.frequency.value = root * Math.pow(2, st / 12) * (j ? 1.003 : 1); o.connect(g); g.connect(A.musicG); const t = now + i * 0.25; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(j ? 0.003 : 0.006, t + 3); /* pads at half: they read as a drone */ g.gain.linearRampToValueAtTime(0.0001, t + 11); o.start(t); o.stop(t + 11.5); }); });
    A.nextChord = now + 8 + Math.random() * 5;
  }
  if (now > A.nextBell) {
    const st = SCALE[Math.random() * SCALE.length | 0] + 24, o = ctx.createOscillator(), g = ctx.createGain(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
    o.frequency.value = root * Math.pow(2, st / 12); o2.frequency.value = o.frequency.value * 2.76; o.connect(g); o2.connect(g2); g.connect(A.musicG); g2.connect(A.musicG);
    env(g, now, 0.01, 0.025 * mood, 3.5); env(g2, now, 0.005, 0.006 * mood, 1.2); o.start(now); o2.start(now); o.stop(now + 4); o2.stop(now + 2);
    A.nextBell = now + 1.6 + Math.random() * 3.5;
  }
}
let gust = 0;
export const getGust = () => gust;
export function audioTick(dt, info, ctx2) {
  if (!A.ctx || A.ctx.state !== 'running') return;
  const { player, camera, camYaw, night, rain = 0, snow = 0, wind = 0.4, inside = 0, village = 0 } = ctx2;
  hear(camera);
  const wet = rain * (1 - snow), calm = 1 - 0.8 * wet;   // birds and insects shelter from the rain
  const ctx = A.ctx, now = ctx.currentTime, set = (p, v, tc = 0.3) => p.setTargetAtTime(v, now, tc);
  gust = nz(now * 0.15, 3.3) * 0.5 + 0.5;
  const alt = sm(30, 290, player.pos.y);
  set(A.windG.gain, (0.02 + 0.22 * alt) * (0.55 + gust * 0.9) * (0.5 + 1.1 * wind), 0.6);
  set(A.rainG.gain, 0.1 * wet * (0.8 + 0.2 * gust), 1.2); set(A.rainLoG.gain, 0.22 * wet * wet, 1.5); set(A.windF.frequency, 280 + gust * 420 + alt * 300, 0.8);
  set(A.whistG.gain, alt * Math.max(0, gust - 0.45) * 0.05, 0.8); set(A.whistF.frequency, 900 + gust * 700, 1);
  set(A.leafG.gain, info.trees * 0.009 * (0.3 + gust), 0.6);
  const r = world.river, nr = nearestRiver(player.pos.x, player.pos.z);
  const d = Math.max(0, nr.d - r.width[nr.i]), sp = r.speed[nr.i], rv = (1 + sp * 6) / (1 + (d / 9) ** 2);
  set(A.riverG.gain, Math.min(0.65, rv * 0.35)); set(A.rushG.gain, Math.min(1, sp * 5 + 0.15) * 0.25);
  const ax = nr.x - camera.position.x, az = nr.z - camera.position.z, rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  set(A.riverPan.pan, clamp((ax * rx + az * rz) / (Math.hypot(ax, az) + 1), -0.85, 0.85), 0.15);
  const dl = Math.max(0, lakeDist(player.pos.x, player.pos.z));
  set(A.lapG.gain, 0.32 / (1 + (dl / 14) ** 2) * (0.6 + 0.4 * Math.sin(now * 0.9) * Math.sin(now * 0.37)), 0.2);
  set(A.beeG.gain, info.flowers * info.day * 0.004 * (1 - alt) * calm, 0.8);
  if (now > A.nextBubble) { if (rv > 0.12) bubble(Math.min(0.05, rv * 0.06)); A.nextBubble = now + 0.05 + Math.random() * 0.5 / (rv + 0.05); }
  const day = info.day, dawn = sm(4.8, 6, info.tod ?? 12) * (1 - sm(8, 10, info.tod ?? 12)), low = 1 - alt, open = 1 - Math.min(1, info.trees * 1.4), dry = 1 - 0.85 * wet;
  const birdRate = info.day * (0.25 + info.trees * 0.9 + info.flowers * 0.3) * (1 - alt * 0.85) * calm;
  if (now > A.nextBird) { if (birdRate > 0.05 && !((rec.has('meadow') && open > 0.4) || rec.has('dawn') || rec.has('village'))) bird(0.6 + Math.random() * 0.4); A.nextBird = now + BIRD_GAP * (0.6 + Math.random() * 3) / Math.max(birdRate, 0.05); }
  if (night > 0.3 && wet < 0.3 && now > A.nextCricket) { cricket(0.012 * night * (1 - alt)); A.nextCricket = now + 0.15 + Math.random() * 0.6; }
  if (night > 0.6 && now > A.nextOwl) { if (info.trees > 0.2) owl(); A.nextOwl = now + 15 + Math.random() * 25; }
  // the recordings: each as loud as the place has it, and the made sound of the same thing drawn down under it
  bed('village', 0.42 * village * day * dry); bed('herders', 0.2 * village * day * dry * sm(0.25, 0.8, village)); bed('dawn', 0.34 * dawn * dry * (0.35 + 0.65 * low));
  bed('meadow', 0.3 * day * (1 - dawn) * dry * open * low * (1 - village)); bed('pine', (0.1 + 0.5 * wind) * (0.5 + 0.7 * gust) * Math.min(1, info.trees * 1.5 + 0.35 * alt));
  bed('roof', inside > 0.4 ? 0.7 * wet * inside : 0, { room: true });
  const at = { x: nr.x, y: (nr.y ?? player.pos.y), z: nr.z }, fast = sm(0.35, 0.8, sp);
  bed('stream', Math.min(0.5, rv * 0.42) * (1 - 0.7 * fast), { from: at }); bed('fallsNear', Math.min(0.55, rv * 0.2) * fast, { from: at }); bed('fallsBig', sp > 0.5 ? 0.3 * fast / (1 + (d / 60) ** 2) : 0, { from: at });
  const under = (n, k = 0.15) => rec.on && rec.has(n) ? k : 1; if (rec.has('stream') || rec.has('fallsNear')) { set(A.riverG.gain, Math.min(0.65, rv * 0.35) * 0.2); set(A.rushG.gain, 0.03); }
  if (rec.has('pine')) set(A.leafG.gain, 0, 0.6); if (rec.has('roof') && inside > 0.4) set(A.rainG.gain, 0.02 * wet, 0.8);
  if (inside > 0.02) { set(A.windF.frequency, 200, 0.5); set(A.riverG.gain, Math.min(0.65, rv * 0.35) * under('stream') * (1 - 0.7 * inside)); }
  recordedTick(now, inside);
  if (A.music) musicTick(now, 0.7 + 0.3 * info.day);
}

// thunder: a crack for close strikes, then a long rolling rumble; arrives `delay` seconds after the flash
export function thunder(delay, strength) {
  if (!A.ctx || A.ctx.state !== 'running') return;
  const ctx = A.ctx, t = ctx.currentTime + delay, near = Math.min(1, strength / 1.2);
  const src = ctx.createBufferSource(); src.buffer = A.brown; src.playbackRate.value = 0.55 + Math.random() * 0.2;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(250 + 900 * near, t); lp.frequency.exponentialRampToValueAtTime(90, t + 5);
  const g = ctx.createGain(), peak = 0.5 + 0.6 * near, len = 4 + Math.random() * 3;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.08 + (1 - near) * 0.5);
  // rolls: a few swells as the sound returns from different parts of the bolt and the hills
  for (let i = 1; i <= 3; i++) g.gain.linearRampToValueAtTime(peak * (0.45 + Math.random() * 0.5) / i, t + i * len / 4);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(lp); lp.connect(g); g.connect(A.master); g.connect(A.rev); src.start(t, Math.random() * 2); src.stop(t + len + 0.1);
  if (near > 0.6) {
    const c = ctx.createBufferSource(); c.buffer = A.white; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const cg = ctx.createGain(); cg.gain.setValueAtTime(0.35 * near, t); cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    c.connect(hp); hp.connect(cg); cg.connect(A.master); c.start(t, Math.random()); c.stop(t + 0.4);
  }
}

/* the old house: clock, door, the feeling of the place */
// one tick of a long-case clock (alternating tock lower), placed left or right
export function clockTick(vol, tock, pan = 0) {
  if (!A.ctx || A.ctx.state !== 'running' || vol < 0.002) return;
  const ctx = A.ctx, t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = A.white; f.type = 'bandpass'; f.frequency.value = tock ? 1500 : 2100; f.Q.value = 7;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
  // the wooden case resonates a little under each tick
  const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = tock ? 260 : 330; og.gain.setValueAtTime(vol * 0.5, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  const p = out(pan, 0.35); s.connect(f); f.connect(g); g.connect(p); o.connect(og); og.connect(p);
  s.start(t, Math.random() * 2); s.stop(t + 0.06); o.start(t); o.stop(t + 0.08);
}
// something heavy hits the floor
export function thud(vol, pan = 0) {
  if (!A.ctx || A.ctx.state !== 'running') return;
  const ctx = A.ctx, t = ctx.currentTime, p = out(pan, 0.7);
  const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.25);
  og.gain.setValueAtTime(vol, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); o.connect(og); og.connect(p); o.start(t); o.stop(t + 0.4);
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = A.brown; f.type = 'lowpass'; f.frequency.value = 1800;
  g.gain.setValueAtTime(vol * 0.7, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); s.connect(f); f.connect(g); g.connect(p); s.start(t, Math.random()); s.stop(t + 0.2);
}
// knuckles on wood, n times
export function knock(n, vol, pan = 0) {
  if (!A.ctx || A.ctx.state !== 'running') return;
  const ctx = A.ctx, p = out(pan, 0.8);
  for (let i = 0; i < n; i++) {
    const t = ctx.currentTime + i * (0.32 + Math.random() * 0.12), o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = 'triangle'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.08); f.type = 'lowpass'; f.frequency.value = 900;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); o.connect(f); f.connect(g); g.connect(p); o.start(t); o.stop(t + 0.15);
  }
}
// slow footsteps on old boards somewhere else in the house
export function stepsElsewhere(n, vol, pan = 0, muffle = 900) {
  if (!A.ctx || A.ctx.state !== 'running') return;
  const ctx = A.ctx, p = out(pan, 0.6), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = muffle; lp.connect(p);
  for (let i = 0; i < n; i++) {
    const t = ctx.currentTime + i * (0.75 + Math.random() * 0.25), o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(95 + Math.random() * 20, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.15);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g); g.connect(lp); o.start(t); o.stop(t + 0.22);
    if (Math.random() < 0.45) {   // a board creaks under the weight
      const c = ctx.createOscillator(), cf = ctx.createBiquadFilter(), cg = ctx.createGain(), b = 200 + Math.random() * 150;
      c.type = 'sawtooth'; c.frequency.setValueAtTime(b, t + 0.05); c.frequency.linearRampToValueAtTime(b * (0.7 + Math.random() * 0.5), t + 0.5);
      cf.type = 'bandpass'; cf.frequency.value = 800; cf.Q.value = 4; cg.gain.setValueAtTime(0.0001, t); cg.gain.linearRampToValueAtTime(vol * 0.35, t + 0.12); cg.gain.linearRampToValueAtTime(0.0001, t + 0.5);
      c.connect(cf); cf.connect(cg); cg.connect(lp); c.start(t); c.stop(t + 0.55);
    }
  }
}
// a breathy whisper: noise shaped by moving vowel-like resonances, in short phrases
export function whisper(vol, pan = 0) {
  if (!A.ctx || A.ctx.state !== 'running') return;
  const ctx = A.ctx, t = ctx.currentTime, p = out(pan, 0.9), s = ctx.createBufferSource(); s.buffer = A.white;
  const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), g = ctx.createGain(); f1.type = f2.type = 'bandpass'; f1.Q.value = 6; f2.Q.value = 8;
  const len = 1.4 + Math.random() * 1.2, syl = 4 + (Math.random() * 5 | 0);
  g.gain.setValueAtTime(0.0001, t);
  for (let i = 0; i < syl; i++) {
    const a = t + i * len / syl, v = [[700, 1200], [400, 2200], [550, 1700], [300, 2600], [650, 1000]][Math.random() * 5 | 0];
    f1.frequency.setTargetAtTime(v[0], a, 0.03); f2.frequency.setTargetAtTime(v[1], a, 0.03);
    g.gain.linearRampToValueAtTime(vol * (0.6 + Math.random() * 0.4), a + 0.05); g.gain.linearRampToValueAtTime(vol * 0.1, a + len / syl * 0.9);
  }
  g.gain.linearRampToValueAtTime(0.0001, t + len + 0.1);
  s.connect(f1); s.connect(f2); f1.connect(g); f2.connect(g); g.connect(p); s.start(t, Math.random() * 2); s.stop(t + len + 0.2);
}
// small claws skittering across boards
export function skitter(vol, pan = 0) {
  if (!A.ctx || A.ctx.state !== 'running') return;
  const ctx = A.ctx, p = out(pan, 0.4), n = 10 + (Math.random() * 14 | 0);
  let tt = ctx.currentTime;
  for (let i = 0; i < n; i++) {
    tt += 0.03 + Math.random() * 0.06;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = A.white; f.type = 'highpass'; f.frequency.value = 3000;
    g.gain.setValueAtTime(vol * (0.5 + Math.random() * 0.5), tt); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.015); s.connect(f); f.connect(g); g.connect(p); s.start(tt, Math.random() * 2); s.stop(tt + 0.02);
  }
}
// the clock strikes: n deep bell strokes, each ringing on (bell partials, slow decay)
export function clockStrike(n, vol) {
  if (!A.ctx || A.ctx.state !== 'running') return;
  const ctx = A.ctx, t0 = ctx.currentTime + 0.3;
  for (let i = 0; i < n; i++) {
    const t = t0 + i * 2.4;
    for (const [ratio, amp, dec] of [[1, 1, 5], [2.0, 0.5, 3.5], [2.76, 0.35, 2.5], [5.4, 0.18, 1.2], [0.5, 0.4, 6]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 196 * ratio * (1 + (Math.random() - 0.5) * 0.004);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * amp * 0.18, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g); g.connect(A.master); g.connect(A.rev); o.start(t); o.stop(t + dec + 0.1);
    }
  }
}
// a slow creak: a rough, wavering tone (door hinge, floorboard)
// a door opening (its hinges, the boards) or its latch falling to
export function doorSound(shut, vol = 0.3, pan = 0) { if (!live()) return true; return takeOne('doors', shut ? 'latch' : 'open', out(pan, 0.25), vol); }
export function creak(vol, len = 0.9, pan = 0) {
  if (!A.ctx || A.ctx.state !== 'running') return;
  const ctx = A.ctx, t = ctx.currentTime, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), base = 160 + Math.random() * 120;
  o.type = 'sawtooth'; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 3;
  o.frequency.setValueAtTime(base, t);
  for (let i = 1; i <= 8; i++) o.frequency.linearRampToValueAtTime(base * (0.8 + Math.random() * 0.6), t + len * i / 8);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.08); g.gain.setValueAtTime(vol * 0.8, t + len * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + len);
  const p = out(pan, 0.5); o.connect(f); f.connect(g); g.connect(p); o.start(t); o.stop(t + len + 0.05);
}
// the door slams: a heavy thump, a rattle and the room ringing
export function slam(vol) {
  if (!A.ctx || A.ctx.state !== 'running') return;
  const ctx = A.ctx, t = ctx.currentTime, o = ctx.createOscillator(), og = ctx.createGain();
  o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.3);
  og.gain.setValueAtTime(vol, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.45); o.connect(og); og.connect(A.master); og.connect(A.rev); o.start(t); o.stop(t + 0.5);
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = A.brown; f.type = 'lowpass'; f.frequency.value = 1400;
  g.gain.setValueAtTime(vol * 0.9, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); s.connect(f); f.connect(g); g.connect(A.master); g.connect(A.rev); s.start(t); s.stop(t + 0.4);
}
// inside the old house: a low, uneasy drone and the wind finding the gaps
let hauntG = null;
export function hauntLevel(v) {
  if (!A.ctx) return;
  const ctx = A.ctx;
  if (!hauntG) {
    hauntG = ctx.createGain(); hauntG.gain.value = 0; hauntG.connect(A.master); hauntG.connect(A.rev);
    for (const f of [55, 55.7, 82.4, 116.5]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.value = f > 100 ? 0.012 : 0.03; o.connect(g); g.connect(hauntG); o.start(); }
    const s = ctx.createBufferSource(); s.buffer = A.pink; s.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 12;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.13; lg.gain.value = 300; lfo.connect(lg); lg.connect(bp.frequency); lfo.start();
    const wg = ctx.createGain(); wg.gain.value = 0.25; s.connect(bp); bp.connect(wg); wg.connect(hauntG); s.start();
  }
  hauntG.gain.setTargetAtTime(v, ctx.currentTime, 1.2);
}

/* ---------- animals ---------- */
const live = () => A.ctx && A.sound && A.ctx.state === 'running';
// one hoof striking the ground: a hollow clop on rock or wood, a dull thud and turf on grass.
// size: 1 horse, ~0.5 yak, ~0.3 sheep/goat (smaller hooves, higher and lighter)
export function hoof(vol, hard, pan = 0, size = 1) {
  if (!live()) return;
  const ctx = A.ctx, t = ctx.currentTime + 0.005, p = out(pan, 0.08), k = 1 / Math.sqrt(size), r = 0.9 + Math.random() * 0.2;
  if (hard) {
    knockTone(t, p, 900 * k * r, 520 * k, vol * 0.5, 0.035, 'sine');                // the hollow "clop" of horn on stone
    grain(t, p, A.white, 'bandpass', 1300 * k * r, 6, vol * 0.9, 0.001, 0.04);
    knockTone(t, p, 160 * k, 70, vol * 0.6 * size, 0.06, 'sine');
    if (Math.random() < 0.4) crunch(t + 0.01, p, 3, 0.05, 3000, 5000, 2, vol * 0.3);
  } else {
    knockTone(t, p, 95 * k * r, 45, vol * (0.9 + 0.5 * size), 0.08, 'sine');      // the weight landing on soft ground
    grain(t, p, A.pink, 'lowpass', 600 * k, 0.7, vol * 0.9, 0.004, 0.07);
    grain(t + 0.02, p, A.pink, 'bandpass', 2000 * k, 1, vol * 0.3, 0.01, 0.06);     // turf and grass
  }
}
// a sheep: a nasal, wavering "baa" through two vocal formants
export function bleat(vol, pan = 0, pitch = 1) {
  if (!live()) return;
  const ctx = A.ctx, t = ctx.currentTime, o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain(), p = out(pan, 0.25);
  const base = (260 + Math.random() * 140) * pitch, len = (0.55 + Math.random() * 0.5) / Math.sqrt(pitch);
  o.type = 'sawtooth'; o.frequency.setValueAtTime(base * 1.08, t); o.frequency.linearRampToValueAtTime(base, t + len);
  lfo.frequency.value = 22 + Math.random() * 6; lg.gain.value = base * 0.06; lfo.connect(lg); lg.connect(o.frequency);
  for (const [fq, q, k] of [[750, 6, 1], [1300, 8, 0.6], [2600, 10, 0.25]]) { const f = ctx.createBiquadFilter(), fg = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = fq; f.Q.value = q; fg.gain.value = k; o.connect(f); f.connect(fg); fg.connect(g); }
  g.connect(p); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.06); g.gain.setValueAtTime(vol * 0.85, t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.start(t); lfo.start(t); o.stop(t + len + 0.05); lfo.stop(t + len + 0.05);
}
// a horse's whinny: a high squeal falling into a fast, shaking whicker
export function whinny(vol, pan = 0) {
  if (!live()) return;
  const ctx = A.ctx, t = ctx.currentTime, o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = out(pan, 0.35);
  const len = 1.3 + Math.random() * 0.4;
  o.type = 'sawtooth'; o.frequency.setValueAtTime(700, t); o.frequency.linearRampToValueAtTime(1150, t + 0.25); o.frequency.exponentialRampToValueAtTime(420, t + len);
  lfo.frequency.setValueAtTime(9, t); lfo.frequency.linearRampToValueAtTime(16, t + len); lg.gain.setValueAtTime(30, t); lg.gain.linearRampToValueAtTime(140, t + len); lfo.connect(lg); lg.connect(o.frequency);
  f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 1.6; o.connect(f); f.connect(g); g.connect(p);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.08); g.gain.setValueAtTime(vol * 0.9, t + len * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.start(t); lfo.start(t); o.stop(t + len + 0.05); lfo.stop(t + len + 0.05);
}
// a horse blowing out through its nose
export function snort(vol, pan = 0) {
  if (!live()) return;
  const ctx = A.ctx, t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = out(pan, 0.1);
  s.buffer = A.white; f.type = 'bandpass'; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(500, t + 0.5); f.Q.value = 1.2;
  s.connect(f); f.connect(g); g.connect(p);
  g.gain.setValueAtTime(0.0001, t); for (let i = 0; i < 5; i++) { g.gain.linearRampToValueAtTime(vol * (1 - i * 0.15), t + i * 0.09 + 0.02); g.gain.linearRampToValueAtTime(vol * 0.2, t + i * 0.09 + 0.07); }
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6); s.start(t, Math.random() * 2, 0.7);
}
// the wanderer's two-note whistle, to call a horse
export function whistle(vol = 0.08) {
  if (!live()) return;
  const ctx = A.ctx, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(1500, t); o.frequency.linearRampToValueAtTime(2300, t + 0.22); o.frequency.setValueAtTime(1700, t + 0.32); o.frequency.linearRampToValueAtTime(2500, t + 0.6);
  o.connect(g); g.connect(out(0, 0.3)); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.04); g.gain.setValueAtTime(vol, t + 0.25); g.gain.linearRampToValueAtTime(0.0001, t + 0.3);
  g.gain.linearRampToValueAtTime(vol, t + 0.35); g.gain.setValueAtTime(vol, t + 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65); o.start(t); o.stop(t + 0.7);
}
// a dog's bark: a short, rough "woof", once or a few times
export function bark(vol, pan = 0, n = 1) {
  if (!live()) return;
  const ctx = A.ctx, p = out(pan, 0.3), base = 170 + Math.random() * 90;
  for (let i = 0; i < n; i++) {
    const t = ctx.currentTime + i * (0.28 + Math.random() * 0.12), o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.createBufferSource(), sf = ctx.createBiquadFilter(), sg = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(base * 1.6, t); o.frequency.exponentialRampToValueAtTime(base, t + 0.12);
    f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.4; o.connect(f); f.connect(g); g.connect(p); env(g, t, 0.01, vol, 0.13);
    s.buffer = A.white; sf.type = 'bandpass'; sf.frequency.value = 1600; sf.Q.value = 0.8; s.connect(sf); sf.connect(sg); sg.connect(p); env(sg, t, 0.005, vol * 0.5, 0.08);
    o.start(t); o.stop(t + 0.2); s.start(t, Math.random() * 2, 0.15);
  }
}
/* ---- a fight: the swing, the blow landing, someone going down ---- */
export function punchWhoosh(vol = 0.1, pan = 0) {
  if (!A.ctx || !A.sound) return;
  const ctx = A.ctx, t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = A.white; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(2200, t + 0.12); f.frequency.exponentialRampToValueAtTime(900, t + 0.22);
  s.connect(f); f.connect(g); g.connect(out(pan, 0.05)); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
  s.start(t, Math.random()); s.stop(t + 0.3);
}
// the blow: a low body thump with the slap of knuckles on cloth and skin; hard = a heavier one
export function punchHit(vol = 0.3, pan = 0, hard = false) {
  if (!A.ctx || !A.sound) return;
  const t = A.ctx.currentTime, o = out(pan, 0.12);
  knockTone(t, o, hard ? 95 : 120, 45, vol * (hard ? 0.9 : 0.7), hard ? 0.16 : 0.11, 'sine');
  grain(t, o, A.pink, 'lowpass', 900, 0.8, vol * 0.5, 0.002, 0.08);
  grain(t, o, A.white, 'bandpass', 2400 + Math.random() * 900, 1.1, vol * 0.35, 0.001, 0.035);
}
// someone falling: a heavy thud on the ground and the rustle of clothes
export function bodyFall(vol = 0.3, pan = 0) {
  if (!A.ctx || !A.sound) return;
  const t = A.ctx.currentTime, o = out(pan, 0.15);
  knockTone(t, o, 70, 38, vol, 0.28, 'sine'); grain(t, o, A.pink, 'lowpass', 600, 0.7, vol * 0.6, 0.004, 0.25);
  knockTone(t + 0.14, o, 90, 45, vol * 0.45, 0.14, 'sine'); grain(t + 0.05, o, A.pink, 'bandpass', 2200, 0.9, vol * 0.12, 0.03, 0.3);
}
// a yak's low grunt
export function grunt(vol, pan = 0) {
  if (!live()) return;
  const ctx = A.ctx, t = ctx.currentTime, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), len = 0.5 + Math.random() * 0.4;
  o.type = 'sawtooth'; o.frequency.setValueAtTime(85 + Math.random() * 20, t); o.frequency.linearRampToValueAtTime(65, t + len);
  f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 2; o.connect(f); f.connect(g); g.connect(out(pan, 0.2));
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.start(t); o.stop(t + len + 0.05);
}
// a temple bell: bronze, a few inharmonic partials ringing down slowly
export function templeBell(vol) {
  if (!live()) return;
  const ctx = A.ctx, t = ctx.currentTime, o0 = out(0, 0.35); if (takeOne('bell', 'ring', o0, vol * 1.1, { rate: 0.98 + Math.random() * 0.03 })) return;
  for (const [f, a, d] of [[523, 1, 3.5], [1247, 0.5, 2.2], [1789, 0.35, 1.6], [2563, 0.2, 1.0], [262, 0.3, 4.5]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.004);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * a * 0.25, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(o0); o.start(t); o.stop(t + d + 0.1);
  }
}

/* ---- the chai stall: the gas burner and the simmering pot (a steady bed, level set per frame),
   pouring, glasses, a sip, and the chaiwala's voice (recorded lines, decoded once) ---- */
let stallBed = null;
export function stallSound(vol, pan = 0) {
  if (!A.ctx) return;
  const ctx = A.ctx;
  if (!stallBed) {
    const loopS = (b, rate) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * 2); return s; };
    const p = ctx.createPanner(), g = ctx.createGain(); p.panningModel = 'HRTF'; p.rolloffFactor = 0; g.gain.value = 0; p.connect(g); g.connect(A.master);
    const roar = ctx.createBiquadFilter(); roar.type = 'bandpass'; roar.frequency.value = 260; roar.Q.value = 0.8;
    const hiss = ctx.createBiquadFilter(); hiss.type = 'highpass'; hiss.frequency.value = 3200; const hg = ctx.createGain(); hg.gain.value = 0.18;
    loopS(A.brown, 1.6).connect(roar); roar.connect(p); loopS(A.white, 1).connect(hiss); hiss.connect(hg); hg.connect(p);
    stallBed = { p, g, nextBub: 0 };
  }
  const live = A.sound && vol > 0.002;
  stallBed.g.gain.setTargetAtTime(live ? vol * 0.5 : 0, ctx.currentTime, 0.3); if (pan) { stallBed.p.positionX.value = pan.x; stallBed.p.positionY.value = pan.y; stallBed.p.positionZ.value = pan.z; }
  // the pot simmering: small low bubbles
  if (live && ctx.currentTime > stallBed.nextBub) {
    stallBed.nextBub = ctx.currentTime + 0.05 + Math.random() * 0.22;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), f = 140 + Math.random() * 260;
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.8, t + 0.05); o.connect(g); g.connect(stallBed.p);
    env(g, t, 0.004, vol * 0.25, 0.06); o.start(t); o.stop(t + 0.1);
  }
}
export function pourSound(vol, pan = 0, len = 1.6) {
  if (!A.ctx || !A.sound) return;
  const ctx = A.ctx, t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = A.white; f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1700, t + len);   // the pitch rises as the glass fills
  s.connect(f); f.connect(g); g.connect(out(pan, 0.15));
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * 0.5, t + 0.08); g.gain.setValueAtTime(vol * 0.5, t + len - 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.start(t, Math.random()); s.stop(t + len + 0.05);
}
export function clinkSound(vol, pan = 0) {
  if (!A.ctx || !A.sound) return;
  const ctx = A.ctx, t = ctx.currentTime, o0 = out(pan, 0.2);
  for (const [f, a, d] of [[2630, 1, 0.5], [4170, 0.6, 0.35], [6020, 0.35, 0.2]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * (0.97 + Math.random() * 0.06); o.connect(g); g.connect(o0); env(g, t, 0.002, vol * a * 0.12, d); o.start(t); o.stop(t + d + 0.05); }
}
export function sipSound(vol) {
  if (!A.ctx || !A.sound) return;
  const ctx = A.ctx, t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = A.pink; f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(700, t + 0.45);
  s.connect(f); f.connect(g); g.connect(out(0, 0.05)); env(g, t, 0.05, vol * 0.6, 0.4); s.start(t, Math.random()); s.stop(t + 0.55);
}
const voices = {};
export function loadVoices(names, base) {
  if (!A.ctx) return;
  for (const n of names) if (!voices[n]) { voices[n] = 'loading'; fetch(base + n + '.mp3').then(r => r.arrayBuffer()).then(b => A.ctx.decodeAudioData(b)).then(buf => { voices[n] = buf; }).catch(() => { delete voices[n]; }); }
}
// plays a line; returns its length in seconds (0 if not loaded yet)
export function sayLine(name, vol, pan = 0) {
  const b = voices[name]; if (!A.ctx || !A.sound || !(b instanceof AudioBuffer)) return 0;
  const ctx = A.ctx, s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g); g.connect(out(pan, 0.12)); s.start(); return b.duration;
}
// a bite: a soft crunch (biscuit, pastry) or a quiet squish (sweets, rice), close to the ear
export function biteSound(vol, crisp = 1) {
  if (!A.ctx || !A.sound) return;
  const t = A.ctx.currentTime, o = out(0, 0.04);
  if (crisp > 0.5) crunch(t, o, 14, 0.12, 1800, 5200, 2, vol * 0.5);
  else crunch(t, o, 6, 0.1, 500, 1400, 1.5, vol * 0.35, A.pink);
  knockTone(t, o, 180, 90, vol * 0.12, 0.06, 'sine');   // the jaw
}
// a shop's small noises: coins on the counter, a paper bag
export function coinSound(vol, pan = 0) {
  if (!A.ctx || !A.sound) return;
  const ctx = A.ctx, t = ctx.currentTime, o0 = out(pan, 0.15);
  for (let k = 0; k < 3; k++) for (const [f, a, d] of [[3900, 1, 0.25], [6100, 0.5, 0.15]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * (0.94 + Math.random() * 0.12); o.connect(g); g.connect(o0); env(g, t + k * 0.09, 0.001, vol * a * 0.05, d); o.start(t + k * 0.09); o.stop(t + k * 0.09 + d + 0.05); }
}
export function bagSound(vol, pan = 0) {
  if (!A.ctx || !A.sound) return;
  const t = A.ctx.currentTime; crunch(t, out(pan, 0.1), 22, 0.35, 2500, 7000, 1.2, vol * 0.25);
}

/* ---- the old jeep: a four-cylinder engine (a growl at the firing rate, brighter as it works), the tyres on
   the road or the rough, and its horn. engine(on); engineSet(rpm, load, speed, rough) each frame. ---- */
const E = { on: false };
export function engine(on) {
  if (!A.ctx) return;
  const ctx = A.ctx, t = ctx.currentTime;
  if (on && !E.on) {
    E.on = true;
    if (!E.g) {
      const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
      E.g = gain(0); E.g.connect(A.master); const rg = gain(0.12); E.g.connect(rg); rg.connect(A.rev);
      E.f = ctx.createBiquadFilter(); E.f.type = 'lowpass'; E.f.frequency.value = 300; E.f.Q.value = 0.7; E.f.connect(E.g);
      // (a second gentle low-pass after the first: the buzz of the raw waves off, a rounder rumble left; it was harsh)
      E.f2 = ctx.createBiquadFilter(); E.f2.type = 'lowpass'; E.f2.frequency.value = 700; E.f2.Q.value = 0.5;
      E.o1 = ctx.createOscillator(); E.o1.type = 'sawtooth'; E.o2 = ctx.createOscillator(); E.o2.type = 'square';
      const g1 = gain(0.32), g2 = gain(0.05); E.o1.connect(g1); g1.connect(E.f); E.o2.connect(g2); g2.connect(E.f);
      // the body of the sound: a soft sine at the firing rate, an octave down too (the deep thrum of a big old four)
      E.o3 = ctx.createOscillator(); E.o3.type = 'sine'; const g3 = gain(0.55); E.o3.connect(g3); g3.connect(E.f);
      // the lumpy idle: the loudness pulsed at the firing rate, unevenly
      E.lfo = ctx.createOscillator(); E.lfo.type = 'triangle'; E.lg = gain(0.35); E.am = gain(0.65); E.lfo.connect(E.lg); E.lg.connect(E.am.gain); E.f.disconnect(); E.f.connect(E.f2); E.f2.connect(E.am); E.am.connect(E.g);
      // intake and exhaust breath
      E.n = ctx.createBufferSource(); E.n.buffer = A.brown; E.n.loop = true; E.nf = ctx.createBiquadFilter(); E.nf.type = 'bandpass'; E.nf.frequency.value = 300; E.nf.Q.value = 1.2; E.ng = gain(0.4); E.n.connect(E.nf); E.nf.connect(E.ng); E.ng.connect(E.g);
      // the tyres: a low rumble on tarmac, a crunching hiss on the rough
      E.tg = gain(0); E.tg.connect(A.master); E.t = ctx.createBufferSource(); E.t.buffer = A.pink; E.t.loop = true; E.tf = ctx.createBiquadFilter(); E.tf.type = 'lowpass'; E.tf.frequency.value = 500; E.t.connect(E.tf); E.tf.connect(E.tg);
      E.o1.start(); E.o2.start(); E.o3.start(); E.lfo.start(); E.n.start(0, Math.random() * 2); E.t.start(0, Math.random() * 2);
    }
    // the starter: a few groaning turns, then it catches
    for (let i = 0; i < 5; i++) grain(t + i * 0.13, out(0, 0.05), A.brown, 'bandpass', 160 + i * 12, 2, 0.12, 0.02, 0.1);
    E.g.gain.cancelScheduledValues(t); E.g.gain.setValueAtTime(0.0001, t); E.g.gain.setTargetAtTime(0.11, t + 0.6, 0.1);
    engineSet(1300, 0.3, 0, 0, 0.6); setTimeout(() => E.on && engineSet(800, 0, 0, 0), 900);
  } else if (!on && E.on) {
    E.on = false; E.g.gain.cancelScheduledValues(t); E.g.gain.setTargetAtTime(0.0001, t, 0.18); E.tg.gain.setTargetAtTime(0, t, 0.2);
    knockTone(t + 0.25, out(0, 0.05), 70, 40, 0.06, 0.2, 'sine');   // the last shudder as it stops
  }
}
export function engineSet(rpm, load, speed, rough, lag = 0.06) {
  if (!E.on || !E.g) return;
  const t = A.ctx.currentTime, fire = rpm / 30;   // four cylinders, four strokes: two firings a turn
  E.o1.frequency.setTargetAtTime(fire, t, lag); E.o2.frequency.setTargetAtTime(fire * 2.01, t, lag); E.o3.frequency.setTargetAtTime(fire * 0.5, t, lag);
  E.lfo.frequency.setTargetAtTime(fire * 0.5, t, lag);
  E.lg.gain.setTargetAtTime(0.35 * (1 - Math.min(1, rpm / 2500)), t, 0.1);
  E.f.frequency.setTargetAtTime(160 + rpm * 0.07 + load * 320, t, 0.12); E.f2.frequency.setTargetAtTime(420 + rpm * 0.08, t, 0.12);
  E.nf.frequency.setTargetAtTime(160 + rpm * 0.1, t, 0.1); E.ng.gain.setTargetAtTime(0.2 + load * 0.35, t, 0.15);
  E.g.gain.setTargetAtTime(0.1 + load * 0.05 + rpm / 60000, t, 0.2);
  E.tf.frequency.setTargetAtTime(rough ? 1800 : 380, t, 0.2);
  E.tg.gain.setTargetAtTime(Math.min(0.11, speed * (rough ? 0.008 : 0.005)), t, 0.15);
}
// the horn: two reedy notes together, a little out of tune, as on an old jeep
let hornNodes = null;
export function horn(on) {
  if (!A.ctx || !A.sound) return;
  const ctx = A.ctx, t = ctx.currentTime;
  if (on && !hornNodes) {
    const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.9;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.07, t + 0.03); f.connect(g); g.connect(out(0, 0.15));
    const os = [392, 497].map(fr => { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = fr * (0.995 + Math.random() * 0.01); o.connect(f); o.start(t); return o; });
    hornNodes = { g, os };
  } else if (!on && hornNodes) {
    const { g, os } = hornNodes; hornNodes = null;
    g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.0001, t, 0.03); os.forEach(o => o.stop(t + 0.2));
  }
}
// a flock going up: a rush of small wing-beats, thinning as they climb
export function wingClap(at, vol) {
  if (!A.ctx || !A.sound) return; const t = A.ctx.currentTime, o = out(at, 0.15);
  for (let i = 0; i < 26; i++) { const k = i / 26; grain(t + k * 1.1 + Math.random() * 0.03, o, A.pink, 'bandpass', 700 + Math.random() * 900, 1.1, vol * 0.16 * (1 - k), 0.008, 0.035); }
}
