// The bombsight, on B in any aeroplane with bombs: you look straight down out of its belly through a green tube. The mouse moves the cross
// over the ground, a click sets the target under it (or the mark on your map is the target), and from then on the sight flies the
// aeroplane there by itself, as the real ones did: level, turned to the target, unless you take the stick. A second click arms it, and the bomb
// goes at the right moment. A radar goes round for whatever moves, a map shows the way. Pure part: helm(), tested.
import * as THREE from 'three';
import { bombs, dropBomb, whereFrom } from '../world/bombs.js';
import { hAt, waterAt } from '../world/data.js';
import { planes } from '../world/planes.js';
import { jeeps } from '../world/jeeps.js';
import { people } from '../world/people.js';
import { grade } from '../post.js';
import { A } from '../audio/ambience.js';
import { sky } from '../world/sky.js';
import { nav } from './nav.js';
import { mapInto } from './hud.js';

export const sight = { on: false, target: null, armed: false, onToast: null, dropped: 0, state: '' };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ground = (x, z) => Math.max(hAt(x, z), waterAt(x, z));
const GREEN = '#7dff9a', DIM = 'rgba(125,255,154,.45)', RED = '#ff6a4d', REACH = 700;
let el = null, g = null, j = null, fov0 = 0, zoom = 0, off = { f: 0, r: 0 }, level = 0, away = false, was = 1e9, fall = null, watch = null, drawT = 0, greatT = 0, mapT = 0, swept = 0, beepT = 0, chart = null, blips = [], shownT = 0;
const ZOOMS = [48, 30, 17, 9], _v = new THREE.Vector3(), _u = new THREE.Vector3(), look = new THREE.Vector3(), at = new THREE.Vector3();

/** what the sight does with the stick. s: the flight, T: { x, z } or null, level: the height to keep. Gives { f, side, away }: f as the W and S keys (+ pushes the nose down) */
export function helm(s, T, level, away = false) {
  let want = 0; if (T) {
    const dx = T.x - s.x, dz = T.z - s.z, d = Math.hypot(dx, dz), e = wrap(Math.atan2(dx, dz) - s.yaw), room = Math.max(420, s.speed * 13);
    if (away) { if (d > room) away = false; } else if (d < room * 0.8 && Math.abs(e) > 0.9) away = true;   // (gone past it, or too near to turn in: straight on first, then round)
    if (!away) want = clamp(-e * 1.9, -0.72, 0.72);
  }
  const vy = clamp((level - s.y) * 0.35, -7, 6), nose = clamp(vy / Math.max(12, s.speed), -0.28, 0.24);
  return { side: clamp((want - s.roll) * 2.2 - (s.wr || 0) * 0.35, -0.85, 0.85), f: -clamp((nose - s.pitch) * 3.2 - (s.wp || 0) * 0.4, -0.8, 0.8), away };
}
planes.pilot = (q, f, side) => {
  if (!sight.on || q !== j || !q.S.air || q.dead) return null; const s = q.S; if (Math.abs(f) > 0.15 || Math.abs(side) > 0.15) { level = s.y; return null; }   // (your own hand on the stick: it is yours)
  let top = -1e9; for (let d = 0; d <= 700; d += 70) top = Math.max(top, ground(s.x + Math.sin(s.yaw) * d, s.z + Math.cos(s.yaw) * d)); level = Math.max(level, top + (q.K.great ? 90 : 45));   // (over the hills, not into them)
  const h = helm(s, watch ? null : sight.target, level, away); away = h.away; return h;
};

export function toggleSight(player) {
  if (sight.on) { closeSight(); return; } const q = player.drive; if (!q?.plane) return;
  if (!q.K.rack) { sight.onToast?.('This one was made for stunts: it carries no bombs', 2400); return; } if (!q.S.air || q.alt < 12) { sight.onToast?.('Get into the air first', 1800); return; }
  j = q; sight.on = bombs.sighting = true; sight.armed = false; sight.target = null; watch = null; away = false; was = 1e9; zoom = 0; level = q.S.y; fall = whereFrom(q); shownT = 0; off = { f: Math.max(60, q.alt * 0.6), r: 0 }; if (fall) off = local(fall);
  if (!el) { el = document.createElement('div'); el.id = 'bombsight'; el.innerHTML = '<canvas></canvas>'; document.body.append(el); g = el.firstChild.getContext('2d'); } el.hidden = false; document.body.classList.add('sighting');
  if (nav.target && Math.hypot(nav.target.x - q.S.x, nav.target.z - q.S.z) < 6000) { setAt(nav.target.x, nav.target.z); sight.onToast?.('The mark on your map is the target', 2400); }
}
export function closeSight() { if (!sight.on) return; sight.on = sight.armed = bombs.sighting = false; sky.sight = 0; sight.target = watch = null; el.hidden = true; document.body.classList.remove('sighting'); grade.sight = 0; }
const local = p => { const s = j.S, dx = p.x - s.x, dz = p.z - s.z, a = Math.sin(s.yaw), b = Math.cos(s.yaw); return { f: dx * a + dz * b, r: -dx * b + dz * a }; };   // (ahead, and to the right)
const world = o => { const s = j.S, a = Math.sin(s.yaw), b = Math.cos(s.yaw); return { x: s.x + a * o.f - b * o.r, z: s.z + b * o.f + a * o.r }; };
function setAt(x, z) { sight.target = { x, z, y: ground(x, z) }; sight.armed = false; away = false; was = 1e9; beep(880, 0.07); }
/** the click: the target, then the bomb */
export function sightClick() {
  if (!sight.on || watch) return; if (!sight.target) { const p = world(off); setAt(p.x, p.z); return; }
  if (!(j.bombs > 0)) { sight.onToast?.('No bombs left. Stand on a strip and the rack is filled again', 3600); return; } sight.armed = !sight.armed; beep(sight.armed ? 1320 : 660, 0.09);
}
export function sightClear() { if (sight.target) { off = local(sight.target); const m = Math.hypot(off.f, off.r); if (m > REACH) { off.f *= REACH / m; off.r *= REACH / m; } sight.target = null; sight.armed = false; beep(520, 0.07); } }
export function sightLook(dx, dy, k) { if (sight.target || watch) return; const m = Math.max(30, j.alt) * k * [0.62, 0.42, 0.26, 0.15][zoom]; off.r = clamp(off.r + dx * m, -REACH, REACH); off.f = clamp(off.f - dy * m, -REACH * 0.4, REACH); }
export function sightZoom(s) { zoom = clamp(zoom - s, 0, ZOOMS.length - 1); }
function beep(f, t, v = 0.05) { if (!A.ctx || !A.sound || A.ctx.state !== 'running') return; const o = A.ctx.createOscillator(), q = A.ctx.createGain(), n = A.ctx.currentTime; o.type = 'square'; o.frequency.value = f; q.gain.setValueAtTime(v * A.vol, n); q.gain.exponentialRampToValueAtTime(0.0004, n + t); o.connect(q).connect(A.ctx.destination); o.start(n); o.stop(n + t); }

/** each frame, after the game has set its own camera */
export function sightTick(dt, camera, player) {
  if (!sight.on) { if (fov0) { camera.fov = fov0; camera.updateProjectionMatrix(); fov0 = 0; } return; }
  if (player.drive !== j || !j.S.air || player.knockedOut) { closeSight(); return; }
  const s = j.S, T = sight.target; if (!j.K.great || (greatT -= dt) <= 0) { greatT = 0.1; fall = whereFrom(j); }
  // the moment: when where it would fall comes up to the target
  if (T && fall && !watch) {
    const a = Math.sin(s.yaw), b = Math.cos(s.yaw), ex = T.x - fall.x, ez = T.z - fall.z, along = ex * a + ez * b, side = Math.abs(ex * b - ez * a), R = j.K.great ? bombs.great : bombs.wide; sight.eta = along > 0 ? along / Math.max(5, s.speed) : null; sight.miss = side;
    if (sight.armed && side < R * 0.75 && along < Math.max(1.5, s.speed * dt * 0.6) && along > -R * 0.6) { if (dropBomb(player)) { sight.dropped++; watch = { T, t: 0, fell: bombs.fell, long: j.K.great ? 70 : 16, after: 0 }; beep(1760, 0.3); } sight.armed = false; }
    if (sight.armed && sight.eta != null && sight.eta < 6 && (beepT -= dt) <= 0) { beepT = clamp(sight.eta / 8, 0.09, 0.6); beep(1180, 0.05); }
  }
  if (watch) { watch.t += dt; if (bombs.fell > watch.fell) watch.after += dt; if (watch.after > 3.2 || watch.t > watch.long) { watch = null; sight.target = null; off = fall ? local(fall) : off; } }
  // the eye: under the belly, turned to the cross, the way you fly being up
  const p = watch?.T || sight.target || world(off); at.set(p.x, ground(p.x, p.z), p.z); if (shownT === 0) look.copy(at); look.lerp(at, 1 - Math.exp(-(sight.target ? 9 : 22) * dt)); shownT += dt;
  camera.position.set(s.x, s.y - 2.2, s.z); _u.set(Math.sin(s.yaw), 0.0001, Math.cos(s.yaw)); _v.copy(look).sub(camera.position); if (_v.y > -4) look.y = camera.position.y - 4; if (_v.normalize().dot(_u) > 0.985) _u.set(0, 1, 0); camera.up.copy(_u); camera.lookAt(look); camera.up.set(0, 1, 0);
  fov0 ||= camera.fov; const F = camera.fov + (ZOOMS[zoom] - camera.fov) * (1 - Math.exp(-10 * dt)); if (Math.abs(F - camera.fov) > 0.01) { camera.fov = F; camera.updateProjectionMatrix(); } camera.updateMatrixWorld(true);
  grade.sight = Math.min(1, shownT * 5); grade.dark = sky.night || 0; sky.sight = (sky.night || 0) * 1.1;   // (it makes much of what little light there is: weather.js adds this to the light from above)
  if ((drawT -= dt) <= 0) { drawT = 1 / 40; draw(camera); }
}

/* ---------- what is written on the tube ---------- */
function draw(camera) {
  const c = el.firstChild, W = innerWidth, H = innerHeight, k = Math.min(1.5, devicePixelRatio || 1); if (c.width !== Math.round(W * k) || c.height !== Math.round(H * k)) { c.width = Math.round(W * k); c.height = Math.round(H * k); chart = null; }
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); const s = j.S, u = Math.max(0.75, Math.min(1.25, H / 800)), T = sight.target, cx = W / 2, cy = H / 2, P = (x, y, z) => { _v.set(x, y, z).project(camera); return _v.z > 1 ? null : [(_v.x + 1) / 2 * W, (1 - _v.y) / 2 * H]; };
  g.lineWidth = 1.5; g.strokeStyle = g.fillStyle = GREEN; g.font = `600 ${15 * u}px "Barlow Condensed",ui-monospace,monospace`; g.textBaseline = 'middle'; g.shadowColor = 'rgba(80,255,130,.8)'; g.shadowBlur = 5;
  const line = (...a) => { g.beginPath(); for (let i = 0; i < a.length; i += 4) { g.moveTo(a[i], a[i + 1]); g.lineTo(a[i + 2], a[i + 3]); } g.stroke(); }, say = (t, x, y, al = 'left', col = GREEN) => { g.textAlign = al; g.fillStyle = col; g.fillText(t, x, y); g.fillStyle = GREEN; };
  // the cross, with marks along its arms
  const R = 120 * u, q = 16 * u; line(cx - R, cy, cx - q, cy, cx + q, cy, cx + R, cy, cx, cy - R, cx, cy - q, cx, cy + q, cx, cy + R); for (let i = 1; i <= 4; i++) { const d = q + (R - q) * i / 4, l = i === 4 ? 8 : 4; line(cx - d, cy - l, cx - d, cy + l, cx + d, cy - l, cx + d, cy + l, cx - l, cy - d, cx + l, cy - d, cx - l, cy + d, cx + l, cy + d); }
  // round what moves down there
  g.lineWidth = 1.2; for (const b of blips) { const p = P(b.x, b.y, b.z); if (!p || p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) continue; const e = (b.big ? 15 : 8) * u * (1 + zoom * 0.35); g.strokeStyle = b.big ? GREEN : DIM; g.strokeRect(p[0] - e, p[1] - e, e * 2, e * 2); if (b.name) say(b.name, p[0] + e + 5, p[1], 'left', DIM); } g.strokeStyle = GREEN;
  // where it would come down now, as wide as it harms; and the target
  const wide = j.K.great ? bombs.great : bombs.wide, ring = (o, r, col, dash) => { g.beginPath(); let on = false; for (let i = 0; i <= 36; i++) { const a = i / 36 * Math.PI * 2, x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r, p = P(x, ground(x, z), z); if (!p) { on = false; continue; } on ? g.lineTo(...p) : g.moveTo(...p); on = true; } g.strokeStyle = col; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); g.strokeStyle = GREEN; };
  g.lineWidth = 2; if (fall && !watch) ring(fall, wide, DIM, [7, 6]); const hot = T && fall && Math.hypot(T.x - fall.x, T.z - fall.z) < wide * 0.6;
  if (T || watch) { const o = watch?.T || T; ring(o, wide, sight.armed || watch ? RED : GREEN); const d = 26 * u, l = 10 * u, col = sight.armed || watch ? RED : GREEN; g.strokeStyle = col; line(cx - d, cy - d, cx - d + l, cy - d, cx - d, cy - d, cx - d, cy - d + l, cx + d, cy - d, cx + d - l, cy - d, cx + d, cy - d, cx + d, cy - d + l, cx - d, cy + d, cx - d + l, cy + d, cx - d, cy + d, cx - d, cy + d - l, cx + d, cy + d, cx + d - l, cy + d, cx + d, cy + d, cx + d, cy + d - l); if (fall && T && !watch) { const a = P(fall.x, ground(fall.x, fall.z), fall.z); if (a) { g.setLineDash([3, 5]); line(a[0], a[1], cx, cy); g.setLineDash([]); } } g.strokeStyle = GREEN; }
  // figures, left and right of the cross; the heading along the top
  const L = cx - R - 90 * u, Q = cx + R + 28 * u, brg = a => String(Math.round(((180 - a * 180 / Math.PI) % 360 + 360) % 360)).padStart(3, '0'); say(`ALT ${Math.round(j.alt)} m`, L - 20 * u, cy - 22 * u); say(`SPD ${Math.round(s.speed * 3.6)} km/h`, L - 20 * u, cy); say(`${j.K.great ? 'NUCLEAR' : 'BOMBS'} ${j.bombs}`, L - 20 * u, cy + 22 * u);
  if (T) { const d = Math.hypot(T.x - s.x, T.z - s.z); say(`RNG ${d > 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'}`, Q, cy - 22 * u); say(sight.eta != null ? `DROP ${sight.eta < 100 ? sight.eta.toFixed(1) : '--'} s` : 'DROP --', Q, cy); say(away ? 'COMING ROUND' : `BRG ${brg(Math.atan2(T.x - s.x, T.z - s.z))}`, Q, cy + 22 * u); }
  { const y = 34 * u, w = 170 * u, h = ((180 - s.yaw * 180 / Math.PI) % 360 + 360) % 360; g.save(); g.beginPath(); g.rect(cx - w, 0, w * 2, 70 * u); g.clip(); for (let a = Math.floor(h / 10) * 10 - 40; a <= h + 50; a += 10) { const x = cx + (a - h) * w / 45, m = ((a % 360) + 360) % 360; line(x, y, x, y + (a % 30 ? 5 : 10) * u); if (a % 30 === 0) say({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[m] || String(m), x, y + 20 * u, 'center'); } g.restore(); line(cx, y - 10 * u, cx, y - 2 * u); }
  // what to do
  sight.state = watch ? watch.after ? 'hit' : 'falling' : !(j.bombs > 0) ? 'empty' : !T ? 'search' : sight.armed ? 'armed' : 'set'; const TXT = { search: 'MOVE THE CROSS  ·  CLICK SETS THE TARGET', set: 'TARGET SET  ·  CLICK TO ARM  ·  RIGHT CLICK: ANOTHER', armed: hot ? 'BOMB AWAY' : 'ARMED  ·  IT DROPS BY ITSELF', falling: 'BOMB AWAY', hit: 'IMPACT', empty: 'NO BOMBS LEFT' }[sight.state], red = ['armed', 'falling', 'hit'].includes(sight.state);
  g.font = `700 ${21 * u}px "Barlow Condensed",ui-monospace,monospace`; if (sight.state !== 'armed' || performance.now() % 700 < 480) say(TXT, cx, cy + R + 44 * u, 'center', red ? RED : GREEN); g.font = `600 ${14 * u}px "Barlow Condensed",ui-monospace,monospace`; say('B closes  ·  wheel: nearer  ·  W A S D: your own hand  ·  Shift, Space: engine', cx, H - 20 * u, 'center', DIM);
  // the map, and the radar
  const S = Math.round(Math.min(230 * u, W * 0.24)), m = 18 * u, y0 = H - S - m; panel(m, y0, S, T); radar(W - S - m, y0, S, T, u);
}
const RANGE = 1500;
function panel(x, y, S, T) {
  const s = j.S; if (!chart || chart.width !== S * 2) { chart = document.createElement('canvas'); chart.width = chart.height = S * 2; mapT = 0; } if ((mapT -= 1 / 40) <= 0) { mapT = 0.4; const m = chart.getContext('2d'); chart.x = s.x; chart.z = s.z; m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = 'source-over'; mapInto(m, s.x, s.z, S / RANGE, S * 2, S * 2); m.setTransform(1, 0, 0, 1, 0, 0); for (const [how, col] of [['saturation', '#808080'], ['color-dodge', '#555555'], ['multiply', '#4dff7c']]) { m.globalCompositeOperation = how; m.fillStyle = col; m.fillRect(0, 0, S * 2, S * 2); } }
  const k = S / 2 / RANGE, X = q => x + S / 2 + (q.x - s.x) * k, Y = q => y + S / 2 + (q.z - s.z) * k; g.save(); g.beginPath(); g.rect(x, y, S, S); g.clip(); g.globalAlpha = 0.85; g.shadowBlur = 0; g.drawImage(chart, x + (chart.x - s.x) * k, y + (chart.z - s.z) * k, S, S); g.globalAlpha = 1; g.shadowBlur = 5;
  if (T) { let a = X(T), b = Y(T); a = clamp(a, x + 8, x + S - 8); b = clamp(b, y + 8, y + S - 8); g.strokeStyle = RED; g.beginPath(); g.moveTo(x + S / 2, y + S / 2); g.lineTo(a, b); g.stroke(); g.strokeRect(a - 5, b - 5, 10, 10); g.strokeStyle = GREEN; }
  g.translate(x + S / 2, y + S / 2); g.rotate(Math.PI - s.yaw); g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 8); g.lineTo(0, 4); g.lineTo(-6, 8); g.closePath(); g.fillStyle = '#eaffef'; g.fill(); g.restore(); g.strokeStyle = g.fillStyle = GREEN; g.strokeRect(x, y, S, S); g.textAlign = 'left'; g.fillText('MAP  3 km', x + 6, y - 10);
}
const FAR = 650;
function radar(x, y, S, T, u) {
  const s = j.S, r = S / 2, cx = x + r, cy = y + r, old = swept; swept = performance.now() / 2400 * Math.PI * 2 % (Math.PI * 2); g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fillStyle = 'rgba(2,20,8,.72)'; g.fill(); g.clip();
  g.strokeStyle = DIM; g.lineWidth = 1; for (const f of [1 / 3, 2 / 3]) { g.beginPath(); g.arc(cx, cy, r * f, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r); g.stroke();
  for (let i = 0; i < 14; i++) { g.globalAlpha = 0.2 * (1 - i / 14); g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, swept - Math.PI / 2 - (i + 1) * 0.05, swept - Math.PI / 2 - i * 0.05 + 0.01); g.fillStyle = GREEN; g.fill(); } g.globalAlpha = 1; g.strokeStyle = GREEN; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(swept) * r, cy - Math.cos(swept) * r); g.stroke();
  // (what the beam passes over lights up, and fades until it comes round again)
  if (swept < old) scan(); for (const b of blips) { const l = local(b), a = (Math.atan2(l.r, l.f) + Math.PI * 2) % (Math.PI * 2), d = Math.hypot(l.f, l.r); if (d > FAR) continue; g.globalAlpha = Math.max(0.12, 1 - ((swept - a + Math.PI * 2) % (Math.PI * 2)) / 5.5); g.fillStyle = b.foe ? RED : GREEN; g.beginPath(); g.arc(cx + l.r / FAR * r, cy - l.f / FAR * r, (b.big ? 3.6 : 2) * u, 0, 7); g.fill(); } g.globalAlpha = 1;
  if (T) { const l = local(T), d = Math.hypot(l.f, l.r), k = Math.min(1, FAR * 0.95 / Math.max(1, d)), a = cx + l.r * k / FAR * r, b = cy - l.f * k / FAR * r; g.strokeStyle = RED; g.strokeRect(a - 5, b - 5, 10, 10); }
  g.restore(); g.strokeStyle = g.fillStyle = GREEN; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.textAlign = 'center'; g.fillText(`RADAR  ${FAR} m`, cx, y - 10);
}
function scan() {
  const s = j.S, near = p => Math.abs(p.x - s.x) < FAR && Math.abs(p.z - s.z) < FAR; blips = []; const add = (p, big, name, foe) => { if (near(p)) blips.push({ x: p.x, y: p.y + 0.8, z: p.z, big, name, foe }); };
  for (const o of jeeps.list) add(o.pos, true, o.tank ? 'TANK' : '', !!o.tank); for (const o of planes.list) if (o !== j && !o.wreck) add(o.pos, true, 'AIRCRAFT', false); let n = 0; for (const m of people.list) { if (m.dead || m.room || !m.pos) continue; if (near(m.pos) && n++ < 60) add(m.pos, false, '', !!(m.role === 'gang' || m.army)); }
}
