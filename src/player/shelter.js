// Crouching (C) and taking cover (Q). Cover is anything solid and wide enough within a few steps: a trunk, a rock, a wall, a jeep, a stall.
// You go to it and stand with your back to it, down low if it is low; the sideways keys take you along it as far as it goes; aiming
// brings you up over it, or out at its end; the key away from it, or Q again, leaves it. Whoever shoots at you from beyond it cannot hit you.
import { solidAt } from '../world/ballistics.js';
import { jeepCollide, jeeps } from '../world/jeeps.js';
import { hAt } from '../world/data.js';

export const shelter = { crouch: false, low: 0, at: null, going: false, onToast: null };
const GAP = 0.34, REACH = 4.2, _p = { x: 0, y: 0, z: 0 };
const jeepAt = (x, y, z) => { _p.x = x; _p.y = y; _p.z = z; jeepCollide(_p, 0.01); if (Math.abs(_p.x - x) + Math.abs(_p.z - z) < 1e-6) return false; const j = jeeps.list.reduce((a, b) => Math.hypot(a.pos.x - x, a.pos.z - z) < Math.hypot(b.pos.x - x, b.pos.z - z) ? a : b); return y < j.y + 1.25; };
const solid = (x, y, z) => !!solidAt(x, y, z, y - hAt(x, z)) || jeepAt(x, y, z);
/** what there is to hide behind from here, the nearest and the most before you: { x, z, nx, nz, low } (the place to stand, the way out of it) */
export function findCover(p, look) {
  let best = null, bs = 1e9; const y = p.pos.y + 0.55, hit = a => { const dx = Math.sin(a), dz = Math.cos(a); for (let t = 0.25; t < REACH; t += 0.08) if (solid(p.pos.x + dx * t, y, p.pos.z + dz * t)) return t; return 0; };
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * Math.PI * 2, t = hit(a); if (!t) continue; const x = p.pos.x + Math.sin(a) * t, z = p.pos.z + Math.cos(a) * t;
    if (Math.abs(hAt(x, z) - p.pos.y) > 1.2 && p.pos.y - hAt(p.pos.x, p.pos.z) < 0.4) continue;
    // which way its face looks: from where the line meets it a little to either side
    let nx = -Math.sin(a), nz = -Math.cos(a); const d = Math.min(0.2, 0.16 / t), t1 = hit(a - d), t2 = hit(a + d);
    if (t1 && t2 && Math.abs(t1 - t2) < 0.5) { const ex = Math.sin(a + d) * t2 - Math.sin(a - d) * t1, ez = Math.cos(a + d) * t2 - Math.cos(a - d) * t1, l = Math.hypot(ex, ez); if (l > 0.02) { let mx = ez / l, mz = -ex / l; if (mx * nx + mz * nz < 0) { mx = -mx; mz = -mz; } if (mx * nx + mz * nz > 0.35) { nx = mx; nz = mz; } } }
    if (![-0.12, 0.12].every(s => solid(x - nx * 0.12 - nz * s, y, z - nz * 0.12 + nx * s))) continue;   // (a rail or a post hides nobody)
    const sx = x + nx * GAP, sz = z + nz * GAP; if (solid(sx + nx * 0.1, y, sz + nz * 0.1)) continue;
    let off = a - look; off = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))); const s = t + off * 0.7; if (s < bs) { bs = s; best = { x: sx, z: sz, nx, nz, low: !solid(x - nx * 0.12, p.pos.y + 1.55, z - nz * 0.12) }; }
  }
  return best;
}
const behind = (C, x, z, y) => solid(x - C.nx * (GAP + 0.14), y + 0.55, z - C.nz * (GAP + 0.14));
/** Q */
export function toggleCover(p, camYaw) {
  if (shelter.at || shelter.going) { leaveCover(); p.goto = null; return true; }
  if (p.mount || p.drive || p.sit || p.carry || p.busy || p.swimming || !p.ground || p.knockedOut || p.vault) return false;
  const C = findCover(p, camYaw + Math.PI); if (!C) { shelter.onToast?.('Nothing here to take cover behind'); return false; }
  shelter.going = true; p.walkTo(C.x, C.z, Math.atan2(C.nx, C.nz), () => { shelter.going = false; if (Math.hypot(p.pos.x - C.x, p.pos.z - C.z) > 0.8) return; Object.assign(C, { peek: 0, side: 0, away: 0, sx: C.x, sz: C.z }); shelter.at = C; shelter.low = Math.max(shelter.low, C.low ? 0.3 : 0); if (!shelter.told) { shelter.told = true; shelter.onToast?.(C.low ? 'In cover. Aim to rise over it; Q to leave' : 'In cover. Aim to lean out at its end; Q to leave'); } });
  return true;
}
export function leaveCover() { shelter.at = null; shelter.going = false; }
export function toggleCrouch(p) { if (p.mount || p.drive || p.sit || p.carry || p.swimming || p.knockedOut || p.vault) return false; if (p.busy) return false; if (shelter.at) leaveCover(); shelter.crouch = !shelter.crouch; return true; }
/**
 * Each step, before the body moves. f, s: the keys; run: running; aiming. Gives back { f, s, slow }, or null when there is nothing of it.
 * In cover the keys only take you along it.
 */
export function shelterStep(dt, p, camYaw, f, s, run, aiming) {
  if (p.mount || p.drive || p.sit || p.carry || p.swimming || p.knockedOut || p.vault) { shelter.crouch = false; leaveCover(); }
  if (shelter.going && !p.goto) shelter.going = false; const C = shelter.at, mag = Math.hypot(f, s); let out = null;
  if (run && mag > 0.5) { shelter.crouch = false; }   // (running: on your feet)
  if (C) {
    const wx = -Math.sin(camYaw) * f + Math.cos(camYaw) * s, wz = -Math.cos(camYaw) * f - Math.sin(camYaw) * s, tx = -C.nz, tz = C.nx, along = wx * tx + wz * tz, off = wx * C.nx + wz * C.nz;
    C.away = mag > 0.3 && off > 0.6 * mag ? C.away + dt : 0; if (C.away > 0.16 || Math.hypot(p.pos.x - C.x, p.pos.z - C.z) > 2) { leaveCover(); return null; }
    let v = Math.abs(along) > 0.35 && !aiming ? Math.sign(along) : 0; if (v && !behind(C, C.x + tx * v * 0.28, C.z + tz * v * 0.28, p.pos.y)) v = 0; if (v) C.side = v;
    if (v) { C.x += tx * v * 0.95 * dt; C.z += tz * v * 0.95 * dt; }
    // a high one: aiming, out past the nearer end of it, if there is one within a step or so
    if (aiming && !C.low) { if (C.edge === undefined) { C.edge = null; for (let e = 0.1; e < 1.5 && C.edge === null; e += 0.1) for (const g of C.side ? [C.side, -C.side] : [1, -1]) if (C.edge === null && !behind(C, C.x + tx * e * g, C.z + tz * e * g, p.pos.y)) C.edge = (e + 0.3) * g; } } else if (!aiming && C.peek < 0.02) C.edge = undefined;
    C.peek += ((aiming && (C.low || C.edge != null) ? 1 : 0) - C.peek) * (1 - Math.exp(-7 * dt)); const e = C.low ? 0 : (C.edge || 0) * C.peek; C.sx = C.x + tx * e; C.sz = C.z + tz * e;
    out = { cover: C, v, x: C.sx, z: C.sz, yaw: v ? Math.atan2(tx * v, tz * v) : Math.atan2(C.nx, C.nz) };
  }
  const want = C ? C.low && !aiming ? 1 : 0 : shelter.crouch ? aiming ? 0.8 : 1 : 0; shelter.low += (want - shelter.low) * (1 - Math.exp(-(want ? 8 : 9) * dt)); if (shelter.low < 0.004) shelter.low = 0;
  return out || (shelter.low > 0.3 ? { slow: true } : null);
}
/** is what is at (x, z) kept off you by what you are behind? */
export const guarded = (p, x, z) => { const C = shelter.at; if (!C || C.peek > 0.35) return false; const dx = x - p.pos.x, dz = z - p.pos.z, l = Math.hypot(dx, dz) || 1; return -(dx * C.nx + dz * C.nz) / l > 0.3; };
/** how far up from your feet a shot is aimed */
export const heartOf = p => p.drive || p.sit ? 0.9 : 1.15 - 0.45 * shelter.low;
