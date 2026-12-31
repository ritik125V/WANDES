// How the old aeroplanes fly: easy, and free. The engine is set by Shift and Space and stays where it is put; S pulls the nose up and W pushes it
// down (planes.js turns the keys into `up`), A and D roll it, Q and E push the nose flat to one side. Nothing stops at an angle: held, it goes on
// round, so it loops, rolls and flies on its back. Leaning, it turns. Leaning less than about sixty degrees and let go of, it comes level by
// itself; past that it stays as you put it. Pure, tested. Angles: pitch up and lean to the right are +; yaw as everything's (the nose is at sin, cos
// of it). The three are read off the attitude after each step, so pitch is within a quarter turn: over the top of a loop yaw and roll jump by half a turn.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const CEILING = 720;   // (the air is too thin for them above this)
/** K: { top (m/s, the engine full), stall (it flies from here on), pull (m/s2), turn, sit (how its tail hangs when it stands), rolls, loops (rad/s) } */
export const newFlight = (K, o = {}) => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: K.sit, roll: 0, speed: 0, thr: 0, vy: 0, air: false, wp: 0, wr: 0, ...o });
/** the attitude as three directions: [left wing, up, nose], each [x, y, z] */
export function axes(yaw, pitch, roll) {
  const a = Math.sin(yaw), b = Math.cos(yaw), p = Math.sin(pitch), q = Math.cos(pitch), s = Math.sin(roll), c = Math.cos(roll);
  return [[b * c - a * p * s, q * s, -a * c - b * p * s], [-b * s - a * p * c, q * c, a * s - b * p * c], [a * q, p, b * q]];
}
const spin = (u, v, a) => { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) { const p = u[i], q = v[i]; u[i] = p * c + q * s; v[i] = q * c - p * s; } };   // (u towards v by a)
function setAxes(s, [X, Y, Z]) { s.pitch = Math.asin(clamp(Z[1], -1, 1)); if (Math.hypot(Z[0], Z[2]) > 1e-5) { s.yaw = Math.atan2(Z[0], Z[2]); s.roll = Math.atan2(X[1], Y[1]); } }
/** one step. inp: { up, side (right +), rudder (right +), fast, slow }; gAt(x, z): the ground. Says what happened: '', 'off', 'land', 'crash' */
export function fly(s, K, inp, dt, gAt) {
  s.thr = clamp(s.thr + (inp.fast ? 0.7 : inp.slow ? -0.8 : 0) * dt, s.air && !inp.dead ? 0.1 : 0, 1); s.wp ||= 0; s.wr ||= 0;
  const g0 = gAt(s.x, s.z), want = K.top * Math.sqrt(s.thr), rud = inp.rudder || 0;
  if (!s.air) {
    s.wp = s.wr = 0; const turn = clamp(inp.side + rud, -1, 1);
    s.speed = clamp(s.speed + (s.thr > 0.02 ? clamp((want - s.speed) * 0.6, -2.5, 0.55 * K.pull * (0.35 + 0.65 * s.thr)) : -1.6) * dt - (inp.slow ? 7 * dt : 0), 0, K.top); if (s.thr < 0.02 && s.speed < 0.15) s.speed = 0;
    s.yaw -= turn * clamp(s.speed / 4, 0, 1) * lerpTurn(s.speed) * dt; s.roll = ease(s.roll, 0, 5, dt);
    const ax = Math.sin(s.yaw), az = Math.cos(s.yaw), slope = (gAt(s.x + ax * 2, s.z + az * 2) - gAt(s.x - ax * 2, s.z - az * 2)) / 4, up = clamp((s.speed - K.stall * 0.45) / (K.stall * 0.3), 0, 1);
    if (Math.abs(slope) > 0.45 && s.speed > 9) return 'crash'; if (slope > 0.5) s.speed = Math.max(0, s.speed - 14 * dt);
    s.pitch = ease(s.pitch, Math.atan(slope) + K.sit * (1 - up) + (s.speed > K.stall && inp.up > 0 ? 0.16 : 0), 4, dt); s.x += ax * s.speed * dt; s.z += az * s.speed * dt; const y = gAt(s.x, s.z); s.vy = clamp((y - s.y) / Math.max(dt, 1e-3), -9, 9); s.y = y;
    if (s.speed > K.stall && (inp.up > 0.1 || s.speed > K.stall * 1.45 && !inp.slow && !(inp.up < 0))) { s.air = true; s.vy = 1.2; s.y += 0.06; s.up = 0; return 'off'; } return '';
  }
  const h = s.y - g0, lift = clamp((s.speed - K.stall * 0.62) / (K.stall * 0.3), 0, 1), hold = clamp((s.speed - K.stall * 0.35) / (K.stall * 0.6), 0.25, 1), A = axes(s.yaw, s.pitch, s.roll), [X, Y, Z] = A; s.up = (s.up || 0) + dt;
  s.speed = clamp(s.speed + clamp((want - s.speed) * 0.5, -3.2, K.pull) * dt - 9.8 * Z[1] * (Z[1] > 0 ? 0.85 : 0.62) * dt - (0.9 * (1 / Math.max(0.45, Math.abs(Math.cos(s.roll))) - 1) + 1.6 * Math.max(0, inp.up)) * Math.min(1, s.speed / K.stall / 2) * dt, 4, K.top * 1.5);
  // the stick: a touch leans it a little, held it goes on round
  const thin = clamp((s.y - CEILING) / 50, 0, 1); s.wp = ease(s.wp, (inp.up > 0 ? inp.up * (1 - thin) : inp.up) * (K.loops || 1.15) * (inp.up < 0 ? 0.8 : 1) * clamp((s.speed - K.stall * 0.35) / (K.stall * 1.5), 0.25, 1) * clamp(0.4 + h / 45, 0, 1), 5.5, dt);   // (gently just off the ground, and slow)
  s.wr = ease(s.wr, inp.side * (K.rolls || 1.7) * hold * clamp(h / 7, 0.12, 1), 4.5, dt);
  spin(Z, Y, s.wp * dt); spin(X, Y, s.wr * dt); spin(Z, X, -rud * 0.55 * hold * dt); setAxes(s, A);
  // leaning turns it (most at about sixty degrees, on its back not at all)
  s.yaw -= Math.sin(s.roll) * Math.cos(s.pitch) * (Math.cos(s.roll) > 0 ? 1.85 : 1.85 * Math.abs(Math.sin(s.roll))) * 9.8 * K.turn / Math.max(12, s.speed) * dt;
  // let go of, not far off level: level. Pulling in a turn, the lean stays
  const upright = Math.abs(s.roll) < 1.08; if (upright && Math.abs(s.pitch) < 0.75) { if (!inp.side && !inp.up) s.roll = ease(s.roll, 0, h < 12 ? 2.4 : 0.85, dt); if (!inp.up) s.pitch = ease(s.pitch, -0.2 * clamp((K.stall * 1.35 - s.speed) / (K.stall * 0.25), 0, 1), 1.5, dt); }
  // near the ground it will not be pushed down steeply: that is most of a landing done for you. (From a steep dive nobody saves you.)
  const down = 0.1 + 0.022 * Math.max(0, h); if (upright && h < 24 && s.pitch < -down && s.pitch > -0.7) { s.pitch = ease(s.pitch, -down, 5, dt); s.wp = Math.max(s.wp, -0.05); }
  // too slow, or too high: the nose falls, whichever way it was
  const fall = Math.max(1 - lift, thin); if (fall > 0) { const c = Math.cos(s.pitch); s.pitch = Math.max(-1.45, s.pitch - fall * (0.55 + 0.6 * Math.max(0.12, c) * (s.pitch > -0.35 ? 1 : 0.2)) * dt); }
  s.vy = ease(s.vy, s.speed * Math.sin(s.pitch) - (1 - lift) * 7 - 5 * clamp(1 - Math.cos(s.roll) / (inp.up > 0 ? 0.35 : 0.6), 0, 1), 3, dt); const v = s.speed * Math.cos(s.pitch); s.x += Math.sin(s.yaw) * v * dt; s.z += Math.cos(s.yaw) * v * dt; s.y += s.vy * dt;
  const g = gAt(s.x, s.z); if (s.y > g) return '';
  // touching: how fast the ground came up to it, and how it was held
  const rise = (g - g0) / Math.max(dt, 1e-3), hit = Math.max(0, rise) - s.vy; s.hit = hit; s.y = g; if (hit > 7 || Math.abs(s.roll) > 0.6 || Math.abs(rise) > s.speed * 0.45 + 1) return 'crash';
  if (s.up < 0.4 && s.vy > 0) return ''; s.air = false; s.vy = 0; return 'land';
}
/** between two attitudes (a friend's aeroplane): the three directions gone from one to the other, set square again */
export function between(a, b, k) {
  const A = axes(...a), B = axes(...b), Z = A[2].map((v, i) => v + (B[2][i] - v) * k), Y = A[1].map((v, i) => v + (B[1][i] - v) * k), l = Math.hypot(...Z); if (l < 0.05) return b; for (let i = 0; i < 3; i++) Z[i] /= l;
  const d = Y[0] * Z[0] + Y[1] * Z[1] + Y[2] * Z[2]; for (let i = 0; i < 3; i++) Y[i] -= Z[i] * d; const m = Math.hypot(...Y); if (m < 0.05) return b; for (let i = 0; i < 3; i++) Y[i] /= m;
  const X = [Y[1] * Z[2] - Y[2] * Z[1], Y[2] * Z[0] - Y[0] * Z[2], Y[0] * Z[1] - Y[1] * Z[0]], s = { yaw: b[0], pitch: b[1], roll: b[2] }; setAxes(s, [X, Y, Z]); return [s.yaw, s.pitch, s.roll];
}
/** a bomb falling: { x, y, z, vx, vy, vz, t }. It keeps the way it had from the aeroplane, and the air holds it back a little. chute: the great one,
    under a parachute that opens soon after: slowly, and nearly straight down, so that whoever let it go is well away */
export function fallStep(b, dt) { b.vy -= 9.8 * dt; if (b.chute && b.t > 0.7) { const h = Math.max(0, 1 - 1.1 * dt); b.vx *= h; b.vz *= h; b.vy += (-9 - b.vy) * Math.min(1, 1.8 * dt) + 9.8 * dt; } const k = 1 - 0.03 * dt; b.vx *= k; b.vy *= k; b.vz *= k; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.t += dt; return b; }
const lerpTurn = v => 1.25 / (1 + v * 0.05);
