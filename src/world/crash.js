// What a crash leaves behind: a jeep driven hard into something hurts whoever is in it, steams under the bonnet and pulls badly until the next morning;
// an aeroplane that comes down fast burns, and smokes for some minutes. (The burnt thing itself, and when it is as new again: ruins.js)
import { steam, puff } from './bombs.js';
import { burnOut } from './ruins.js';
import { on } from '../core/events.js';
const list = new Set(); let next = 0;
export const crashes = { onHurt: null, onToast: null };
/** what it does to you, by how fast you struck, m/s: nothing below 30 km/h, a third of your strength at 60 */
export const hurtOf = v => { const k = v * 3.6; return k < 30 ? 0 : Math.min(75, (k - 30) * 1.2); };
/** how much of its pull a hurt jeep has left */
export const pullLeft = j => 1 - 0.55 * Math.min(1, j.broken || 0);
export function jeepCrash(j, v, mine) {
  const k = v * 3.6, d = hurtOf(v); if (mine && d > 0) crashes.onHurt?.(d); if (k < 40 || j.tank || j.cart) return; const was = j.broken || 0; j.broken = Math.min(1, was + (k - 30) / 60); list.add(j); if (mine && was < 0.15) crashes.onToast?.('Steam from under the bonnet. It will not pull as it did before tomorrow', 5000);
}
export function planeCrash(j, v, wet) { if (wet || v < 20) return; burnOut(j); j.smokes = 150; list.add(j); for (let i = 0; i < 10; i++) puff(j.pos.x + (Math.random() - 0.5) * 5, j.pos.y + 0.6 + Math.random() * 1.5, j.pos.z + (Math.random() - 0.5) * 5, 3.4, true); }
export function updateCrashes(dt, eye) {
  if (!list.size || (next -= dt) > 0) return; next = 0.11; for (const j of list) { const p = j.pos, d = Math.hypot(p.x - eye.x, p.z - eye.z), s = Math.sin(j.yaw), c = Math.cos(j.yaw);
    if (j.plane) { j.smokes -= 0.11; if (j.smokes <= 0 || !j.charred) { list.delete(j); continue; } if (d > 900) continue; const u = (Math.random() - 0.5) * 2.4, w = Math.random() * 3 - 0.5, x = p.x + c * u + s * w, z = p.z - s * u + c * w, k = Math.min(1, j.smokes / 40), g = 0.05 + Math.random() * 0.07; if (j.smokes > 50 && Math.random() < 0.6) puff(x, p.y + 0.8, z, 1.1 * k + 0.5, true); steam(x, p.y + 1.4, z, 0.8, 2.6 + Math.random() * 1.6, 0.3, g, 0.6 * k, 1.8, 5.5); continue; }
    if (!(j.broken > 0)) { list.delete(j); continue; } if (d > 160 || Math.random() > 0.35 + j.broken * 0.65) continue; const u = (Math.random() - 0.5) * 0.7, w = 1.25 + Math.random() * 0.4; steam(p.x + c * u + s * w, p.y + 1.15, p.z - s * u + c * w, s * j.speed * 0.4, 1.1 + Math.random() * 0.7, c * j.speed * 0.4, 0.86, 0.2 + j.broken * 0.22, 0.4, 1.5); }
}
on('dawn', () => { for (const j of list) if (!j.plane) j.broken = 0; });
