// The tanks in use: the turret turns to where you look and the gun after it, a click fires, and a shell flies nearly flat and bursts where it
// strikes. Bullets do nothing to it; shells and bombs wear it down, and in the end it burns. The first of them at Fort Ironmoor has men in it when
// the alarm is up (fort.js), and fires at you. How a tank is made: tankModel.js; how it is driven: jeeps.js.
import { feel } from '../pad/feel.js';
import * as THREE from 'three';
import { TANK } from './tankModel.js';
import { jeeps, leaveJeep } from './jeeps.js';
import { planes } from './planes.js';
import { people } from './people.js';
import { blast, puff } from './bombs.js';
import { burnOut } from './ruins.js';
import { solidAt } from './ballistics.js';
import { hAt, waterAt } from './data.js';
import { gAt } from './bridges.js';
import { offFort } from './baseSite.js';
import { gunshot, gunClick, blast as boom } from '../audio/nature.js';
import { emit } from '../core/events.js';
import { clamp } from '../core/math.js';

/** shells: how many it holds; load: seconds between two; wide: how far one does harm, metres; speed m/s */
export const tanks = { shells: 24, load: 2.2, wide: 7, speed: 170, onToast: null, onHurt: null, shake: null, fired: 0, list: [] };
const DROP = 5, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _t = new THREE.Vector3(); let scene = null, el = null, told = false, ball = null;
export function buildTanks(sc) { scene = sc; ball = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false })); }
/** the turret on towards a place, as fast as it goes; says how far it still has to turn, rad */
export function aimAt(j, x, y, z, dt) {
  const A = j.aim ||= { yaw: 0, pitch: 0 }, h = Math.hypot(x - j.pos.x, z - j.pos.z), yaw = wrap(Math.atan2(x - j.pos.x, z - j.pos.z) - j.yaw), up = Math.atan2(y - j.pos.y - 1.94, Math.max(h, 2)) + DROP * h / (2 * tanks.speed * tanks.speed), dy = wrap(yaw - A.yaw);
  A.yaw = wrap(A.yaw + clamp(dy, -1.15 * dt, 1.15 * dt)); const along = j.pitch * Math.cos(A.yaw) - (-j.roll) * Math.sin(A.yaw), want = clamp(up - along, -0.16, 0.42); A.pitch += clamp(want - A.pitch, -0.7 * dt, 0.7 * dt); j.turret.rotation.y = A.yaw; j.gun.rotation.x = -A.pitch;
  A.kick = Math.max(0, (A.kick || 0) - dt * 2.2); j.gun.position.z = TANK.gun[2] - A.kick * 0.55; return Math.abs(wrap(yaw - A.yaw));
}
/** the end of the gun and the way it points */
export function muzzle(j, at = _o, way = _d) { j.root.updateMatrixWorld(true); j.gun.localToWorld(at.set(0, 0, TANK.long + 0.3)); way.set(0, 0, 1).transformDirection(j.gun.matrixWorld); return at; }
export function fireShell(j, theirs = false) {
  if (j.charred || (j.loadT || 0) > 0) return false; if (!theirs && !(j.shells > 0)) { gunClick({ f: j.pos, dy: 1.5 }, 'dry'); tanks.onToast?.('No shells left. There are more at Fort Ironmoor', 3000); j.loadT = 0.8; return false; }
  const at = muzzle(j).clone(), v = _d.clone().multiplyScalar(tanks.speed); if (!theirs) { j.shells--; feel('shell'); } j.loadT = theirs ? 6.5 : tanks.load; j.aim.kick = 1; j.squat += Math.cos(j.aim.yaw) * -0.045; tanks.fired++;
  const m = ball.clone(); m.position.copy(at); scene.add(m); tanks.list.push({ m, p: at, v, t: 0, j, theirs }); for (let k = 0; k < 5; k++) puff(at.x + _d.x * k * 0.5, at.y + _d.y * k * 0.5, at.z + _d.z * k * 0.5, 0.8 + k * 0.25, k < 2); boom(at); gunshot({ x: at.x, y: at.y, z: at.z }, 1.2, 'shotgun'); emit('gunshot', { x: at.x, y: at.y, z: at.z }); return true;
}
/** struck by a shell, a bomb: dmg out of a hundred. Bullets only ring on it */
export function tankHit(j, dmg, kind, player) {
  if (j.charred) return; feel(kind === 'gun' ? 'dry' : 'crash', 1, j.pos); if (kind === 'gun') { if (Math.random() < 0.6) gunClick({ f: j.pos, dy: 1.4 }, 'stone', 1.2); return; }
  j.hull = Math.max(0, (j.hull ?? 100) - dmg); const mine = player?.drive === j; if (j.hull > 0) { if (mine) { tanks.shake?.(1); tanks.onToast?.(`The tank is hit. ${Math.ceil(j.hull)}% of it holds`, 2200); } return; }
  if (mine) { leaveJeep(player); tanks.onHurt?.(38, j.pos); tanks.onToast?.('The tank burns. You get out just in time', 4000); } burnOut(j); boom(j.pos); for (let k = 0; k < 8; k++) puff(j.pos.x + (Math.random() - 0.5) * 3, j.pos.y + 1 + Math.random() * 2, j.pos.z + (Math.random() - 0.5) * 3, 2 + Math.random() * 2, k < 4);
}
const inBox = (j, p, w, n, t, h) => { const dx = p.x - j.pos.x, dz = p.z - j.pos.z, y = p.y - j.pos.y; if (Math.abs(dx) + Math.abs(dz) > 24 || y < -0.3 || y > h) return false; const c = Math.cos(j.yaw), s = Math.sin(j.yaw), u = dx * c - dz * s, v = dx * s + dz * c; return Math.abs(u) < w && v > t && v < n; };
function strikes(S, player) {
  const p = S.p, g = Math.max(gAt(p.x, p.z), waterAt(p.x, p.z)); if (p.y <= g) { p.y = g; return true; } const over = p.y - hAt(p.x, p.z); if (over < 14 && solidAt(p.x, p.y, p.z, over)) return true;
  for (const j of jeeps.list) if (j !== S.j && inBox(j, p, j.tank ? TANK.wide : 0.9, j.nose ?? 1.7, j.tail ?? -1.7, j.tank ? 2.6 : 1.7)) return j; for (const j of planes.list) if (inBox(j, p, j.K.wide || 0.8, j.K.nose, j.K.tail, j.K.high) || inBox(j, p, j.K.half * 0.8, 1.5, -2.5, 2.6)) return j;
  if (S.theirs && !player.drive && Math.hypot(player.pos.x - p.x, player.pos.y + 0.9 - p.y, player.pos.z - p.z) < 1.2) return true; if (!S.theirs) for (const m of people.list) if (m.body && !m.dead && Math.abs(m.pos.x - p.x) < 0.7 && Math.abs(m.pos.z - p.z) < 0.7 && p.y > m.pos.y && p.y < m.pos.y + 1.9) return true; return false;
}
/** where the gun points, for the mark on the screen: the place under the middle of the sight */
function lookPoint(camera, j) { camera.getWorldDirection(_t); _o.copy(camera.position); let t = camera.position.distanceTo(j.pos) * 0.9; for (; t < 520; t += t < 60 ? 1 : 3) { const x = _o.x + _t.x * t, y = _o.y + _t.y * t, z = _o.z + _t.z * t; if (y < hAt(x, z)) break; const over = y - hAt(x, z); if (over < 12 && solidAt(x, y, z, over)) break; } return _t.multiplyScalar(t).add(_o); }
export function updateTanks(dt, player, camera) {
  for (const j of jeeps.list) if (j.tank) {
    j.loadT = Math.max(0, (j.loadT || 0) - dt); j.shells ??= tanks.shells; j.hull ??= 100; if (Math.abs(j.speed) > 0.02 || j.turning) { for (const [g, r] of j.rollers) g.children[0].rotation.x = j.spin * TANK.wr / r; const s = j.spin * TANK.wr / 0.17; j.tracks[0].offset.y = -(s % 1) + (j.crawl || 0) % 1; j.tracks[1].offset.y = -(s % 1) - (j.crawl || 0) % 1; } if (j.belts) j.belts.visible = Math.abs(j.speed) > 0.25 || !!j.turning;
    if (j.shells < tanks.shells && player.drive === j && Math.abs(j.speed) < 0.5 && offFort(j.pos.x, j.pos.z) === 0) { j.fillT = (j.fillT || 0) + dt; if (j.fillT > 1.5) { j.fillT = 0; j.shells++; } }
  }
  const j = player.drive?.tank ? player.drive : null; if (!el) { el = document.createElement('div'); el.id = 'tanksight'; el.innerHTML = '<i></i><b></b>'; el.hidden = true; document.body.append(el); }
  if (el.hidden === !!j) el.hidden = !j; if (j) {
    if (!told) { told = true; tanks.onToast?.('W/S and A/D drive it, and it turns on the spot. The gun follows where you look; left click fires. F to get out', 7000); }
    const q = lookPoint(camera, j), off = aimAt(j, q.x, q.y, q.z, dt), ready = j.loadT <= 0 && j.shells > 0; el.className = ready ? off < 0.03 ? 'on' : '' : 'wait'; const w = ready ? '' : `scaleX(${clamp(1 - j.loadT / tanks.load, 0, 1).toFixed(2)})`; if (el.w !== w) { el.w = w; el.lastChild.style.transform = w; }
  }
  for (let i = tanks.list.length - 1; i >= 0; i--) {
    const S = tanks.list[i]; let hit = false; const n = Math.max(1, Math.ceil(dt * tanks.speed / 0.8)), h = dt / n; for (let k = 0; k < n && !hit; k++) { S.v.y -= DROP * h; S.p.addScaledVector(S.v, h); S.t += h; hit = strikes(S, player); }
    S.m.position.copy(S.p); S.m.lookAt(_t.copy(S.p).add(S.v)); if (!hit && S.t < 7) continue; S.m.removeFromParent(); tanks.list.splice(i, 1); if (!hit) continue;
    if (hit.tank) tankHit(hit, S.theirs ? 26 : 40, 'shell', player); blast(S.p.x, S.p.y, S.p.z, true, player, false, { wide: tanks.wide, theirs: S.theirs, struck: hit === true ? null : hit });
  }
}
/** the men in it: they lay the gun on you and fire, if they see you. sees: whether anything is between */
export function manTank(j, dt, player, sees, moving) {
  const d = Math.hypot(player.pos.x - j.pos.x, player.pos.z - j.pos.z), lead = Math.min(1, d / tanks.speed), a = player.yaw, v = Math.abs(player.speed || 0) * (moving ? 0.8 : 0.4), miss = j.miss ||= [0, 0]; const off = aimAt(j, player.pos.x + Math.sin(a) * v * lead + miss[0], player.pos.y + 0.9, player.pos.z + Math.cos(a) * v * lead + miss[1], dt);
  j.layT = off < 0.02 && sees && d > 12 ? (j.layT || 0) + dt : 0; if (j.layT > 1.1 && fireShell(j, true)) { j.layT = 0; const r = 2.2 + d * 0.028, b = Math.random() * 6.28; j.miss = [Math.cos(b) * r * Math.random(), Math.sin(b) * r * Math.random()]; return true; } return false;
}
