// The shops at night: most close, each at an hour of its own between eight and five to midnight (another one every evening), and
// open again in the morning. The shutter comes rattling down behind the beam over the counter, and a board hangs on it that says
// when. The hill kitchens keep their fires in all night, and so does a shop here and there.
import * as THREE from 'three';
import { shops } from './shops.js';
import { sky } from './sky.js';
import { roomDay } from '../player/rest.js';
import { rng } from '../core/math.js';
import { gunClick } from '../audio/nature.js';
import { candleLit, houses } from './houses.js';

const TALL = 2.4, ROWS = 24, SLAT = TALL / ROWS, SECS = 3.2; let mat = null, slats = null, frameMat = null, geo = null, glow = null, lampGeo = null;
const PAINT = ['#5f7468', '#6b7480', '#7a5a48', '#66705a', '#806f54', '#5a6672'];
/** the hours of shop i for the night that begins on day n: { shuts, opens } (in hours), or null: open all night */
export function hoursOf(i, n) {
  const s = shops.list[i], R = rng(9100 + i * 131 + n * 977); R(); const u = R(), a = R(), b = R(); if (!s || s.tapri || s.kind === 'dhaba' || u < 0.07) return null;
  return { shuts: 20 + Math.floor(a * 48) / 12, opens: 6.5 + Math.floor(b * 11) * 0.25 };   // (20:00 to 23:55 by five minutes; 6:30 to 9:00 by a quarter)
}
const clock = h => { const m = Math.round(h * 60), H = Math.floor(m / 60); return `${H % 12 || 12}:${String(m % 60).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`; };
/** shut now? { opens, today } or null */
export function shutNow(i, tod = sky.tod, n = roomDay()) {
  if (shops.list[i]?.keeper?.away) return { opens: null };
  const late = tod >= 12, H = hoursOf(i, late ? n : n - 1); if (!H) return null;
  return late ? tod >= H.shuts ? { opens: H.opens, today: false } : null : tod < H.opens ? { opens: H.opens, today: true } : null;
}
// one slat after another from the top down, each a shallow curve, so that the upper ones can be left out as it rolls up
function slatGeo() {
  const P = [], N = [], I = [], k = 4; for (let r = 0; r < ROWS; r++) for (let j = 0; j < k; j++) { const y0 = TALL - (r + j / k) * SLAT, y1 = TALL - (r + (j + 1) / k) * SLAT, z = t => 0.018 * Math.sin(t * Math.PI), z0 = z(j / k), z1 = z((j + 1) / k), n = P.length / 3, nz = y0 - y1, ny = z1 - z0, l = Math.hypot(ny, nz); P.push(-0.5, y0, z0, 0.5, y0, z0, -0.5, y1, z1, 0.5, y1, z1); for (let q = 0; q < 4; q++) N.push(0, ny / l, nz / l); I.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}
export function buildShutters() {
  slats = slatGeo(); geo = { board: new THREE.PlaneGeometry(1.5, 0.75), back: new THREE.BoxGeometry(1.6, 0.85, 0.03), cord: new THREE.BoxGeometry(0.012, 0.42, 0.012), bar: new THREE.BoxGeometry(1, 0.07, 0.05) };
  mat = PAINT.map(c => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.62, metalness: 0.35 }); return candleLit(m); }); frameMat = candleLit(new THREE.MeshStandardMaterial({ color: '#4a3a2a', roughness: 0.85 })); glow = new THREE.MeshStandardMaterial({ color: '#3a2410', emissive: '#ffab52', emissiveIntensity: 5 }); lampGeo = { box: new THREE.BoxGeometry(0.1, 0.15, 0.1), cap: new THREE.ConeGeometry(0.1, 0.08, 4).rotateY(Math.PI / 4), arm: new THREE.BoxGeometry(0.02, 0.02, 0.3) };
  shops.list.forEach((s, i) => { if (s.tapri) return; const g = new THREE.Group(), m = new THREE.Mesh(slats.clone(), mat[i % mat.length]), bar = new THREE.Mesh(geo.bar, frameMat); m.scale.x = bar.scale.x = s.sw - 0.04; m.castShadow = m.receiveShadow = true; bar.position.y = 0.035; g.add(m, bar); g.position.set(0, s.B, s.D / 2 + 0.045); g.visible = false; s.root.add(g); s.shutter = { g, m, k: 0, i, sign: null, says: '' }; });
}
function sign(s, st) {
  const S = s.shutter, says = st.opens == null ? 'none' : (st.today ? 'Opens today' : 'Opens tomorrow') + '|at ' + clock(st.opens); if (!S.sign) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = candleLit(new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 })), g = S.sign = new THREE.Group(), b = new THREE.Mesh(geo.board, m); b.position.z = 0.02; g.add(new THREE.Mesh(geo.back, frameMat), b); b.receiveShadow = true;
    for (const e of [-1, 1]) { const q = new THREE.Mesh(geo.cord, frameMat); q.position.set(e * 0.5, 0.6, 0); q.rotation.z = e * 0.5; g.add(q); } g.position.set(0, 1.32, 0.05); g.rotation.z = (S.i % 5 - 2) * 0.008; S.g.add(g); S.c = c; S.t = t;
    // the lantern left burning over it, so that it can be read
    const L = S.lamp = new THREE.Group(); for (const [q, w, y, z] of [[lampGeo.box, glow, 0, 0.3], [lampGeo.cap, frameMat, 0.115, 0.3], [lampGeo.arm, frameMat, 0.16, 0.15]]) { const o = new THREE.Mesh(q, w); o.position.set(0, y, z); L.add(o); } L.position.set(0, 2.08, 0); S.g.add(L); S.light = { at: (L.updateWorldMatrix(true, false), L).localToWorld(new THREE.Vector3(0, -0.1, 0.42)), I: 1.5 };
  }
  if (S.says === says) return; S.says = says; const g = S.c.getContext('2d'), R = rng(S.i + 5), [a, b] = says.split('|'); g.fillStyle = '#e6d9b8'; g.fillRect(0, 0, 512, 256); for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(110,80,40,${0.03 + R() * 0.05})`; g.fillRect(R() * 512, R() * 256, 20 + R() * 120, 1 + R() * 2); }
  g.strokeStyle = '#8a2f22'; g.lineWidth = 7; g.strokeRect(14, 14, 484, 228); g.textAlign = 'center'; g.fillStyle = '#8a2f22'; g.font = 'bold 86px Georgia, serif'; g.fillText('CLOSED', 256, b ? 100 : 118); g.fillStyle = '#2e2a22'; g.font = '40px Georgia, serif'; g.fillText(b ? a : 'until further notice', 256, b ? 156 : 180); if (b) { g.font = 'bold 48px Georgia, serif'; g.fillText(b, 256, 212); } S.t.needsUpdate = true;
}
/** each frame, after the shops: the shutters go to where the hour has them (at once when nobody is near to see) */
export function updateShutters(dt, player) {
  houses.lamps.length = 0;
  for (const s of shops.list) {
    const S = s.shutter; if (!S || !s.root.visible) { if (S) S.fresh = true; continue; } const kp = s.keeper, st = shutNow(S.i), held = kp?.lent && !kp.away && !S.pull && !kp.home || shops.open && shops.at === s || !!s.room?.within, to = st && !held ? 1 : 0, d = Math.hypot(s.x - player.pos.x, s.z - player.pos.z);
    if (S.k !== to) { const was = S.k, jump = S.fresh || d > 45; S.k = jump ? to : to > S.k ? Math.min(1, S.k + dt / SECS) : Math.max(0, S.k - dt / SECS); if (!jump && d < 30) { const q = Math.floor(S.k * 13); if (q !== Math.floor(was * 13)) gunClick({ x: s.x, y: s.y + 2, z: s.z }, 'tin', 0.5 * (S.k === 1 ? 2 : 1)); }
      const off = Math.round((1 - S.k) * ROWS); S.g.visible = S.k > 0.02; S.m.position.y = off * SLAT; S.m.geometry.setDrawRange(off * 24, (ROWS - off) * 24); S.g.children[1].position.y = 0.035 + off * SLAT; }
    S.fresh = false; s.shut = S.k > 0.4; if (S.k === 1 && st && d < 60) sign(s, st); if (S.sign) { S.sign.visible = S.k === 1; const lit = S.k === 1 && sky.day < 0.5; S.lamp.visible = lit; if (lit && d < 40) houses.lamps.push(S.light); }
    if (kp && !kp.lent) S.pull = false; if (kp && !kp.lent && S.k > 0.95) kp.body.visible = false;
  }
}
