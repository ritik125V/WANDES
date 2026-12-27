// Closing one's eyes: a blink, behind which a thing is done that would look wrong done in sight (getting into the saddle);
// and a night's sleep in the cottage's bed, the hours running by until morning. Counts the days, too.
import * as THREE from 'three';
import { houses } from '../world/houses.js';
import { emit } from '../core/events.js';
import { part } from '../core/save.js';
import { inView } from '../core/facing.js';
import { share } from '../core/share.js';

const $ = id => document.getElementById(id);
/** the lids come down, mid() is done, and they open again */
let blinkT = 0;
export function blink(mid, hold = 170) {
  const l = $('lids'); if (blinkT) return; l.style.setProperty('--lid', '.24s'); l.className = 'shut';
  blinkT = setTimeout(() => { mid(); blinkT = setTimeout(() => { l.className = ''; blinkT = 0; }, hold); }, 270);
}

/* ---- the days: one more every midnight; 'dawn' at five each morning ---- */
export const days = { n: 1, dawned: 1 }; let last = null;
/** the day as the room counts it: what is settled by the day (who is at home, when a shop shuts) goes by this */
export const roomDay = () => days.n + (share.on ? share.day : 0);
part('days', { get: () => ({ n: days.n, d: days.dawned }), set: v => { days.n = v.n || 1; days.dawned = v.d ?? days.n; last = null; } });
export function daysTick(tod) {
  if (last !== null && tod < last - 12) days.n++; else if (share.on && last !== null && last < 1 && tod > 23) days.n--; last = tod;   // (the room's clock, a moment behind yours over midnight: not a day more)
  if (tod >= 5 && days.dawned < days.n) { days.dawned = days.n; emit('dawn', { n: days.n }); }
}

/* ---- sleep ---- */
export const rest = { on: false, prompt: '', eye: null, onToast: null, wait: false, her: null };   // (wait: it is morning, F to get up; her: Lana, together.js: toBed, settled, lookTo, nightPassed)
const WAKE = 6.75, DOWN = 2.0, RUN = 5.5, UP = 2.4; let S = null; const ease = k => k * k * (3 - 2 * k);
const bedNear = p => { const h = houses.home, b = h?.bed; return b && Math.abs(p.pos.y - b.y) < 0.9 && Math.hypot(p.pos.x - b.x, p.pos.z - b.z) < 2.0 && inView(b.x, b.z) ? b : null; };
export function restPrompt(player) { rest.prompt = rest.wait ? 'Wake up' : !rest.on && !player.sit && !player.mount && !player.busy && !player.carry && bedNear(player) ? 'Sleep until morning' : ''; }
/** F, in the morning */
export function wakeUp() { if (!rest.wait) return false; rest.wait = false; S.woken = true; S.t0 = S.t; return true; }
/** into bed. G: { player, cam, sky, setTime, guest (the clock is somebody else's), done(night) } */
export function sleep(G) {
  const b = bedNear(G.player); if (!b || rest.on) return false;
  if (G.guest) { rest.onToast?.('A friend keeps the time in this room: only they can sleep until morning'); return true; }
  const from = G.sky.tod, hours = (WAKE - from + 24) % 24 || 24; rest.on = true; S = { G, t: 0, from, hours, night: from >= 18 || from < 5, fpv: G.cam.fpv };
  G.player.speed = 0; G.player.goto = null; G.player.busy = { hold: true, cancel() { } };
  const h = houses.home, f = (u, v) => [u * h.cos + v * h.sin, -u * h.sin + v * h.cos], foot = f(0.1, 1), p = b.pillow;
  S.eye = new THREE.Vector3(p.x, p.y + 0.12, p.z); S.up = new THREE.Vector3(p.x + foot[0] * 3, p.y + 1.35, p.z + foot[1] * 3); S.sat = new THREE.Vector3(p.x + foot[0] * 0.2, p.y + 0.5, p.z + foot[1] * 0.2);
  // (Lana: there before you, or a little after)
  S.her = !!rest.her?.toBed(h, Math.random() < 0.45); S.look = S.up.clone();
  $('lids').style.setProperty('--lid', '.35s'); $('lids').className = 'shut'; return true;
}
export function restTick(dt) {
  if (!rest.on) return; const L = $('lids'), C = $('sleepclock'), { G } = S, t = S.t += dt;
  if (t < 0.4) return;   // (the eyes shut: from standing to lying)
  if (!S.lain) { S.lain = true; G.cam.fpv = true; rest.eye = { pos: S.eye.clone(), at: S.up }; L.style.setProperty('--lid', '1.1s'); L.className = 'half'; }
  // your head turned towards her while she comes, and in the morning
  if (S.her && !S.woken) { const a = !S.shut || rest.wait ? rest.her.lookTo() : null; if (a) S.look.lerp(a, 1 - Math.exp(-2.6 * dt)); rest.eye.at = S.look; }
  if (S.her && !S.shut && !rest.her.settled() && t < 16) { S.t = Math.min(S.t, 0.4 + DOWN * 0.45); S.long = (S.long || 0) + dt; if (S.long < 14) return; }
  if (S.t > 0.4 + DOWN * 0.45 && !S.shut) { S.shut = true; L.className = 'asleep'; }
  const k = (t - 0.4 - DOWN) / RUN;
  if (k > 0 && k < 1) { const h = (S.from + S.hours * ease(k)) % 24; G.setTime(h); C.hidden = false; C.firstElementChild.textContent = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`; C.lastElementChild.textContent = S.night ? 'The night goes by' : 'You sleep the day away'; }
  if (k >= 1 && !S.dawn) { S.dawn = true; G.setTime(WAKE); if (S.her) rest.her.nightPassed(); rest.wait = true; C.hidden = true; L.style.setProperty('--lid', '1.2s'); L.className = ''; }
  if (S.woken) { const q = Math.min(1, (t - S.t0) / UP); rest.eye.pos.lerpVectors(S.eye, S.sat, ease(q));
    if (q >= 1) { const b = houses.home.bed.beside; G.player.pos.set(b.x, b.y, b.z); G.player.yaw = b.yaw + Math.PI; G.cam.yaw = b.yaw; G.player.busy = null; G.cam.fpv = S.fpv; rest.on = false; rest.eye = null; const night = S.night; S = null; blink(() => { }, 60); G.done(night); } }
}
/** while in bed, the view from the pillow (after the camera has been placed) */
export function restView(camera) { if (!rest.eye) return; camera.position.copy(rest.eye.pos); camera.lookAt(rest.eye.at); camera.updateMatrixWorld(); }
