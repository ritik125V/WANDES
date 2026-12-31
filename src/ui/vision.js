// The vision, on Y: for three seconds the whole screen turns cold and dark, a line sweeps out across it, and whoever means you harm
// burns through walls and trees in red, with what they carry and how far off they are; Lana, where she is kept, in gold. Then it is
// spent, and comes back after two minutes by the clock on your wall (not the game's: asleep or at another hour, it is no sooner).
import * as THREE from 'three';
import { foesNear, gangs } from '../world/gangs.js';
import { together } from '../world/together.js';
import { packs, toughness } from '../world/wits.js';
import { grade } from '../post.js';
import { part } from '../core/save.js';
import { fmtDist } from './hud.js';

const $ = id => document.getElementById(id);
export const vision = { SECS: 3, REST: 120, on: false, t: 0, ready: 0, seen: 0, onToast: null };
let g = null, chip = null, shown = '';
const REACH = 150, _v = new THREE.Vector3(), _q = new THREE.Vector3();
/** how many seconds until it can be used again */
export const visionLeft = () => Math.max(0, (vision.ready - Date.now()) / 1000);
const clockOf = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function useVision() {
  if (vision.on) return false; const w = visionLeft(); if (w > 0) { vision.onToast?.(`Your vision comes back in ${clockOf(Math.ceil(w))}`, 1800); return false; }
  vision.on = true; vision.t = 0; vision.seen = 0; vision.ready = Date.now() + (vision.SECS + vision.REST) * 1000; const c = $('vision'); c.hidden = false; g = c.getContext('2d'); return true;
}
// the bones a figure is drawn by: [from, to, how thick]
const LIMBS = [['Pelvis', 'Neck', 0.3], ['Neck', 'Head', 0.17], ['L UpperArm', 'L Forearm', 0.11], ['L Forearm', 'L Hand', 0.085], ['R UpperArm', 'R Forearm', 0.11], ['R Forearm', 'R Hand', 0.085], ['L Thigh', 'L Calf', 0.16], ['L Calf', 'L Foot', 0.115], ['R Thigh', 'R Calf', 0.16], ['R Calf', 'R Foot', 0.115], ['L UpperArm', 'R UpperArm', 0.14]];
const bonesOf = inst => inst.seenBy ||= (() => { const o = {}; inst.root.traverse(b => { if (b.isBone) o[b.name.replace(/^Bip01[ _]?/, '').replace(/_/g, ' ')] ||= b; }); return LIMBS.map(([a, b, w]) => [o[a], o[b], w, b === 'Head']).filter(l => l[0] && l[1]); })();
function figure(m, camera, W, H, col, k) {
  const f = H / 2 / Math.tan(camera.fov * Math.PI / 360) / camera.zoom ** -1; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const P = [];
  for (const [a, b, w, head] of bonesOf(m.body)) { const p = [a, b].map(q => { q.getWorldPosition(_v); if (_q.copy(_v).applyMatrix4(camera.matrixWorldInverse).z > -0.3) return null; const z = -_q.z; _v.project(camera); return [(_v.x + 1) / 2 * W, (1 - _v.y) / 2 * H, z]; }); if (!p[0] || !p[1]) continue; P.push([p, w * f / p[0][2], head]); for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); } }
  if (!P.length || x1 < -60 || x0 > W + 60) return null; g.lineCap = 'round'; for (const [glow, a] of [[2.3, 0.16], [1, 0.92]]) { g.globalAlpha = a * k; g.strokeStyle = g.fillStyle = col; for (const [[p, q], w, head] of P) { g.lineWidth = Math.max(1.6, w * glow); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); if (head) { g.beginPath(); g.arc(q[0], q[1] - w * 0.35, Math.max(1.6, w * 0.72 * glow), 0, 7); g.fill(); } } } g.globalAlpha = 1; return [x0, y0, x1, y1, P[0][1]];
}
function mark(B, k, dpr, col, title, sub, hp) {
  const pad = Math.max(8 * dpr, B[4] * 0.6), x0 = B[0] - pad, x1 = B[2] + pad, y0 = B[1] - pad * 1.5, y1 = B[3] + pad * 0.6, l = Math.min(x1 - x0, y1 - y0) * 0.24; g.globalAlpha = k; g.strokeStyle = col; g.lineWidth = 1.6 * dpr; g.lineCap = 'butt'; g.beginPath();
  for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { g.moveTo(x + sx * l, y); g.lineTo(x, y); g.lineTo(x, y + sy * l); } g.stroke();
  g.textAlign = 'left'; const tx = x1 + 7 * dpr, ty = y0 + 12 * dpr; g.font = `700 ${15 * dpr}px 'Barlow Condensed', sans-serif`; g.lineWidth = 3 * dpr; g.strokeStyle = 'rgba(2,10,14,.85)'; g.strokeText(title, tx, ty); g.fillStyle = '#f4f1e8'; g.fillText(title, tx, ty); g.font = `600 ${12.5 * dpr}px 'Barlow Condensed', sans-serif`; g.strokeText(sub, tx, ty + 15 * dpr); g.fillStyle = col; g.fillText(sub, tx, ty + 15 * dpr);
  if (hp != null) { g.fillStyle = 'rgba(2,10,14,.7)'; g.fillRect(tx, ty + 20 * dpr, 56 * dpr, 4 * dpr); g.fillStyle = col; g.fillRect(tx, ty + 20 * dpr, 56 * dpr * hp, 4 * dpr); } g.globalAlpha = 1;
}
/** each frame, by the real clock; after the camera is where it is */
export function visionTick(rdt, player, camera) {
  chip ||= $('visionb'); const w = visionLeft(), txt = vision.on ? 'on' : w > 0 ? clockOf(Math.ceil(w)) : 'ready'; if (chip && txt !== shown) { shown = txt; chip.className = 'vb ' + (vision.on ? 'on' : w > 0 ? 'rest' : 'ready'); chip.style.setProperty('--k', vision.on ? 0 : 1 - Math.min(1, w / vision.REST)); chip.querySelector('em').textContent = vision.on ? '' : w > 0 ? txt : 'Y'; }
  if (!vision.on) return; vision.t += rdt; const t = vision.t, c = $('vision'), k = Math.min(1, t / 0.22) * Math.min(1, Math.max(0, (vision.SECS - t) / 0.35)); grade.vision = k;
  if (t >= vision.SECS) { vision.on = false; grade.vision = 0; c.hidden = true; g.clearRect(0, 0, c.width, c.height); return; }
  const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth * dpr | 0, H = innerHeight * dpr | 0; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } g.clearRect(0, 0, W, H); camera.updateMatrixWorld();
  const e = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, Math.hypot(W, H) / 2); e.addColorStop(0, 'rgba(0,14,20,0)'); e.addColorStop(1, `rgba(0,10,16,${0.78 * k})`); g.fillStyle = e; g.fillRect(0, 0, W, H);
  g.fillStyle = `rgba(150,225,235,${0.028 * k})`; for (let y = (t * 40 % 4) * dpr; y < H; y += 4 * dpr) g.fillRect(0, y, W, dpr);
  const reach = REACH * Math.min(1, t / 0.9), r = Math.min(1, t / 0.9) * Math.hypot(W, H) * 0.55; if (t < 0.9) { g.strokeStyle = `rgba(140,235,245,${0.55 * (1 - t / 0.9)})`; g.lineWidth = 3 * dpr; g.beginPath(); g.arc(W / 2, H / 2, r, 0, 7); g.stroke(); }
  // (the ring goes out from you: the further off, the later they are seen)
  const L = foesNear(player, REACH).map(f => ({ ...f, d: Math.hypot(f.m.pos.x - player.pos.x, f.m.pos.z - player.pos.z) })).filter(f => f.d < reach).sort((a, b) => b.d - a.d); let off = 0;
  for (const { m, hot, d } of L) { const col = hot ? '#ff4a32' : '#ff9d3c', B = figure(m, camera, W, H, col, k * (0.85 + 0.15 * Math.sin(t * 22 + m.seed))); if (!B) { off++; continue; } const hp = Math.min(1, Math.max(0.04, (m.fight?.hp ?? m.hurt?.hp ?? toughness(m)) / toughness(m))); mark(B, k, dpr, col, m.name || 'A stranger', `${m.army ? 'Soldier' : m.gang ? m.gang + ' gang' : 'After you'}  ${packs(m) || m.body.gunOn ? 'armed' : 'fists'}  ${d < 10 ? Math.round(d) + ' m' : fmtDist(d)}`, hp); }
  vision.seen = Math.max(vision.seen, L.length); const her = together.m; if (gangs.held && her?.body) { const d = Math.hypot(her.pos.x - player.pos.x, her.pos.z - player.pos.z); if (d < reach) { const B = figure(her, camera, W, H, '#ffd257', k); if (B) mark(B, k, dpr, '#ffd257', 'Lana', fmtDist(d), null); } }
  g.globalAlpha = k; g.textAlign = 'center'; g.font = `700 ${17 * dpr}px 'Barlow Condensed', sans-serif`; g.fillStyle = '#bfeef2'; if (t > 0.9) g.fillText(L.length ? `${L.length} ${L.length > 1 ? 'enemies' : 'enemy'} near${off ? `, ${off} not in view` : ''}` : 'Nobody near means you harm', W / 2, H * 0.12); g.fillStyle = 'rgba(190,238,242,.25)'; g.fillRect(W / 2 - 70 * dpr, H * 0.135, 140 * dpr, 3 * dpr); g.fillStyle = '#bfeef2'; g.fillRect(W / 2 - 70 * dpr, H * 0.135, 140 * dpr * (1 - t / vision.SECS), 3 * dpr); g.globalAlpha = 1;
}
part('vision', { get: () => vision.ready, set: v => { vision.ready = Math.min(+v || 0, Date.now() + (vision.SECS + vision.REST) * 1000); } });
